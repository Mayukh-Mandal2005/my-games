// node test.js   Plays whole matches with computer players, checks that past selves really repeat
// themselves, and then plays over simulated bad connections.
const assert = require('node:assert'); let MA;
for (const f of ['sim', 'bots', 'game', 'sync']) MA = require(`./${f}.js`);
MA.config = { maxPlayers: 6 };
const wire = x => JSON.parse(JSON.stringify(x)); // what arrives after a trip over the network

// Whole matches: points add up, everyone gets a past self every round, numbers stay sane.
for (const n of [2, 4, 6]) {
  let standing = 0, all = 0, saves = 0, biggest = 0; const M = 12;
  for (let m = 0; m < M; m++) {
    const g = new MA.Game(() => {}); for (let i = 0; i < n; i++) g.add({ bot: true }); g.start(); let was = '', t = 0;
    while (g.w.ph !== 'over') {
      g.tick(); assert(++t < 60 * 200, 'a match must end');
      for (const p of g.w.people) assert(MA.open(g.w, p.x, p.y, MA.BODY - 1) && Number.isFinite(p.a), 'nobody ends up inside a wall');
      if (t % 60 === 0) biggest = Math.max(biggest, JSON.stringify(MA.pack(g.w)).length);
      if (g.w.ph === 'done' && was === 'play') {
        assert.equal(g.w.past.length, n * g.round, 'one more past self each, every round');
        const up = g.w.past.filter(q => !q.out).length; assert.equal(Object.values(g.gains).reduce((a, b) => a + b, 0), up, 'every one still standing is a point'); standing += up; all += g.w.past.length;
      }
      was = g.w.ph;
    }
    saves += g.players.reduce((s, p) => s + p.saves, 0); assert.equal(new Set(g.players.map(p => p.k)).size, n, 'no two umbrellas look the same');
  }
  console.log(`${n} players: ${(standing / all * 100).toFixed(0)}% standing at the end of a round, ${(saves / M).toFixed(1)} past selves saved a match, largest update ${biggest} bytes`);
}

// A past self does exactly what the person did: same places, same shots, at the same moments.
{
  const g = new MA.Game(() => {}); g.add({ name: 'A', k: 0 }); g.add({ name: 'B', k: 1 }); g.start(); const path = [], shots = []; g.hooks = { shot: (x, y, id) => id === 1 && shots.push([g.w.age, x, y]) };
  while (g.round === 1 && g.w.ph !== 'done') { g.input(1, { x: Math.cos(g.w.t / 40) * 100, y: Math.sin(g.w.t / 25) * 100, a: g.w.t * 10 % 6000, f: g.w.t % 90 < 5, d: g.w.t % 200 < 5 }); g.tick(); if (g.w.ph === 'play') path[g.w.age] = [g.person(1).x, g.person(1).y]; }
  const tape = MA.unpackTape(wire(MA.packTape(g.tapes.list.find(t => t.id === 1)))); let worst = 0;
  for (let a = 1; a < path.length; a++) { const q = MA.at(tape, a); worst = Math.max(worst, Math.hypot(q.x - path[a][0], q.y - path[a][1])); }
  assert(worst < 9, `past self strays ${worst}`); assert.deepEqual(tape.shots.map(s => s.slice(0, 3)), shots); assert.equal(shots.length, MA.SHOTS); assert(tape.dashes.length > 1);
  console.log(`a past self is never more than ${worst.toFixed(1)} away from where the person was (a person is ${MA.BODY * 2} wide)`);
}

// Fighting yourself: the same day gives the same street, whatever you did before.
{
  const look = noisy => { const g = new MA.Alone(() => {}, 20000); g.add({ name: 'A', k: 0 }); g.start(); const seen = []; for (let r = 0; r < 4; r++) { seen.push([g.w.map, g.w.lamps.map(l => [l.x, l.y]), g.person(1).x]); while (g.w.ph !== 'play') g.tick(); for (let i = 0; i < (noisy ? 50 + r * 20 : 5); i++) { g.input(1, { x: noisy ? 100 : 0, y: 0, a: 0, f: 0, d: 0 }); g.tick(); } g.w.people[0].out = 0; g.w.lamps.forEach(l => { l.on = 0; }); while (g.round === r + 1) g.tick(); } return JSON.stringify(seen); };
  assert.equal(look(false), look(true)); const won = [];
  for (let i = 0; i < 80; i++) { const g = new MA.Alone(() => {}, i + 1); g.add({ bot: true }); g.start(); let t = 0; while (g.w.ph !== 'over') { g.tick(); assert(++t < 60 * 900); } won.push(g.solo.won); }
  won.sort((a, b) => a - b); console.log(`alone: a computer player outlives ${won[8]} to ${won[72]} of itself, usually ${won[40]}`);
}

// Full rooms: people push computers out, never each other.
{ const g = new MA.Game(() => {}); g.add({ name: 'A', k: 0 }); for (let i = 0; i < 9; i++) g.add({ bot: true }); assert.equal(g.players.length, 6); for (let i = 0; i < 5; i++) assert(g.add({ name: 'P' })); assert.equal(g.add({ name: 'late' }), null); }

// The host leaves in round 3: the next player carries on with the scores and the past selves.
{
  const g = new MA.Game(() => {}); g.add({ name: 'Host', k: 0 }); g.add({ name: 'Next', k: 1 }); g.add({ bot: true }); g.start(); while (g.round < 3 || g.w.age < 200) g.tick();
  const tapes = { mid: g.w.mid, list: g.tapes.list.map(t => MA.unpackTape(wire(MA.packTape(t)))) }, h = new MA.Game(() => {}); h.adopt(wire(g.view()), MA.unpack(wire(MA.pack(g.w)), tapes), tapes, 2, 'x');
  for (let i = 0; i < 400; i++) h.tick(); assert.equal(h.round, 3); assert.equal(h.w.past.length, 6); assert.equal(h.get(3).pts, g.get(3).pts); while (h.w.ph !== 'over') h.tick(); assert.equal(h.round, 6);
}

// A guest with lag: how far is the person they see from where the host really has them?
for (const [lag, jitter] of [[25, 5], [60, 20], [120, 40]]) {
  const u = new MA.Guest(2), air = [], post = f => air.push([now + lag + Math.random() * jitter, f]); let now = 0; u.rtt = lag * 2 + jitter;
  const g = new MA.Game((id, m) => { if (id === 2 && m.t === 'tapes') { const s = wire(m); post(() => u.addTapes(s)); } }); g.add({ name: 'Host', k: 0 }); g.add({ name: 'Guest', k: 1 }); for (let i = 0; i < 3; i++) g.add({ bot: true }); g.start();
  const truth = new Map(); let guesses = [], sum = 0, n = 0, jumps = 0, prev = null, wrong = 0, looks = 0;
  for (; now < 60000; now += 1000 / 60) {
    g.tick(); const p = g.person(2); truth.set(g.w.t, g.w.ph === 'play' ? [p.x, p.y] : null);
    if (g.w.t % 3 === 0) { const s = wire(MA.pack(g.w)); post(() => u.news(s, now)); }
    const a = Math.floor(now / 600) * 2.1, inp = u.input = { x: Math.round(Math.cos(a) * 100), y: Math.round(Math.sin(a) * 100), a: Math.round(a * 1000) % 6000, f: now % 1500 < 100 ? 1 : 0, d: now % 2600 < 100 ? 1 : 0 }; if (g.w.t % 2 === 0) post(() => g.input(2, inp));
    for (let i = air.length; i--;) if (air[i][0] <= now) air.splice(i, 1)[0][1]();
    u.advance(now); u.ease(1 / 60); const q = u.w?.people.find(p => p.id === 2); if (!q) continue;
    if (u.w.ph === 'play' && u.w.age > 5) { guesses.push([u.w.t, q.x, q.y]); looks++; if (u.w.past.length !== (u.w.round - 1) * 5) wrong++; }
    guesses = guesses.filter(([t, x, y]) => { if (!truth.has(t)) return true; const r = truth.get(t); if (r) { sum += Math.hypot(r[0] - x, r[1] - y); n++; } return false; });
    const e = u.err.get(2) || [0, 0], at = [q.x + e[0], q.y + e[1]]; if (prev && u.w.ph === 'play' && u.w.age > 5 && Math.hypot(at[0] - prev[0], at[1] - prev[1]) > 40) jumps++; prev = at;
  }
  console.log(`${lag} ms each way: you are ${(sum / n).toFixed(1)} off on average, ${jumps} visible jumps in a minute`); assert(sum / n < 40); assert(jumps < 8); assert.equal(wrong, 0, `guest is missing past selves (${wrong} of ${looks})`);
}
console.log('all good');
