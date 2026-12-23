/* The Drowned Bells: rules engine and computer opponent.
   Runs in the page, inside a Web Worker (this same file), and in Node for balance tests. */
const Engine = (() => {
  // ---------- Fixed data ----------
  const UNITS = {
    reeve:   { name: 'Reeve',     cost: 4,  hp: 10, mv: 2, atk: 4, rng: 1, cls: 'land',  note: 'Sturdy foot soldier. Takes 1 less damage.' , armor: 1 },
    stilter: { name: 'Stilter',   cost: 8,  hp: 7,  mv: 3, atk: 3, rng: 1, cls: 'stilt', note: 'Walks through shallows unharmed and rings bells there.' },
    harpoon: { name: 'Harpooner', cost: 7,  hp: 7,  mv: 2, atk: 3, rng: 2, cls: 'land',  note: 'Strikes two hexes away and drags the target one hex closer.' },
    cog:     { name: 'Cog',       cost: 7,  hp: 13, mv: 4, atk: 5, rng: 1, cls: 'boat',  note: 'Sails water and carries one soldier. Stranded on dry ground.' },
    bombard: { name: 'Bombard',   cost: 10, hp: 6,  mv: 1, atk: 6, rng: 3, cls: 'land',  note: 'Fires three hexes. Moves or fires in a turn, never both.' },
  };
  const HOUSES = {
    marrow: { name: 'House Marrow', trait: 'Reeves cost 1 less, and villages pay 1 more salt.', cost: { reeve: -1 }, village: 1 },
    vey:    { name: 'House Vey',    trait: 'Stilters move 1 hex further.', mv: { stilter: 1 } },
    ondry:  { name: 'House Ondry',  trait: 'Begins with a Cog. Cogs cost 2 less and move 1 hex further.', start: 'cog', cost: { cog: -2 }, mv: { cog: 1 } },
  };
  const RITES = {
    hold:  { name: 'Hold the tide', cost: 8, note: 'The tide does not change at the end of this round.' },
    call:  { name: 'Call the tide', cost: 8, note: 'The tide moves one extra step at the end of this round.' },
    raise: { name: 'Raise the sand', cost: 5, note: 'Lift a hex near your soldiers by one level, for good.' },
    sink:  { name: 'Sink the sand', cost: 5, note: 'Lower a hex near your soldiers by one level, for good.' },
  };
  const TIDE = [0, 0, 1, 2, 2, 1];                 // sea stage for each of the six phases
  const PHASES = ['Low tide', 'Low tide', 'Rising', 'High tide', 'High tide', 'Falling'];
  const TOLL_PHASE = 3, DROWN = 5, UNIT_CAP = 8, HEAL = 3, KEEP_SALT = 4, VILLAGE_SALT = 2;
  const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];

  // ---------- Small helpers ----------
  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const grids = {};
  function grid(R) {
    if (grids[R]) return grids[R];
    const hex = [], at = {};
    for (let r = -R; r <= R; r++) for (let q = -R; q <= R; q++) if (Math.abs(q + r) <= R) { at[q + ',' + r] = hex.length; hex.push([q, r]); }
    const nb = hex.map(([q, r]) => DIRS.map(d => at[(q + d[0]) + ',' + (r + d[1])]).filter(i => i !== undefined));
    const n = hex.length, dist = hex.map(a => Uint8Array.from(hex, b => (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[0] + a[1] - b[0] - b[1])) / 2));
    return grids[R] = { R, n, hex, at, nb, dist };
  }
  const G = S => grid(S.R);
  const rot60 = ([q, r]) => [-r, q + r];
  const stage = S => TIDE[S.phase];
  const flooded = (S, h, s) => S.elev[h] <= s;
  // Can this class stand on elevation e at sea stage s without harm?
  const safe = (cls, e, s) => cls === 'boat' ? e <= s : cls === 'stilt' ? e >= 1 && e >= s : e > s;
  const unitAt = (S, h) => { for (const u of S.units) if (u.h === h && u.in == null) return u; return null; };
  const settleAt = (S, h) => S.settle.find(s => s.h === h);
  const bellAt = (S, h) => S.bells.find(b => b.h === h);
  const byId = (S, id) => S.units.find(u => u.id === id);
  const cargoOf = (S, u) => S.units.find(c => c.in === u.id);
  const costOf = (S, p, t) => UNITS[t].cost + ((HOUSES[S.P[p].house].cost || {})[t] || 0);
  const moveOf = (S, u) => UNITS[u.t].mv + ((HOUSES[S.P[u.p].house].mv || {})[u.t] || 0);
  const riteCost = (S, p, r) => RITES[r].cost + S.P[p].rites;
  const nextPhase = S => ((S.phase + Math.max(0, Math.min(3, 1 + S.shift))) % 6);

  function clone(S) {
    const c = Object.assign({}, S);
    c.units = S.units.map(u => Object.assign({}, u));
    c.settle = S.settle.map(u => Object.assign({}, u));
    c.bells = S.bells.map(u => Object.assign({}, u));
    c.P = S.P.map(u => Object.assign({}, u, { stats: Object.assign({}, u.stats) }));
    return c;                                       // elev is copied on write
  }

  // ---------- Map making ----------
  function makeMap(n, seed) {
    const R = n === 2 ? 6 : 7, g = grid(R);
    for (let tries = 0; tries < 4000; tries++) {
      const rnd = rng(seed * 7919 + tries), step = n === 2 ? 3 : 2;
      const orbit = h => { const o = [h]; let c = g.hex[h]; for (let k = 1; k < n; k++) { for (let j = 0; j < step; j++) c = rot60(c); o.push(g.at[c[0] + ',' + c[1]]); } return o; };
      let v = Float32Array.from({ length: g.n }, () => rnd());
      for (let pass = 0; pass < 2; pass++) v = v.map((x, i) => (x * 1.3 + g.nb[i].reduce((a, j) => a + v[j], 0)) / (1.3 + g.nb[i].length));
      const keep0 = g.at[[0 + ',' + (R - 1), 1 + ',' + (R - 2), '-1,' + (R - 1)][rnd() * 3 | 0]];
      const keeps = orbit(keep0);
      const h2 = v.map((x, i) => { const o = orbit(i); return o.reduce((a, j) => a + v[j], 0) / n; });
      const ctr = g.at['0,0'];
      for (let i = 0; i < g.n; i++) {
        const dk = Math.min(...keeps.map(k => g.dist[k][i])), dc = g.dist[ctr][i];
        h2[i] += dk === 0 ? 1 : dk === 1 ? .16 : 0;
        if (dc === R) h2[i] -= .07;
        if (dc <= 1) h2[i] -= .05;
      }
      const order = [...h2.keys()].sort((a, b) => h2[a] - h2[b]), elev = new Array(g.n);
      const cut = [.16, .44, .69, .93, 1.01];
      order.forEach((i, k) => { const f = k / g.n; elev[i] = cut.findIndex(c => f < c); });
      elev[ctr] = 1;
      for (const k of keeps) elev[k] = 3;
      // symmetric cleanup, since ties in the ranking could split an orbit
      for (let i = 0; i < g.n; i++) { const o = orbit(i), m = Math.min(...o.map(j => elev[j])); for (const j of o) elev[j] = m; }
      const taken = [...keeps, ctr], far = (i, d) => taken.every(t => g.dist[t][i] >= d);
      const pick = (ok, d) => {
        const c = [...Array(g.n).keys()].filter(i => ok(i) && far(i, d) && orbit(i).every((a, k, o) => o.every((b, j) => j === k || g.dist[a][b] >= d)));
        if (!c.length) return null; const o = orbit(c[rnd() * c.length | 0]); taken.push(...o); return o;
      };
      const inner = i => g.dist[ctr][i] < R;
      const villages = [], bells = [];
      const near = pick(i => elev[i] === 3 && inner(i) && g.dist[keep0][i] <= 3, 2); if (!near) continue; villages.push(...near);
      const v2 = pick(i => elev[i] === 3 && inner(i), 3); if (!v2) continue; villages.push(...v2);
      const b1 = pick(i => elev[i] === 1 && inner(i), 2); if (!b1) continue; bells.push(...b1);
      const b2 = pick(i => elev[i] === 2 && inner(i), 2); if (!b2) continue; bells.push(...b2);
      if (n === 2) { const b3 = pick(i => (elev[i] === 1 || elev[i] === 2) && inner(i), 2); if (!b3) continue; bells.push(...b3); }
      const flood = (from, lvl) => { const s = new Set([from]), q = [from]; while (q.length) for (const j of g.nb[q.pop()]) if (elev[j] >= lvl && !s.has(j)) { s.add(j); q.push(j); } return s; };
      const low = flood(keep0, 1), high = flood(keep0, 3);
      if (![...taken].every(t => low.has(t))) continue;
      if (keeps.slice(1).some(k => high.has(k)) || high.size < 4) continue;
      if (!g.nb[keep0].some(j => elev[j] <= 2)) continue;
      return { R, elev, keeps, villages, ctr, bells };
    }
    return makeMap(n, seed + 1);
  }

  // opts: { seed, target, players: [{ house, ai }] }
  function newGame(o) {
    const n = o.players.length, m = makeMap(n, o.seed), g = grid(m.R);
    const S = { R: m.R, n, seed: o.seed, ev: 1, elev: m.elev, round: 1, phase: 0, shift: 0, cur: 0, winner: null, target: o.target || (n === 3 ? 9 : 12), nid: 1, units: [], tolls: [],
      settle: [...m.keeps.map((h, p) => ({ h, type: 'keep', owner: p, home: p, used: 0 })), ...m.villages.map(h => ({ h, type: 'village', owner: -1, used: 0 }))],
      bells: [{ h: m.ctr, great: 1, owner: -1 }, ...m.bells.map(h => ({ h, great: 0, owner: -1 }))],
      P: o.players.map((p, i) => ({ house: p.house, ai: p.ai || null, salt: 6 + (n - 1 - i) * 4, renown: 0, alive: 1, due: 0, rites: 0, rited: 0, stats: { slain: 0, drowned: 0, rung: 0 } })) };
    const c = m.ctr;
    m.keeps.forEach((k, p) => {
      addUnit(S, p, 'reeve', k);
      const spots = g.nb[k].filter(j => S.elev[j] >= 2).sort((a, b) => g.dist[a][c] - g.dist[b][c] || a - b);
      ['reeve', 'stilter'].forEach((t, i) => { if (spots[i] !== undefined) addUnit(S, p, t, spots[i]); });
    });
    S.settle.forEach(st => { const x = st.type === 'keep' && HOUSES[S.P[st.owner].house].start, h = x ? recruitSpot(S, st.owner, st, x) : null; if (h != null) addUnit(S, st.owner, x, h); });
    for (const u of S.units) u.mvd = u.act = 0;
    income(S, 0, []);
    return S;
  }
  function addUnit(S, p, t, h) { const u = { id: S.nid++, p, t, h, hp: UNITS[t].hp, mvd: 1, act: 1, in: null }; S.units.push(u); return u; }

  // ---------- Movement and combat queries ----------
  // Returns Map(hex -> previous hex) of every hex the unit may end on.
  function reach(S, u) {
    const g = G(S), s = stage(S), cls = UNITS[u.t].cls, out = new Map();
    if (u.mvd || u.act) return out;
    const start = u.h, occ = new Map(); for (const x of S.units) if (x.in == null) occ.set(x.h, x);
    const boards = x => x && x.p === u.p && x.t === 'cog' && cls !== 'boat' && !S.units.some(c => c.in === x.id);
    if (u.in != null) {                            // stepping off a cog
      for (const j of g.nb[start]) if (safe(cls, S.elev[j], s) && !occ.has(j)) out.set(j, start);
      return out;
    }
    const e0 = S.elev[start];
    if (!safe(cls, e0, s)) {                       // caught: a boat is stuck, a soldier can wade one hex
      if (cls !== 'boat') for (const j of g.nb[start]) if (S.elev[j] >= 1 && !occ.has(j) || boards(occ.get(j))) out.set(j, start);
      return out;
    }
    const best = new Map([[start, 0]]), prev = new Map(), mv = moveOf(S, u), q = [start];
    while (q.length) {
      const i = q.shift(), c = best.get(i);
      for (const j of g.nb[i]) {
        const x = occ.get(j);
        if (boards(x) && c + 1 <= mv) { if (!out.has(j)) { out.set(j, i); prev.set(j, i); } continue; }
        if (!safe(cls, S.elev[j], s) || x && x.p !== u.p) continue;
        const nc = c + (S.elev[j] === 4 && S.elev[i] < 4 ? 2 : 1);
        if (nc > mv && !(c === 0 && nc === 2 && mv >= 1)) continue;
        if (best.has(j) && best.get(j) <= nc) continue;
        best.set(j, nc); prev.set(j, i); q.push(j);
        if (!x) out.set(j, i);
      }
    }
    for (const j of out.keys()) out.set(j, prev.get(j));
    out.prev = prev; out.cost = best;
    return out;
  }
  function pathTo(r, from, to) { const p = [to], pv = r.prev || r; let g = 0; while (p[0] !== from && g++ < 30) p.unshift(pv.get(p[0])); return p; }

  function targets(S, u, from = u.h, moved = u.mvd) {
    if (u.act || u.in != null || u.t === 'bombard' && moved) return [];
    const d = G(S).dist[from], r = UNITS[u.t].rng;
    return S.units.filter(x => x.p !== u.p && x.in == null && d[x.h] <= r);
  }
  function guard(S, u) {                            // damage taken off (or added) by position
    const e = S.elev[u.h], ok = safe(UNITS[u.t].cls, e, stage(S));
    return (UNITS[u.t].armor || 0) + (e === 4 ? 1 : 0) + (settleAt(S, u.h) && UNITS[u.t].cls !== 'boat' ? 1 : 0) - (ok ? 0 : 2);
  }
  function strike(S, a, d, from) {
    const g = G(S), T = UNITS[a.t];
    const gang = S.units.some(x => x !== a && x.p === a.p && x.in == null && x.id !== a.id && g.dist[x.h][d.h] === 1) ? 1 : 0;
    return Math.min(d.hp, Math.max(1, Math.round(T.atk * (.5 + .5 * a.hp / T.hp)) + gang - guard(S, d)));
  }
  function forecast(S, a, d, from = a.h) {
    const g = G(S), keep = a.h; a.h = from;
    const dealt = strike(S, a, d), range = g.dist[from][d.h]; let back = 0;
    const left = d.hp - dealt;
    if (left > 0 && range <= UNITS[d.t].rng && !(UNITS[d.t].cls === 'boat' && !flooded(S, d.h, stage(S)))) { const hp = d.hp; d.hp = left; back = strike(S, d, a); d.hp = hp; }
    let drag = null;
    if (a.t === 'harpoon' && range === 2 && left > 0) {
      const c = g.nb[d.h].filter(j => g.dist[j][from] === 1 && !unitAt(S, j)).sort((x, y) => S.elev[x] - S.elev[y] || x - y);
      if (c.length) drag = c[0];
    }
    a.h = keep;
    return { dealt, back, drag, kills: left <= 0 };
  }

  function recruitSpot(S, p, st, t) {
    const g = G(S), s = stage(S), cls = UNITS[t].cls;
    const ok = j => safe(cls, S.elev[j], s) && !unitAt(S, j);
    if (cls !== 'boat' && ok(st.h)) return st.h;
    const c = G(S).nb[st.h].filter(ok); if (!c.length) return null;
    const ctr = S.bells[0].h; return c.sort((a, b) => g.dist[a][ctr] - g.dist[b][ctr] || a - b)[0];
  }
  const armySize = (S, p) => { let n = 0; for (const u of S.units) if (u.p === p) n++; return n; };
  function canRecruit(S, st, t) {
    const p = S.cur; if (st.owner !== p || st.used || S.P[p].salt < costOf(S, p, t) || armySize(S, p) >= UNIT_CAP) return null;
    const x = unitAt(S, st.h); if (x && x.p !== p) return null;
    return recruitSpot(S, p, st, t);
  }
  function riteTargets(S, r) {
    if (r === 'hold' || r === 'call') return null;
    const g = G(S), mine = S.units.filter(u => u.p === S.cur && u.in == null), out = [];
    for (let i = 0; i < g.n; i++) {
      const e = S.elev[i];
      if (r === 'raise' ? e >= 3 : e < 2 || settleAt(S, i) || bellAt(S, i)) continue;
      if (mine.some(u => g.dist[u.h][i] <= 2)) out.push(i);
    }
    return out;
  }
  const canRite = (S, r) => !S.P[S.cur].rited && S.P[S.cur].salt >= riteCost(S, S.cur, r) && !(r === 'hold' && S.shift < 0) && !(r === 'call' && S.shift > 0);

  // ---------- Applying actions ----------
  function kill(S, u, by, ev, why) {
    const c = cargoOf(S, u);
    S.units = S.units.filter(x => x !== u && x !== c);
    ev.push({ e: 'die', id: u.id, h: u.h, p: u.p, t: u.t, why });
    if (c) ev.push({ e: 'die', id: c.id, h: u.h, p: c.p, t: c.t, why: 'cargo' });
    const n = c ? 2 : 1;
    if (why === 'drown') S.P[u.p].stats.drowned += n; else if (by != null && by !== u.p) S.P[by].stats.slain += n;
  }
  function claim(S, u, ev) {
    if (u.in != null || UNITS[u.t].cls === 'boat') return;
    const b = bellAt(S, u.h), st = settleAt(S, u.h);
    if (b && b.owner !== u.p && safe(UNITS[u.t].cls, S.elev[u.h], stage(S))) { b.owner = u.p; S.P[u.p].stats.rung++; ev.push({ e: 'ring', h: b.h, p: u.p, great: b.great }); }
    if (st && st.owner !== u.p) {
      if (st.type === 'village') { st.owner = u.p; st.used = 1; ev.push({ e: 'take', h: st.h, p: u.p }); }
      else ev.push({ e: 'siege', h: st.h, p: u.p, of: st.owner });
    }
  }
  function income(S, p, ev) {
    let salt = 0;
    for (const st of S.settle) if (st.owner === p) { st.used = 0; const x = unitAt(S, st.h); if (!x || x.p === p) salt += st.type === 'keep' ? KEEP_SALT : VILLAGE_SALT + (HOUSES[S.P[p].house].village || 0); }
    S.P[p].salt += salt; S.P[p].rited = 0;
    for (const u of S.units) if (u.p === p) {
      u.mvd = u.act = 0;
      const st = u.in == null && settleAt(S, u.h);
      if (st && st.owner === p && u.hp < UNITS[u.t].hp) { u.hp = Math.min(UNITS[u.t].hp, u.hp + HEAL); ev.push({ e: 'heal', id: u.id, h: u.h }); }
    }
    ev.push({ e: 'turn', p, salt });
  }
  function eliminate(S, p, by, ev) {
    S.P[p].alive = 0;
    for (const u of S.units.filter(u => u.p === p)) if (byId(S, u.id)) kill(S, u, null, ev, 'rout');
    for (const st of S.settle) if (st.owner === p) st.owner = by;
    for (const b of S.bells) if (b.owner === p) b.owner = by;
    ev.push({ e: 'fall', p, by });
    const left = S.P.map((x, i) => x.alive ? i : -1).filter(i => i >= 0);
    if (left.length === 1) { S.winner = left[0]; S.how = 'keep'; ev.push({ e: 'win', p: left[0], how: 'keep' }); }
  }
  function endRound(S, ev) {
    const steps = Math.max(0, Math.min(3, 1 + S.shift));
    S.shift = 0; S.round++;
    for (let k = 0; k < steps; k++) {
      const from = S.phase; S.phase = (S.phase + 1) % 6;
      ev.push({ e: 'tide', from, to: S.phase });
      if (S.phase === TOLL_PHASE) for (const p of S.P) if (p.alive) p.due = 1;
    }
    if (!steps) ev.push({ e: 'held' });
    const s = stage(S);
    for (const u of S.units.slice()) if (u.in == null && UNITS[u.t].cls !== 'boat' && !safe(UNITS[u.t].cls, S.elev[u.h], s) && byId(S, u.id)) {
      u.hp -= DROWN; ev.push({ e: 'flood', id: u.id, h: u.h, n: DROWN });
      if (u.hp <= 0) kill(S, u, null, ev, 'drown');
    }
  }
  // Each lord's bells toll at the start of that lord's own turn once the tide is high, so every
  // rival gets exactly one turn to steal a bell before it counts, whoever moves first.
  function toll(S, p, ev) {
    const P = S.P[p]; P.due = 0;
    const own = S.bells.filter(b => b.owner === p), gain = own.reduce((a, b) => a + (b.great ? 2 : 1), 0);
    P.renown += gain; S.tolls = S.tolls.concat([[S.round, ...S.P.map(x => x.renown)]]);
    ev.push({ e: 'toll', p, gain, bells: own.map(b => ({ h: b.h, great: b.great })) });
    if (P.renown >= S.target) { S.winner = p; S.how = 'renown'; ev.push({ e: 'win', p, how: 'renown' }); }
  }
  function apply(S, a) {
    const ev = []; if (S.winner != null) return ev;
    const u = a.u != null ? byId(S, a.u) : null;
    if (a.k === 'move') {
      const r = a.path ? null : reach(S, u), path = a.path || (r.has(a.h) ? pathTo(r, u.h, a.h) : null); if (!path) return ev;
      const x = unitAt(S, a.h), from = u.h;
      u.h = a.h; u.mvd = 1; const was = u.in; u.in = null;
      if (x && x !== u) { u.in = x.id; u.act = 1; }
      const c = cargoOf(S, u); if (c) c.h = a.h;
      ev.push({ e: 'move', id: u.id, path, from, off: was, board: u.in });
      claim(S, u, ev);
    } else if (a.k === 'hit') {
      const d = byId(S, a.v); if (!u || !d) return ev;
      const f = forecast(S, u, d); d.hp -= f.dealt; u.act = 1; u.mvd = 1;
      ev.push({ e: 'hit', id: u.id, v: d.id, from: u.h, h: d.h, n: f.dealt, back: f.back, t: u.t });
      if (d.hp <= 0) kill(S, d, u.p, ev, 'slain');
      else {
        if (f.back) { u.hp -= f.back; if (u.hp <= 0) kill(S, u, d.p, ev, 'slain'); }
        if (f.drag != null) { const from = d.h; d.h = f.drag; const c = cargoOf(S, d); if (c) c.h = d.h; ev.push({ e: 'drag', id: d.id, from, h: d.h }); }
      }
    } else if (a.k === 'recruit') {
      const st = settleAt(S, a.s), h = canRecruit(S, st, a.t); if (h == null) return ev;
      S.P[S.cur].salt -= costOf(S, S.cur, a.t); st.used = 1;
      const n = addUnit(S, S.cur, a.t, h); ev.push({ e: 'recruit', id: n.id, h, p: S.cur, t: a.t });
    } else if (a.k === 'rite') {
      if (!canRite(S, a.r)) return ev;
      const P = S.P[S.cur]; P.salt -= riteCost(S, S.cur, a.r); P.rites++; P.rited = 1;
      if (a.r === 'hold') S.shift--; else if (a.r === 'call') S.shift++;
      else { S.elev = S.elev.slice(); S.elev[a.h] += a.r === 'raise' ? 1 : -1; S.ev = S.ev * 31 + a.h * 2 + (a.r === 'raise' ? 1 : 0) | 0; }
      ev.push({ e: 'rite', r: a.r, h: a.h, p: S.cur });
    } else if (a.k === 'end') {
      let p = S.cur;
      do { p++; if (p >= S.n) { p = 0; endRound(S, ev); if (S.winner != null) return ev; } } while (!S.P[p].alive);
      S.cur = p;
      for (const st of S.settle) if (st.type === 'keep' && st.owner !== p) { const x = unitAt(S, st.h); if (x && x.p === p && S.P[st.home].alive && st.owner === st.home) { eliminate(S, st.home, p, ev); if (S.winner != null) return ev; } }
      if (S.P[p].due) { toll(S, p, ev); if (S.winner != null) return ev; }
      income(S, p, ev);
    }
    return ev;
  }

  // ---------- Computer opponent ----------
  const dcache = new Map(); let dseed = null;
  // Cheapest walking (or sailing) distance from every hex to a target at a given sea stage.
  function distTo(S, target, cls, s) {
    const tag = S.seed + ':' + S.n; if (tag !== dseed || dcache.size > 6000) { dcache.clear(); dseed = tag; }
    const key = S.ev + '|' + target + '|' + cls + s; let d = dcache.get(key); if (d) return d;
    const g = G(S); d = new Float32Array(g.n).fill(99); d[target] = 0; const q = [target];
    while (q.length) { const i = q.shift(); for (const j of g.nb[i]) {
      const e = S.elev[i], c = d[i] + (safe(cls, e, s) ? (e === 4 ? 1.5 : 1) : cls === 'boat' ? 5 : e === 0 ? 9 : 3.5);
      if (c < d[j] - 1e-6) { d[j] = c; q.push(j); } } }
    dcache.set(key, d); return d;
  }
  const BASE = { bell: 1.35, town: 1, unit: 1, danger: .9, pos: 1.25, keep: 1, noise: 0, rites: 1 };

  function evaluate(S, me, w, danger) {
    if (S.winner != null) return S.winner === me ? 1e5 : -1e5;
    let mine = 0, foes = 0, lead = -1e9;
    for (let p = 0; p < S.n; p++) { if (!S.P[p].alive) continue; const v = worth(S, p, w, danger === p); if (p === me) mine = v; else { foes += v; lead = Math.max(lead, v); } }
    const k = S.P.filter(p => p.alive).length - 1;
    return mine - (k > 1 ? .5 * lead + .5 * foes / k : foes);
  }
  function worth(S, p, w, exposed) {
    const g = G(S), P = S.P[p], units = S.units, np = nextPhase(S), s1 = TIDE[np], s2 = TIDE[(np + 2) % 6];
    const until = P.due ? .8 : ((TOLL_PHASE - S.phase + 6) % 6) || 6;
    let v = P.salt * .55 + P.renown * 13 + Math.max(0, P.renown - S.target + 6) * 5;
    let pend = 0; const tg = [];
    for (const b of S.bells) {
      const pts = b.great ? 2 : 1;
      if (b.owner === p) { pend += pts; v += pts * (5 + 11 / until) * w.bell; }
      else tg.push(b.h, pts * (6 + 5 / until) * w.bell, 0);
    }
    if (P.renown + pend >= S.target) v += 45 / until;
    for (const st of S.settle) {
      const x = st.type === 'keep' ? unitAt(S, st.h) : null;
      if (st.owner === p) {
        v += st.type === 'keep' ? 12 : 8.5 * w.town;
        if (st.type === 'keep') {
          if (x && x.p !== p) v -= 80 * w.keep;
          else if (!x) { let near = 9; for (const u of units) if (u.p !== p && u.in == null) near = Math.min(near, g.dist[u.h][st.h] - moveOf(S, u)); if (near <= 0) v -= 26 * w.keep; else if (near <= 2) v -= 5 * w.keep; }
        }
      } else if (st.type === 'village') tg.push(st.h, 7 * w.town, 0);
      else tg.push(st.h, x && x.p !== p ? 5 : 13, 0);
    }
    const best = new Float32Array(tg.length / 3); let solo = 0;
    for (const u of units) {
      if (u.p !== p) continue;
      const T = UNITS[u.t], frac = u.hp / T.hp, val = T.cost * (.45 + .55 * frac) * w.unit * 1.25; v += val;
      const boat = T.cls === 'boat', e = S.elev[u.h];
      if (u.in == null && !boat) {
        if (!safe(T.cls, e, s1)) v -= u.hp <= DROWN ? val * .92 : val * .5 + 1.5;
        else if (!safe(T.cls, e, s2)) v -= .4;
        if (e === 4) v += .5;
      } else if (boat && e > s1) v -= 2.2;
      if (exposed && u.in == null) {
        let sum = 0;
        for (const f of units) if (f.p !== p && f.in == null) {
          const F = UNITS[f.t], reachR = (f.t === 'bombard' ? 0 : F.cls === 'boat' && S.elev[f.h] > s1 ? 0 : moveOf(S, f)) + F.rng;
          if (g.dist[f.h][u.h] <= reachR) sum += Math.max(1, Math.round(F.atk * (.5 + .5 * f.hp / F.hp)) - guard(S, u));
        }
        if (sum) v -= val * Math.min(1, sum / u.hp) * (sum >= u.hp ? .5 : .22) * w.danger;
      }
      if (boat && !units.some(c => c.in === u.id)) {
        // An empty cog wants to sit near its own soldiers or enemy boats
        let m = 9; for (const c of units) if (c.in == null && c !== u && (c.p === p ? UNITS[c.t].cls !== 'boat' : true)) m = Math.min(m, g.dist[c.h][u.h]); v -= m * .15; continue;
      }
      const cls = u.in != null ? 'boat' : T.cls; let top = 0;
      const sp = moveOf(S, u);
      for (let i = 0; i < tg.length; i += 3) {
        let d;
        if (cls === 'boat') { d = Math.min(distTo(S, tg[i], 'boat', s1)[u.h], distTo(S, tg[i], 'boat', stage(S))[u.h]) * .6 + 1.5; }
        else d = .6 * distTo(S, tg[i], cls, s1)[u.h] + .4 * distTo(S, tg[i], cls, s2)[u.h];
        const val2 = tg[i + 1] * Math.pow(.8, d * 2 / sp) * (.5 + .5 * frac);
        if (val2 > best[i / 3]) best[i / 3] = val2; if (val2 > top) top = val2;
      }
      solo += top;
    }
    let cover = 0; for (const b of best) cover += b;
    return v + (cover * .55 + solo * .4) * w.pos;
  }

  function* options(S) {
    const p = S.cur;
    for (const u of S.units) {
      if (u.p !== p || u.act) continue;
      const r = reach(S, u);
      for (const v of targets(S, u)) yield [{ k: 'hit', u: u.id, v: v.id }];
      for (const h of r.keys()) {
        const mv = { k: 'move', u: u.id, h, path: pathTo(r, u.h, h) }; yield [mv];
        const x = unitAt(S, h); if (x) continue;
        if (u.t === 'bombard') continue;
        const oin = u.in; u.in = null; const ts = targets(S, u, h, 1); u.in = oin;
        for (const v of ts) yield [mv, { k: 'hit', u: u.id, v: v.id }];
      }
    }
    if (armySize(S, p) < UNIT_CAP) for (const st of S.settle) if (st.owner === p && !st.used) for (const t in UNITS) if (canRecruit(S, st, t) != null) yield [{ k: 'recruit', s: st.h, t }];
  }
  function bias(S, a) {                             // taste for a mixed army
    if (a.k === 'rite') return -1;
    if (a.k !== 'recruit') return 0;
    const same = S.units.filter(u => u.p === S.cur && u.t === a.t).length, n = armySize(S, S.cur);
    const want = { reeve: 2.6, stilter: 1.6, harpoon: 2, cog: 1.3, bombard: 1.2 }[a.t];
    return want * 1.2 - same * 2 + (n < 5 ? 2 : 0);
  }
  function greedy(S, w, rnd, useRites) {
    const me = S.cur, plan = []; let base = evaluate(S, me, w, me);
    for (let guardN = 0; guardN < (w.max || 30); guardN++) {
      let top = .15, pick = null, after = null;
      const consider = seq => {
        const c = clone(S); for (const a of seq) apply(c, a);
        const val = evaluate(c, me, w, me), gain = val - base + bias(S, seq[0]) + (w.noise ? (rnd() - .5) * w.noise : 0);
        if (gain > top) { top = gain; pick = seq; after = c; base2 = val; }
      };
      let base2 = base;
      for (const seq of options(S)) consider(seq);
      if (useRites && !S.P[me].rited && guardN >= 1) for (const r in RITES) if (canRite(S, r)) {
        const ts = riteTargets(S, r); if (!ts) consider([{ k: 'rite', r }]); else for (const h of ts) consider([{ k: 'rite', r, h }]);
      }
      if (!pick) break;
      plan.push(...pick); S = after; base = base2;
      if (S.winner != null) break;
    }
    return { plan, S };
  }
  // level: calm | choppy | storm. Returns the list of actions for the current player, without the final 'end'.
  function think(S0, level, seed, budget = 1400) {
    const rnd = rng(seed || (S0.seed * 31 + S0.round * 7 + S0.cur)), now = () => typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (typeof level === 'object') return greedy(clone(S0), Object.assign({}, BASE, level), rnd, true).plan;
    if (level === 'calm') return greedy(clone(S0), Object.assign({}, BASE, { max: 7, noise: 14, danger: .2, bell: .8, unit: .8 }), rnd, false).plan;
    if (level === 'choppy') return greedy(clone(S0), Object.assign({}, BASE, { noise: 1 }), rnd, true).plan;
    const me = S0.cur, t0 = now(); let best = null, top = -1e9, seen = new Set();
    for (let i = 0; i < 24 && (i < 2 || now() - t0 < budget); i++) {
      const j = a => i ? 1 + (rnd() * 2 - 1) * a : 1;
      const w = { bell: j(.5), town: j(.4), unit: j(.35), danger: j(.9), pos: j(.4), keep: 1, noise: i ? 2.5 : 0 };
      const { plan, S } = greedy(clone(S0), w, rnd, i % 2 === 0), key = JSON.stringify(plan.map(a => [a.k, a.u, a.h, a.v, a.t, a.r]));
      if (seen.has(key)) continue; seen.add(key);
      const c = clone(S); let val;
      if (c.winner == null) apply(c, { k: 'end' });
      for (let k = 0; k < S0.n - 1 && c.winner == null && c.cur !== me; k++) { const o = greedy(c, BASE, rnd, false).S; for (const x in o) c[x] = o[x]; if (c.winner == null) apply(c, { k: 'end' }); }
      val = evaluate(c, me, BASE, -1);
      if (val > top) { top = val; best = plan; }
    }
    return best || [];
  }

  return { UNITS, HOUSES, RITES, TIDE, PHASES, TOLL_PHASE, DROWN, UNIT_CAP, KEEP_SALT, VILLAGE_SALT, HEAL, grid, rng, stage, flooded, safe, unitAt, settleAt, bellAt, byId, cargoOf, costOf, moveOf, riteCost, nextPhase, clone, newGame, reach, pathTo, targets, guard, forecast, canRecruit, armySize, riteTargets, canRite, apply, evaluate, think, BASE };
})();

if (typeof module !== 'undefined') module.exports = Engine;
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope)
  self.onmessage = e => self.postMessage({ id: e.data.id, plan: Engine.think(e.data.S, e.data.level, e.data.seed, e.data.budget) });
