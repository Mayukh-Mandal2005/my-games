// The rules, run in the host's browser: who is in, rounds, points, twists, bites and power-ups.
var DK = globalThis.DK || (globalThis.DK = {});
{
  const MAX = () => DK.config?.maxPlayers || 8, NAMES = ['Rusk', 'Marie', 'Crumbs', 'Jeera', 'Nankhatai', 'Toast', 'Khari', 'Ginger'], { random, hypot, cos, sin, PI, round } = Math;
  const clean = s => String(s ?? '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 12) || '';
  DK.Game = class {
    // send(id, message) reaches one player. The host sends pack(world) to everyone itself.
    constructor(send) { this.send = send; this.w = DK.newWorld(); this.players = []; this.cfg = { rounds: 5 }; this.host = 0; this.round = 0; this.v = 1; this.last = 0; this.win = 0; this.crown = 0; this.bag = []; this.dirty = true; this.minds = {}; this.stepOn = null; }
    get(id) { return this.players.find(p => p.id === id); }
    car(id) { return this.w.cars.find(c => c.id === id); }

    // ---- people ----
    add({ name, k, tok, bot }) {
      if (this.players.length >= MAX()) { const b = this.players.findLast(p => p.bot); if (bot || !b) return null; this.drop(b.id); }
      const used = this.players.map(p => p.k), all = [...Array(8).keys()].filter(i => !used.includes(i)); // every driver is a different vegetable
      const same = !bot && this.players.find(p => p.k === k && p.bot); if (same && all.length) { this.paint(same, all[0]); all[0] = k; } // people get the driver they picked
      k = Number.isInteger(k) && all.includes(k) ? k : all[Math.floor(random() * all.length)] ?? 0;
      const p = { id: ++this.last, name: bot ? NAMES.find(n => !this.players.some(q => q.name === n)) : clean(name) || DK.DRIVERS?.[k][0] || 'Player', k, tok, bot: !!bot, on: true, pts: 0, dunks: 0, wins: 0 };
      this.players.push(p); this.host ||= p.id; this.enter(p); this.dirty = true; return p;
    }
    enter(p) {
      const w = this.w, c = DK.newCar(p.id, p.k); w.cars.push(c); this.minds[p.id] = {};
      if (DK.free(w)) DK.land(w, c); else { const a = random() * 2 * PI; Object.assign(c, { out: w.t - 60, x: cos(a) * (w.R + 66), y: sin(a) * (w.R + 66) }); } // arrived mid-round: float until the next one
    }
    leave(id) { const p = this.get(id); if (!p) return; p.on = false; p.gone = this.w.t; this.w.cars = this.w.cars.filter(c => c.id !== id); this.dirty = true; }
    back(id) { const p = this.get(id); if (p && !p.on) { p.on = true; this.enter(p); this.dirty = true; } }
    drop(id) { this.leave(id); this.players = this.players.filter(p => p.id !== id); }
    // A new host carries on from what it last saw. Scores survive; the round starts again.
    adopt(view, world, me, tok) {
      this.players = view.players.map(p => ({ ...p, tok: null, on: p.bot || p.id === me, gone: 0 })); this.get(me).tok = tok;
      this.last = Math.max(...view.players.map(p => p.id)); this.cfg = view.cfg; this.host = me; this.round = view.round; this.v = view.v + 1; this.w.t = (world?.t || 1) + 60; this.w.n = (world?.ev.at(-1)?.[0] || 0) + 1;
      for (const p of this.players) { p.gone = this.w.t; if (p.on) this.enter(p); }
      if (view.soon || !['lobby', 'over'].includes(view.ph)) { this.round = Math.max(0, view.round - (view.soon || view.ph === 'done' ? 0 : 1)); this.resume = this.w.t + 300; }
    }

    // ---- rounds ----
    start() { for (const p of this.players) p.pts = p.dunks = p.wins = 0; this.round = 0; this.bag = []; this.next(); }
    next() {
      this.resume = 0; this.players = this.players.filter(p => p.on);
      const w = this.w, n = this.players.length; this.round++; this.win = 0;
      const top = Math.max(...this.players.map(p => p.pts)), lead = this.players.filter(p => p.pts === top); this.crown = top > 0 && lead.length === 1 && n > 2 ? lead[0].id : 0; // whoever is ahead wears the crown
      if (!this.bag.length) this.bag = Object.keys(DK.TWISTS).filter(k => k !== 'plain').sort(() => random() - .5);
      const R0 = 265 + 22 * Math.max(3, n);
      Object.assign(w, { ph: 'ready', end: w.t + (this.round === 1 ? 230 : 170), age: 0, fast: 0, R0, R: R0, tw: this.round === 1 ? 'plain' : this.bag.pop(), dir: random() < .5 ? -1 : 1, bites: [], items: [], pud: [], cubes: [] });
      const turn = random() * PI, order = [...this.players].sort(() => random() - .5);
      w.cars = order.map((p, i) => { const a = turn + i / n * 2 * PI; return Object.assign(DK.newCar(p.id, p.k), { x: cos(a) * R0 * .62, y: sin(a) * R0 * .62, a: a + PI, cd: 20 }); });
      if (w.tw === 'butter') for (let i = 0; i < 9; i++) { const a = random() * 7, r = Math.sqrt(random()) * R0 * .85; w.pud.push({ x: round(cos(a) * r), y: round(sin(a) * r), r: 58 + round(random() * 34), till: w.t + 1e5 }); }
      this.nextBite = 430; this.nextItem = w.tw === 'sugar' ? 30 : 150; this.dirty = true;
    }
    prize() { return this.round === this.cfg.rounds ? 5 : 3; } // the last round is worth more, so nobody is out of it
    lobby() { this.crown = 0; Object.assign(this.w, { ph: 'lobby', R0: 400, R: 400, tw: 'plain', bites: [], items: [], pud: [], cubes: [], fast: 0 }); this.round = 0; this.freed(); }
    freed() { for (const p of this.players) if (p.on && !this.car(p.id)) this.enter(p); for (const c of this.w.cars) if (c.out) DK.land(this.w, c); this.dirty = true; }
    tick() {
      const w = this.w;
      const spare = this.round === 1 && !DK.free(w) && w.age < 420 ? this.players.filter(p => !p.bot).map(p => p.id) : []; // the first seven seconds
      for (const p of this.players) if (p.bot && p.on) { const c = this.car(p.id); if (c) DK.think(w, c, this.minds[p.id] ||= {}, this.round < 2, spare); }
      const from = w.n, was = w.ph; DK.step(w, true, this.stepOn);
      if (w.ph !== was) this.dirty = true;
      if (!DK.free(w)) for (const [n, k, a, b] of w.ev) if (n >= from && k === 'out' && b && this.get(b)) { const p = this.get(b); p.pts += a === this.crown ? 2 : 1; p.dunks++; if (a === this.crown) this.crown = 0; this.dirty = true; }
      if (this.resume && w.t > this.resume) this.players.filter(p => p.on).length > 1 ? this.next() : this.lobby();
      if (w.ph === 'play') this.play(w);
      else if (w.ph === 'done' && w.t >= w.end) {
        if (this.players.filter(p => p.on).length < 2) this.lobby();
        else if (this.round < this.cfg.rounds) this.next();
        else { Object.assign(w, { ph: 'over', R0: 400, R: 400, tw: 'plain', bites: [], items: [], pud: [], cubes: [], fast: 0 }); this.freed(); }
      }
      if (this.players.some(p => !p.on && w.t - p.gone > 3600)) { this.players = this.players.filter(p => p.on || w.t - p.gone <= 3600); this.dirty = true; }
      if (this.dirty) this.flush();
    }
    play(w) {
      const live = w.cars.filter(c => !c.out);
      if (live.length < 2) {
        const p = live[0] && this.get(live[0].id); this.win = p ? p.id : 0; if (p) { p.pts += this.prize(); p.wins++; }
        w.ph = 'done'; w.end = w.t + 190; w.fast = 0; this.dirty = true; return;
      }
      w.fast = live.some(c => !this.get(c.id)?.bot) ? 0 : 1; // only computers left: hurry up
      if (w.age >= this.nextBite && w.R > 130) { // someone takes a bite, usually where a car is loitering
        this.nextBite = w.age + 170 + random() * 150; const c = live[Math.floor(random() * live.length)], a = random() < .7 ? Math.atan2(c.y, c.x) : random() * 7, r = Math.min(145, w.R * (.3 + random() * .14));
        w.bites.push({ x: round(cos(a) * w.R * .94), y: round(sin(a) * w.R * .94), r: round(r), t: w.t + 95 });
      }
      if (w.age >= this.nextItem) {
        const lots = w.tw === 'sugar'; this.nextItem = w.age + (lots ? 55 : 210) + random() * 60;
        const ks = Object.keys(DK.ITEMS), a = random() * 7, r = Math.sqrt(random()) * w.R * .72, x = round(cos(a) * r), y = round(sin(a) * r);
        if (w.items.length < (lots ? 7 : 3) && DK.onBiscuit(w, x, y, 30, true) && !live.some(c => hypot(c.x - x, c.y - y) < 90)) w.items.push({ k: ks[Math.floor(random() * ks.length)], x, y });
      }
    }

    // ---- messages from players ----
    input(id, m) { const c = this.car(id); if (!c) return; const n = v => DK.clamp(Number(v) || 0, -100, 100) / 100; c.ix = n(m.x); c.iy = n(m.y); c.rm = m.r ? 1 : 0; }
    handle(id, m) {
      const w = this.w;
      if (m.t === 'i') return this.input(id, m);
      if (m.t === 'k' && Number.isInteger(m.k) && m.k >= 0 && m.k < 8 && DK.free(w)) { const p = this.get(id), q = this.players.find(q => q.k === m.k); if (q && !q.bot || !p) return; if (q) this.paint(q, p.k); this.paint(p, m.k); this.dirty = true; return; }
      if (id !== this.host) return;
      const on = this.players.filter(p => p.on);
      if (m.t === 'start' && DK.free(w) && on.length > 1) this.start();
      if (m.t === 'lobby' && w.ph === 'over') this.lobby();
      if (m.t === 'rounds' && [3, 5, 10].includes(m.n) && DK.free(w)) { this.cfg.rounds = m.n; this.dirty = true; }
      if (m.t === 'bot' && DK.free(w)) this.add({ bot: true });
      if (m.t === 'kick' && m.id !== this.host) { const p = this.get(m.id); if (p) { this.onkick?.(p); this.drop(p.id); } }
    }
    paint(p, k) { p.k = k; const c = this.car(p.id); if (c) c.k = k; }
    view() { return { v: this.v, host: this.host, cfg: this.cfg, ph: this.w.ph, round: this.round, win: this.win, crown: this.crown, soon: !!this.resume, players: this.players.map(({ id, name, k, bot, on, pts, dunks, wins }) => ({ id, name, k, bot, on, pts, dunks, wins })) }; }
    flush() { this.dirty = false; this.v++; const s = this.view(); for (const p of this.players) if (p.on && !p.bot) this.send(p.id, { t: 'v', s }); }
  };
}
if (typeof module !== 'undefined') module.exports = DK;
