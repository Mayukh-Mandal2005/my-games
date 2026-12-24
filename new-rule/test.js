// node test.js   Plays whole matches with computer players, tries every rule, then plays over a simulated bad connection.
const assert = require('node:assert'); let NR;
for (const f of ['rules', 'maps', 'sim', 'sync', 'bots', 'game']) NR = require(`./${f}.js`);
NR.config = { maxPlayers: 8 };
const sane = w => { for (const c of w.folk) assert(Number.isFinite(c.x + c.y + c.vx + c.vy + c.a + c.sz + c.hp), 'numbers stay sane'); };
const human = g => { const play = g.play; g.play = w => { play.call(g, w); w.fast = 0; }; }; // half the matches run at the pace people get

// ---- whole matches ----
let rounds = 0, ticks = 0, draws = 0, outs = 0, biggest = 0, slowest = 0; const lengths = [];
for (let m = 0; m < 40; m++) {
  const g = new NR.Game(() => {}), n = 2 + m % 7; for (let i = 0; i < n; i++) g.add({ bot: true }); g.start(); if (m % 2) human(g);
  let was = 'ready', t = 0, len = 0;
  while (g.w.ph !== 'over') {
    const t0 = performance.now(); g.tick(); slowest = Math.max(slowest, t > 600 ? performance.now() - t0 : 0); sane(g.w); assert(++t < 60 * 60 * 15, 'a match must end');
    if (g.w.ph === 'play') len++;
    if (g.w.ph === 'done' && was === 'play') { rounds++; ticks += len; lengths.push(len / 60); len = 0; if (!g.win) draws++; }
    if (t % 30 === 0) biggest = Math.max(biggest, JSON.stringify(NR.pack(g.w)).length);
    was = g.w.ph;
  }
  assert.equal(g.laws.length, 7, 'eight rounds add seven rules'); assert.equal(new Set(g.laws.map(l => l.r)).size, 7, 'no rule twice');
  outs += g.players.reduce((s, p) => s + p.outs, 0); assert.equal(new Set(g.players.map(p => p.k)).size, n, 'no two people look the same');
}
lengths.sort((a, b) => a - b);
console.log(`${rounds} rounds, ${(ticks / rounds / 60).toFixed(1)} s each on average, longest ${lengths.at(-1).toFixed(0)} s, ${draws} without a winner, ${(outs / rounds).toFixed(1)} credited outs a round, largest update ${biggest} bytes, slowest step ${slowest.toFixed(1)} ms`);

// ---- every rule on its own, on a random terrace ----
const all = [...Object.keys(NR.PLACE), ...Object.keys(NR.WHEN).flatMap(a => Object.keys(NR.THEN).map(b => `${a}>${b}`))], took = {}, quiet = [];
for (const r of all) {
  let sum = 0, lit = 0;
  for (let i = 0; i < 6; i++) {
    const g = new NR.Game(() => {}); for (let j = 0; j < 4; j++) g.add({ bot: true }); g.start(); human(g); g.w.law = [r]; g.champ = 1; g.stand(g.w); let t = 0;
    while (g.w.ph !== 'done') { g.tick(); sane(g.w); assert(++t < 60 * 120, `${r} never ends`); if (g.w.ph === 'play') sum++; }
    if (g.w.lit[0]) lit++;
  }
  took[r] = sum / 6 / 60; if (NR.isMove(r) && !lit) quiet.push(r);
}
const order = Object.entries(took).sort((a, b) => a[1] - b[1]);
console.log(`${all.length} rules tried. Quickest: ${order.slice(0, 4).map(o => `${o[0]} ${o[1].toFixed(0)} s`).join(', ')}. Longest: ${order.slice(-4).map(o => `${o[0]} ${o[1].toFixed(0)} s`).join(', ')}`);
if (quiet.length) console.log('  never set off by computers:', quiet.join(', '));

// ---- the loser's choice ----
{
  const sent = [], g = new NR.Game((id, m) => sent.push([id, m])), a = g.add({ name: 'A', k: 0 }), b = g.add({ name: 'B', k: 1 }); g.handle(a.id, { t: 'start' });
  while (g.w.ph !== 'play') g.tick(); const c = g.body(b.id); c.hp = 1; c.x = 300; c.y = 1000; g.tick(); assert.equal(g.loser, b.id); assert.equal(g.w.ph, 'done');
  g.handle(a.id, { t: 'law', r: 'jump>grow' }); assert.equal(g.written, null, 'only the loser writes');
  const other = Object.keys(NR.PLACE).find(r => !g.offer.includes(r)); g.handle(b.id, { t: 'law', r: other }); assert.equal(g.written, null, 'a place rule must come from the cards');
  for (const bad of ['constructor', 'jump>constructor', '__proto__', '', null, {}]) { g.handle(b.id, { t: 'law', r: bad }); assert.equal(g.written, null); }
  g.handle(b.id, { t: 'law', r: 'jump>grow' }); assert.equal(g.written, 'jump>grow'); assert(!JSON.stringify({ ...g.view(), offer: [] }).includes('jump>grow'), 'secret until it goes up');
  while (g.w.ph === 'done') g.tick(); assert.deepEqual(g.w.law, ['jump>grow']); assert.equal(g.laws[0].by, 'B');
}
// Full rooms: people push computers out, never each other.
{ const g = new NR.Game(() => {}); g.add({ name: 'A', k: 0 }); for (let i = 0; i < 9; i++) g.add({ bot: true }); assert.equal(g.players.length, 8); for (let i = 0; i < 7; i++) assert(g.add({ name: 'P' })); assert.equal(g.add({ name: 'late' }), null); }

// ---- a guest with lag: how far is the person they see from where the host really has them? ----
// The middle value, not the average: after a fall the host picks a random place to come back, which no guest can know until told.
for (const [lag, jitter, law] of [[25, 5, []], [60, 20, []], [120, 40, []], [60, 20, ['ice', 'jump>grow', 'shoot>ring', 'wind']]]) {
  const g = new NR.Game(() => {}); g.add({ name: 'Host', k: 0 }); const me = g.add({ name: 'Guest', k: 1 }).id; for (let i = 0; i < 4; i++) g.add({ bot: true }); g.start(); g.w.law = law;
  const u = new NR.Guest(me), wire = [], truth = new Map(); u.rtt = lag * 2 + jitter; const off = []; let jump = 0, prev = null, late = [], clock = 0;
  for (let now = 0; now < 60000; now += 1000 / 60) {
    clock = now; g.tick(); const c = g.body(me); if (c && g.w.ph === 'play') c.hp = 6; truth.set(g.w.t, c && !c.out && g.w.ph === 'play' ? [c.x, c.y] : null);
    if (g.w.t % 3 === 0) { const s = JSON.parse(JSON.stringify(NR.pack(g.w))); wire.push([now + lag + Math.random() * jitter, () => u.news(s, clock)]); }
    for (let i = wire.length; i--;) if (wire[i][0] <= now) wire.splice(i, 1)[0][1]();
    const a = Math.floor(now / 700); u.input = { x: [100, -100, 0, 100, -100][a % 5], y: 0, a: a * 700 % 3000, j: now % 1100 < 260 ? 1 : 0, s: now % 900 < 60 ? 1 : 0 };
    const inp = u.input; if (Math.round(now * .06) % 2 === 0) wire.push([now + lag + Math.random() * jitter, () => g.handle(me, { t: 'i', ...inp })]);
    u.advance(now); u.ease(1 / 60); const q = u.w?.folk.find(c => c.id === me); if (q) late.push([u.w.t, q.x, q.y]);
    late = late.filter(([t, x, y]) => { const r = truth.get(t); if (r === undefined) return true; if (r) off.push(Math.hypot(r[0] - x, r[1] - y)); return false; });
    if (q && !q.out) { const e = u.err.get(me) || [0, 0], p = [q.x + e[0], q.y + e[1]]; if (prev && Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 45) jump++; prev = p; } else prev = null;
  }
  const mid = off.sort((a, b) => a - b)[off.length >> 1];
  console.log(`${lag} ms each way${law.length ? ' with four rules' : ''}: own person usually ${mid.toFixed(1)} units off (a person is 38 wide), ${jump} visible jumps in a minute`);
  assert(mid < 19);
}
console.log('all good');
