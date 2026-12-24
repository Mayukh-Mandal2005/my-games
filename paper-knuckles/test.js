// Plays whole matches without a browser: node test.js [matches]
const assert = require('assert');
for (const f of ['sim', 'drawings', 'engine', '../shared/net']) require('./' + f + '.js');
const PK = globalThis.PK; let clock = 0; const box = {};
const make = () => { clock = 0; for (const k in box) delete box[k]; return new PK.Game({ now: () => clock, send: (id, m) => { const b = box[id] ??= []; b.push(JSON.parse(JSON.stringify(m))); if (b.length > 400) b.splice(0, 200); } }); };
const last = id => box[id].filter(m => m.t === 'v').at(-1).s;
const until = (g, ok, bots, max = 900000) => { for (let t = 0; t < max && !ok(); t += 50) { clock += 50; bots?.tick(); g.tick(); } assert(ok(), 'timed out in ' + g.phase); };
let n = 0; const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
const cat = () => PK.ready('cat', 100);

test('drawings: ink budget is kept and rubbish is refused', () => {
  for (const d of PK.drawingNames) { assert(PK.inkUsed(PK.ready(d, 100)) <= 100); assert(PK.fighterName(PK.ready(d, 100))); }
  for (const d of [null, 5, {}, { s: 1, e: [] }]) assert.equal(PK.cleanDesign(d, 100), null);
  const d = PK.cleanDesign({ s: [{ c: 99, p: [NaN, 1e9, -5, 'x'] }, { c: 1, p: 'no' }, null], e: ['a'] }, 100);
  assert.deepEqual(d.s, [{ c: 0, p: [15, 585, 15, 15] }].map(s => ({ ...s, p: s.p }))); assert.equal(d.e.length, 4);
});
test('red hurts, eyes decide it, and knockouts are credited', () => {
  const s = new PK.Sim([{ id: 'a', design: { s: [{ c: 1, p: [100, 300, 500, 300] }], e: [300, 250, 330, 250] } }, { id: 'b', design: { s: [], e: [290, 300, 320, 300] } }], 0, { shrink: 1e9 });
  for (let i = 0; i < 60 * 60 && s.left().length > 1; i++) { s.step(1 / 60); if (i % 60 === 0) s.leap('a', s.f[1].x, s.f[1].y); }
  assert.equal(s.left()[0].id, 'a'); assert.equal(s.f[0].kos, 1); assert.deepEqual(s.outs, ['b']);
});
test('green grows back, and the shape survives packing', () => {
  const s = new PK.Sim([{ id: 'a', design: { s: [{ c: 3, p: [100, 300, 500, 300] }], e: [300, 250, 330, 250] } }], 0, { shrink: 1e9 }), f = s.f[0];
  s.hurt(f, f.b[3], 9, null); assert(!f.b[3].on); for (let i = 0; i < 300; i++) s.step(1 / 60); assert(f.b[3].on);
  const bits = f.b.map((_, i) => i % 3 === 0); assert.deepEqual(PK.unpack(PK.pack(bits), bits.length), bits);
});
test('only the host starts; drawings close early when everyone is ready', () => {
  const g = make(), a = g.add({ name: 'Ann' }), b = g.add({ name: 'Ann' }); assert.notEqual(a.name, b.name);
  g.handle(b.id, { t: 'start' }); assert.equal(g.phase, 'lobby'); g.handle(a.id, { t: 'start' }); assert.equal(g.phase, 'draw');
  g.handle(a.id, { t: 'design', k: g.key, d: { s: [], e: [1, 1, 1, 1] }, done: true }); assert(!a.ready, 'an empty page is not a fighter');
  for (const p of [a, b]) g.handle(p.id, { t: 'design', k: g.key, d: cat(), done: true }); g.tick(); assert.equal(g.phase, 'intro');
  assert(box[b.id].some(m => m.t === 'd' && m.d[a.id])); until(g, () => g.phase === 'fight');
  g.handle(a.id, { t: 'leap', k: g.key, x: 'x', y: null }); g.handle(a.id, { t: 'leap', k: g.key, x: 900, y: 300 }); assert(g.sim.f.every(f => Number.isFinite(f.x)));
});
test('people who never draw still get a fighter; late arrivals join the next round', () => {
  const g = make(), a = g.add({ name: 'A' }), b = g.add({ name: 'B' }); g.start(); until(g, () => g.phase === 'fight'); assert(a.design.s.length && b.design.s.length);
  const c = g.add({ name: 'C' }); assert.equal(g.sim.f.length, 2); until(g, () => g.phase === 'draw' && g.round === 2); assert.equal(last(c.id).ph, 'draw'); assert(g.ink(c) > 100);
});
test('leaving, and handing over a room in the middle of a fight', () => {
  const g = make(), ps = ['A', 'B', 'C'].map(name => g.add({ name })); g.start(); until(g, () => g.phase === 'fight'); ps[1].score = 4; g.change(); g.flush(); const v = last(ps[1].id), d = g.designs().d;
  const h = make(); h.adopt(v, d, ps[1].id, 't'); assert.equal(h.phase, 'pause'); h.back(ps[2].id); until(h, () => h.phase === 'fight'); assert.equal(h.sim.f.length, 2); assert.equal(h.get(ps[1].id).score, 4); assert.equal(h.round, 1); assert.equal(h.arena, v.arena);
  h.leave(ps[2].id); h.tick(); assert.equal(h.phase, 'lobby');
});
test('long messages survive being split up, in any order', () => { let got; const read = ROOMS.joiner(m => { got = m; }), m = { t: 'd', x: Array(4000).fill('é“') }; ROOMS.split(m, 2600).reverse().forEach(read); assert.deepEqual(got, m); read('not json'); read('null'); });
const N = +process.argv[2] || 12;
test(N + ' full matches with computer players', () => {
  for (let i = 0; i < N; i++) {
    const g = make(); g.add({ name: 'Me', bot: true }); for (let k = 0; k < 1 + i % 7; k++) PK.addBot(g); g.start(); const bots = new PK.Bots(g);
    until(g, () => { if (g.sim) for (const f of g.sim.f) assert(Number.isFinite(f.x) && f.x > -60 && f.x < PK.W + 60 && f.y < PK.H, 'a fighter left the arena'); return g.phase === 'over'; }, bots);
    assert(g.players.some(p => p.score > 0) && g.round === 3);
  }
});
console.log(n + ' tests passed');
