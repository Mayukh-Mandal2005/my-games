// Plays whole matches without a browser: node test.js
const assert = require('assert');
for (const f of ['games', 'engine', 'bots', 'faces', 'closet', '../shared/net']) require('./' + f + '.js');
const EGG = globalThis.EGG; let clock = 0, box = {};
const make = (seed = 7) => { clock = 1; box = {}; return new EGG.Game({ now: () => clock, rnd: EGG.luck(seed), send: (id, m) => (box[id] ??= []).push(JSON.parse(JSON.stringify(m))) }); };
const run = (g, ms, bots) => { for (let t = 0; t < ms; t += 100) { clock += 100; bots?.tick(); g.tick(); } };
const until = (g, ok, bots) => { for (let t = 0; t < 2e6 && !ok(); t += 100) run(g, 100, bots); assert(ok(), 'stuck in ' + g.phase); };
const people = (g, n) => 'ABCDEFGHIJKL'.slice(0, n).split('').map(name => g.add({ name }));
let n = 0; const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
const round = (g, vals) => { until(g, () => g.phase === 'play'); for (const [p, v] of vals) g.handle(p.id, { t: 'score', r: g.round, v }); };

test('the worst result cracks, and only the host can start', () => {
  const g = make(), [a, b, c, d, e, f] = people(g, 6); g.handle(b.id, { t: 'start' }); assert.equal(g.phase, 'lobby'); g.handle(a.id, { t: 'start' }); assert.equal(a.lives, 1);
  round(g, [[a, 5], [b, 9], [c, 1], [d, 2], [e, 3], [f, 4]]); assert.equal(g.phase, 'result'); assert(!b.alive && g.alive().length === 5); assert.equal(g.res.win, c.id);
});
test('one result each, from this round only, and only real numbers', () => {
  const g = make(), [a, b] = people(g, 2); g.start(); assert.equal(a.lives, 3); until(g, () => g.phase === 'play');
  g.handle(a.id, { t: 'score', r: 99, v: 1 }); g.handle(a.id, { t: 'score', r: 1, v: NaN }); g.handle(a.id, { t: 'score', r: 1, v: 'x' }); assert(!(a.id in g.scores));
  g.handle(a.id, { t: 'score', r: 1, v: 8 }); g.handle(a.id, { t: 'score', r: 1, v: 1 }); assert.equal(g.scores[a.id], 8);
});
test('silence loses, a slow connection does not', () => {
  const g = make(), [a, b, c] = people(g, 3); g.start(); until(g, () => g.phase === 'play'); g.handle(a.id, { t: 'score', r: 1, v: 5 });
  run(g, EGG.GAMES[g.k].secs * 1000 + 2500); assert.equal(g.phase, 'play'); g.handle(b.id, { t: 'score', r: 1, v: 4 }); run(g, 900); assert.deepEqual(g.res.hit, [c.id]);
});
test('a dead heat cracks nobody, but cannot go on for ever', () => {
  const g = make(), [a, b] = people(g, 2); g.start(); for (let i = 0; i < 2; i++) { round(g, [[a, 5], [b, 5]]); assert.equal(g.res.hit.length, 0); run(g, 7600); } round(g, [[a, 5], [b, 5]]); assert.equal(g.res.hit.length, 1);
});
test('fried eggs throw one yolk, survivors take two at most, and the best one comes back once', () => {
  const g = make(), p = people(g, 7); g.start();
  const lose = i => round(g, p.map((q, j) => [q, j === i ? 100 : j])); lose(6); g.handle(p[0].id, { t: 'yolk', who: p[1].id }); assert.deepEqual(g.splats, {});
  g.handle(p[6].id, { t: 'yolk', who: p[0].id }); g.handle(p[6].id, { t: 'yolk', who: p[1].id }); assert.deepEqual(g.splats, { [p[0].id]: ['G'] });
  // the first one out beats everybody from the pan
  for (const i of [5, 4]) { round(g, p.map((q, j) => [q, j === 6 ? 0 : j === i ? 100 : j])); }
  assert(p[6].pan > 5); round(g, p.map((q, j) => [q, j === 6 ? 0 : j === 3 ? 100 : j])); assert.equal(g.alive().length, 3);
  until(g, () => g.phase === 'hatch'); assert.equal(g.hatched, p[6].id); assert(p[6].alive && g.alive().length === 4);
  round(g, p.map((q, j) => [q, j === 6 ? 100 : j])); until(g, () => g.phase === 'intro'); assert.equal(g.alive().length, 3);
});
test('joining mid-match lands in the pan; leaving does not stop the rest', () => {
  const g = make(), p = people(g, 4); g.start(); const late = g.add({ name: 'Late' }); assert(!late.alive); g.leave(p[0].id); run(g, 40000); assert(!p[0].alive); assert(g.running());
  g.leave(p[1].id); g.leave(p[2].id); g.leave(late.id); run(g, 12100); assert.equal(g.phase, 'lobby');
});
test('with two players, a refresh does not throw the match away', () => {
  const g = make(), [a, b] = people(g, 2); g.start(); round(g, [[a, 5], [b, 9]]); g.leave(b.id); run(g, 3000); assert.equal(g.round, 1); g.back(b.id); until(g, () => g.phase === 'play'); assert.equal(g.round, 2); assert.equal(b.lives, 2);
});
test('handing over a room keeps shells, pan points and wins', () => {
  const g = make(), p = people(g, 4); g.start(); round(g, p.map((q, j) => [q, j])); p[1].wins = 2; const v = g.view(p[1].id), h = make(); h.adopt(v, p[1].id, 't');
  assert.equal(h.host, p[1].id); h.back(p[2].id); h.back(p[3].id); assert.equal(h.get(p[3].id).lives, 1); assert.equal(h.get(p[1].id).wins, 2); run(h, 6200); assert.equal(h.phase, 'intro'); assert.equal(h.round, 2); assert.equal(h.hist.length, 1);
});
test('cutting and circles are measured correctly', () => {
  const sq = [[0, 0], [10, 0], [10, 10], [0, 10]]; assert.equal(EGG.cutArea(sq, [5, -3], [5, 20]), .5); assert(Math.abs(EGG.cutArea(sq, [2, 0], [2, 1]) % 1 - .8) < 1e-9 || Math.abs(EGG.cutArea(sq, [2, 0], [2, 1]) - .2) < 1e-9);
  const ring = (rx, ry, upto = 6.283) => Array.from({ length: 90 }, (_, i) => [450 + Math.cos(i / 89 * upto) * rx, 500 + Math.sin(i / 89 * upto) * ry]);
  assert(EGG.roundness(ring(200, 200)).pct > 99); const o = EGG.roundness(ring(220, 180)).pct; assert(o > 60 && o < 85, o); assert(EGG.roundness(ring(200, 200, 3)).why); assert(EGG.roundness(ring(40, 40)).why); assert(EGG.roundness([[1, 1]]).why);
});
test('every game explains itself and its results in words', () => { assert.equal(Object.keys(EGG.GAMES).length, 20); const r = EGG.luck(3); for (const [k, g] of Object.entries(EGG.GAMES)) { assert(g.how.length < 45); for (let i = 0; i < 500; i++) { const [v, ms] = g.bot(r, r()); assert(Number.isFinite(v) && ms <= g.secs * 1000 + 100, k + ms); assert(!/NaN|undefined/.test(EGG.show(k, v))); } } });
test('alone with the computer, being knocked out ends the game', () => {
  const g = make(), [me] = people(g, 1); for (let i = 0; i < 4; i++) EGG.addBot(g); g.start(); const [, ...bots] = g.players;
  const lose = () => round(g, [[me, 100], ...bots.map((b, i) => [b, i])]);
  lose(); assert(me.alive); until(g, () => g.phase === 'intro'); lose(); assert(!me.alive); assert(g.alive().length > 1);
  run(g, 4700); assert.equal(g.phase, 'over'); assert.equal(g.winner, null); assert(g.players.every(p => !p.wins));
  g.handle(me.id, { t: 'start' }); assert.equal(g.phase, 'intro'); assert(me.alive && me.lives === 2);
});
test('with friends the match carries on, even if one of them has dropped out', () => {
  const g = make(), [a, b] = people(g, 2); EGG.addBot(g); EGG.addBot(g); g.start(); const rest = g.players.slice(2);
  const lose = () => round(g, [[a, 100], [b, 1], ...rest.map((p, i) => [p, i + 2])]);
  lose(); until(g, () => g.phase === 'intro'); lose(); assert(!a.alive); g.leave(b.id);
  until(g, () => g.phase !== 'result'); assert.notEqual(g.phase, 'over');
});
test('the next thing starts once every person is ready, and an old press does not count', () => {
  const g = make(), [a, b] = people(g, 2); EGG.addBot(g); g.start(); const at = () => g.phase + g.round;
  g.handle(a.id, { t: 'ready', at: at() }); run(g, 300); assert.equal(g.phase, 'intro'); g.handle(b.id, { t: 'ready', at: 'result0' }); run(g, 300); assert.equal(g.phase, 'intro');
  g.handle(b.id, { t: 'ready', at: at() }); run(g, 200); assert.equal(g.phase, 'play');
  round(g, [[a, 5], [b, 9], [g.players[2], 1]]); assert.equal(g.phase, 'result'); g.handle(a.id, { t: 'ready', at: at() }); g.leave(b.id); run(g, 200); assert.equal(g.phase, 'intro'); assert(!g.ready.size);
});
test('computer players hurry once every person has finished', () => {
  const g = make(), bots = new EGG.Bots(g), [me] = people(g, 1); for (let i = 0; i < 4; i++) EGG.addBot(g); g.start(); until(g, () => g.phase === 'play', bots); g.handle(me.id, { t: 'score', r: 1, v: 1 }); run(g, 1300, bots); assert.equal(g.phase, 'result');
});
test('somebody who knows the easy games is not given them first again', () => {
  const firsts = new Set(); for (let i = 0; i < 40; i++) { const g = make(i); people(g, 3); g.seen = new Set(Object.keys(EGG.GAMES)); g.start(); firsts.add(g.k); } assert(firsts.size > 6);
  const g = make(); people(g, 3); g.start(); assert.equal(g.k, 'mash');
});
test('four mini-games stay locked until somebody in the room has played enough', () => {
  assert.deepEqual([0, 5, 10, 15, 20].map(n => EGG.unlocked(n).length), [16, 17, 18, 19, 20]);
  const kinds = n => { const g = make(3), seen = new Set(); g.add({ name: 'A' }); g.add({ name: 'B', matches: n }); g.cfg = { lives: 3 }; for (let m = 0; m < 16; m++) { g.start(); while (g.phase !== 'over') { round(g, g.players.map((p, i) => [p, i])); seen.add(g.k); until(g, () => g.phase === 'over' || g.phase === 'intro'); } if (n < 5) g.players.forEach(p => { p.matches = 0; }); } return seen.size; };
  assert.equal(kinds(0), 16); assert.equal(kinds(20), 20);
  const g = make(); g.add({ name: 'A', matches: 5 }); g.add({ name: 'B' }); g.seen = new Set(EGG.unlocked(0)); g.start(); assert.equal(g.k, 'toss'); // the new one comes up at once
});
test('levels get harder, and every fifth has a boss with three lives', () => {
  for (let n = 1; n < 60; n++) { const l = EGG.level(n), g = make(n); g.add({ name: 'Me' }); EGG.climb(g, n); g.start(); assert.equal(!!l.boss, n % 5 === 0); assert(g.players.length <= 8 && g.players[0].lives === 3); const boss = g.players.filter(p => p.boss); assert.equal(boss.length, n % 5 ? 0 : 1); if (boss[0]) assert.equal(boss[0].lives, 3); assert(l.foes.every(f => f.to <= 1 && f.to >= f.from)); }
  assert(EGG.level(9).foes[0].from > EGG.level(1).foes[0].to);
});
test('the winner wears the crown and the first one out stinks, until the next match is over', () => {
  const g = make(), [a, b, c] = people(g, 3); g.cfg = { lives: 1 }; const play = order => { g.start(); while (g.phase !== 'over') { round(g, order.map((p, i) => [p, i])); until(g, () => g.phase === 'over' || g.phase === 'intro'); } };
  play([a, b, c]); assert(a.king && !a.stink && c.stink && !b.king && !b.stink); g.start(); assert(a.king && c.stink); g.players.forEach(p => { p.alive = false; }); g.phase = 'over'; play([c, b, a]); assert(c.king && !c.stink && a.stink && !a.king);
});
test('every egg has something new in it until everything is hatched, and all of it can be drawn', () => {
  const have = new Set(), r = EGG.luck(5), first = EGG.closet.roll(have, false, r); assert.equal(first.part, 4); let n = 0;
  for (let x; (x = EGG.closet.roll(have, n % 2 > 0, r)); n++) { assert(!have.has(x.id) && x.rare > 0); have.add(x.id); }
  assert.equal(n, EGG.closet.all.filter(x => x.rare).length); assert(n > 35); assert.equal(new Set(EGG.closet.all.map(x => x.id)).size, EGG.closet.all.length);
  const looks = EGG.closet.all.map(x => EGG.face([0, 0, 0, 0, 0].map((_, a) => a === x.part ? x.i : 0))); assert(looks.every(s => !/undefined|NaN/.test(s))); assert(new Set(looks).size >= EGG.closet.all.length - 4);
  const g = make(), [a] = people(g, 2); g.handle(a.id, { t: 'look', av: [1, 2, 3, 4, 99] }); assert.deepEqual(a.av, [1, 2, 3, 4, 3]); g.handle(a.id, { t: 'look', av: 'x' }); assert.equal(a.av.length, 5);
});
test('computer players talk, hold a grudge, and are not equally good at everything', () => {
  const g = make(4), bots = new EGG.Bots(g), me = g.add({ name: 'Me' }); for (let i = 0; i < 5; i++) EGG.addBot(g); const said = new Set(); g.cfg = { lives: 3 }; g.start();
  for (let i = 0; i < 6000 && g.phase !== 'over'; i++) { run(g, 100, bots); if (g.phase === 'play' && !(me.id in g.scores)) g.handle(me.id, { t: 'score', r: g.round, v: -1e6 }); for (const p of g.players) if (p.say) said.add(p.say.text); assert(g.players.filter(p => p.say).length < 5); }
  assert(said.size > 5, said.size); assert(![...said].some(s => /%|undefined/.test(s)));
  const b = g.players[1], form = k => { g.k = k; return bots.form(b); }; b.skill = .5; g.splats = {}; assert(new Set(Object.keys(EGG.GAMES).map(form)).size > 5); b.grudge = me.id; me.alive = true; let hits = 0; for (let i = 0; i < 100; i++) hits += bots.target(b) === me; assert(hits > 70);
});
test('every mini-game can be played: it draws, takes any touch, and ends in a result', () => {
  const c = new Proxy({}, { get: (_, k) => k === 'measureText' ? () => ({ width: 9 }) : () => {}, set: () => true });
  for (const [k, g] of Object.entries(EGG.GAMES)) for (let n = 0; n < 6; n++) {
    const r = EGG.luck(n + 9); let out = null, t = 0; const S = { c, rnd: EGG.luck(n), idle: false, over: false, t0: 0, now: () => t, stamp: 0, play() {}, toast() {}, flood() {}, me() {}, done(v) { if (!S.over) { S.over = true; out = v; } } }, p = g.make(S);
    for (; t < g.secs * 1000 && !S.over; t += 16) { p.draw(t, 16); S.stamp = t; const q = r(), x = r() * 900, y = 130 + r() * 850; if (q < .08) p.down?.(x, y, t); else if (q < .3) p.move?.(x, y); else if (q < .36) p.up?.(t); }
    const v = out ?? p.late(); assert(Number.isFinite(v), k + ' ' + v); assert(!/NaN|undefined|-\d/.test(EGG.show(k, v)), k + ' ' + EGG.show(k, v)); p.draw(t, 16);
    const i = g.make({ ...S, idle: true, over: false, rnd: EGG.luck(1) }); for (t = 0; t < 4500; t += 90) { i.draw(0, 16); const h = i.demo?.(t); if (h) assert(Number.isFinite(h.x + h.y), k + ' demo'); }
  }
});
test('close results are told in words', () => { assert.equal(EGG.gap('mash', 4000, 4310), '0.31 s'); assert.equal(EGG.gap('drop', -9200, -8100), '1 egg'); assert.equal(EGG.gap('mash', 4000, 1.99e6), ''); assert.equal(EGG.gap('round', 4000, 5500), '1.5%'); });
test('300 full matches with computer players', () => {
  let longest = 0, total = 0; for (let i = 0; i < 300; i++) { const g = make(i), bots = new EGG.Bots(g); g.add({ name: 'Me' }); for (let k = 0; k < 1 + i % 11; k++) EGG.addBot(g); g.start(); const t = clock; until(g, () => g.phase === 'over', bots); assert(g.winner || !g.players[0].alive); longest = Math.max(longest, clock - t); total += clock - t; }
  console.log(`     average ${(total / 3e5).toFixed(0)} s, longest ${(longest / 1000).toFixed(0)} s`);
});
console.log(n + ' tests passed');
