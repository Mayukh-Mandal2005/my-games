// The rules of the game. No screen, no network, no clock of its own: whoever is
// hosting the room feeds it players and messages, and it says what to send back.
var HB = globalThis.HB || (globalThis.HB = {});
{
  HB.DEFAULTS = { count: 7, secs: 45, about: true };
  // Reveal: a short wait, then one step for each fake that fooled somebody (who picked it, and after `beat`
  // that it was a lie), then a drum roll and the truth.
  const T = { vote: 35000, lead: 900, step: 4600, beat: 1900, truth: 2600, read: 22000, pause: 6000 };
  const PTS = { truth: 100, fooled: 50, borrowed: 25, about: 50, slip: 50 };

  const words = s => String(s).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[’']/g, '').replace(/[^\p{L}\p{N}.]+/gu, ' ').replace(/\.(?!\d)/g, ' ').trim()
    .split(/\s+/).filter((w, i, a) => !(i === 0 && a.length > 1 && /^(a|an|the)$/.test(w)));
  const plain = s => words(s).join(''), stem = w => w.length > 3 ? w.replace(/s$/, '') : w;

  // Number of single-letter edits between two words.
  function distance(a, b) {
    let row = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
      row = next;
    }
    return row[b.length];
  }
  const same = (a, b) => { const x = plain(a), y = plain(b); return stem(x) === stem(y) || (!/\d/.test(x + y) && y.length > 5 && distance(x, y) <= (y.length > 9 ? 2 : 1)); };
  // A fake must not be the truth in other words: "a big emu" is still an emu.
  const near = (text, q) => [q.a, ...q.alt].some(t => {
    if (same(text, t)) return true;
    const a = words(text).map(stem), b = words(t).map(stem);
    return b.length > 0 && a.some((_, i) => b.every((w, j) => a[i + j] === w));
  });
  // Everybody's answers get the same shape, so neat typing gives nothing away.
  function tidy(text, q = '') {
    let s = String(text || '').replace(/[\p{C}_]/gu, '').replace(/\s+/g, ' ').trim().replace(/[.!,;]+$/, '').replace(/^["“'‘]+|["”'’]+$/g, '').trim();
    if (/\b(a|an|the)$/i.test(q.split('_')[0].trim())) s = s.replace(/^(a|an|the)\s+/i, '');
    return s.slice(0, 48).trim().toLowerCase();
  }

  class Game {
    // send(playerId, message) delivers to one player. `used` holds questions this host has already seen.
    constructor({ send, now = Date.now, rnd = Math.random, max = 10, used = [] }) {
      Object.assign(this, { send, now, rnd, max });
      this.players = []; this.cfg = { ...HB.DEFAULTS }; this.host = null; this.phase = 'lobby';
      this.end = 0; this.span = 0; this.v = 1; this.nextId = 1; this.used = new Set(used);
      this.n = 0; this.plan = []; this.q = null; this.best = []; this.awards = []; this.dirty = false;
    }

    // ---- people ----
    get(id) { return this.players.find(p => p.id === id); }
    active() { return this.players.filter(p => p.on); }
    zero(p) { return Object.assign(p, { score: 0, delta: 0, fooled: 0, right: 0, tricked: 0, hearts: 0 }); }
    add({ name, av, bot = false, tok = null, fresh = false }) {
      if (this.players.length >= this.max) this.players = this.players.filter(p => p.on);
      if (this.players.length >= this.max) return null;
      const p = this.zero({ id: 'p' + this.nextId++, name: this.cleanName(name), av: (Array.isArray(av) ? av : []).slice(0, 4).map(n => (n | 0) & 15), bot, tok, fresh: !!fresh && !bot, on: true });
      this.players.push(p); if (!this.host && !bot) this.host = p.id;
      this.change(); return p;
    }
    cleanName(name) {
      const base = String(name || '').replace(/[\p{C}@_]/gu, '').trim().slice(0, 14) || 'Someone';
      let n = base, i = 2; while (this.players.some(p => p.name === n)) n = `${base} ${i++}`;
      return n;
    }
    leave(id) {
      const p = this.get(id); if (!p || !p.on) return; p.on = false;
      if (this.phase === 'lobby') this.players = this.players.filter(q => q !== p);
      this.settle(); this.change();
    }
    back(id) { const p = this.get(id); if (p) { p.on = true; this.change(); } return p; }

    // ---- telling people things ----
    change() { this.v++; this.dirty = true; }
    flush() { if (!this.dirty) return; this.dirty = false; for (const p of this.players) if (p.on && !p.bot) this.send(p.id, { t: 'v', s: this.view(p.id) }); }

    // What one player is allowed to know right now.
    view(id) {
      const ph = this.phase, q = this.q, s = {
        v: this.v, ph, me: id, host: this.host, cfg: this.cfg, left: Math.max(0, this.end - this.now()), span: this.span, n: this.n, num: this.n - this.warm(), total: this.plan.length - this.warm(),
        players: this.players.map(p => ({
          id: p.id, name: p.name, av: p.av, bot: p.bot, on: p.on, score: p.score, delta: p.delta, fooled: p.fooled, right: p.right, tricked: p.tricked, hearts: p.hearts,
          done: ph === 'write' ? !!q.texts[p.id] : ph === 'vote' ? !!q.votes[p.id] || p.id === q.about : ph === 'reveal' ? !!q.ready[p.id] : false,
        })),
        // Enough for another player to carry on if this host disappears.
        plan: this.plan, seen: [...this.used], best: this.best,
      };
      if (q && ['write', 'vote', 'reveal'].includes(ph)) {
        s.q = q.q; s.about = q.about; s.last = this.n === this.plan.length; s.spot = q.spot;
        if (ph === 'write') { s.mine = q.texts[id]?.text || null; s.ideas = q.ideas[id] || []; }
        else {
          const v = q.votes[id];
          s.opts = q.opts.map(o => ({ text: o.text, mine: o.by.includes(id) }));
          if (v) s.vote = v; s.knew = q.knew.includes(id);
          if (ph === 'reveal') {
            s.rev = { seq: q.seq, lead: T.lead, step: T.step, beat: T.beat, truth: T.truth, a: q.a, note: q.note, src: q.src, heart: q.hearts[id] ?? null, knew: q.knew, votes: q.votes };
            s.opts.forEach((o, i) => { const f = q.opts[i]; Object.assign(o, { true: f.true, by: f.by, house: !f.true && !f.by.length, hearts: Object.values(q.hearts).filter(h => h === i).length }); });
          }
        }
      }
      if (ph === 'over') s.awards = this.awards;
      return s;
    }

    // Another player takes over a room whose host vanished. Scores survive; the current question starts afresh.
    adopt(view, myId, tok) {
      this.players = view.players.map(({ done, ...p }) => ({ ...p, tok: null, on: p.bot || p.id === myId, delta: 0 }));
      this.get(myId).tok = tok; this.host = myId; this.v = view.v + 1;
      this.nextId = 1 + Math.max(0, ...view.players.map(p => +p.id.slice(1)));
      this.cfg = { ...HB.DEFAULTS, ...view.cfg }; this.plan = view.plan; this.used = new Set(view.seen); this.best = view.best;
      this.n = view.ph === 'reveal' ? view.n : Math.max(0, view.n - 1);
      if (view.ph === 'lobby' || view.ph === 'over') { this.phase = 'lobby'; this.n = 0; }
      else { this.phase = 'pause'; this.time(T.pause); } // give the others a moment to reconnect
      this.change();
    }

    // ---- the flow of a game ----
    time(ms) { this.span = ms; this.end = this.now() + ms; }
    any(a) { return a[Math.floor(this.rnd() * a.length)]; }
    shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
    lobby() { this.phase = 'lobby'; this.q = null; this.end = 0; this.players = this.players.filter(p => p.on); this.change(); }
    start() {
      this.players = this.players.filter(p => p.on); if (this.players.length < 2) return;
      this.players.forEach(p => this.zero(p)); this.best = []; this.awards = []; this.n = 0;
      const n = this.cfg.count; this.plan = Array(n).fill('q');
      if (this.cfg.about) for (const i of { 5: [2], 7: [2, 4], 10: [2, 5, 7] }[n]) this.plan[i] = 'about';
      // Someone here has never played: open with a question where all they do is find the truth.
      if (this.players.some(p => p.fresh)) { this.plan.unshift('spot'); for (const p of this.players) p.fresh = false; }
      this.next();
    }
    warm() { return this.plan[0] === 'spot' ? 1 : 0; }
    deal(list) {
      let fresh = list.filter(q => !this.used.has(q.id));
      if (!fresh.length) { for (const q of list) this.used.delete(q.id); fresh = list; }
      const q = this.any(fresh); this.used.add(q.id); return q;
    }
    next() {
      if (this.active().length < 2) return this.lobby();
      if (this.n >= this.plan.length) return this.finish();
      const kind = this.plan[this.n++], people = this.active().filter(p => !p.bot), extra = { texts: {}, ideas: {}, votes: {}, hearts: {}, ready: {}, opts: [], seq: [], knew: [], about: null, spot: false };
      for (const p of this.players) p.delta = 0;
      // A question about somebody needs somebody else who can know them.
      if (kind === 'about' && people.length > 1 && this.active().length > 2) {
        const turn = p => p.asked || 0, low = Math.min(...people.map(turn)), who = this.any(people.filter(p => turn(p) === low));
        who.asked = low + 1; const d = this.deal(HB.about);
        this.q = { ...extra, id: d.id, q: d.q.replaceAll('@', who.name), a: null, alt: [], fakes: d.fakes, note: '', src: '', about: who.id };
      } else this.q = { ...extra, ...this.deal(HB.questions) };
      if (kind === 'spot') { this.q.spot = true; return this.collect(); }
      // Two ready-made fakes each for the people, as long as enough are left for the computer players.
      const each = this.q.about ? 1 : 2, spare = this.q.fakes.length - (this.active().length - people.length) - Math.max(0, 3 - this.active().length);
      for (let k = 0; k < each && (k + 1) * people.length <= spare; k++) for (const p of people) if (p.id !== this.q.about) { const f = this.idea(); if (f) (this.q.ideas[p.id] ??= []).push(f); }
      this.phase = 'write'; this.time(this.cfg.secs * 1000); this.change();
    }

    idea() { // a ready-made fake that nobody else has
      const q = this.q, taken = [...Object.values(q.texts).map(t => t.text), ...Object.values(q.ideas).flat()];
      const free = q.fakes.map(f => tidy(f, q.q)).filter(f => !taken.some(t => same(f, t)));
      return free.length ? this.any(free) : null;
    }
    write(p, raw) {
      const q = this.q; if (this.phase !== 'write') return;
      const text = tidy(raw, q.q); if (!text) return;
      const no = why => { if (!p.bot) this.send(p.id, { t: 'nope', why }); };
      if (!q.about && near(text, q)) return no('true');
      q.texts[p.id] = { text, borrowed: !!q.ideas[p.id]?.includes(text) };
      this.change(); this.settle();
    }
    collect() { // writing is over: line up the answers
      const q = this.q;
      if (q.about) {
        const t = q.texts[q.about]; if (!t) { // no truth, no question: ask everyone a normal one instead
          this.plan[this.n - 1] = 'q'; this.n--; return this.next();
        }
        q.a = t.text;
      }
      const opts = [{ text: tidy(q.a, q.q), true: true, by: q.about ? [q.about] : [] }];
      for (const [id, t] of Object.entries(q.texts)) {
        if (id === q.about) continue;
        const twin = opts.find(o => same(o.text, t.text));
        if (!twin) opts.push({ text: t.text, by: [id], borrowed: t.borrowed });
        else if (twin.true) { q.knew.push(id); q.votes[id] = { i: twin, sure: false }; }  // guessed a friend's real answer
        else { twin.by.push(id); twin.borrowed &&= t.borrowed; }
      }
      while (opts.length < 4) { const f = this.idea(); if (!f) break; q.ideas['house' + opts.length] = [f]; if (!opts.some(o => same(o.text, f))) opts.push({ text: f, by: [] }); }
      q.opts = this.shuffle(opts);
      for (const v of Object.values(q.votes)) v.i = q.opts.indexOf(v.i);
      this.phase = 'vote'; this.time(T.vote); this.change(); this.settle();
    }
    vote(p, i, sure) {
      const q = this.q, o = q?.opts[i];
      if (this.phase !== 'vote' || !o || p.id === q.about || o.by.includes(p.id) || q.knew.includes(p.id)) return;
      q.votes[p.id] = { i, sure: !!sure }; this.change(); this.settle();
    }
    reveal() {
      const q = this.q, x = this.n === this.plan.length ? 2 : 1, count = q.opts.map(() => 0);
      for (const [id, v] of Object.entries(q.votes)) {
        const p = this.get(id), o = q.opts[v.i]; if (!p) continue;
        count[v.i]++; const mult = v.sure ? 2 : 1;
        if (o.true) { p.delta += PTS.truth * mult * x; p.right++; const a = q.about && this.get(q.about); if (a) a.delta += PTS.about * x; }
        else {
          p.tricked++; if (v.sure) p.delta -= PTS.slip * x;
          for (const w of o.by) { const a = this.get(w); if (a) { a.fooled++; a.delta += (o.borrowed ? PTS.borrowed : PTS.fooled) * mult * x; } }
        }
      }
      for (const p of this.players) { p.delta = Math.max(-p.score, p.delta); p.score += p.delta; }
      q.seq = q.opts.map((_, i) => i).filter(i => count[i] && !q.opts[i].true).sort((a, b) => count[a] - count[b]);
      q.count = count; this.phase = 'reveal'; this.time(T.lead + q.seq.length * T.step + T.truth + T.read); this.change();
    }
    shown() { return this.phase === 'reveal' && this.now() - (this.end - this.span) >= T.lead + this.q.seq.length * T.step + T.truth; }
    after() { // keep the best lies, then move on
      const q = this.q;
      q?.opts.forEach((o, i) => {
        if (o.true || !o.by.length) return;
        const h = Object.values(q.hearts).filter(x => x === i).length; for (const w of o.by) { const p = this.get(w); if (p) p.hearts += h; }
        if (q.count[i] + h) this.best.push({ q: q.q, a: q.a, text: o.text, by: o.by.map(w => this.get(w)?.name).filter(Boolean).join(' and '), fooled: q.count[i], hearts: h });
      });
      this.best.sort((a, b) => b.fooled + b.hearts * 1.5 - a.fooled - a.hearts * 1.5); this.best.length = Math.min(6, this.best.length);
      this.next();
    }
    finish() {
      this.phase = 'over'; this.end = this.span = 0; this.q = null; this.awards = [];
      const top = (name, key, say) => { const p = [...this.players].sort((a, b) => b[key] - a[key])[0]; if (p?.[key]) this.awards.push({ name, who: p.id, what: say(p[key]) }); };
      const s = n => n === 1 ? '' : 's';
      top('Smoothest liar', 'fooled', n => `fooled people ${n} time${s(n)}`);
      top('Truth detector', 'right', n => `found the truth ${n} time${s(n)}`);
      top('Funniest', 'hearts', n => `${n} laugh${s(n)}`);
      top('Will believe anything', 'tricked', n => `fell for ${n} humbug${s(n)}`);
      this.change();
    }

    // Moves the game along when somebody leaves or everyone has acted.
    settle() {
      const on = this.active(), q = this.q;
      if (['lobby', 'over', 'pause'].includes(this.phase)) return;
      if (on.length < 2 || !on.some(p => !p.bot)) return this.lobby();
      if (this.phase === 'write' && on.every(p => q.texts[p.id])) return this.collect();
      if (this.phase === 'vote' && on.every(p => q.votes[p.id] || p.id === q.about)) return this.reveal();
      if (this.shown() && on.every(p => p.bot || q.ready[p.id])) return this.after();
    }
    tick() {
      if (this.end && this.now() >= this.end) switch (this.phase) {
        case 'write': this.collect(); break;
        case 'vote': this.reveal(); break;
        case 'reveal': this.after(); break;
        case 'pause': this.next(); break;
      }
      this.flush();
    }

    // ---- messages from players ----
    handle(id, m) {
      const p = this.get(id); if (!p || !m) return;
      const boss = id === this.host, q = this.q;
      switch (m.t) {
        case 'write': this.write(p, m.text); break;
        case 'edit': if (this.phase === 'write' && q.texts[id]) { delete q.texts[id]; this.change(); } break;
        case 'vote': this.vote(p, m.i | 0, m.sure); break;
        case 'heart': { const o = this.shown() && q.opts[m.i | 0]; if (o && !o.true && !o.by.includes(id)) { q.hearts[id] = m.i | 0; this.change(); } break; }
        case 'ready': if (this.shown()) { q.ready[id] = true; this.change(); this.settle(); } break;
        case 'ping': // catches up anyone who missed a message
          if (m.v !== this.v && !this.dirty) this.send(id, { t: 'v', s: this.view(id) });
          this.send(id, { t: 'pong' }); break;
        case 'cfg':
          if (boss && ['lobby', 'over'].includes(this.phase) && m.c) {
            const c = m.c; this.cfg = { count: [5, 7, 10].includes(c.count) ? c.count : 7, secs: [30, 45, 75].includes(c.secs) ? c.secs : 45, about: !!c.about }; this.change();
          } break;
        case 'start': if (boss && ['lobby', 'over'].includes(this.phase)) this.start(); break;
        case 'lobby': if (boss && this.phase === 'over') this.lobby(); break;
        case 'bot': if (boss && this.phase === 'lobby') HB.addBot(this); break;
        case 'kick': { const r = this.get(m.who); if (boss && r && r.id !== id) { this.onkick?.(r); this.leave(r.id); this.players = this.players.filter(x => x !== r); this.change(); } break; }
      }
      this.flush();
    }
  }
  Object.assign(HB, { Game, distance, plain, near, same, tidy });
}
if (typeof module !== 'undefined') module.exports = HB;
