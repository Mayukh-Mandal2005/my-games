// node test.js   Plays whole days with computer players, then one over simulated bad connections.
const assert = require('node:assert'); let FI;
for (const f of ['sim', 'bots', 'game', 'sync']) FI = require(`./${f}.js`);
FI.config = { maxPlayers: 8 };
const days = Number(process.argv[2]) || 16, total = {}, falls = {}; let biggest = 0;
for (let d = 0; d < days; d++) {
  const g = new FI.Game(() => {}), n = 1 + d % 8; for (let i = 0; i < n; i++) g.add({ bot: true });
  for (let i = 0; i < 120; i++) g.tick(); g.start(); let t = 0, seen = 0;
  while (g.w.ph !== 'over') {
    g.tick(); assert(++t < 60 * 60 * 12, 'a day must end'); assert(g.w.b.every(Number.isFinite), 'numbers stay sane');
    assert(g.own.every(o => o.length > 0), 'every limb has somebody');
    for (const e of g.w.ev) if (e[0] > seen) { seen = e[0]; if (e[1] === 'fall') falls[e[3]] = (falls[e[3]] || 0) + 1; }
    if (t % 40 === 0) biggest = Math.max(biggest, FI.pack(g.w).length);
  }
  assert.equal(g.stars.length, 5); g.stars.forEach((s, i) => (total[FI.JOBS[i].id] ||= []).push(s));
}
for (const id in total) { console.log(id.padEnd(6), 'stars', total[id].join(' ')); assert(total[id].filter(s => s > 0).length > days * .6, `${id} can be done`); }
console.log('falls', JSON.stringify(falls), ' largest update', biggest, 'bytes'); assert(biggest < 1800);

// People come and go in the middle of a job: every limb always belongs to somebody.
{ const g = new FI.Game(() => {}), ids = []; for (let i = 0; i < 4; i++) ids.push(g.add({ name: 'P' + i }).id); g.start(); for (let i = 0; i < 300; i++) g.tick();
  const each = () => { assert(g.own.every(o => o.length)); for (const p of g.on) assert(g.load(p.id) > 0, 'everyone has a limb'); };
  each(); g.leave(ids[1]); each(); g.leave(ids[2]); each(); g.back(ids[1]); each(); for (let i = 0; i < 5; i++) { g.add({ name: 'late' }); each(); } g.leave(ids[0]); each();
  // Two on one limb: it goes to the middle of what they ask for.
  const l = g.own.findIndex(o => o.length > 1), [a, b] = g.own[l]; g.input(a, { [l]: [1, 40, 0] }); g.input(b, { [l]: [1, -20, 0] }); g.gather(); assert.equal(g.w.lim[l].x, 10);
  g.input(a, { [l]: ['x', 'NaN', 1e9], 7: [1, 1, 1] }); g.gather(); assert(Math.abs(g.w.lim[l].y) <= 130); }

// Doing nothing is safe, and lifting both feet is not.
{ const w = FI.newWorld(); FI.startJob(w, 0, 4); for (let i = 0; i < 900; i++) FI.step(w, true); assert(!w.ev.some(e => e[1] === 'fall'), 'standing still is safe');
  for (const l of [2, 3]) w.lim[l].on = 1; for (let i = 0; i < 40; i++) FI.step(w, true); assert(w.limp > 0, 'no feet, no standing'); for (let i = 0; i < 200; i++) { w.lim[2].on = w.lim[3].on = 0; FI.step(w, true); } assert(!w.limp && w.lim[2].at && w.lim[3].at, 'and up again'); assert(w.b[1] < -100); }

// A guest with lag: how far is the body they see from where the host really has it?
for (const [lag, jitter] of [[25, 5], [60, 20], [120, 40]]) {
  const g = new FI.Game(() => {}); g.add({ name: 'Host' }); const me = g.add({ name: 'Guest' }).id; g.add({ bot: true }); g.add({ bot: true }); g.start(); g.shift = 0; g.deal();
  const u = new FI.Guest(), wire = [], truth = new Map(), late = []; u.rtt = lag * 2 + jitter; const mine = g.own.findIndex(o => o.includes(me)); let sum = 0, n = 0, jumps = 0, prev = null;
  for (let now = 0; now < 60000; now += 1000 / 60) {
    g.tick(); truth.set(g.w.t, g.w.b.slice()); if (g.w.t % 3 === 0) { const s = FI.pack(g.w); wire.push([now + lag + Math.random() * jitter, x => u.news(s, x)]); }
    for (let i = wire.length; i--;) if (wire[i][0] <= now) wire.splice(i, 1)[0][1](now);
    const a = now / 400, on = now % 1500 < 900 ? 1 : 0, q = { [mine]: [on, Math.round(Math.cos(a) * 60), Math.round(Math.sin(a) * 60)] }; u.pulls = q; if (Math.round(now * .06) % 3 === 0) wire.push([now + lag + Math.random() * jitter, () => g.input(me, q)]);
    u.advance(now); u.ease(1 / 60); if (!u.w) continue; late.push([u.w.t, u.w.b[(mine + 3) * 4], u.w.b[(mine + 3) * 4 + 1]]);
    while (late.length && truth.has(late[0][0])) { const [t, x, y] = late.shift(), r = truth.get(t); sum += Math.hypot(r[(mine + 3) * 4] - x, r[(mine + 3) * 4 + 1] - y); n++; }
    const p = [u.w.b[0] + u.err[0], u.w.b[1] + u.err[1]]; if (prev && Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 45) jumps++; prev = p;
  }
  console.log(`${lag} ms each way: own limb ${(sum / n).toFixed(1)} units off on average (the body is 290 tall), ${jumps} visible jumps in a minute`); assert(sum / n < 40); assert(jumps < 8);
}
// ---- the road alone: one mouse, so one limb at a time, and 0.4 seconds to change limbs ----
{
  let home = 0; const OFF = { on: 0, x: 0, y: 0 }, R = FI.ROAD;
  for (let r = 0; r < 40; r++) {
    const w = FI.newWorld(), minds = [{}, {}, {}, {}]; FI.startJob(w, 1, 1); let held = -1, busy = 0;
    const stoppable = () => { const c = w.s.cars[Math.floor((FI.at(w, 0).x + 100 - R.from) / R.lane)]; return !!c && c.k > 0 && c.k < 4 && c.z > .12 && !c.stop; };
    for (let t = 0; t < 60 * 110 && w.ph !== 'done'; t++) {
      let q = OFF;
      if (w.ph === 'play') {
        if (busy > 0) busy--; else if (held < 0) held = stoppable() ? 1 : [2, 3].find(l => FI.think(w, l, minds[l])?.on) ?? -1;
        if (held >= 0) { q = FI.think(w, held, minds[held]); if (!q?.on || held === 1 && !stoppable()) { minds[held].on = 0; q = OFF; held = -1; busy = 24; } }
      }
      w.lim.forEach((l, i) => { l.on = i === held && q.on ? 1 : 0; if (l.on) { l.x = q.x; l.y = q.y; } }); FI.step(w, true);
    }
    if (w.stars) home++;
  }
  console.log(`crossing the road alone with one mouse: ${home} of 40 get there`); assert(home > 30);
}
console.log('all good');
