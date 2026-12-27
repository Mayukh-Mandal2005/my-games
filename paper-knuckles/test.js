// Plays whole matches without a browser: node test.js [matches]
const assert = require('assert');
for (const f of ['sim', 'drawings', 'engine', '../shared/net']) require('./' + f + '.js');
const PK = globalThis.PK; let clock = 0; const box = {};
const make = () => { clock = 0; for (const k in box) delete box[k]; return new PK.Game({ now: () => clock, send: (id, m) => { const b = box[id] ??= []; b.push(JSON.parse(JSON.stringify(m))); if (b.length > 400) b.splice(0, 200); } }); };
const last = id => box[id].filter(m => m.t === 'v').at(-1).s;
const until = (g, ok, bots, max = 900000) => { for (let t = 0; t < max && !ok(); t += 50) { clock += 50; bots?.tick(); g.tick(); } assert(ok(), 'timed out in ' + g.phase); };
let n = 0; const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
const cat = () => PK.ready('cat');

test('drawings: every ink has its own budget, and rubbish is refused', () => {
  for (const d of PK.drawingNames) { PK.inkUsed(PK.ready(d)).forEach((n, c) => assert(n <= PK.INK[c], d)); assert(PK.fighterName(PK.ready(d))); }
  { const taken = []; for (const d of PK.drawingNames.slice(0, 8)) taken.push(...PK.fighterName(PK.ready(d), d, taken).split(' ')); assert.strictEqual(new Set(taken).size, taken.length); }
  for (const d of [null, 5, {}, { s: 1, e: [] }]) assert.equal(PK.cleanDesign(d, PK.INK), null);
  const d = PK.cleanDesign({ s: [{ c: 99, p: [NaN, 1e9, -5, 'x'] }, { c: 1, p: 'no' }, null], e: ['a'] }, PK.INK);
  assert.deepEqual(d.s, [{ c: 0, p: [15, 585, 15, 15] }]); assert.equal(d.e.length, 4);
  const greedy = PK.cleanDesign({ s: [{ c: 0, p: [20, 20, 580, 20, 580, 580, 20, 580] }, { c: 0, p: [300, 300, 400, 300] }, { c: 1, p: [300, 300, 400, 300] }], e: [1, 1, 1, 1] }, [40, 5, 5, 0]);
  assert.deepEqual(PK.inkUsed(greedy), [greedy.s[0] ? PK.inkUsed(greedy)[0] : 0, PK.inkUsed(greedy)[1], 0, 0]); assert(PK.inkUsed(greedy)[0] <= 40 && PK.inkUsed(greedy)[1] >= 1, 'a big body leaves the ink for arms alone');
});
const body = { c: 0, p: Array.from({ length: 25 }, (_, i) => [305 + 100 * Math.cos(i / 24 * 6.283), 215 + 100 * Math.sin(i / 24 * 6.283)]).flat().map(Math.round) }, e = [270, 210, 345, 210], kinds = d => PK.rig(d).limbs.map(l => l.k).sort().join();
test('arms and legs are found in all kinds of drawings', () => {
  assert.equal(kinds({ s: [body, { c: 2, p: [270, 310, 260, 440] }, { c: 2, p: [440, 440, 345, 310] }, { c: 1, p: [560, 150, 405, 215] }], e }), 'arm,leg,leg'); // drawn from either end
  assert.equal(kinds({ s: [body, { c: 2, p: [200, 460, 305, 315, 400, 460] }], e }), 'leg,leg');              // both legs in one line
  assert.equal(kinds({ s: [body, { c: 1, p: [235, 145, 220, 60, 270, 105, 305, 40, 340, 105, 390, 60, 375, 145] }], e }), ''); // a crown stays on
  assert.equal(kinds({ s: [body, { c: 1, p: [405, 215, 500, 215] }, { c: 1, p: [500, 180, 540, 215, 500, 250] }], e }), 'arm'); // the hand belongs to the arm
  assert.equal(kinds({ s: [body], e }), ''); assert.equal(kinds(PK.finish({ s: [body], e }, PK.INK)), 'arm,arm,leg,leg'); // out of time
  for (const n of PK.drawingNames) { const k = kinds(PK.ready(n)); assert(k.includes('arm') && k.includes('leg'), n + ' has ' + k); }
});
test('it walks on its legs, jumps, and stands on things', () => {
  const s = new PK.Sim([{ id: 'a', design: PK.ready('king') }], 0, { shrink: 1e9 }), f = s.f[0], run = (sec, ok = () => false) => { for (let i = 0; i < sec * 60 && !ok(); i++) s.step(1 / 60); };
  run(1); assert(!f.air); const y = f.y; s.order('a', { x: 300, y }); run(3); assert(Math.abs(f.x - 300) < 30 && !f.air && f.face === -1); const feet = f.y + f.foot; assert(Math.abs(feet - PK.FLOOR) < 1);
  s.order('a', { x: 620, y: 420 }); run(4, () => !f.air && f.on && f.on.k === 'ruler'); if (f.on.k !== 'ruler') { s.order('a', { x: 700, y: 420 }); run(3, () => !f.air && f.on.k === 'ruler'); } assert.equal(f.on.k, 'ruler');
  s.order('a', { dir: 1 }); run(2); assert(f.x > 1000 && f.on.k === 'floor');
});
test('arms do the hitting, eyes decide it, and knockouts are credited', () => {
  const s = new PK.Sim([{ id: 'a', design: PK.ready('king') }, { id: 'b', design: { s: [body], e } }], 0, { shrink: 1e9 }), seen = [];
  for (let i = 0; i < 60 * 40 && s.left().length > 1; i++) { s.step(1 / 60); if (i % 30 === 0) s.order('a', { foe: 1 }); seen.push(...s.events); s.events = []; if (s.f[1].alive) assert.equal(s.f[1].eyes, s.f[1].hp < s.f[1].life / 2 ? 1 : 2); }
  assert.equal(s.left()[0].id, 'a'); assert.equal(s.f[0].kos, 1); assert.deepEqual(s.outs, ['b']); assert.equal(s.f[0].hp, s.f[0].life); assert(seen.some(q => q[0] === 'e') && seen.some(q => q[0] === 'h' && q[5] === 1 && q[6] === 0));
});
test('weapons: each one hurts in its own way, and the special needs time', () => {
  const duel = w => { const s = new PK.Sim([{ id: 'a', design: { ...PK.ready('king'), w } }, { id: 'b', design: PK.ready('cat') }], 0, { shrink: 1e9 }), seen = [], run = (sec, ok = () => false) => { for (let i = 0; i < sec * 120 && !ok(); i++) { s.step(1 / 120); seen.push(...s.events); s.events = []; } }; run(1); return { s, seen, run, a: s.f[0], b: s.f[1] }; };
  for (const w of [0, 1, 2, 3]) { const { s, run, a, b, seen } = duel(w); const hp = b.hp; for (let i = 0; i < 60 && b.hp === hp; i++) { s.order('a', { foe: 1 }); run(.3); } assert(b.hp < hp, 'weapon ' + w); assert.equal(seen.find(q => q[0] === 'h' && q[6] === 0 && q[4] % 2 + (q[4] === 4))[4], w === 2 ? 4 : 1, 'weapon ' + w); assert.equal(a.wn, w); }
  const far = duel(2); far.a.x = 300; far.b.x = 800; far.a.face = 1; far.s.order('a', { hit: 1 }); far.run(2); assert(far.seen.some(q => q[0] === 'q') && far.b.hp < far.b.life && far.a.x < 420, 'the gun hits from far away');
  const t = duel(1); t.a.x = 300; t.b.x = 900; t.s.order('a', { power: 1 }); t.run(.3); assert(!t.seen.some(q => q[0] === 'y'), 'not ready at the start'); t.run(8); const hp = t.b.hp; t.s.order('b', { dir: 0 }); t.s.order('a', { power: 1 }); t.run(2.5); assert(t.seen.some(q => q[0] === 'z') && t.b.hp < hp, 'lightning'); const n = t.seen.filter(q => q[0] === 'y').length; t.s.order('a', { power: 1 }); t.run(1); assert.equal(t.seen.filter(q => q[0] === 'y').length, n, 'needs time again');
  const k = duel(0); k.a.x = 700; k.b.x = 760; k.a.face = 1; k.s.order('a', { kick: 1 }); k.run(1); assert(k.seen.some(q => q[0] === 'h' && q[4] === 3), 'a kick');
  for (const w of [-1, 7, 1.5, 'gun', null, {}]) assert.equal(PK.cleanDesign({ ...PK.ready('cat'), w }, PK.INK).w, 0); assert.equal(PK.cleanDesign({ ...PK.ready('cat'), w: 3 }, PK.INK).w, 3);
});
test('frying pan, bow and glow sword: each hits, and each special lands', () => {
  for (const w of [4, 5, 6]) {
    const duel = () => { const s = new PK.Sim([{ id: 'a', design: { ...PK.ready('king'), w } }, { id: 'b', design: PK.ready('cat') }], 0, { shrink: 1e9 }), seen = [], run = sec => { for (let i = 0; i < sec * 120; i++) { s.step(1 / 120); seen.push(...s.events); s.events = []; } }; run(1); return { s, seen, run, a: s.f[0], b: s.f[1] }; };
    const d = duel(); for (let i = 0; i < 60 && d.b.hp === d.b.life; i++) { d.s.order('a', { foe: 1 }); d.run(.3); } assert(d.b.hp < d.b.life, 'weapon ' + w);
    const p = duel(); p.run(8); p.a.x = 600; p.b.x = 820; p.a.face = 1; const hp = p.b.hp; p.s.order('a', { power: 1 }); p.run(3); assert(p.seen.some(q => q[0] === 'y') && p.b.hp < hp, 'special ' + w);
  }
});
test('a leg that is cut through falls off and the creature gets slower; an arm keeps a stump', () => {
  const s = new PK.Sim([{ id: 'a', design: PK.ready('king') }, { id: 'b', design: PK.ready('cat') }], 0, { shrink: 1e9 }), f = s.f[0], leg = f.rig.limbs.findIndex(l => l.k === 'leg'), speed = f.speed;
  f.b[f.rig.limbs[leg].runs[0][2]].on = false; s.loose(f); s.shape(f); assert(s.events.some(q => q[0] === 'c' && q[3] === leg)); assert.equal(f.legs, 1); assert(f.speed < speed);
  for (let i = 0; i < 40; i++) { f.hp = Math.max(f.hp, 20); s.lay(f); const tip = f.b.filter(b => b.limb >= 0 && f.rig.limbs[b.limb].k === 'arm' && b.on).at(-1); s.hurt(f, 6, tip.x, tip.y, null); } assert(f.arms > 0);
});
test('healing ink brings life back, and the shape survives packing', () => {
  const s = new PK.Sim([{ id: 'a', design: { s: [body, { c: 3, p: [250, 260, 360, 260] }], e } }], 0, { shrink: 1e9 }), f = s.f[0]; s.lay(f); s.hurt(f, 30, f.x + 40, f.y, null); const hp = f.hp, left = f.b.filter(b => b.on).length;
  for (let i = 0; i < 60 * 40; i++) s.step(1 / 60); assert(f.hp > hp + 10 && f.b.filter(b => b.on).length > left);
  const bits = f.b.map((_, i) => i % 3 === 0); assert.deepEqual(PK.unpack(PK.pack(bits), bits.length), bits);
});
test('only the host starts; drawings close early when everyone is ready', () => {
  const g = make(), a = g.add({ name: 'Ann' }), b = g.add({ name: 'Ann' }); assert.notEqual(a.name, b.name);
  g.handle(b.id, { t: 'start' }); assert.equal(g.phase, 'lobby'); g.handle(a.id, { t: 'start' }); assert.equal(g.phase, 'draw');
  g.handle(a.id, { t: 'design', k: g.key, d: { s: [], e: [1, 1, 1, 1] }, done: true }); assert(!a.ready, 'an empty page is not a fighter');
  for (const p of [a, b]) g.handle(p.id, { t: 'design', k: g.key, d: cat(), done: true }); g.tick(); assert.equal(g.phase, 'intro');
  assert(box[b.id].some(m => m.t === 'd' && m.d[a.id])); until(g, () => g.phase === 'fight');
  for (const m of [{ x: 'x', y: null }, { foe: 99 }, { foe: 0 }, { dir: 7 }, { x: 900, y: 300 }]) g.handle(a.id, { t: 'go', k: g.key, ...m }); assert(g.sim.f.every(f => Number.isFinite(f.x)));
});
test('people who never draw still get a fighter; late arrivals join the next round', () => {
  const g = make(), a = g.add({ name: 'A' }), b = g.add({ name: 'B' }); g.start(); until(g, () => g.phase === 'fight'); assert(a.design.s.length && b.design.s.length);
  const c = g.add({ name: 'C' }); assert.equal(g.sim.f.length, 2); until(g, () => g.phase === 'draw' && g.round === 2); assert.equal(last(c.id).ph, 'draw'); assert(g.ink(c)[0] > PK.INK[0] && g.ink(c)[3] > 0);
});
test('leaving, and handing over a room in the middle of a fight', () => {
  const g = make(), ps = ['A', 'B', 'C'].map(name => g.add({ name })); g.start(); until(g, () => g.phase === 'fight'); ps[1].score = 4; g.change(); g.flush(); const v = last(ps[1].id), d = g.designs().d;
  const h = make(); h.adopt(v, d, ps[1].id, 't'); assert.equal(h.phase, 'pause'); h.back(ps[2].id); until(h, () => h.phase === 'fight'); assert.equal(h.sim.f.length, 2); assert.equal(h.get(ps[1].id).score, 4); assert.equal(h.round, 1); assert.equal(h.arena, v.arena);
  h.leave(ps[2].id); h.tick(); assert.equal(h.phase, 'lobby');
});
test('long messages survive being split up, in any order', () => { let got; const read = ROOMS.joiner(m => { got = m; }), m = { t: 'd', x: Array(4000).fill('é“') }; ROOMS.split(m, 2600).reverse().forEach(read); assert.deepEqual(got, m); read('not json'); read('null'); });
test('alone against the computer: one more opponent in each fight', () => {
  const g = make(); g.ladder = true; g.add({ name: 'Me' }); PK.addBot(g); const bots = new PK.Bots(g), sizes = []; g.start(); for (let r = 1; r <= 3; r++) { until(g, () => g.phase === 'fight' && g.round === r, bots); sizes.push(g.sim.f.length); } assert.deepEqual(sizes, [2, 3, 4]);
  until(g, () => g.phase === 'over', bots); g.handle(g.host, { t: 'start' }); assert.equal(g.players.length, 2);
});
test('the computer tries harder after an easy win, and forgets it in a new match', () => {
  const g = make(); g.ladder = true; const me = g.add({ name: 'Me' }); PK.addBot(g); const bots = new PK.Bots(g); g.start(); until(g, () => g.phase === 'fight', bots);
  for (const f of g.sim.f) if (f.id !== me.id) g.sim.hurt(f, 1e6, f.x, f.y); until(g, () => g.phase === 'result', bots); assert.equal(g.sharp, 1);
  g.lobby(); g.ladder = true; PK.addBot(g); g.start(); assert.equal(g.sharp, 0);
});
test('a boss or a friend\u2019s fighter: one fight, against that drawing', () => {
  require('./bosses.js'); const g = make(); g.rival = PK.bossRival(4); const me = g.add({ name: 'Me' }), bots = new PK.Bots(g); g.start(); until(g, () => g.phase === 'fight', bots);
  const boss = g.sim.f.find(f => f.id !== me.id); assert.equal(g.sim.f.length, 2); assert.equal(g.sim.twist, 'glass'); assert.ok(boss.life > g.sim.f.find(f => f.id === me.id).life); until(g, () => g.phase === 'over', bots);
  const d = PK.ready(PK.drawingNames[0], PK.INK, 2), back = PK.unpackFighter(PK.packFighter(d)); assert.equal(back.s.length, d.s.length); assert.equal(back.w, 2); assert.equal(PK.unpackFighter('!!'), null);
});
const N = +process.argv[2] || 12;
test(N + ' full matches with computer players', () => {
  for (let i = 0; i < N; i++) {
    const g = make(); g.add({ name: 'Me', bot: true }); for (let k = 0; k < 1 + i % 7; k++) PK.addBot(g); g.start(); const bots = new PK.Bots(g);
    until(g, () => { if (g.sim) for (const f of g.sim.f) assert(Number.isFinite(f.x) && f.x > -60 && f.x < PK.W + 60 && f.y < PK.H, 'a fighter left the arena'); return g.phase === 'over'; }, bots);
    assert(g.players.some(p => p.score > 0) && g.round === 3);
  }
});
console.log(n + ' tests passed');
