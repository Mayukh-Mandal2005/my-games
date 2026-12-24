// node test.js   Plays whole matches with computer players, then one over a simulated bad connection.
const assert = require('node:assert'); let DK;
for (const f of ['sim', 'bots', 'game', 'sync']) DK = require(`./${f}.js`);
DK.config = { maxPlayers: 8 };
let rounds = 0, ticks = 0, draws = 0, dunks = 0, biggest = 0; const seen = {}, by = {};
for (let m = 0; m < 60; m++) {
  const g = new DK.Game(() => {}), n = 2 + m % 7; for (let i = 0; i < n; i++) g.add({ bot: true }); g.start();
  if (m % 2) { const play = g.play; g.play = w => { play.call(g, w); w.fast = 0; }; } // half of them at the pace people get
  let was = 'ready', t = 0, len = 0;
  while (g.w.ph !== 'over') {
    g.tick(); assert(++t < 60 * 60 * 9, 'a match must end');
    if (g.w.ph === 'play') len++;
    for (const c of g.w.cars) assert(Number.isFinite(c.x + c.y + c.vx + c.vy + c.a), 'numbers stay sane');
    if (g.w.ph === 'done' && was === 'play') { rounds++; ticks += len; by[g.w.tw] = by[g.w.tw] || []; by[g.w.tw].push(len / 60); len = 0; if (!g.win) draws++; }
    if (t % 30 === 0) biggest = Math.max(biggest, JSON.stringify(DK.pack(g.w)).length);
    for (const e of g.w.ev) if (e[1] === 'get') seen[e[3]] = 1; was = g.w.ph;
  }
  dunks += g.players.reduce((s, p) => s + p.dunks, 0);
  assert.equal(new Set(g.players.map(p => p.k)).size, n, 'no two drivers look the same');
}
assert.equal(Object.keys(seen).length, 5, 'every power-up turns up');
console.log(`${rounds} rounds, ${(ticks / rounds / 60).toFixed(1)} s each on average, ${draws} without a winner, ${(dunks / rounds).toFixed(1)} credited dunks a round, largest update ${biggest} bytes`);
for (const k in by) console.log(' ', k, (by[k].reduce((a, b) => a + b) / by[k].length).toFixed(1) + ' s');

// Full rooms: people push computers out, never each other.
{ const g = new DK.Game(() => {}); g.add({ name: 'A', k: 0 }); for (let i = 0; i < 9; i++) g.add({ bot: true }); assert.equal(g.players.length, 8); for (let i = 0; i < 7; i++) assert(g.add({ name: 'P' })); assert.equal(g.add({ name: 'late' }), null); assert.equal(g.players.length, 8); }

// A guest with lag: how far is the car they see from where the host really has it?
for (const [lag, jitter] of [[25, 5], [60, 20], [120, 40]]) {
  const g = new DK.Game(() => {}); g.add({ name: 'Host', k: 0 }); const me = g.add({ name: 'Guest', k: 1 }).id; for (let i = 0; i < 4; i++) g.add({ bot: true }); g.start();
  const u = new DK.Guest(me), wire = []; u.rtt = lag * 2 + jitter; let truth = new Map(), sum = 0, n = 0, jump = 0, prev = null, worst = 0;
  for (let now = 0; now < 60000; now += 1000 / 60) {
    g.tick(); const c = g.car(me); truth.set(g.w.t, c && !c.out && g.w.ph === 'play' ? [c.x, c.y] : null);
    if (g.w.t % 3 === 0) { const s = JSON.parse(JSON.stringify(DK.pack(g.w))); wire.push([now + lag + Math.random() * jitter, () => u.news(s, now0)]); }
    var now0 = now; for (let i = wire.length; i--;) if (wire[i][0] <= now) wire.splice(i, 1)[0][1]();
    const a = Math.floor(now / 700) * 2.1; u.input = { x: Math.round(Math.cos(a) * 60), y: Math.round(Math.sin(a) * 60), r: now % 3000 < 100 ? 1 : 0 };
    const inp = u.input; if (Math.round(now * .06) % 3 === 0) wire.push([now + lag + Math.random() * jitter, () => g.input(me, inp)]);
    u.advance(now); u.ease(1 / 60); const q = u.w?.cars.find(c => c.id === me);
    if (q && truth.get(u.w.t - 0) === undefined) (u.late ||= []).push([u.w.t, q.x, q.y]);
    for (const [t, x, y] of (u.late || []).splice(0)) { const r = truth.get(t); if (r === undefined) (u.hold ||= []).push([t, x, y]); else if (r) { const d = Math.hypot(r[0] - x, r[1] - y); sum += d; n++; } }
    u.late = (u.hold || []).splice(0);
    if (q && !q.out) { const e = u.err.get(me) || [0, 0], p = [q.x + e[0], q.y + e[1]]; if (prev) { const d = Math.hypot(p[0] - prev[0], p[1] - prev[1]); if (d > 45) jump++; worst = Math.max(worst, d); } prev = p; } else prev = null;
  }
  console.log(`${lag} ms each way: own car ${(sum / n).toFixed(1)} units off on average (a car is 68 wide), ${jump} visible jumps in a minute`);
  assert(sum / n < 40); assert(jump < 12);
}
// ---- a new player reading the hint: left alone at the start of round 1 ----
{
  let early = 0; for (let m = 0; m < 60; m++) { const g = new DK.Game(() => {}), me = g.add({ name: 'New', k: 0 }).id; for (let i = 0; i < 4; i++) g.add({ bot: true }); g.start(); while (g.w.ph === 'ready' || g.w.ph === 'play' && g.w.age < 360) g.tick(); if (g.car(me).out) early++; }
  console.log(`standing still, out in the first six seconds: ${early} of 60`); assert(early < 9);
}
console.log('all good');
