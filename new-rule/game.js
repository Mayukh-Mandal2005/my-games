// The match, run in the host's browser: who is in, rounds, points, and the rules losers add.
var NR = globalThis.NR || (globalThis.NR = {});
{
  const BOT_NAMES = ['Bittu', 'Pinky', 'Guddu', 'Chintu', 'Dolly', 'Raju', 'Sweety', 'Bunty'];
  const START_ROUNDS = 8, WIN_POINTS = 3, PICK_TIME = 60 * 11; // the loser gets at most eleven seconds after the round ends
  const maxPlayers = () => NR.config?.maxPlayers || 8;
  const clean = s => String(s ?? '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 12);
  const shuffled = list => list.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(p => p[1]);

  NR.Game = class {
    // send(id, message) reaches one player. The host sends pack(world) to everyone itself.
    constructor(send) {
      this.send = send; this.w = NR.newWorld(); this.players = []; this.host = 0; this.cfg = { rounds: START_ROUNDS };
      this.round = 0; this.laws = []; this.win = 0; this.champ = 0;            // champ: who won the round before
      this.loser = 0; this.offer = []; this.written = null; this.pickBy = 0;   // the first one out, their cards, and what they wrote
      this.v = 1; this.last = 0; this.dirty = true; this.minds = {}; this.stepOn = null; this.maps = [];
    }
    get(id) { return this.players.find(p => p.id === id); }
    body(id) { return this.w.folk.find(c => c.id === id); }
    here() { return this.players.filter(p => p.on); }

    // ---------------- people ----------------
    add({ name, k, tok, bot }) {
      if (this.players.length >= maxPlayers()) { // a full room: a computer makes way for a person
        const b = this.players.findLast(p => p.bot); if (bot || !b) return null; this.drop(b.id);
      }
      const used = this.players.map(p => p.k), spare = [...Array(8).keys()].filter(i => !used.includes(i));
      const same = !bot && this.players.find(p => p.k === k && p.bot); if (same && spare.length) { this.dress(same, spare[0]); spare[0] = k; }
      k = Number.isInteger(k) && spare.includes(k) ? k : NR.pick(spare) ?? 0;
      const p = { id: ++this.last, name: bot ? BOT_NAMES.find(n => !this.players.some(q => q.name === n)) : clean(name) || NR.LOOKS?.[k].name || 'Player', k, tok, bot: !!bot, on: true, pts: 0, outs: 0, wins: 0 };
      this.players.push(p); this.host ||= p.id; this.enter(p); this.dirty = true; return p;
    }
    enter(p) {
      const w = this.w, c = NR.newOne(p.id, p.k); this.minds[p.id] = {}; w.folk.push(c); NR.place(w, c);
      if (!NR.free(w)) Object.assign(c, { out: w.t - 60, y: 200, hp: 0 }); // arrived in the middle of a round: fly a kite until the next one
    }
    leave(id) { const p = this.get(id); if (!p) return; p.on = false; p.gone = this.w.t; this.w.folk = this.w.folk.filter(c => c.id !== id); this.dirty = true; }
    back(id) { const p = this.get(id); if (p && !p.on) { p.on = true; this.enter(p); this.dirty = true; } }
    drop(id) { this.leave(id); this.players = this.players.filter(p => p.id !== id); }
    dress(p, k) { p.k = k; const c = this.body(p.id); if (c) c.k = k; }

    // A new host carries on from what it last saw. Points and rules survive; the round starts again.
    adopt(view, world, me, tok) {
      this.players = view.players.map(p => ({ ...p, tok: null, on: p.bot || p.id === me, gone: 0 })); this.get(me).tok = tok;
      this.last = Math.max(...view.players.map(p => p.id)); this.cfg = view.cfg; this.laws = view.laws; this.champ = view.champ; this.host = me; this.round = view.round; this.v = view.v + 1;
      this.w.t = (world?.t || 1) + 60; this.w.n = (world?.ev.at(-1)?.[0] || 0) + 1;
      for (const p of this.players) { p.gone = this.w.t; if (p.on) this.enter(p); }
      const playing = !['lobby', 'over'].includes(view.ph);
      if (view.soon || playing) { this.round = Math.max(0, view.round - (view.soon || view.ph === 'done' ? 0 : 1)); this.resume = this.w.t + 300; }
    }

    // ---------------- rounds ----------------
    start() { for (const p of this.players) p.pts = p.outs = p.wins = 0; this.round = 0; this.laws = []; this.champ = 0; this.written = null; this.loser = 0; this.next(); }
    next() {
      this.resume = 0; this.players = this.players.filter(p => p.on); const w = this.w;
      this.addLaw(); this.round++; this.win = 0; this.loser = 0; this.offer = []; this.written = null; this.pickBy = 0;
      if (!this.maps.length) this.maps = shuffled(NR.MAPS.map((_, i) => i));
      Object.assign(w, { ph: 'ready', end: w.t + (this.laws.length ? 235 : 150), age: 0, fast: 0, map: this.maps.pop(), law: this.laws.map(l => l.r), lit: [], balls: [], bombs: [], pot: null, potNext: 0 });
      this.stand(w); this.dirty = true;
    }
    // Spread everybody out: each next person takes the free spot furthest from the rest.
    stand(w) {
      const spots = shuffled(NR.MAPS[w.map].spots), taken = [];
      w.folk = shuffled(this.players).map(p => {
        const room = s => Math.min(9999, ...taken.map(t => Math.hypot(t[0] - s[0], t[1] - s[1]))), s = spots.sort((a, b) => room(b) - room(a))[0]; taken.push(s);
        const c = Object.assign(NR.newOne(p.id, p.k), { x: s[0], y: s[1], f: s[0] < 800 ? 1 : -1, a: s[0] < 800 ? 0 : Math.PI, cd: 20 });
        if (w.law.includes('giant') && p.id === this.champ) { c.sz = 1.9; c.hp = NR.HP + 2; }
        return c;
      });
    }
    addLaw() {
      if (!this.round || !this.loser && !this.written) return;
      const who = this.get(this.loser), taken = this.laws.map(l => l.r), r = this.written || NR.pick(this.offer.length ? this.offer : NR.deal(taken));
      this.laws.push({ r, by: who?.name || this.loserName || 'Nobody', k: who?.k ?? 0, id: this.loser });
    }
    quiet(ph) { // the terrace between matches: no rules, and nobody can be out
      Object.assign(this.w, { ph, map: 0, law: [], lit: [], balls: [], bombs: [], pot: null, fast: 0 });
      this.w.folk = []; for (const p of this.here()) this.enter(p); this.dirty = true;
    }
    lobby() { this.round = 0; this.laws = []; this.champ = 0; this.quiet('lobby'); }

    tick() {
      const w = this.w;
      for (const p of this.players) if (p.bot && p.on) { const c = this.body(p.id); if (c) NR.think(w, c, this.minds[p.id] ||= {}, this.round < 2); }
      const from = w.n, was = w.ph; NR.step(w, true, this.stepOn); if (w.ph !== was) this.dirty = true;
      if (w.ph === 'play') for (const [n, kind, id, by] of w.ev) if (n >= from && kind === 'out') this.out(id, by);
      if (this.resume && w.t > this.resume) this.here().length > 1 ? this.next() : this.lobby();
      if (w.ph === 'play') this.play(w); else if (w.ph === 'done') this.done(w);
      if (this.players.some(p => !p.on && w.t - p.gone > 3600)) { this.players = this.players.filter(p => p.on || w.t - p.gone <= 3600); this.dirty = true; }
      if (this.dirty) this.flush();
    }
    out(id, by) {
      const p = this.get(by); if (p) { p.pts++; p.outs++; } this.dirty = true;
      if (this.loser || this.round >= this.cfg.rounds) return; // only the first one out writes a rule, and the last round needs none
      const who = this.get(id); this.loser = id; this.loserName = who?.name; this.offer = NR.deal(this.laws.map(l => l.r));
      if (who?.bot) this.botPick = this.w.t + 150;
    }
    play(w) {
      this.maybeBotPicks(w); const live = NR.alive(w);
      if (live.length < 2) {
        const p = live[0] && this.get(live[0].id); this.win = this.champ = p ? p.id : 0; if (p) { p.pts += WIN_POINTS; p.wins++; }
        w.ph = 'done'; w.end = w.t + 160; w.fast = 0; this.pickBy = this.loser && !this.written ? w.t + PICK_TIME : 0; this.dirty = true; return;
      }
      w.fast = live.some(c => !this.get(c.id)?.bot) ? 0 : 1; // only computers left: hurry the water up
    }
    maybeBotPicks(w) {
      if (!this.loser || this.written || !this.get(this.loser)?.bot || w.t < this.botPick) return;
      const r = Math.random(); this.write(r < .45 ? this.offer[0] : r < .75 ? this.offer[1] : NR.randomMove(this.laws.map(l => l.r)));
    }
    done(w) {
      this.maybeBotPicks(w); if (w.t < w.end) return;
      if (this.here().length < 2) return this.lobby();
      if (this.loser && !this.written && this.get(this.loser)?.on && w.t < this.pickBy) return; // still writing
      if (this.round < this.cfg.rounds) this.next(); else this.quiet('over');
    }
    write(r) { this.written = r; this.w.end = Math.max(this.w.end, this.w.t + 30); this.dirty = true; }

    // ---------------- messages from players ----------------
    handle(id, m) {
      const w = this.w, free = NR.free(w);
      if (m.t === 'i') { const c = this.body(id); if (c) NR.press(c, m); return; }
      if (m.t === 'law') {
        const fair = NR.isRule(m.r) && (this.offer.includes(m.r) || NR.isMove(m.r)) && !this.laws.some(l => l.r === m.r);
        if (id === this.loser && !this.written && fair && ['play', 'done'].includes(w.ph)) this.write(m.r); return;
      }
      if (id !== this.host) return;
      if (m.t === 'start' && free && this.here().length > 1) this.start();
      if (m.t === 'lobby' && w.ph === 'over') this.lobby();
      if (m.t === 'rounds' && [5, 8, 12].includes(m.n) && free) { this.cfg.rounds = m.n; this.dirty = true; }
      if (m.t === 'bot' && free) this.add({ bot: true });
      if (m.t === 'kick' && m.id !== this.host) { const p = this.get(m.id); if (p) { this.onkick?.(p); this.drop(p.id); } }
    }
    // Everything the screens need. The rule itself stays secret until it goes up.
    view() {
      return {
        v: this.v, host: this.host, cfg: this.cfg, ph: this.w.ph, round: this.round, win: this.win, champ: this.champ, soon: !!this.resume, laws: this.laws,
        loser: this.loser, offer: this.offer, written: !!this.written, pickBy: this.pickBy, players: this.players.map(({ id, name, k, bot, on, pts, outs, wins }) => ({ id, name, k, bot, on, pts, outs, wins })),
      };
    }
    flush() { this.dirty = false; this.v++; const s = this.view(); for (const p of this.players) if (p.on && !p.bot) this.send(p.id, { t: 'v', s }); }
  };
}
if (typeof module !== 'undefined') module.exports = NR;
