// The rules, run in the host's browser: who is in, who moves which limb, the order of the jobs,
// stars, the secret traitor, and (most important) whose fault it was.
var FI = globalThis.FI || (globalThis.FI = {});
{
  const MAX = () => FI.config?.maxPlayers || 8, BOTS = ['Pappu', 'Chintu', 'Golu', 'Bablu', 'Tillu', 'Guddu', 'Monu'];
  const clean = s => String(s ?? '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 12) || '';
  const mix = a => a.map(v => [Math.random(), v]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
  const NEED = 3, TALK = 60 * 45; // disasters a traitor has to cause, and how long everybody may argue before the vote closes
  const zero = () => ({ falls: 0, spills: 0, moves: 0, hits: 0 });
  FI.Game = class {
    // send(id, message) reaches one player. The host sends pack(world) to everyone itself.
    constructor(send) { this.send = send; this.w = FI.newWorld(); FI.startJob(this.w, -1, 1); this.players = []; this.host = 0; this.last = 0; this.v = 1; this.own = [[], [], [], []]; this.stars = []; this.blame = []; this.shift = 0; this.pulls = new Map(); this.minds = new Map(); this.seen = 0; this.dirty = true; this.plan = FI.DAY; this.bag = []; this.first = []; this.twists = []; this.trick = false; this.spy = 0; this.vote = null; this.daily = 0; this.score = null; this.fit = 'vest'; }
    get(id) { return this.players.find(p => p.id === id); }
    get on() { return this.players.filter(p => p.on); }
    get people() { return this.on.filter(p => !p.bot); }

    // ---- people ----
    add({ name, tok, bot }) {
      if (this.players.length >= MAX()) { const b = this.players.findLast(p => p.bot); if (bot || !b) return null; this.drop(b.id); }
      const p = { id: ++this.last, name: bot ? BOTS.find(n => !this.players.some(q => q.name === n)) || 'Bot' : clean(name) || `Idiot ${this.last}`, tok, bot: !!bot, on: true, ...zero() };
      this.players.push(p); this.host ||= p.id; this.arrive(p); return p;
    }
    leave(id) { const p = this.get(id); if (!p || !p.on) return; p.on = false; p.gone = this.w.t; this.pulls.delete(id); this.depart(id); }
    back(id) { const p = this.get(id); if (p && !p.on) { p.on = true; this.arrive(p); } }
    drop(id) { this.leave(id); this.players = this.players.filter(p => p.id !== id); }
    // A new host carries on from what it last saw. The stars survive; the job starts again.
    adopt(view, world, me, tok) {
      this.players = view.players.map(p => ({ ...p, tok: null, on: p.bot || p.id === me, gone: 0 })); this.get(me).tok = tok; this.host = me;
      this.last = Math.max(...view.players.map(p => p.id)); this.stars = view.stars; this.blame = []; this.shift = view.shift || 0; this.plan = view.plan; this.twists = view.twists || []; this.trick = view.trick; this.daily = view.daily || 0; this.score = view.score || null; this.fit = view.fit || 'vest'; this.vote = view.vote?.open ? null : view.vote; // the old host took the traitor's name along
      this.v = view.v + 1; this.w.t = (world?.t || 1) + 60; this.w.evn = (world?.evn || 0) + 100; this.seen = this.w.evn - 1;
      for (const p of this.players) p.gone = this.w.t; this.deal();
      const busy = view.job >= 0 && view.ph !== 'over'; if (busy) { this.stars = this.stars.slice(0, view.job); this.wait = { no: view.job, till: this.w.t + 240 }; } else if (view.ph === 'over') { this.w.ph = 'over'; this.w.no = view.job; }
    }

    // ---- limbs: own[limb] is the list of players moving it ----
    deal() {
      const ids = this.on.map(p => p.id), n = ids.length, who = k => ids[(k + this.shift) % n]; this.own = [[], [], [], []]; if (!n) return;
      if (n === 1) this.own = [0, 1, 2, 3].map(() => [ids[0]]);
      else if (n === 2) this.own = [0, 1, 2, 3].map(l => [who(this.shift % 2 ? l >> 1 : l % 2)]); // one side each, then arms and legs
      else if (n === 3) this.own = [0, 1, 0, 2].map(k => [who(k)]);
      else ids.forEach((id, j) => this.own[(j + this.shift) % 4].push(id)); // more than four: two people pull the same limb
      this.settle();
    }
    settle() { this.w.n = Math.max(1, this.on.length); this.dirty = true; }
    load(id) { return this.own.filter(o => o.includes(id)).length; }
    arrive(p) {
      if (this.w.ph === 'lobby' || this.w.ph === 'over') return this.deal();
      const busy = this.on.filter(q => q !== p).sort((a, b) => this.load(b.id) - this.load(a.id))[0];
      if (busy && this.load(busy.id) > 1) { const l = this.own.findIndex(o => o.length === 1 && o[0] === busy.id); this.own[l < 0 ? 0 : l] = [p.id]; }
      else [...this.own].sort((a, b) => a.length - b.length)[0].push(p.id);
      this.settle();
    }
    depart(id) {
      if (this.w.ph === 'lobby' || this.w.ph === 'over') return this.deal();
      this.own = this.own.map(o => o.filter(x => x !== id));
      for (const o of this.own) if (!o.length) { const q = [...this.on].sort((a, b) => this.load(a.id) - this.load(b.id))[0]; if (q) o.push(q.id); }
      this.settle();
    }

    // ---- the day ----
    // Five jobs out of a shuffled bag that holds all of them. The bag is only filled again when it is empty, so two days
    // in a row have almost nothing in common, and no day starts the way one of the last few did.
    choose() {
      const all = FI.JOBS.map(j => j.id), day = []; this.bag = this.bag.filter(j => all.includes(j));
      while (day.length < 5) { if (!this.bag.length) this.bag = mix(all.filter(j => !day.includes(j))); day.push(this.bag.pop()); }
      const fresh = day.findIndex(j => !this.first.includes(j)); if (fresh > 0) day.unshift(...day.splice(fresh, 1)); this.first = [...this.first, day[0]].slice(-4); this.plan = day;
      this.twists = day.map((j, i) => { if (!i || Math.random() > .45) return ''; const can = Object.keys(FI.TWISTS).filter(t => !(FI.NO_TWIST[j] || []).includes(t) && (t !== 'mix' || this.on.length > 1)); return can[Math.floor(Math.random() * can.length)]; }); // the first job is always a plain one
      this.onchoose?.({ bag: this.bag, first: this.first });
    }
    // day: play that day's single job instead of a day of five.
    start(day = 0) {
      this.daily = day; this.score = null; if (day) { const d = FI.daily(day); this.plan = [d.id]; this.twists = [d.tw]; } else this.choose();
      this.vote = null; this.bad = 0; this.spy = 0; const who = this.people; if (!day && this.trick && who.length > 2) { const p = who[Math.floor(Math.random() * who.length)]; this.spy = p.id; this.spyName = p.name; }
      for (const p of this.players) Object.assign(p, zero()); this.stars = []; this.shift = Math.floor(Math.random() * 4); this.job(0);
    }
    job(no) { this.wait = null; this.players = this.players.filter(p => p.on); this.blame = []; if (no) this.shift++; this.minds.clear(); this.deal(); FI.startJob(this.w, no, this.on.length, this.plan[no], this.twists[no] || '', this.daily ? FI.daily(this.daily).rnd : undefined); this.dirty = true; }
    lobby() { this.vote = null; this.spy = 0; this.stars = []; this.blame = []; FI.startJob(this.w, -1, 1); this.deal(); }
    tick() {
      const w = this.w, was = w.ph; this.gather(); FI.step(w, true);
      for (const e of w.ev) if (e[0] > this.seen) { this.seen = e[0]; this.judge(e); }
      if (w.tw === 'mix' && w.ph === 'play' && this.on.length > 1 && (w.t - w.t0) % 660 === 600) FI.event(w, 'mix');
      if (w.ph !== was) { this.dirty = true; if (w.ph === 'done') { this.stars[w.no] = w.stars; if (this.daily) this.score = this.tally(); } }
      if (this.wait && w.t > this.wait.till) this.job(this.wait.no);
      if (w.ph === 'done' && w.t >= w.end) { if (w.no + 1 < this.plan.length) this.job(w.no + 1); else { w.ph = 'over'; this.dirty = true; if (this.spy) this.vote = { open: 1, by: {}, till: w.t + TALK }; } }
      if (this.vote?.open && (w.t > this.vote.till || !this.get(this.spy)?.on || this.people.every(p => this.vote.by[p.id]))) this.reveal();
      if (this.players.some(p => !p.on && w.t - p.gone > 3600)) { this.players = this.players.filter(p => p.on || w.t - p.gone <= 3600); this.dirty = true; }
      if (this.dirty) this.flush();
    }
    // How today's job went, in numbers that can be compared and in words.
    tally() {
      const w = this.w, s = w.s, secs = Math.round(w.took / 60), falls = this.blame.filter(b => b[1] !== 'spill').length;
      const got = w.job === 'ball' ? `${s.runs} runs` : w.job === 'bite' ? `${s.pts} of ${s.order.length} slaps` : w.job === 'dance' ? `${s.pts} points` : !w.stars ? 'time ran out' : w.job === 'chai' ? `${s.left} glasses in ${secs} s` : `${secs} s`;
      return { day: this.daily, stars: w.stars, secs, falls, points: s.runs ?? s.pts ?? s.left ?? 0, got };
    }
    // Caught means: more votes than anybody else.
    reveal() {
      const votes = {}; for (const id of Object.values(this.vote.by)) votes[id] = (votes[id] || 0) + 1; const mine = votes[this.spy] || 0, others = Object.entries(votes).filter(([id]) => +id !== this.spy).sort((a, b) => b[1] - a[1]);
      this.vote = { open: 0, who: this.spy, name: this.spyName, ran: !this.get(this.spy)?.on, caught: mine > (others[0]?.[1] || 0), bad: this.bad, need: NEED, votes, blamed: others[0] ? +others[0][0] : 0 }; this.spy = 0; this.dirty = true;
    }
    // Everyone's fingers become four limbs. Two people on one limb: it goes to the middle.
    gather() {
      const w = this.w;
      for (let l = 0; l < 4; l++) {
        let x = 0, y = 0, n = 0;
        for (const id of this.own[l]) {
          let q; if (this.get(id)?.bot) { const key = id * 4 + l, m = this.minds.get(key) || this.minds.set(key, {}).get(key); q = FI.think(w, l, m); } else { const a = this.pulls.get(id)?.[l]; q = a && { on: a[0], x: a[1], y: a[2] }; }
          if (q?.on) { x += q.x; y += q.y; n++; }
        }
        const L = w.lim[l]; L.on = n ? 1 : 0; if (n) { L.x = x / n; L.y = y / n; }
      }
    }
    judge([, kind, limb, what]) {
      if (this.w.ph !== 'play' && this.w.ph !== 'done') return; const each = fn => { for (const id of this.own[limb] || []) { const p = this.get(id); if (p) fn(p); } };
      if (kind === 'mix') { this.shift++; this.minds.clear(); this.deal(); return; } // everybody wakes up as another limb
      const before = this.blame.length;
      if (kind === 'fall') { each(p => p.falls++); this.blame.push([limb, what]); this.dirty = true; }
      if (kind === 'smash') { each(p => { p.spills += what === 9 ? 0 : 1; }); if (what !== 9) this.blame.push([limb, 'spill']); this.dirty = true; }
      if (kind === 'lift' || kind === 'step' || kind === 'grab') each(p => p.moves++); // sent with the next change, nobody needs it live
      if (kind === 'bite' || kind === 'glass') { this.blame.push([limb, kind]); this.dirty = true; }
      if (this.blame.length > before && kind !== 'bite' && kind !== 'glass' && this.own[limb]?.includes(this.spy)) this.bad++;
      if (['slap', 'splat', 'gup', 'hello', 'phew', 'goal', 'block', 'smack', 'ticket', 'crackpot', 'aah'].includes(kind)) each(p => p.hits++);
      if (kind === 'pose') this.w.s.last.forEach((v, l) => { if (v === 2) for (const id of this.own[l]) { const p = this.get(id); if (p) p.hits++; } });
    }

    // ---- messages from players ----
    input(id, q) {
      if (!q || typeof q !== 'object') return; const out = {}, n = v => FI.clamp(Number(v) || 0, -130, 130);
      for (const l of [0, 1, 2, 3]) if (Array.isArray(q[l])) out[l] = [q[l][0] ? 1 : 0, n(q[l][1]), n(q[l][2])]; this.pulls.set(id, out);
    }
    handle(id, m) {
      if (m.t === 'i') return this.input(id, m.q);
      if (m.t === 'say' && Number.isInteger(m.k) && m.k >= 0 && m.k < 4) { const p = this.get(id); if (!p || this.w.t - (p.said || -99) < 40) return; p.said = this.w.t; FI.event(this.w, 'say', this.own.findIndex(o => o.includes(id)), m.k); return; }
      if (m.t === 'fit') { if (FI.OUTFITS.some(o => o.id === m.k)) { this.fit = m.k; this.dirty = true; } return; } // only a look, so anybody may
      if (m.t === 'vote') { const p = this.get(id), q = this.get(m.id); if (this.vote?.open && p?.on && q && q !== p && !q.bot && !this.vote.by[id]) { this.vote.by[id] = q.id; this.dirty = true; } return; }
      if (id !== this.host) return; const free = this.w.ph === 'lobby' || this.w.ph === 'over';
      if (m.t === 'start' && free && !this.wait && !this.vote?.open) this.start(m.daily ? FI.today() : 0);
      if (m.t === 'trick' && free) { this.trick = !!m.on; this.dirty = true; }
      if (m.t === 'lobby' && this.w.ph === 'over' && !this.vote?.open) this.lobby();
      if (m.t === 'next' && this.w.ph === 'done') this.w.end = Math.min(this.w.end, this.w.t + 1);
      if (m.t === 'bot' && free) this.add({ bot: true });
      if (m.t === 'kick' && m.id !== this.host) { const p = this.get(m.id); if (p) { this.onkick?.(p); this.drop(p.id); this.dirty = true; } }
    }
    // What everybody may know. Only the traitor's own copy says who it is (see flush).
    view(id) { return { v: this.v, plan: this.plan, twists: this.twists, trick: this.trick, daily: this.daily, score: this.score, fit: this.fit, spies: !!this.spy, vote: this.vote?.open ? { open: 1, done: Object.keys(this.vote.by).map(Number) } : this.vote, ...(id && id === this.spy ? { spy: { bad: this.bad, need: NEED } } : {}), host: this.host, ph: this.w.ph, job: this.w.no, shift: this.shift, own: this.own, stars: this.stars, blame: this.blame.slice(-40), took: this.w.took || 0, soon: !!this.wait, players: this.players.map(({ id, name, bot, on, falls, spills, moves, hits }) => ({ id, name, bot, on, falls, spills, moves, hits })) }; }
    flush() { this.dirty = false; this.v++; for (const p of this.players) if (p.on && !p.bot) this.send(p.id, { t: 'v', s: this.view(p.id) }); }
  };
}
if (typeof module !== 'undefined') module.exports = FI;
