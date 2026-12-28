// The rules of the game. No screen, no network, no clock of its own: whoever is
// hosting the room feeds it players and messages, and it says what to send back.
var DJ = globalThis.DJ || (globalThis.DJ = {});
{
  const W = 1600, H = 1200;            // the drawing's own units, whatever the screen size
  const MAX_POINTS = 24000;            // per drawing, so nobody can flood the room

  DJ.REST = 4000; // after a prank, the artist gets this long in peace
  DJ.PRANKS = {
    marker: { cost: 1, ms: 8000, name: 'Fat marker', did: 'swapped the pen for a fat marker' },
    colour: { cost: 1, ms: 9000, name: 'Colour chaos', did: 'mixed up all the colours' },
    flip:   { cost: 2, ms: 9000, name: 'Flip', did: 'turned the canvas upside down' },
    quake:  { cost: 2, ms: 8000, name: 'Earthquake', did: 'started an earthquake' },
    ghost:  { cost: 3, ms: 7000, name: 'Invisible ink', did: 'made the ink invisible' },
  };
  DJ.DEFAULTS = { rounds: 2, secs: 60, pick: 3, hints: 2, hide: false, desi: false, pranks: true, faker: false, duel: false };
  DJ.CHOICES = { rounds: [1, 2, 3, 4, 5, 6, 8, 10], secs: [30, 50, 60, 90, 120, 180], pick: [2, 3, 4, 5], hints: [0, 1, 2, 3] };
  const LETTERS = [0, 0.2, 0.4, 0.65]; // the share of a word's letters that may appear, for each setting of `hints`
  // Only these settings exist, whatever a message or a saved room says.
  const cleanCfg = c => Object.fromEntries(Object.entries(DJ.DEFAULTS).map(([k, usual]) => {
    const v = c[k] ?? usual; return [k, DJ.CHOICES[k] ? DJ.CHOICES[k].includes(v) ? v : usual : !!v];
  }));

  // The draw-off: everyone draws the same word at the same time, with a catch that changes every time.
  DJ.TWISTS = {
    blind: { secs: 25, name: 'Eyes shut', how: 'Your pen leaves no ink that you can see. Trust your hand.' },
    line:  { secs: 30, name: 'One line', how: 'Lift the pen and your drawing is finished.' },
    flip:  { secs: 35, name: 'Upside down', how: 'Every drawing gets turned over at the end, so draw it the wrong way up.' },
    fast:  { secs: 12, name: 'Twelve seconds', how: 'That is all you get.' },
    fat:   { secs: 30, name: 'Fat pen', how: 'The biggest pen in the box, and nothing else.' },
  };
  const T = { ready: 7000, gather: 3000, judge: 25000, choose: 10000, brief: 7000, stroke: 16000, vote: 30000, steal: 14000, reveal: 4000, show: 7500 }, RUSH = 6000; // `show`: after a draw-off or faker round there is more to look at
  // What a right guess is worth: it falls as the clock runs down, and harder words pay more.
  // `left` is the share of the time that remains, from 1 to 0.
  DJ.TIMES = [1, 1, 1.5, 2];
  DJ.worth = (left, level) => Math.round((30 + 150 * Math.max(0, Math.min(1, left))) * (DJ.TIMES[level] || 1));

  const plain = s => String(s).toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '');

  // Number of single-letter edits between two words.
  function distance(a, b) {
    let row = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= b.length; j++)
        next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
      row = next;
    }
    return row[b.length];
  }

  // Only well-formed drawing steps get through. b: begin a line, a: add points,
  // f: fill, u: undo, x: wipe the canvas.
  function cleanOp(o) {
    const num = (v, lo, hi) => Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : lo;
    if (!o || typeof o !== 'object') return null;
    if (o.k === 'u' || o.k === 'x') return { k: o.k };
    if (o.k === 'f') return { k: 'f', c: num(o.c, 0, 43), p: [num(o.p?.[0], 0, W), num(o.p?.[1], 0, H)] };
    if ((o.k === 'a' || o.k === 'b') && Array.isArray(o.p) && o.p.length >= 2 && o.p.length <= 400 && o.p.length % 2 === 0) {
      const p = o.p.map((v, i) => num(v, -100, (i % 2 ? H : W) + 100));
      return o.k === 'a' ? { k: 'a', p } : { k: 'b', c: num(o.c, 0, 43), w: num(o.w, 4, 140), p };
    }
    return null;
  }

  // A whole drawing handed in at once. Points that add nothing are left out, so it travels quickly.
  function cleanSheet(log, twist) {
    if (!Array.isArray(log)) return [];
    let list = DJ.compile(log.slice(0, 3000).map(cleanOp).filter(Boolean)); list = list.slice(list.map(o => o.k).lastIndexOf('x') + 1);
    if (twist === 'line') list = list.filter(o => o.k === 'b').slice(0, 1);
    const turn = twist === 'flip', out = []; let points = 0;
    for (const o of list) {
      const p = o.p.slice(0, 2);
      for (let i = 2; i < o.p.length; i += 2) if (i === o.p.length - 2 || Math.hypot(o.p[i] - p.at(-2), o.p[i + 1] - p.at(-1)) >= 9) p.push(o.p[i], o.p[i + 1]);
      if ((points += p.length / 2) > 2500) break;
      out.push({ ...o, p: turn ? p.map((v, i) => (i % 2 ? H : W) - v) : p, ...(twist === 'fat' && o.k === 'b' ? { w: 90 } : {}) });
    }
    return out;
  }

  class Game {
    // send(playerId, message) delivers to one player.
    constructor({ send, now = Date.now, rnd = Math.random, max = 12 }) {
      Object.assign(this, { send, now, rnd, max });
      this.players = []; this.cfg = { ...DJ.DEFAULTS }; this.host = null;
      this.phase = 'lobby'; this.end = 0; this.span = 0; this.v = 1;
      this.round = 0; this.queue = []; this.nextId = 1; this.used = new Set(); // words already played
      this.did = 0; this.log = []; this.points = 0; this.gallery = []; this.prank = null; this.cool = 0;
      this.turn = null; this.word = null; this.dirty = false;
    }

    // ---- people ----
    get(id) { return this.players.find(p => p.id === id); }
    active() { return this.players.filter(p => p.on); }
    add({ name, av, bot = false, tok = null }) {
      if (this.public && !bot && this.players.length >= this.max) { const spare = this.players.find(p => p.bot && p.id !== this.turn); if (spare) this.players = this.players.filter(p => p !== spare); }
      if (this.players.length >= this.max) this.players = this.players.filter(p => p.on);
      if (this.players.length >= this.max) return null;
      const taken = new Set(this.players.map(p => p.slot));
      let slot = 0; while (taken.has(slot)) slot++;
      const p = {
        id: 'p' + this.nextId++, name: this.cleanName(name), av: (Array.isArray(av) ? av : []).slice(0, 7).map(n => (n | 0) & 31),
        slot, bot, tok, score: 0, ink: 3, on: true, offAt: 0, got: false, delta: 0, pranked: 0, fastest: Infinity,
      };
      this.players.push(p);
      if (!this.host && !bot) this.host = p.id;
      // In a public room nobody who has just arrived should wait a whole round for a turn.
      if (this.public && !bot && this.turns && !['lobby', 'over'].includes(this.phase)) { this.queue.push(p.id); this.turns++; }
      this.say(null, { k: 'sys', text: `${p.name} joined${this.public ? bot ? ' (computer)' : ', a real person' : ''}` });
      this.change();
      return p;
    }
    cleanName(name) {
      let base = String(name || '').replace(/[\p{C}]/gu, '').trim().slice(0, 14) || 'Someone';
      if (this.public && DJ.clean(base) !== base) base = 'Mystery Mango';
      let n = base, i = 2;
      while (this.players.some(p => p.name === n)) n = `${base} ${i++}`;
      return n;
    }
    leave(id) {
      const p = this.get(id); if (!p || !p.on) return;
      p.on = false; p.offAt = this.now();
      this.say(null, { k: 'sys', text: `${p.name} left` });
      if (this.phase === 'lobby') this.players = this.players.filter(q => q !== p);
      this.settle(); this.change();
    }
    back(id) { const p = this.get(id); if (p) { p.on = true; this.say(null, { k: 'sys', text: `${p.name} is back` }); this.change(); } return p; }

    // ---- telling people things ----
    say(to, m) { for (const p of this.players) if (p.on && !p.bot && (!to || to(p))) this.send(p.id, { t: 'chat', ...m }); }
    all(m, except) { for (const p of this.players) if (p.on && !p.bot && p.id !== except) this.send(p.id, m); }
    change() { this.v++; this.dirty = true; }
    flush() {
      if (!this.dirty) return; this.dirty = false;
      for (const p of this.players) if (p.on && !p.bot) this.send(p.id, { t: 'v', s: this.view(p.id) });
    }

    // What one player is allowed to know right now.
    view(id) {
      const me = this.get(id), ph = this.phase, open = ph === 'reveal' || ph === 'over', fk = this.fake;
      const mine = this.turn === id;
      const s = {
        v: this.v, ph, me: id, host: this.host, cfg: this.cfg,
        left: Math.max(0, this.end - this.now()), span: this.span, round: this.round, queue: this.queue, turns: this.turns, turnNo: this.turns - this.queue.length,
        did: this.did, n: this.log.length, turn: this.turn,
        players: this.players.map(p => ({
          id: p.id, name: p.name, av: p.av, slot: p.slot, bot: p.bot, on: p.on, score: p.score, ink: p.ink, got: p.got, delta: p.delta,
          voted: !!fk?.votes[p.id] || this.duel?.votes[p.id] != null, in: !!this.duel?.sheets[p.id],
        })),
      };
      if (ph === 'choose' && mine) { s.choices = this.choices.map(w => w.word); s.levels = this.choices.map(w => w.lv); }
      if (ph === 'draw') {
        s.lv = this.word.lv; if (this.cfg.hide && !mine && !me?.got) s.hid = true; else s.mask = this.mask;
        s.react = this.cheers[id] || null;
        if (mine || me?.got) s.word = this.word.word;
        if (this.prank) s.prank = { k: this.prank.k, by: this.prank.by, left: Math.max(0, this.prank.end - this.now()) };
        s.cool = Math.max(0, this.cool - this.now());
      }
      if (fk && ph !== 'over') {
        s.fk = { cat: fk.cat, step: fk.step, steps: fk.steps.length, inIt: fk.order.includes(id), order: fk.order };
        if (!open && ph !== 'steal') { if (fk.order.includes(id)) s.fk.faker = fk.id === id; if (fk.order.includes(id) && fk.id !== id) s.word = this.word.word; }
        if (ph === 'steal') { s.fk.who = fk.id; if (fk.id === id) s.choices = fk.options; else s.word = this.word.word; }
        if (ph === 'vote') s.fk.my = fk.votes[id] || null;
      }
      const du = this.duel;
      if (du && ph !== 'over') {
        s.word = this.word.word; s.du = { tw: du.tw, n: du.order.length, mine: du.order.indexOf(id), my: du.votes[id] ?? null };
        if (ph === 'reveal') Object.assign(s.du, { who: du.order, votes: du.order.map((_, i) => this.fans(i)) });
      }
      if (ph === 'reveal') {
        s.word = this.word.word;
        s.rev = { why: this.why, react: this.last?.react[id] || null };
        if (fk) Object.assign(s.rev, { faker: fk.id, votes: fk.votes, caught: fk.caught, stole: fk.stole });
      }
      if (ph === 'over') { s.gal = this.gallery.map(({ log, react, ...g }) => ({ ...g, love: this.count(react, 'love'), lol: this.count(react, 'lol') })); s.awards = this.awards; }
      return s;
    }
    count(react, k) { return Object.values(react).filter(v => v === k).length; }

    // Another player takes over a room whose host vanished. Scores and turn order survive, and so do the points from a right guess in the turn that was cut short.
    adopt(view, myId, tok) {
      this.players = view.players.map(p => ({ ...p, score: p.score + (view.ph === 'draw' ? p.delta : 0), tok: null, on: p.bot || p.id === myId, offAt: this.now(), got: false, delta: 0, pranked: 0, fastest: Infinity }));
      this.get(myId).tok = tok;
      this.nextId = 1 + Math.max(0, ...view.players.map(p => +p.id.slice(1)));
      this.cfg = cleanCfg({ ...DJ.DEFAULTS, ...view.cfg }); this.host = myId; this.round = view.round; this.queue = view.queue || []; this.turns = view.turns;
      this.did = view.did + 1; this.v = view.v + 1;
      if (view.ph === 'lobby' || view.ph === 'over') this.phase = 'lobby';
      else { this.phase = 'pause'; this.time(6000); }   // give the others a moment to reconnect
      this.change();
    }

    // ---- public rooms ----
    // Nobody is in charge of a room of strangers. It starts by itself, and computer players make up
    // the numbers to three, so there is always a game to walk into.
    balance() {
      const want = Math.max(0, 3 - this.active().filter(p => !p.bot).length), bots = this.players.filter(p => p.bot);
      if (bots.length < want) this.say(null, { k: 'sys', text: 'Not enough people are here yet, so computers are joining to play with you.' });
      for (let i = bots.length; i < want; i++) DJ.addBot(this);
      for (const b of bots.slice(want)) if (b.id !== this.turn || ['lobby', 'over'].includes(this.phase)) this.remove(b);
    }
    mindRoom() {
      const t = this.now();
      if (this.phase === 'lobby' || this.phase === 'over') {
        // Whoever comes in alone sees the computers join, and has time to read why.
        this.autoAt ||= t + (this.phase === 'over' ? 12000 : 9000);
        if (this.phase === 'lobby' && t >= this.autoAt - 6000) this.balance();
        if (t >= this.autoAt) { this.autoAt = 0; this.balance(); this.start(); }
      } else this.autoAt = 0;
      // An artist who has walked away from the screen should not cost everyone a minute.
      if (this.phase === 'draw' && !this.fake && !this.log.length && this.span - (this.end - t) > 25000) this.endDraw('idle');
    }

    // ---- the flow of a game ----
    time(ms) { this.span = ms; this.end = this.now() + ms; }
    start() {
      this.players = this.players.filter(p => p.on);
      if (this.players.length < 2) return;
      for (const p of this.players) Object.assign(p, { score: 0, ink: 3, delta: 0, got: false, pranked: 0, fastest: Infinity });
      this.round = 0; this.queue = []; this.gallery = []; this.awards = [];
      this.next();
    }
    // Every word this room may use.
    words() { return this.cfg.desi ? this.mixed ??= [...DJ.words, ...DJ.desi] : DJ.words; }
    deal(n, only, from = this.words()) {
      if (only) { const some = from.filter(only); if (some.length >= n) from = some; }
      let fresh = from.filter(w => !this.used.has(w.word));
      if (fresh.length < n) { for (const w of from) this.used.delete(w.word); fresh = [...from]; }
      const out = [];
      while (out.length < n && fresh.length) out.push(fresh.splice(Math.floor(this.rnd() * fresh.length), 1)[0]);
      return out;
    }
    // The words to choose from, three unless the host changed it. They get harder from the first round to the last.
    // `bot`: computer players get words they know how to draw.
    offer(bot) {
      const only = w => !bot || DJ.canDraw(w.word);
      const t = this.cfg.rounds > 1 ? (this.round - 1) / (this.cfg.rounds - 1) : 0.5, out = [];
      const n = this.cfg.pick, levels = t < 0.34 ? [1, 1, 2, 1, 2] : t < 0.67 ? [1, 2, 3, 2, 1] : [2, 2, 3, 1, 3];
      for (const lv of n === 2 ? [levels[0], levels[2]] : levels.slice(0, n)) {
        const desi = this.cfg.desi && !bot && this.rnd() < 0.5; // half of them, when the room asks for desi words
        out.push(this.deal(1, w => (bot ? w.lv <= lv && w.lv >= lv - 1 : w.lv === lv && (!this.cfg.desi || !!w.desi === desi)) && !out.includes(w) && only(w))[0]);
      }
      return out;
    }
    shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
    fresh() { this.did++; this.log = []; this.points = 0; this.prank = null; this.cool = 0; this.rush = false; this.last = null; this.cheers = {}; for (const p of this.players) { p.got = false; p.delta = 0; } }

    next() {
      this.fake = null; this.duel = null; this.turn = null; this.word = null;
      if (this.active().length < 2) { this.lobby('Everyone else left, so the game stopped.'); return; }
      for (;;) {
        if (!this.queue.length) {
          if (this.round >= this.cfg.rounds) return this.finish();
          if (this.public) this.balance();
          this.round++;
          this.queue = this.active().map(p => p.id);
          // Alone with computer players, you see one of them draw before it is your turn.
          const people = this.active().filter(p => !p.bot), bot = this.active().find(p => p.bot);
          if (people.length === 1 && bot) this.queue = [bot.id, people[0].id, ...this.queue.filter(id => id !== bot.id && id !== people[0].id)];
          // One person against the computer gets one of the two extra turns in each round, so a game stays short.
          const mix = people.length === 1 && bot && this.cfg.duel && this.cfg.faker && this.cfg.rounds > 1, odd = this.round % 2 === 1;
          // The draw-off comes at a different moment each round, but never first.
          if (this.cfg.duel && (!mix || odd)) this.queue.splice(2 + Math.floor(this.rnd() * (this.queue.length - 1)), 0, 'duel');
          if (this.cfg.faker && (!mix || !odd)) this.queue.push('faker');
          this.turns = this.queue.length; // so everyone can see how far the round has got
        }
        const id = this.queue.shift();
        if (id === 'faker') { if (this.active().length >= 3) return this.startFaker(); continue; }
        if (id === 'duel') { if (this.active().length >= 3) return this.startDuel(); continue; }
        const p = this.get(id);
        if (!p?.on) { if (this.active().length < 2) return this.lobby(); continue; }
        this.fresh(); this.turn = id; this.phase = 'choose';
        this.choices = this.offer(p.bot);
        this.time(p.bot ? 1200 : T.choose);
        return this.change();
      }
    }
    lobby(text) { this.phase = 'lobby'; this.fake = null; this.duel = null; this.turn = null; this.players = this.players.filter(p => p.on); if (text) this.say(null, { k: 'sys', text }); this.change(); }

    pick(i) {
      this.word = this.choices[i] || this.choices[0]; this.used.add(this.word.word);
      this.onword?.(this.used);
      this.phase = 'draw'; this.time(this.cfg.secs * 1000);
      this.mask = this.word.word.replace(/[\p{L}\p{N}]/gu, '_');
      // Letters appear one by one, from a third of the way in until just before the end.
      const letters = this.mask.split('_').length - 1, share = LETTERS[this.cfg.hints], n = letters < 3 || !share || this.cfg.hide ? 0 : Math.min(share > 0.5 ? 12 : 6, Math.max(1, Math.floor(letters * share)));
      this.hints = Array.from({ length: n }, (_, i) => n === 1 ? 0.4 : 0.65 - 0.55 * i / (n - 1));
      const artist = this.get(this.turn); if (artist) this.say(null, { k: 'turn', text: `${artist.name} is drawing now` });
      this.change();
    }
    hint() {
      const w = this.word.word, hidden = [...this.mask].map((c, i) => c === '_' ? i : -1).filter(i => i >= 0);
      const i = hidden[Math.floor(this.rnd() * hidden.length)];
      this.mask = this.mask.slice(0, i) + w[i] + this.mask.slice(i + 1); this.change();
    }
    guess(p, text) {
      text = String(text || '').replace(/[\p{C}]/gu, '').trim().slice(0, 80); if (!text) return;
      const line = { k: 'say', by: p.id, text: this.public ? DJ.clean(text) : text };
      if (!p.bot) this.onchat?.(text, p);
      if (this.phase !== 'draw') {
        // Artists must not write the secret word in chat during a faker round.
        if (this.fake && this.fake.id !== p.id && this.phase !== 'reveal' && this.word && plain(text).includes(plain(this.word.word)))
          return this.say(q => q === p, { k: 'sys', text: 'Don’t give the word away!' });
        return this.say(null, line);
      }
      const knows = q => q.got || q.id === this.turn;
      if (knows(p)) return this.say(knows, { ...line, k: 'secret' });
      const b = plain(this.word.word), bare = plain(DJ.bare(text)), a = plain(text) === b ? b : bare;
      if (a !== b) {
        // The word inside a sentence would hand it to everyone, so only the sender sees that line.
        if ((' ' + String(text).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ') + ' ').includes(' ' + this.word.word.toLowerCase() + ' '))
          return this.say(q => q === p, { k: 'close', text: 'You’ve said it! Type just the word.' });
        this.say(null, line); this.onheard?.(text, p);
        if (DJ.SAME?.[this.word.word]?.split(',').some(w => plain(w) === a)) this.say(q => q === p, { k: 'close', text: `Right idea! The word is another name for “${DJ.bare(text)}”.` });
        else if (b.length > 3 && a.length > 2 && distance(a, b) === 1) this.say(q => q === p, { k: 'close', text: `“${text}” is so close!` });
        return;
      }
      const left = Math.max(0, this.end - this.now()) / this.span;
      p.got = true; p.ink = Math.min(9, p.ink + 2);
      p.fastest = Math.min(p.fastest, this.span - (this.end - this.now()));
      p.delta = DJ.worth(left, this.word.lv);
      this.say(null, { k: 'ok', by: p.id, text: 'got it!' });
      if (this.active().every(q => q.got || q.id === this.turn)) this.endDraw('all');
      else this.hurry();
      this.change();
    }
    // Once only computer players are left guessing a computer's drawing, nobody has to sit and wait for them.
    hurry() {
      if (this.rush || !this.get(this.turn)?.bot || this.active().some(p => !p.bot && !p.got) || this.end - this.now() <= RUSH) return;
      this.rush = true; this.end = this.now() + RUSH;
      this.say(null, { k: 'sys', text: 'Only computer players are still guessing, so the clock jumps ahead.' });
    }
    pull(p, k) {
      const kind = Object.hasOwn(DJ.PRANKS, k) && DJ.PRANKS[k];
      if (!kind || !this.cfg.pranks || this.phase !== 'draw' || p.id === this.turn || this.prank || this.now() < this.cool || p.ink < kind.cost) return;
      p.ink -= kind.cost; p.pranked++; this.pranksHere = (this.pranksHere || 0) + 1;
      this.prank = { k, by: p.id, end: this.now() + kind.ms };
      this.say(null, { k: 'prank', by: p.id, text: kind.did });
      this.change();
    }
    endDraw(why) {
      const got = this.players.filter(p => p.got), artist = this.get(this.turn);
      if (artist && got.length) {
        const others = Math.max(1, this.active().filter(p => p !== artist).length);
        artist.delta = Math.round(got.reduce((s, p) => s + p.delta, 0) / others * 0.8) + 15 * (this.pranksHere || 0);
      }
      this.reveal(why, artist?.name, got.length);
    }
    reveal(why, by, got) {
      for (const p of this.players) { p.score += p.delta; if (!this.fake) p.ink = Math.min(9, p.ink + 1); }
      this.pranksHere = 0; this.prank = null; this.why = why; this.phase = 'reveal'; this.time(this.fake || this.duel ? T.show : T.reveal);
      this.last = { did: this.did, word: this.word.word, by, byId: this.turn, fake: !!this.fake, got, log: this.log, react: this.cheers };
      if (!this.duel) this.say(null, { k: 'word', text: `The word was “${this.word.word}”` });
      if (this.log.length) this.gallery.push(this.get(this.turn)?.bot && !this.fake ? { ...this.last, react: this.last.react, log: DJ.whole(this.log) } : this.last);
      this.change();
    }

    // ---- faker round: one shared drawing, one player who only knows the category ----
    startFaker() {
      this.fresh();
      const bots = this.active().some(p => p.bot);
      this.word = this.deal(1, w => w.lv < 3 && (!bots || DJ.canDraw(w.word)))[0]; this.used.add(this.word.word); this.onword?.(this.used);
      const order = this.shuffle(this.active().map(p => p.id));
      const steps = order.length > 5 ? order : [...order, ...order];
      this.fake = { id: order[Math.floor(this.rnd() * order.length)], order, steps, step: 0, votes: {}, cat: this.word.cat, caught: false, stole: false };
      this.phase = 'brief'; this.time(T.brief); this.change();
    }
    stroke() {
      const f = this.fake;
      while (f.step < f.steps.length && !this.get(f.steps[f.step])?.on) f.step++;
      if (f.step >= f.steps.length) { this.turn = null; this.phase = 'vote'; this.time(T.vote); }
      else { this.turn = f.steps[f.step]; this.phase = 'stroke'; this.time(T.stroke); }
      this.change();
    }
    tally() {
      const f = this.fake, n = {};
      for (const v of Object.values(f.votes)) n[v] = (n[v] || 0) + 1;
      const top = Math.max(0, ...Object.values(n));
      f.caught = top > 0 && n[f.id] === top && Object.values(n).filter(x => x === top).length === 1;
      if (!f.caught || !this.get(f.id)?.on) return this.endFaker();
      const same = this.words().filter(w => w.cat === f.cat && w.word !== this.word.word);
      f.options = this.shuffle([this.word.word, ...this.shuffle(same).slice(0, 5).map(w => w.word)]);
      this.phase = 'steal'; this.time(T.steal); this.change();
    }
    endFaker() {
      const f = this.fake;
      for (const id of f.order) {
        const p = this.get(id); if (!p) continue;
        if (id === f.id) p.delta = !f.caught ? 200 : f.stole ? 120 : 0;
        else p.delta = (f.votes[id] === f.id ? 80 : 0) + (f.caught && !f.stole ? 50 : 0);
      }
      this.reveal(!f.caught ? 'escaped' : f.stole ? 'stole' : 'caught', null, 0);
    }

    // ---- the draw-off: the same word for everyone, drawn at the same time. Then all choose a favourite ----
    startDuel() {
      this.fresh();
      const bots = this.active().some(p => p.bot), kinds = Object.keys(DJ.TWISTS).filter(k => k !== this.lastTwist);
      this.word = this.deal(1, w => w.lv < 3 && (!bots || DJ.canDraw(w.word)))[0]; this.used.add(this.word.word); this.onword?.(this.used);
      this.lastTwist = kinds[Math.floor(this.rnd() * kinds.length)];
      this.duel = { tw: this.lastTwist, sheets: {}, order: [], votes: {} };
      this.phase = 'ready'; this.time(T.ready); this.change();
    }
    hand(p, log) {
      const d = this.duel; if (!d || !['duel', 'gather'].includes(this.phase) || d.sheets[p.id]) return;
      d.sheets[p.id] = cleanSheet(log, d.tw); this.change(); this.settle();
    }
    hang() { // the drawings go up on the wall, in no particular order and with no names
      const d = this.duel; d.order = this.shuffle(Object.keys(d.sheets).filter(id => d.sheets[id].some(o => o.k === 'b' && o.p.length > 2)));
      if (d.order.length < 2) { this.say(null, { k: 'sys', text: 'Too few drawings to choose from, so on we go.' }); return this.next(); }
      this.phase = 'judge'; this.time(T.judge); this.change();
    }
    fans(i) { return Object.values(this.duel.votes).filter(v => v === i).length; }
    endDuel() {
      const d = this.duel, votes = d.order.map((_, i) => this.fans(i)), top = Math.max(...votes), at = votes.indexOf(top);
      for (const id of Object.keys(d.votes)) { const p = this.get(id); if (p) p.delta += 20; }
      d.order.forEach((id, i) => { const p = this.get(id); if (p) p.delta += votes[i] * 60 + (top && votes[i] === top ? 60 : 0); });
      this.log = d.sheets[d.order[at]]; this.turn = null;
      this.cheers = Object.fromEntries(Object.entries(d.votes).filter(([, v]) => v === at).map(([id]) => [id, 'love']));
      this.reveal('duel', this.get(d.order[at])?.name, 0); this.last.byId = d.order[at];
      for (const p of this.active()) if (!p.bot) this.ops(p.id, 0);
    }

    finish() {
      this.phase = 'over'; this.end = 0; this.span = 0;
      const best = (list, val) => list.reduce((a, b) => val(b) > (a ? val(a) : 0) ? b : a, null), out = [];
      const love = best(this.gallery, g => this.count(g.react, 'love')), lol = best(this.gallery, g => this.count(g.react, 'lol'));
      if (love) out.push({ name: 'Masterpiece', who: love.by || 'Everyone', what: love.word });
      if (lol && lol !== love) out.push({ name: 'Beautiful disaster', who: lol.by || 'Everyone', what: lol.word });
      const quick = this.players.filter(p => p.fastest < Infinity).sort((a, b) => a.fastest - b.fastest)[0];
      if (quick) out.push({ name: 'Quickest eye', who: quick.name, what: `${(quick.fastest / 1000).toFixed(1)} seconds` });
      const menace = best(this.players, p => p.pranked);
      if (menace) out.push({ name: 'Total menace', who: menace.name, what: `${menace.pranked} prank${menace.pranked > 1 ? 's' : ''}` });
      this.awards = out; this.change();
    }

    // Moves the game along when somebody leaves or everyone has acted.
    settle() {
      if (this.public && this.phase !== 'lobby' && this.active().length < 2) this.balance(); // the computer steps in, so the game carries on
      const on = this.active();
      if (this.phase === 'lobby' || this.phase === 'over' || this.phase === 'pause') return;
      if (on.length < 2) return this.lobby('Everyone else left, so the game stopped.');
      if (this.phase === 'draw' && on.filter(p => p.id !== this.turn).every(p => p.got)) this.endDraw('all');
      if (['duel', 'gather'].includes(this.phase) && on.every(p => this.duel.sheets[p.id])) this.hang();
      if (this.phase === 'judge' && on.every(p => this.duel.votes[p.id] != null)) this.endDuel();
      if (this.phase === 'vote' && this.fake.order.every(id => !this.get(id)?.on || this.fake.votes[id])) this.tally();
    }
    tick() {
      if (this.public) this.mindRoom();
      const t = this.now();
      if (this.prank && t >= this.prank.end) { this.prank = null; this.cool = t + DJ.REST; this.change(); }
      if (this.turn && ['choose', 'draw', 'stroke'].includes(this.phase)) {
        const p = this.get(this.turn);
        if (!p || (!p.on && t - p.offAt > 6000)) {
          if (this.phase === 'choose') this.next();
          else if (this.phase === 'draw') this.endDraw('left');
          else { this.fake.step++; this.stroke(); }
        }
      }
      if (this.phase === 'draw' && this.hints.length && this.end - t < this.span * this.hints[0]) { this.hints.shift(); this.hint(); }
      if (this.end && t >= this.end) switch (this.phase) {
        case 'choose': this.pick(Math.floor(this.rnd() * this.choices.length)); break;
        case 'draw': this.endDraw('time'); break;
        case 'brief': this.stroke(); break;
        case 'ready': this.phase = 'duel'; this.time(DJ.TWISTS[this.duel.tw].secs * 1000); this.change(); break;
        case 'duel': this.phase = 'gather'; this.time(T.gather); this.change(); break; // the last sheets are still on their way
        case 'gather': this.hang(); break;
        case 'judge': this.endDuel(); break;
        case 'stroke': this.fake.step++; this.stroke(); break;
        case 'vote': this.tally(); break;
        case 'steal': this.endFaker(); break;
        case 'reveal': case 'pause': this.next(); break;
      }
      this.flush();
    }

    // ---- messages from players ----
    handle(id, m) {
      const p = this.get(id); if (!p || !m) return;
      const boss = id === this.host && !this.public;
      if (this.public && m.t === 'say') { // strangers cannot flood the chat
        const t = this.now(); p.said = (p.said || []).filter(x => t - x < 8000); if (p.said.length >= 6) return; p.said.push(t);
      }
      switch (m.t) {
        case 'op': this.op(p, m); break;
        case 'done': if (this.phase === 'stroke' && this.turn === id && m.d === this.did && this.points > 2 && m.s === this.fake.step) { this.fake.step++; this.stroke(); } break;
        case 'say': this.guess(p, m.text); break;
        case 'pick': if (this.phase === 'choose' && this.turn === id) this.pick(m.i | 0); break;
        case 'prank': this.pull(p, m.k); break;
        case 'vote': {
          const f = this.fake;
          if (this.phase === 'vote' && f.order.includes(id) && f.order.includes(m.who) && m.who !== id) { f.votes[id] = m.who; this.change(); this.settle(); }
          break;
        }
        case 'sheet': this.hand(p, m.log); break;
        case 'fav': {
          const d = this.duel; if (this.phase === 'judge' && Number.isInteger(m.i) && d.order[m.i] && d.order[m.i] !== id) { d.votes[id] = m.i; this.change(); this.settle(); }
          break;
        }
        case 'wall': if (this.duel?.order.length && m.d === this.did) this.send(id, { t: 'wall', d: this.did, list: this.duel.order.map(q => this.duel.sheets[q]) }); break;
        case 'steal': if (this.phase === 'steal' && this.fake.id === id) { this.fake.stole = m.word === this.word.word; this.endFaker(); } break;
        case 'react': // what people think of a drawing, while it is being made or after. The awards count these.
          if (!['love', 'lol'].includes(m.k) || id === this.turn && this.phase === 'draw' || !(this.phase === 'draw' && !this.fake || this.phase === 'reveal' && this.last)) break;
          if (this.cheers[id] === m.k && this.now() - (p.cheered || 0) < 1500) break;
          p.cheered = this.now(); this.cheers[id] = m.k; this.all({ t: 'cheer', k: m.k, by: id }); this.change(); break;
        case 'ping': // catches up anyone who missed a message
          if (m.v !== this.v && !this.dirty) this.send(id, { t: 'v', s: this.view(id) });
          if (this.turn === id && m.d === this.did && m.n > this.log.length && ['draw', 'stroke'].includes(this.phase)) this.send(id, { t: 'need', d: this.did, n: this.log.length });
          else if (['duel', 'gather'].includes(this.phase) && m.d === this.did) { /* everyone has a drawing of their own */ }
          else if (m.d !== this.did ? this.log.length : m.n !== this.log.length) this.ops(id, m.d === this.did && m.n < this.log.length ? m.n : 0);
          this.send(id, { t: 'pong' });
          break;
        case 'gal': { const g = this.gallery.find(g => g.did === m.d); if (g && this.phase === 'over') this.send(id, { t: 'gal', d: g.did, log: g.log }); break; }
        case 'cfg':
          if (boss && this.phase === 'lobby' && m.c) {
            this.cfg = cleanCfg(m.c);
            this.change();
          }
          break;
        case 'start': if (boss && ['lobby', 'over'].includes(this.phase)) this.start(); break;
        case 'lobby': if (boss && this.phase === 'over') this.lobby(); break;
        case 'bot': if (boss && this.phase === 'lobby') DJ.addBot(this); break;
        case 'kick': { const q = this.get(m.who); if (q && q.id !== id && (this.public || q.id !== this.host)) { if (boss) this.remove(q); else if (!q.bot) this.against(p, q); } break; }
      }
      this.flush();
    }
    remove(q) { this.onkick?.(q); if (q.id === this.host) return; this.leave(q.id); this.players = this.players.filter(r => r !== q); this.change(); }
    // Anyone may ask for someone to go. It takes half of the other people, and never fewer than two.
    against(p, q) {
      const people = this.active().filter(r => !r.bot && r !== q); q.out ??= new Set(); if (q.out.has(p.id)) return; q.out.add(p.id);
      const votes = people.filter(r => q.out.has(r.id)).length, need = Math.max(2, Math.ceil(people.length / 2));
      this.say(null, { k: 'sys', text: `${p.name} wants ${q.name} to go (${votes} of ${need} votes)` });
      if (votes >= need) this.remove(q);
    }
    ops(id, from) { this.send(id, { t: 'ops', d: this.did, n: from, log: this.log.slice(from) }); }
    op(p, m) {
      if (p.id !== this.turn || m.d !== this.did || !['draw', 'stroke'].includes(this.phase)) return;
      if (m.n > this.log.length) return this.send(p.id, { t: 'need', d: this.did, n: this.log.length });
      if (m.n < this.log.length) return;
      const o = cleanOp(m.o); if (!o) return;
      if (o.p) this.points += o.p.length / 2;
      if (this.points > MAX_POINTS) return;
      if (this.phase === 'stroke') { if (o.k === 'b') o.c = 20 + p.slot; else if (o.k !== 'a') return; }
      this.log.push(o);
      this.all({ t: 'op', d: this.did, n: this.log.length - 1, o }, p.id);
    }
  }
  Object.assign(DJ, { Game, W, H, distance, plain, cleanOp });
}
if (typeof module !== 'undefined') module.exports = DJ;
