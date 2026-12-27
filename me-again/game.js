// The rules, run in the host's browser: who is in, rounds, points, and keeping the recordings.
var MA = globalThis.MA || (globalThis.MA = {});
{
  const { random, floor, min, max } = Math;
  const MAX = () => MA.config?.maxPlayers || 6, KINDS = 8, BACK = 95; // BACK: how long time takes to run backwards
  const NAMES = ['Echo', 'Ditto', 'Encore', 'Repeat', 'Twice', 'Mirror', 'Rerun', 'Again'];
  const clean = s => String(s ?? '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 12) || '';
  const pick = (list, rnd = random) => list[floor(rnd() * list.length)];

  class Game {
    // send(id, message) reaches one player. The host sends pack(world) to everyone itself.
    constructor(send) {
      this.send = send; this.w = MA.newWorld(); this.players = []; this.tapes = { mid: 0, list: [] }; this.minds = {};
      this.cfg = { rounds: 6 }; this.host = 0; this.round = 0; this.v = 1; this.last = 0; this.dirty = true; this.gains = {}; this.hooks = null;
      this.random = random;
    }
    get(id) { return this.players.find(p => p.id === id); }
    person(id) { return this.w.people.find(p => p.id === id); }

    // ---- people ----
    add({ name, k, tok, bot }) {
      if (this.players.length >= MAX()) { const b = this.players.findLast(p => p.bot); if (bot || !b) return null; this.drop(b.id); }
      const used = this.players.map(p => p.k), spare = [...Array(KINDS).keys()].filter(i => !used.includes(i));
      const same = !bot && this.players.find(p => p.k === k && p.bot); if (same && spare.length) { this.paint(same, spare[0]); spare[0] = k; } // people get the umbrella they picked
      k = spare.includes(k) ? k : pick(spare);
      const p = { id: ++this.last, name: bot ? NAMES.find(n => !this.players.some(q => q.name === n)) : clean(name) || MA.UMBRELLAS?.[k].name || 'Player', k, tok, bot: !!bot, on: true, pts: 0, hits: 0, saves: 0 };
      this.players.push(p); this.host ||= p.id; if (MA.free(this.w)) this.enter(p); this.dirty = true; return p;
    }
    // Someone who arrives in the middle of a round starts with the next one.
    enter(p) { if (this.person(p.id)) return; const q = MA.newPerson(p.id, p.k); Object.assign(q, this.spot(p.id)); this.w.people.push(q); this.minds[p.id] = {}; }
    spot(id) { const { x, y } = MA.startSpot(this.w, id, this.random, this.w.people); return { x, y, a: Math.atan2(-y, -x) }; }
    leave(id) { const p = this.get(id); if (!p) return; p.on = false; p.gone = this.w.t; this.w.people = this.w.people.filter(q => q.id !== id); this.dirty = true; }
    back(id) { const p = this.get(id); if (p && !p.on) { p.on = true; if (MA.free(this.w)) this.enter(p); this.dirty = true; } }
    drop(id) { this.leave(id); this.players = this.players.filter(p => p.id !== id); }
    // A new host carries on from what it last saw: scores and past selves survive, the round starts again.
    adopt(view, world, tapes, me, tok) {
      this.players = view.players.map(p => ({ ...p, tok: null, on: p.bot || p.id === me, gone: 0 })); this.get(me).tok = tok;
      this.last = max(...view.players.map(p => p.id)); this.cfg = view.cfg; this.host = me; this.v = view.v + 1;
      const w = this.w; w.t = (world?.t || 1) + 60; w.n = (world?.ev.at(-1)?.[0] || 0) + 1; w.mid = tapes?.mid || 0;
      for (const p of this.players) p.gone = w.t;
      const going = !['lobby', 'over'].includes(view.ph) || view.soon;
      if (going && world && tapes) {
        const counted = tapes.list.reduce((m, t) => max(m, t.r), 0); // the last round everybody has recordings of
        MA.setMap(w, world.map, world.f); this.tapes = { mid: tapes.mid, list: [...tapes.list] }; w.past = this.tapes.list.map(tape => ({ tape, out: tape.died }));
        this.round = counted; this.resume = w.t + 240;
      }
      for (const p of this.players) if (p.on) this.enter(p);
    }

    // ---- rounds ----
    start() {
      for (const p of this.players) p.pts = p.hits = p.saves = 0;
      this.players = this.players.filter(p => p.on); this.round = 0; this.w.mid = this.w.t; this.w.past = []; this.tapes = { mid: this.w.mid, list: [] };
      const maps = Object.keys(MA.MAPS).filter(m => m !== this.w.map), n = this.players.length; MA.setMap(this.w, pick(maps), n < 3 ? 1 : n < 5 ? 1.12 : 1.24);
      this.next();
    }
    next() {
      const w = this.w; this.resume = 0; this.players = this.players.filter(p => p.on); this.round++; this.gains = {};
      Object.assign(w, { ph: 'ready', round: this.round, end: w.t + (this.round === 1 ? 170 : 125), age: 0, shots: [], people: [] });
      for (const g of w.past) { g.tape.died = g.out; g.out = 0; }
      for (const p of [...this.players].sort(() => random() - .5)) { this.enter(p); const q = this.person(p.id); q.tape = MA.newTape(q, this.round); }
      this.dirty = true;
    }
    lobby() { const w = this.w; Object.assign(w, { ph: 'lobby', past: [], shots: [], round: 0 }); this.round = 0; this.refill(); }
    refill() { this.w.people = []; for (const p of this.players) if (p.on) this.enter(p); this.dirty = true; }

    tick() {
      const w = this.w, was = w.ph, from = w.n;
      for (const p of this.players) if (p.bot && p.on) { const q = this.person(p.id); if (q) MA.think(w, q, this.minds[p.id] ||= {}, this.players.filter(p => !p.bot).length === 1 ? [-.2, .1, .3][this.round - 1] ?? .45 : this.round < 2 ? .25 : .45); } // gentle at first when you are learning alone
      MA.step(w, true, this.hooks);
      for (const [n, kind, id, , by] of w.ev) if (n >= from && kind === 'out' && by !== id) { const p = this.get(by); if (p) p.hits++; }
      if (w.ph !== was) this.dirty = true;
      if (was === 'play' && w.ph === 'done') this.count();
      if (this.resume && w.t > this.resume) this.players.filter(p => p.on).length > 1 ? this.next() : this.lobby();
      else if (w.ph === 'done' && w.t >= w.end) { Object.assign(w, { ph: 'back', end: w.t + BACK, shots: [] }); this.dirty = true; }
      else if (w.ph === 'back' && w.t >= w.end) {
        if (this.players.filter(p => p.on).length < 2) this.lobby();
        else if (this.round < this.cfg.rounds) this.next();
        else { Object.assign(w, { ph: 'over', past: [], shots: [] }); this.refill(); }
      }
      if (this.players.some(p => !p.on && w.t - p.gone > 7200)) { this.players = this.players.filter(p => p.on || w.t - p.gone <= 7200); this.dirty = true; }
      if (this.dirty) this.flush();
    }
    // Time is up: every you still standing is a point. Then this round's people become recordings.
    count() {
      const w = this.w, fresh = []; this.gains = {};
      for (const g of w.past) {
        const p = this.get(g.tape.id); if (!p || g.out) continue;
        this.gains[p.id] = (this.gains[p.id] || 0) + 1; if (g.tape.died) p.saves++; // down last time, standing now
      }
      for (const q of w.people) if (q.tape) { if (!q.out) this.gains[q.id] = (this.gains[q.id] || 0) + 1; q.tape.died = q.out; fresh.push(q.tape); w.past.push({ tape: q.tape, out: q.out }); q.tape = null; }
      for (const p of this.players) p.pts += this.gains[p.id] || 0;
      const at = this.tapes.list.length; this.tapes.list.push(...fresh);
      this.tell({ t: 'tapes', mid: w.mid, at, list: fresh.map(MA.packTape) }); this.dirty = true;
    }
    allTapes() { return { t: 'tapes', mid: this.w.mid, at: 0, list: this.tapes.list.map(MA.packTape) }; }

    // ---- messages from players ----
    input(id, m) {
      const p = this.person(id); if (!p) return; const n = v => MA.clamp(Number(v) || 0, -100, 100) / 100;
      p.ix = n(m.x); p.iy = n(m.y); p.a = MA.clamp(Number(m.a) || 0, -7000, 7000) / 1000; p.fire = m.f ? 1 : 0; p.dash = m.d ? 1 : 0;
    }
    handle(id, m) {
      const w = this.w; if (m.t === 'i') return this.input(id, m);
      if (id !== this.host) return;
      const on = this.players.filter(p => p.on);
      if (m.t === 'start' && MA.free(w) && on.length > 1) this.start();
      if (m.t === 'lobby' && w.ph === 'over') this.lobby();
      if (m.t === 'rounds' && [4, 6, 8].includes(m.n) && MA.free(w)) { this.cfg.rounds = m.n; this.dirty = true; }
      if (m.t === 'bot' && MA.free(w)) this.add({ bot: true });
      if (m.t === 'kick' && m.id !== this.host) { const p = this.get(m.id); if (p) { this.onkick?.(p); this.drop(p.id); } }
    }
    paint(p, k) { p.k = k; const q = this.person(p.id); if (q) q.k = k; }
    view() {
      return { v: this.v, host: this.host, cfg: this.cfg, ph: this.w.ph, round: this.round, gains: this.gains, soon: !!this.resume, solo: this.solo || null,
        players: this.players.map(({ id, name, k, bot, on, pts, hits, saves }) => ({ id, name, k, bot, on, pts, hits, saves })) };
    }
    tell(m) { for (const p of this.players) if (p.on && !p.bot) this.send(p.id, m); }
    flush() { this.dirty = false; this.v++; this.tell({ t: 'v', s: this.view() }); }
  }

  // Playing alone: smash every lamp before ten seconds are up, while all your past selves shoot where they shot before.
  // The seed decides the street, the starts and the lamps, so everyone in the world gets the same ones on the same day.
  class Alone extends Game {
    constructor(send, seed) { super(send); this.seed = seed; this.solo = { won: 0, over: '', by: 0, lamps: 0 }; this.w.solo = 1; }
    start() {
      const w = this.w, me = this.players[0]; me.pts = me.hits = 0; this.round = 0; w.mid = w.t; w.past = []; this.tapes = { mid: w.mid, list: [] }; this.solo = { won: 0, over: '', by: 0, lamps: 0 };
      MA.setMap(w, pick(Object.keys(MA.MAPS), MA.seeded(this.seed)), 1); this.next();
    }
    next() {
      const w = this.w, me = this.players[0]; this.round++; const rnd = this.random = MA.seeded(this.seed * 31 + this.round * 977);
      Object.assign(w, { ph: 'ready', round: this.round, end: w.t + (this.round === 1 ? 170 : 100), age: 0, shots: [], people: [] });
      for (const g of w.past) g.out = 0;
      // The start must not depend on what you did before, or the street would differ from player to player.
      const past = w.past; w.past = []; this.enter(me); w.past = past; const q = this.person(me.id); q.tape = MA.newTape(q, this.round);
      w.lamps = []; const want = min(6, 3 + floor(this.round / 3));
      for (let i = 0; i < 500 && w.lamps.length < want; i++) {
        const x = Math.round((rnd() * 2 - 1) * 510), y = Math.round((rnd() * 2 - 1) * 290), gap = i < 300 ? 170 : 90;
        if (MA.open(w, x, y, 30) && Math.hypot(x - q.x, y - q.y) > gap && w.lamps.every(l => Math.hypot(x - l.x, y - l.y) > gap)) w.lamps.push({ x, y, on: 1 });
      }
      this.solo.lamps = want; this.dirty = true;
    }
    tick() {
      const w = this.w, was = w.ph; if (this.players[0]?.bot) { const q = this.person(this.players[0].id); if (q) MA.think(w, q, this.minds[1] ||= {}, .6); }
      MA.step(w, true, this.hooks);
      if (was === 'play') {
        const q = w.people[0], won = w.lamps.every(l => !l.on);
        if (q.out) this.finish('hit', w.ev.findLast(e => e[1] === 'out' && e[2] === q.id && e[3] === this.round)?.[5] || 0);
        else if (won) {
          this.solo.won = this.round; this.players[0].pts = this.round; const tape = q.tape; tape.len = w.age; q.tape = null;
          w.past.push({ tape, out: 0 }); this.tapes.list.push(tape); Object.assign(w, { ph: 'done', end: w.t + 55 });
        } else if (w.ph === 'done') this.finish('late');
      } else if (w.ph === 'done' && w.t >= w.end) { if (this.solo.over) { Object.assign(w, { ph: 'over', shots: [] }); w.people[0].tape = null; } else Object.assign(w, { ph: 'back', end: w.t + 70, shots: [] }); }
      else if (w.ph === 'back' && w.t >= w.end) this.next();
      if (w.ph !== was) this.dirty = true; if (this.dirty) this.flush();
    }
    finish(why, by = 0) { Object.assign(this.solo, { over: why, by }); this.w.ph = 'done'; this.w.end = this.w.t + 75; this.dirty = true; }
    handle(id, m) { if (m.t === 'i') this.input(id, m); if (m.t === 'start' && this.w.ph === 'over') this.start(); }
  }

  Object.assign(MA, { Game, Alone, BACK });
}
if (typeof module !== 'undefined') module.exports = MA;
