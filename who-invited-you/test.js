// Plays whole games with computer players and checks the rules: node test.js
const WY = require('./map.js'); require('./engine.js'); require('./bots.js');
const assert = require('assert');
let T = 1e6; const now = () => T;
const make = (extra = {}) => { const box = { sent: [], cast: [] }; const g = new WY.Game({ now, send: (id, m) => box.sent.push([id, m]), cast: m => box.cast.push(m), ...extra }); return { g, box, bots: new WY.Bots(g) }; };
const run = (x, ms, each) => { for (const end = T + ms; T < end;) { T += 50; x.bots.tick(); x.g.tick(); each?.(); } };

// Every spot can be reached, and paths never cross furniture.
for (const a of [...WY.SPOTS, WY.GATE, WY.FLOOR]) for (const b of [...WY.SPOTS, WY.GATE, WY.FLOOR]) {
  assert(WY.free(a.x, a.y)); let [x, y] = [a.x, a.y]; const p = WY.path(x, y, b.x, b.y); for (const q of p) { assert(WY.sees(x, y, ...q), 'path crosses furniture'); [x, y] = q; } assert(x === b.x && y === b.y);
}
// Positions survive packing.
{ const c = [{ x: 1739.75, y: 222.5, left: true, dance: true, gone: false, stun: true, moving: true }]; assert.deepStrictEqual(WY.unpack(WY.pack(c)), c); }

// Nobody is told who the crashers are.
{
  const x = make(); const a = x.g.add({ name: 'A' }), b = x.g.add({ name: 'B' }); x.g.add({ name: 'C' }); x.g.start(); run(x, 9000);
  assert(x.g.phase === 'play'); const h = x.g.hunters[0], s = JSON.stringify(x.g.view(h)); const v = x.g.view(h);
  assert(!v.tasks.length && !v.who.length && !s.includes('npc')); assert(Object.keys(v.sp).length === 1);
  for (const p of x.g.players) if (p.id !== h) { const w = x.g.view(p.id); assert(w.tasks.length === 4 && w.cid >= 0 && !w.who.length); assert(!new RegExp(`"cid":${w.cid}\\b`).test(s)); }
  // A wrong guess costs patience; a right one makes a cousin; far away does nothing.
  const H = x.g.get(h), hc = x.g.chars[H.cid], npc = x.g.chars.findIndex(c => c.npc && !c.gone), q = x.g.players.find(p => p.role === 'crasher'), qc = x.g.chars[q.cid], was = q.cid;
  hc.x = 100; hc.y = 1100; x.g.chars[npc].x = 1600; x.g.handle(h, { t: 'acc', c: npc }); assert(x.g.patience === 5);
  hc.x = x.g.chars[npc].x; hc.y = x.g.chars[npc].y; x.g.handle(h, { t: 'acc', c: npc }); assert(x.g.patience === 4 && hc.stun);
  x.g.handle(q.id, { t: 'acc', c: npc }); assert(x.g.patience === 4);
  hc.stun = false; hc.x = qc.x; hc.y = qc.y; x.g.handle(h, { t: 'acc', c: was }); assert(q.st === 'caught' && q.role === 'cousin' && qc.gone && H.score > 0);
  // Rubbish messages are ignored.
  for (const m of [null, 1, {}, { t: 'mv' }, { t: 'mv', p: ['a', NaN] }, { t: 'mv', p: [900, 700], q: [[1e9, 2], 'x', null], d: 99 }, { t: 'acc', c: 'x' }, { t: 'point', c: 999 }, { t: 'cfg', c: { crowd: 1e9 } }]) for (const p of x.g.players) x.g.handle(p.id, m);
  run(x, 1000); assert(x.g.chars.every(c => c.x >= 0 && c.x <= WY.W && c.y >= 0 && c.y <= WY.H));
}
// A player who drops out turns into an ordinary guest, and gets their place back.
{
  const x = make(); for (const n of 'ABC') x.g.add({ name: n }); x.g.start(); run(x, 9000); const q = x.g.players.find(p => p.role === 'crasher'), c = x.g.chars[q.cid];
  x.g.leave(q.id); assert(c.npc); run(x, 3000); x.g.back(q.id); assert(!c.npc);
  const v = x.g.view(q.id), y = make(); q.score = 100; y.g.adopt(JSON.parse(JSON.stringify(x.g.view(q.id))), q.id, 'tok'); assert(y.g.host === q.id && y.g.phase === 'pause'); for (const p of y.g.players) y.g.back(p.id); run(y, 7000); assert(y.g.phase === 'ready' && y.g.round === v.round);
}
// Whole games.
const tot = { rounds: 0, crew: 0, caught: 0, away: 0, pranks: 0, wrong: 0, why: {} };
for (let n = 0; n < 60; n++) {
  const x = make(); for (let i = 0; i < 3 + n % 6; i++) WY.addBot(x.g); x.g.host = x.g.players[0].id; x.g.cfg.crowd = [30, 45, 60][n % 3]; x.g.start(); let last = 0, shown = 0;
  run(x, 15e5, () => { if (x.g.phase === 'over') T += 1e7; if (x.g.phase === 'reveal' && last !== x.g.round) { last = x.g.round; tot.rounds++; tot.crew += x.g.crew; for (const p of x.g.view(x.g.host).players) shown += p.pranks; tot.why[x.g.why] = (tot.why[x.g.why] || 0) + 1; } });
  assert(x.g.phase === 'over', 'game never ended: ' + x.g.phase);
  assert.equal(shown, x.g.players.reduce((n, p) => n + p.tally.pranks, 0), 'the results show every prank'); for (const p of x.g.players) { tot.caught += p.tally.caught; tot.away += p.tally.away; tot.pranks += p.tally.pranks; tot.wrong += p.tally.wrong; }
}
const pc = n => Math.round(n * 100 / tot.crew) + '%';
console.log(`${tot.rounds} rounds played. Crashers caught ${pc(tot.caught)}, got away ${pc(tot.away)}, ${(tot.pranks / tot.crew).toFixed(1)} of 4 pranks each. Wrong accusations: ${(tot.wrong / tot.rounds).toFixed(1)} a round. Endings:`, tot.why);
console.log('All good.');
