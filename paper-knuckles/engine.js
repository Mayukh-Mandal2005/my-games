// The rules of a match: draw, fight, add ink, fight again. No browser code here.
var PK = globalThis.PK || (globalThis.PK = {});
{
  PK.TINTS = ['#ffd23f', '#ff8fc4', '#7fd4ff', '#c4a8ff', '#ffa868', '#a5e88a', '#f3f0e6', '#4fd8c4'];
  PK.DEFAULTS = { rounds: 3, secs: 75 };
  const INK = 100, MORE = 30, COMEBACK = 18;
  const text = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').trim().slice(0, n);

  PK.Game = class {
    constructor({ send, now = () => performance.now(), max = 8, rate = 50, cast }) {
      Object.assign(this, { send, now, max, rate, castFn: cast }); this.players = []; this.nextId = 1; this.cfg = { ...PK.DEFAULTS };
      this.phase = 'lobby'; this.round = 0; this.key = 0; this.arena = 0; this.v = 1; this.end = null; this.dirty = true; this.last = now(); this.awards = []; this.order = [];
    }
    get(id) { return this.players.find(p => p.id === id); }
    add({ name, tok = null, bot = false }) {
      if (this.players.length >= this.max) { const gone = this.players.find(p => !p.on); if (!gone) return null; this.players = this.players.filter(p => p !== gone); }
      let n = text(name, 14) || 'Player'; const base = n; for (let i = 2; this.players.some(p => p.name === n); i++) n = `${base.slice(0, 12)} ${i}`;
      const tint = PK.TINTS.findIndex((_, i) => !this.players.some(p => p.tint === i));
      const p = { id: 'p' + this.nextId++, name: n, tint: Math.max(0, tint), bot, tok, on: true, score: 0, delta: 0, kos: 0, dealt: 0, wins: 0, extra: 0, ready: false, design: null, place: 0 };
      this.players.push(p); this.host ||= p.id; this.change(); return p;
    }
    leave(id) {
      const p = this.get(id); if (!p || !p.on) return; p.on = false;
      if (this.phase === 'lobby') this.players = this.players.filter(q => q !== p);
      this.change();
    }
    back(id) { const p = this.get(id); if (p) { p.on = true; this.change(); } }
    change() { this.v++; this.dirty = true; }
    active() { return this.players.filter(p => p.on); }
    people() { return this.players.filter(p => p.on && !p.bot); }
    flush() { if (!this.dirty) return; this.dirty = false; for (const p of this.people()) this.send(p.id, { t: 'v', s: this.view(p.id) }); }
    cast(m) { if (this.castFn) this.castFn(m); else for (const p of this.people()) this.send(p.id, m); }
    time(ms) { this.end = ms == null ? null : this.now() + ms; }
    ink(p) { return INK + MORE * Math.max(0, this.round - 1) + p.extra; }
    view(me) {
      return { v: this.v, me, ph: this.phase, left: this.end == null ? 0 : Math.max(0, Math.round(this.end - this.now())), round: this.round, key: this.key, arena: this.arena, cfg: this.cfg, host: this.host, order: this.order, awards: this.awards,
        players: this.players.map(p => ({ id: p.id, name: p.name, tint: p.tint, bot: p.bot, on: p.on, score: p.score, delta: p.delta, kos: p.kos, wins: p.wins, dealt: Math.round(p.dealt), ready: p.ready, place: p.place, ink: this.ink(p), extra: p.extra })) };
    }
    designs() { return { t: 'd', k: this.key, d: Object.fromEntries(this.players.filter(p => p.design).map(p => [p.id, p.design])) }; }

    start() {
      if (this.active().length < 2) return;
      this.players = this.active(); for (const p of this.players) Object.assign(p, { score: 0, delta: 0, kos: 0, dealt: 0, wins: 0, extra: 0, design: null, place: 0 });
      this.round = 0; this.awards = []; this.first = Math.floor(Math.random() * PK.ARENAS.length); this.draw();
    }
    draw() {
      this.players = this.active(); if (this.players.length < 2) return this.lobby();
      this.round++; this.key++; this.phase = 'draw'; this.arena = ((this.first ?? 0) + this.round - 1) % PK.ARENAS.length;
      for (const p of this.players) { p.ready = false; p.delta = 0; p.place = 0; }
      this.time(this.round === 1 ? this.cfg.secs * 1000 : 40000); this.change();
    }
    lobby() { this.phase = 'lobby'; this.sim = null; this.time(null); this.players = this.active(); for (const p of this.players) Object.assign(p, { ready: false, delta: 0, place: 0 }); this.change(); }
    intro() {
      this.players = this.active(); if (this.players.length < 2) return this.lobby();
      const names = [...PK.drawingNames].sort(() => Math.random() - .5);
      for (const p of this.players) if (!p.design?.s.length) p.design = PK.ready(names.pop(), this.ink(p)); // nobody turns up without a fighter
      this.key++; this.phase = 'intro'; this.order = this.players.map(p => p.id).sort(() => Math.random() - .5); this.time(4200);
      this.cast(this.designs()); this.change();
    }
    fight() {
      this.phase = 'fight'; this.sim = new PK.Sim(this.order.filter(id => this.get(id)).map(id => ({ id, design: this.get(id).design })), this.arena);
      this.time(null); this.snapAt = 0; this.snaps = 0; this.over = null; this.last = this.now(); this.change();
    }
    result() {
      const s = this.sim, rank = [...s.left().map(f => f.id), ...[...s.outs].reverse()], n = rank.length;
      this.order = rank; rank.forEach((id, i) => {
        const p = this.get(id), f = s.f.find(f => f.id === id); if (!p) return;
        p.place = i + 1; p.delta = (i === 0 ? 3 : i === 1 && n > 2 ? 1 : 0) + f.kos; p.score += p.delta; p.kos += f.kos; p.dealt += f.dealt; if (!i) p.wins++;
        if (i === n - 1) p.extra += COMEBACK;
      });
      this.phase = 'result'; this.sim = null; this.time(7000); this.change();
    }
    finish() {
      this.phase = 'over'; this.time(null); const a = [], by = (k, name, say) => { const t = [...this.players].sort((x, y) => y[k] - x[k])[0]; if (t && t[k] > 0) a.push({ name, who: t.name, what: say(t) }); };
      by('kos', 'Heavy hitter', p => `${p.kos} knockout${p.kos > 1 ? 's' : ''}`); by('dealt', 'Human eraser', p => `rubbed out the most ink`); by('extra', 'Glutton for punishment', p => `first one out ${Math.round(p.extra / COMEBACK)} time${p.extra > COMEBACK ? 's' : ''}`);
      this.awards = a; this.order = [...this.players].sort((x, y) => y.score - x.score || y.wins - x.wins).map(p => p.id); this.change();
    }

    tick() {
      const t = this.now(), dt = Math.min(250, t - this.last) / 1000; this.last = t;
      if (this.sim) this.play(dt, t);
      else if (this.phase === 'draw') {
        const busy = this.people().some(p => !p.ready);
        if ((!busy && this.active().every(p => p.ready)) || t > this.end + 900) this.intro();
      } else if (this.end != null && t >= this.end) {
        if (this.phase === 'intro') this.fight(); else if (this.phase === 'result') { if (this.round >= this.cfg.rounds) this.finish(); else this.draw(); }
        else if (this.phase === 'pause') { if (this.resume === 'draw') { this.round--; this.draw(); } else if (this.resume === 'result') { if (this.round >= this.cfg.rounds) this.finish(); else this.draw(); } else this.intro(); }
      }
      if (this.phase !== 'lobby' && this.phase !== 'pause' && this.active().length < 2) this.lobby();
      this.flush();
    }
    play(dt, t) {
      const s = this.sim; s.step(dt);
      if (!this.over && s.left().length <= 1) this.over = t + 2300;
      if (t >= this.snapAt || this.over && t > this.over) {
        this.snapAt = t + this.rate; const m = { t: 's', k: this.key, s: s.snap(this.snaps++ % 20 === 0) }; if (s.events.length) { m.e = s.events; s.events = []; } this.cast(m);
      }
      if (this.over && t > this.over) this.result();
    }

    handle(id, m) {
      const p = this.get(id); if (!p || !m) return; const boss = id === this.host;
      switch (m.t) {
        case 'cfg': if (boss && this.phase === 'lobby' && m.c) { const c = m.c; if ([1, 3, 5].includes(c.rounds)) this.cfg.rounds = c.rounds; if ([45, 75, 120].includes(c.secs)) this.cfg.secs = c.secs; this.change(); } break;
        case 'start': if (boss && ['lobby', 'over'].includes(this.phase)) this.start(); break;
        case 'lobby': if (boss && this.phase === 'over') this.lobby(); break;
        case 'bot': if (boss && this.phase === 'lobby') PK.addBot(this); break;
        case 'kick': { const q = this.get(m.who); if (boss && q && q.id !== id) { this.onkick?.(q); this.leave(q.id); this.players = this.players.filter(r => r !== q); this.change(); } break; }
        case 'design': if (this.phase === 'draw' && m.k === this.key) { const d = PK.cleanDesign(m.d, this.ink(p)); if (d) p.design = d; const r = !!m.done && !!p.design?.s.length; if (r !== p.ready) { p.ready = r; this.change(); } } break;
        case 'leap': if (this.sim && m.k === this.key) this.sim.leap(id, +m.x, +m.y); break;
        case 'need': this.send(id, this.designs()); if (this.sim) this.send(id, { t: 's', k: this.key, s: this.sim.snap(true) }); break;
        case 'ping': this.send(id, m.v !== this.v ? { t: 'v', s: this.view(id) } : { t: 'pong' }); break;
      }
      this.flush();
    }

    // Another player's browser takes over the room, from the last thing it saw.
    adopt(view, designs, myId, tok) {
      this.players = view.players.map(p => ({ ...p, tok: null, on: p.bot || p.id === myId, design: designs[p.id] || null, ready: false }));
      this.get(myId).tok = tok; this.nextId = 1 + Math.max(0, ...view.players.map(p => +p.id.slice(1)));
      this.cfg = { ...PK.DEFAULTS, ...view.cfg }; this.host = myId; this.round = view.round; this.key = view.key + 1; this.first = view.arena - view.round + 1 + PK.ARENAS.length * 8; this.arena = view.arena; this.v = view.v + 1;
      if (['lobby', 'over'].includes(view.ph)) this.lobbyKeep(); else { this.resume = view.ph === 'pause' ? 'intro' : view.ph; this.phase = 'pause'; this.time(6000); }
      this.change();
    }
    lobbyKeep() { this.phase = 'lobby'; this.time(null); }
  };

  // ---- computer players: they send the same messages as people do ----
  const NAMES = ['Crayola', 'Smudge', 'Biro', 'Doodah', 'Inky', 'Scribbles', 'Blot', 'Margin'];
  PK.addBot = g => g.add({ name: NAMES.filter(n => !g.players.some(p => p.name === n)).sort(() => Math.random() - .5)[0] || 'Bot', bot: true });
  PK.Bots = class {
    constructor(game) { this.g = game; this.key = null; this.at = {}; this.pick = {}; }
    tick() {
      const g = this.g, now = g.now(), k = g.phase + g.key, bots = g.players.filter(p => p.bot && p.on);
      if (k !== this.key) { this.key = k; for (const b of bots) this.at[b.id] = now + (g.phase === 'draw' ? 5000 + Math.random() * 14000 : 700 + Math.random() * 900); }
      if (g.phase === 'draw') for (const b of bots) if (!b.ready && now > this.at[b.id]) {
        if (g.round === 1 || !this.pick[b.id]) this.pick[b.id] = PK.drawingNames.filter(n => !bots.some(q => q !== b && this.pick[q.id] === n)).sort(() => Math.random() - .5)[0];
        g.handle(b.id, { t: 'design', k: g.key, done: true, d: PK.ready(this.pick[b.id], g.ink(b)) });
      }
      if (g.sim) for (const b of bots) if (now > this.at[b.id]) { this.at[b.id] = now + 850 + Math.random() * 1100; const to = PK.botAim(g.sim, b.id); if (to) g.handle(b.id, { t: 'leap', k: g.key, x: to[0], y: to[1] }); }
    }
  };
  PK.botAim = (sim, id) => {
    const f = sim.f.find(f => f.id === id); if (!f) return null; const near = sim.left().filter(q => q !== f).sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))[Math.random() < .8 ? 0 : 1];
    if (f.alive && sim.wall > 0 && (f.x < sim.wall + 130 || f.x > PK.W - sim.wall - 130)) return [PK.W / 2, f.y - 150];
    return near && [near.x + (Math.random() - .5) * 190, near.y + (Math.random() - .6) * 130];
  };
}
if (typeof module !== 'undefined') module.exports = PK;
