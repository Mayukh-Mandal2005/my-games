// Proves the towers can be climbed: node test.js [towers per room kind] [one room kind]
// A search tries every way of moving through a room. When it gets stuck it dies somewhere
// useful, like a player would, and tries again with that body in place.
require('./level.js'); require('./sim.js'); require('./names.js'); require('./pile.js'); require('./trail.js'); require('./host.js');
const { level, sim, Pile, cleanName, NEEDS, Trail, checkTrail } = PU;
const assert = require('assert');

// Everywhere a climber can get to in one room. Saws and stompers are timing, so they are left out here.
function explore(tower, piles, index) {
  const room = tower.rooms[index], calm = { ...tower, rooms: tower.rooms.map(r => ({ ...r, saws: [], stomps: [] })) };
  const first = sim.spawn(calm, index), seen = new Set(), queue = [first], deaths = [], under = [];
  const key = p => (((Math.round(p.x * 4) * 2048 + Math.round((p.y - room.base) * 4)) * 8 + Math.round(p.vx / 3.5) + 3) * 32 + Math.round(p.vy / 2.5) + 10) * 2 + (p.held ? 1 : 0);
  let best = 0;
  for (let q = 0; q < queue.length; q++) {
    const from = queue[q];
    for (const dir of [1, -1, 0]) for (const jump of [true, false]) {
      const p = { ...from, moves: { before: from.moves, dir, jump } }; let cause = null;
      for (let i = 0; i < 5 && !cause; i++) cause = sim.step(p, { dir, jump }, { tower: calm, piles, time: 0 });
      if (cause) { deaths.push({ x: p.x, y: p.y, cause, moves: p.moves }); continue; }
      if (p.ground && p.y >= room.base + level.H + 1 - .01) { believed(p, calm, piles, index); return { out: true }; }
      for (const s of room.stomps) if (p.ground && p.x > s.x + .2 && p.x < s.x + s.w - .2) under.push({ x: p.x, y: p.y });
      const k = key(p); if (seen.has(k)) continue; seen.add(k); best = Math.max(best, p.y); queue.push(p);
    }
  }
  return { out: false, deaths, under, best };
}

// The server has to believe the way this climber came.
let checked = 0;
function believed(end, calm, piles, index) {
  const moves = []; for (let m = end.moves; m; m = m.before) moves.unshift(m);
  const p = sim.spawn(calm, index), trail = new Trail(p);
  for (const m of moves) for (let i = 0; i < 5; i++) if (sim.step(p, m, { tower: calm, piles, time: 0 })) break; else trail.add(p, calm, index + 1);
  const way = checkTrail(trail.list, { tower: calm, piles, camps: index + 1 }); checked++;
  assert(way && Math.abs(way.x - p.x) < .6 && Math.abs(way.y - p.y) < 1.3, `an honest climb through ${calm.rooms[index].kind} was refused`);
}

// Bodies a perfect climber needs in this room.
function solve(kind, seed, flip) {
  let day = seed, tower, index = -1;
  for (;; day++) { tower = level.build(day, 12); index = tower.rooms.findIndex(r => r.kind === kind && r.flip === flip); if (index >= 0) break; }
  const pile = new Pile(day, 12); while (pile.open < index) pile.camps.push({});
  const me = { id: 'me', name: 'Me', look: 0 };
  for (let n = 0; n < 60; n++) {
    const e = explore(pile.tower, pile.piles, index);
    if (e.out) return { n, day, pile, index };
    let pick;
    if (e.under.length) pick = e.under.map(d => ({ ...d, cause: 'stomp0' })).sort((a, b) => b.y - a.y || (n % 2 ? a.x - b.x : b.x - a.x))[0];
    else {
      // die as high (or, on a bed of spikes, as far) as you can while the next climber can still reach you
      const goal = tower.rooms[index].flip ? -1 : 1, spots = e.deaths.map(d => ({ d, s: sim.lay(pile.tower, pile.piles, d, d.cause) })).filter(o => o.s && o.s.room === index);
      const fresh = spots.filter(o => !pile.piles[index].some(b => Math.abs(b.x - o.s.x) < .5 && Math.abs(b.y - o.s.y) < .5));
      const reachable = fresh.filter(o => o.s.y + sim.THICK <= e.best + .05 || o.d.cause.startsWith('beam'));
      const score = o => (o.d.cause.startsWith('beam') ? 40 - Math.abs(o.s.x - (pile.tower.rooms[index].beams[+o.d.cause.slice(4)].dir > 0 ? 1 : 15)) * (n % 3 === 2 ? 0 : 1) : 0) + o.s.y * 2 + (kind === 'beds' ? goal * o.s.x * (o.s.y > tower.rooms[index].base + 6 ? -1 : 1) : 0);
      pick = (reachable.length ? reachable : fresh).sort((a, b) => score(b) - score(a))[0]?.d;
    }
    if (pick?.moves) believed(pick, { ...pile.tower, rooms: pile.tower.rooms.map(r => ({ ...r, saws: [], stomps: [] })) }, pile.piles, index);
    if (!pick || !pile.die(me, pick, pick.cause)) return { n: Infinity, day, best: e.best - tower.rooms[index].base };
  }
  return { n: Infinity, day };
}
// The same room with its saws or stomper running: is there a way past them in time?
function dodge({ pile, index }, seconds = 25) {
  const { tower, piles } = pile, room = tower.rooms[index], r = level.random(index + pile.day);
  let layer = [sim.spawn(tower, index)];
  for (let t = 0; t < seconds; t += 5 * sim.STEP) {
    const next = new Map();
    for (const from of layer) for (const dir of [1, -1, 0]) for (const jump of [true, false]) {
      const p = { ...from }; let dead = null;
      for (let i = 0; i < 5 && !dead; i++) dead = sim.step(p, { dir, jump }, { tower, piles, time: t + i * sim.STEP });
      if (dead) continue;
      if (p.ground && p.y >= room.base + level.H + .99) return t;
      next.set(`${Math.round(p.x * 3)},${Math.round(p.y * 3)},${Math.sign(p.vx)},${Math.round(p.vy / 5)}`, p);
    }
    layer = [...next.values()];
    if (layer.length > 700) layer = layer.map(p => [p.y + r() * 9, p]).sort((a, b) => b[0] - a[0]).slice(0, 700).map(e => e[1]);
  }
  return Infinity;
}

// The shared pile: a pretend clock, store and players around the real host.
function shared() {
  let now = Date.UTC(2026, 11, 26, 6); const saved = {}, players = [];
  const make = () => new PU.Host({ get: k => saved[k], put: (k, v) => { saved[k] = v; } }, () => players, () => now, () => ({ ground: 1, ticks: 0 }));   // trails have their own test below
  let host = make(); const join = (id, name) => { const c = { key: id, who: null, got: [], send(m) { this.got.push(JSON.parse(JSON.stringify(m))); } }; players.push(c); host.join(c, id, { name, look: 3 }); return c; };
  const a = join('a', 'Riya'), b = join('b', '<b>fuck</b>'), day = host.pile.day, last = c => c.got.at(-1);
  assert.equal(b.who.name, 'Nobody'); assert.equal(cleanName('  Zoë-9  '), 'Zoë-9');
  for (const n of 'Akshit Harshit Rakshit Ashita Shital Nishit Nazia Nazim Nazir Claude Brandi Randhir Gandhi Grace Draper Dickson Essex Hancock Lundgren Chandu Mandal Mukhopadhyay Titus Analise Cumming Saurabh Bhosale Nigar Kutty Lavanya Laddu Bose Bhanu Anirudh Panchod आकाश মায়া Иван'.split(' ')) assert.equal(cleanName(n), n.slice(0, 12), n + ' is a real name');
  for (const n of ['Fuck', 'f.u.c.k', 'FUUUCK', 'fսck', 'sh1t', 'b1tch', 'n1gger', '$lut', 'fuсk', 'Nazi', 'H1tler', 'madarchod', 'bhenchod', 'behenchod', 'bh0sdike', 'chutiya', 'chootiya', 'r a n d i', 'BSDK', 'lund', 'गांडू', '', '<>', null]) assert.equal(cleanName(n), 'Nobody', n);
  const tower = host.pile.tower, bed = { x: 0, y: 1 }; bed.x = tower.rooms[0].grid[1].indexOf('^') + 1.5;
  const die = (c, at, more = {}) => { now += 600; host.message(c, { t: 'die', day, ...at, cause: 'spike', ref: 1, ...more }); return last(c); };
  assert.equal(die(a, bed).t, 'body'); assert.equal(last(b).body.name, 'Riya'); assert.equal(last(b).ref, undefined);
  assert.equal(die(a, { x: 2, y: 1 }).t, 'no', 'no spikes there');
  assert.equal(die(a, { x: bed.x, y: 1 + level.H }).t, 'no', 'that room is not open');
  assert.equal(die(a, bed, { cause: 'saw0' }).t, 'no'); assert.equal(die(a, { x: 'x', y: null }).t, 'no'); assert.equal(die(a, bed, { day: day - 1 }).t, 'no');
  const id = host.pile.piles[0][0].id; die(b, { x: bed.x + 1, y: 1 }, { on: [id, id, 999] });
  assert(a.got.some(m => m.t === 'held' && m.n === 1), 'told that someone used your body');
  host.message(a, { t: 'reach', day, room: 3 }); assert.equal(host.pile.open, 0, 'rooms open in order');
  host.message(a, { t: 'reach', day, room: 1 }); assert.equal(host.pile.open, 1); assert.equal(last(b).camp.name, 'Riya');
  assert.equal(JSON.stringify(make().pile.export()), JSON.stringify(host.pile.export()), 'comes back the same after a restart');
  now += 86400000; host.message(a, { t: 'at', x: 1, y: 1 });
  assert.equal(host.pile.day, day + 1); assert.equal(b.got.findLast(m => m.t === 'day').day, day + 1); assert.equal(host.pile.deaths, 0); assert.equal(host.before.deaths, 2);
  for (let i = 0; i < 500; i++) if (!host.message(a, { t: 'at', x: 1, y: 1 })) return console.log('shared pile: ok');
  assert.fail('a flood was not stopped');
}
// Clumsy climbers on real towers: every way they came must be believed, and made-up ways must not.
function trails(days = 6, lives = 500) {
  let deaths = 0, opened = 0, longest = 0;
  for (let day = 1; day <= days; day++) {
    let now = level.endOf(day) - 80000000; const saved = {}, r = level.random(day), c = { key: 1, who: null, got: [], send(m) { this.got.push(m); } };
    const host = new PU.Host({ get: k => saved[k], put: (k, v) => { saved[k] = v; } }, () => [c], () => now); host.join(c, 'me', { name: 'Me' });
    const pile = host.pile, { tower, piles } = pile, start = now; let me, way, dir = 1, jump = false, turn = 0;
    const spawn = () => { me = sim.spawn(tower, Math.min(pile.open, tower.rooms.length - 1)); way = new Trail(me); turn = 0; };
    spawn();
    for (let life = 0, ticks = 0; life < lives && !pile.tops.length && ticks < 400000; ticks++) {
      now = start + ticks * 1000 / 60;
      if (--turn < 0) { turn = 5 + r() * 40; dir = r() < .85 ? Math.sign(r() - .5) : 0; jump = r() < .7; }
      const cause = sim.step(me, { dir, jump }, { tower, piles, time: now / 1000 });
      if (cause) {
        const could = sim.lay(tower, piles, me, cause); host.message(c, { t: 'die', day, x: me.x, y: me.y, cause, way: way.list, ref: ++life });
        if (could && c.got.at(-1).t === 'no') { const m = { tower, piles, dust: pile.dust, camps: pile.camps.length }, list = way.list; let n = 4; while (n <= list.length && checkTrail(list.slice(0, n), m)) n += 4; assert.fail(`an honest trail was refused on day ${day}: ${cause} at ${me.x} ${me.y}, note ${n / 4} of ${list.length / 4}: ${list.slice(n - 12, n)}`); }
        deaths++; longest = Math.max(longest, JSON.stringify(way.list).length); ticks += 45; now += 750; spawn(); continue;
      }
      way.add(me, tower, pile.camps.length);
      const room = level.roomAt(tower, me.y);
      if (me.ground && room > pile.open && me.y >= room * level.H + .9 && pile.enough(room - 1)) { host.message(c, { t: 'reach', day, room, way: way.list }); assert.equal(pile.open, room, 'an honest climber opens the camp'); opened++; }
    }
    // cheats
    const m = { tower, piles, dust: pile.dust, camps: 1 }, s = tower.rooms[0].start, at = (...n) => checkTrail(n.map((v, i) => i % 4 === 1 || i % 4 === 2 ? Math.round(v * 100) : v), m), up = tower.rooms[1].start;
    assert(at(0, s.x, s.y, 1)); assert.equal(at(0, up.x, up.y, 1), null, 'starts in a closed camp'); assert.equal(at(0, s.x, s.y, 1, 4, up.x, up.y, 1), null, 'teleports');
    const fly = [0, s.x, s.y, 1]; for (let y = s.y + .8; y < up.y; y += .8) fly.push(4, s.x, y, 0); assert.equal(at(...fly), null, 'flies');
    const hover = [0, s.x, s.y, 1, 4, s.x, s.y + .9, 0, 4, s.x, s.y + 1.8, 0]; for (let i = 0; i < 20; i++) hover.push(4, s.x, s.y + 2, 0); assert.equal(at(...hover), null, 'hovers');
    for (const junk of [undefined, null, 'x', [], [1], [0, 1, NaN, 1], { length: 4 }, Array(20000).fill(1)]) assert.equal(checkTrail(junk, m), null);
  }
  console.log(`trails: ok, ${deaths} deaths and ${opened} camps believed, the longest trail ${(longest / 1000).toFixed(1)} KB`);
}
PU.explore = explore;

if (require.main === module) {
  const seeds = +process.argv[2] || 3; let bad = 0; shared(); trails();
  for (const kind of process.argv[3] ? [process.argv[3]] : level.KINDS) {
    const got = [], times = [];
    for (let s = 1; s <= seeds; s++) for (const flip of [false, true]) { const g = solve(kind, s * 37, flip); got.push(g.n); if (g.pile && (kind === 'saws' || kind === 'stomper')) { const t = dodge(g); times.push(t.toFixed(0) + 's'); if (t === Infinity) bad++; } if (g.n === Infinity) { bad++; console.log('  stuck', kind, JSON.stringify(g), flip); } }
    console.log(kind.padEnd(8), 'bodies needed:', got.join(' '), times.length ? 'and the way past what moves: ' + times.join(' ') : '');
    assert(Math.min(...got) >= NEEDS[kind], kind + ' can be passed with fewer bodies than the server expects');
  }
  console.log(`the server believed all ${checked} honest ways`);
  assert.equal(bad, 0, 'some rooms cannot be climbed');
}
