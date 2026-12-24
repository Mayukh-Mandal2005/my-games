// Proves the towers can be climbed: node test.js [towers per room kind] [one room kind]
// A search tries every way of moving through a room. When it gets stuck it dies somewhere
// useful, like a player would, and tries again with that body in place.
require('./level.js'); require('./sim.js'); require('./pile.js'); require('./host.js');
const { level, sim, Pile, cleanName, NEEDS } = PU;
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
      const p = { ...from }; let cause = null;
      for (let i = 0; i < 5 && !cause; i++) cause = sim.step(p, { dir, jump }, { tower: calm, piles, time: 0 });
      if (cause) { deaths.push({ x: p.x, y: p.y, cause }); continue; }
      if (p.ground && p.y >= room.base + level.H + 1 - .01) return { out: true };
      for (const s of room.stomps) if (p.ground && p.x > s.x + .2 && p.x < s.x + s.w - .2) under.push({ x: p.x, y: p.y });
      const k = key(p); if (seen.has(k)) continue; seen.add(k); best = Math.max(best, p.y); queue.push(p);
    }
  }
  return { out: false, deaths, under, best };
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
  const make = () => new PU.Host({ get: k => saved[k], put: (k, v) => { saved[k] = v; } }, () => players, () => now);
  let host = make(); const join = (id, name) => { const c = { key: id, who: null, got: [], send(m) { this.got.push(JSON.parse(JSON.stringify(m))); } }; players.push(c); host.join(c, id, { name, look: 3 }); return c; };
  const a = join('a', 'Riya'), b = join('b', '<b>fuck</b>'), day = host.pile.day, last = c => c.got.at(-1);
  assert.equal(b.who.name, 'Nobody'); assert.equal(cleanName('  Zoë-9  '), 'Zoë-9');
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
PU.explore = explore;

if (require.main === module) {
  const seeds = +process.argv[2] || 3; let bad = 0; shared();
  for (const kind of process.argv[3] ? [process.argv[3]] : level.KINDS) {
    const got = [], times = [];
    for (let s = 1; s <= seeds; s++) for (const flip of [false, true]) { const g = solve(kind, s * 37, flip); got.push(g.n); if (g.pile && (kind === 'saws' || kind === 'stomper')) { const t = dodge(g); times.push(t.toFixed(0) + 's'); if (t === Infinity) bad++; } if (g.n === Infinity) { bad++; console.log('  stuck', kind, JSON.stringify(g), flip); } }
    console.log(kind.padEnd(8), 'bodies needed:', got.join(' '), times.length ? 'and the way past what moves: ' + times.join(' ') : '');
    assert(Math.min(...got) >= NEEDS[kind], kind + ' can be passed with fewer bodies than the server expects');
  }
  assert.equal(bad, 0, 'some rooms cannot be climbed');
}
