/* The Drowned Bells: one game between two friends on two devices.
   Both devices run the same rules (engine.js) and keep the whole game, so only the moves travel. Whoever's
   turn it is decides; the other device checks each move and repeats it. Nothing here knows about the screen
   or the connection: room.js carries the messages, ui.js shows them.

   g counts the games played in this room, n the moves of this one. The higher pair is the newer state, and
   since only one player can move at a time, two devices that lost each other can always agree on it. */
const Duel = (() => {
  const E = typeof Engine !== 'undefined' ? Engine : require('./engine.js');
  const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);

  // Is this a move the player whose turn it is may make?
  function legal(S, a) {
    if (!a || typeof a !== 'object' || S.winner != null) return false;
    const u = a.u != null ? E.byId(S, a.u) : null, mine = !!u && u.p === S.cur;
    if (a.k === 'end') return true;
    if (a.k === 'move') return mine && E.reach(S, u).has(a.h);
    if (a.k === 'hit') return mine && E.targets(S, u).some(v => v.id === a.v);
    if (a.k === 'recruit') { const st = E.settleAt(S, a.s); return !!st && own(E.UNITS, a.t) && E.canRecruit(S, st, a.t) != null; }
    if (a.k === 'rite') { if (!own(E.RITES, a.r) || !E.canRite(S, a.r)) return false; const l = E.riteTargets(S, a.r); return !l || l.includes(a.h); }
    return false;
  }
  // Only what the rules need. The path of a walk is worked out again on the other side.
  const bare = a => { const o = {}; for (const k of ['k', 'u', 'h', 'v', 's', 't', 'r']) if (a[k] != null) o[k] = a[k]; return o; };

  // A state from the other device, rebuilt field by field. Anything odd in it, and it is refused (null).
  function tidy(S) {
    const bad = () => { throw 0; }, int = (x, a = -1e9, b = 1e9) => Number.isInteger(x) && x >= a && x <= b ? x : bad(), list = (l, max, fn) => Array.isArray(l) && l.length <= max ? l.map(fn) : bad(), one = (o, k) => own(o, k) ? k : bad();
    try {
      const R = int(S.R, 6, 6), g = E.grid(R), hex = h => int(h, 0, g.n - 1), who = p => int(p, -1, 1), bit = x => int(x, 0, 1);
      const o = { R, n: int(S.n, 2, 2), seed: int(S.seed, 0), ev: int(S.ev, -(2 ** 31), 2 ** 31), elev: list(S.elev, g.n, e => int(e, 0, 4)), round: int(S.round, 1, 9999), phase: int(S.phase, 0, 5), shift: int(S.shift, -9, 9), cur: bit(S.cur),
        winner: S.winner == null ? null : bit(S.winner), target: int(S.target, 1, 99), nid: int(S.nid, 1), tolls: [],
        units: list(S.units, 2 * E.UNIT_CAP, u => ({ id: int(u.id, 1), p: bit(u.p), t: one(E.UNITS, u.t), h: hex(u.h), hp: int(u.hp, 1, 99), mvd: bit(u.mvd), act: bit(u.act), in: u.in == null ? null : int(u.in, 1) })),
        settle: list(S.settle, 12, s => s.type === 'keep' ? { h: hex(s.h), type: 'keep', owner: bit(s.owner), home: bit(s.home), used: bit(s.used) } : { h: hex(s.h), type: 'village', owner: who(s.owner), used: bit(s.used) }),
        bells: list(S.bells, 12, b => ({ h: hex(b.h), great: bit(b.great), owner: who(b.owner) })),
        P: list(S.P, 2, p => ({ house: one(E.HOUSES, p.house), ai: null, salt: int(p.salt, 0), renown: int(p.renown, 0), alive: bit(p.alive), due: bit(p.due), rites: int(p.rites, 0), rited: bit(p.rited), stats: { slain: int(p.stats.slain, 0), drowned: int(p.stats.drowned, 0), rung: int(p.stats.rung, 0) } })) };
      if (S.how) o.how = S.how === 'keep' ? 'keep' : 'renown';
      if (o.elev.length !== g.n || o.P.length !== 2 || !o.bells.length || !o.settle.length) return null;
      return o;
    } catch (e) { return null; }
  }
  // A whole game as it travels: { g, n, seat (of whoever gets it), S }.
  function unpack(d) {
    if (!d || !Number.isInteger(d.g) || !Number.isInteger(d.n) || d.g < 1 || d.n < 0 || d.seat !== 0 && d.seat !== 1) return null;
    const S = tidy(d.S); return S && { g: d.g, n: d.n, seat: d.seat, S };
  }

  class Game {
    // say(message) goes to the friend. on.act(move), on.set(state) and on.game() tell the screen what the friend did.
    constructor(d, say, on) { Object.assign(this, { g: d.g, n: d.n, seat: d.seat, S: d.S, past: [], say, on }); }
    static fresh(houses, target, seat, seed) { return { g: 1, n: 0, seat, S: E.newGame({ seed: seed || 1 + Math.floor(Math.random() * 1e6), target, players: houses.map(house => ({ house })) }) }; }
    get myTurn() { return this.S.winner == null && this.S.cur === this.seat; }
    pack() { return { g: this.g, n: this.n, seat: 1 - this.seat, S: this.S }; }
    // Undo works within a turn, so remember the states since the turn began.
    step(a) { if (a.k === 'end') this.past = []; else this.past.push(E.clone(this.S)); E.apply(this.S, Object.assign({}, a)); this.n++; }

    mine(a) { a = bare(a); if (!this.myTurn || !legal(this.S, a)) return false; this.step(a); this.say({ t: 'a', g: this.g, n: this.n, a }); return true; }
    undo(depth) { const back = this.past.length - depth; if (!this.myTurn || back < 1 || depth < 0) return; this.rewind(back); this.say({ t: 'u', g: this.g, n: this.n, back }); }
    rewind(back) { this.S = this.past[this.past.length - back]; this.past.length -= back; this.n++; }
    // The next game on a new map, or the same one. Whoever went second now goes first.
    again(seed) { const P = this.S.P; this.become(Object.assign(Game.fresh([P[1].house, P[0].house], this.S.target, 1 - this.seat, seed), { g: this.g + 1 })); this.say({ t: 's', d: this.pack() }); }

    become(d) { const next = d.g !== this.g || d.seat !== this.seat; Object.assign(this, { g: d.g, n: d.n, seat: d.seat, S: d.S, past: [] }); if (next) this.on.game(); else this.on.set(E.clone(this.S)); }
    // Two devices meet again: the newer state wins on both.
    merge(d, seat = this.seat) {
      if (d && (d.g > this.g || d.g === this.g && d.n > this.n)) this.become(Object.assign({}, d, { seat: d.g > this.g ? d.seat : seat }));
      else if (!d || d.g < this.g || d.n < this.n) this.say({ t: 's', d: this.pack() });
    }
    // A message from the friend. Returns false when it is not about the game.
    hear(m) {
      if (m.t === 's') { const d = unpack(m.d); if (d) this.merge(d); return true; }
      if (m.t === 'ask') { this.say({ t: 's', d: this.pack() }); return true; }
      if (m.t !== 'a' && m.t !== 'u') return false;
      if (m.g < this.g || m.g === this.g && m.n <= this.n) return true;                       // seen already
      const theirs = m.g === this.g && m.n === this.n + 1 && this.S.winner == null && this.S.cur !== this.seat;
      if (theirs && m.t === 'a' && legal(this.S, m.a)) { const a = bare(m.a); this.step(a); this.on.act(a); }
      else if (theirs && m.t === 'u' && Number.isInteger(m.back) && m.back > 0 && m.back <= this.past.length) { this.rewind(m.back); this.on.set(E.clone(this.S)); }
      else this.say({ t: 'ask' });                                                            // something is missing: ask for the whole game
      return true;
    }
  }
  return { Game, legal, tidy, unpack };
})();
if (typeof module !== 'undefined') module.exports = Duel;
