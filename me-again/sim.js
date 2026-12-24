// The world: moving, shooting, dashing, and past selves repeating what they did.
// No browser code and no networking. step(world) moves everything on by 1/60 of a second.
// The host runs it for real; every other player runs the same code to guess ahead (see sync.js).
var MA = globalThis.MA || (globalThis.MA = {});
{
  const { hypot, atan2, cos, sin, min, max, round, floor, PI } = Math;
  const ROUND = 600;   // a round is 600 steps, which is ten seconds
  const EVERY = 3;     // a recording keeps your position every 3rd step
  const BODY = 19;     // how wide a person is, from the middle
  const RUN = 4.6, DASH = 13, DASH_TIME = 10, DASH_WAIT = 80;
  const SHOT = 9.6, SHOT_LIFE = 80, SHOT_WAIT = 17, SHOTS = 5;
  const SAFE = 40;     // nobody can be hit in the first moments of a round
  const HALF_W = 560, HALF_H = 340;

  const clamp = (v, a, b) => max(a, min(b, v));
  const turnTo = (a, b) => atan2(sin(b - a), cos(b - a));
  // Random numbers that come out the same every time for the same seed.
  const seeded = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // ---- the streets: [kind, middle x, middle y, width, depth] ----
  const MAPS = {
    crossing: [['taxi', -270, -140, 158, 70], ['taxi', 270, 150, 158, 70], ['stall', 255, -135, 120, 74], ['stall', -255, 145, 120, 74], ['vend', 0, 0, 62, 50]],
    market: [['stall', -190, 0, 120, 74], ['stall', 190, 0, 120, 74], ['vend', 0, -170, 62, 50], ['vend', 0, 185, 62, 50], ['crate', -395, -165, 58, 54], ['crate', 395, 165, 58, 54], ['crate', -395, 165, 58, 54], ['crate', 395, -165, 58, 54]],
    taxis: [['taxi', -330, -125, 158, 70], ['taxi', 20, -165, 158, 70], ['taxi', 350, -80, 158, 70], ['taxi', -190, 95, 158, 70], ['taxi', 170, 130, 158, 70], ['crate', -440, 180, 58, 54], ['crate', 455, 215, 58, 54]],
    alley: [['crate', -120, -80, 58, 54], ['crate', 120, 80, 58, 54], ['vend', -330, 30, 62, 50], ['vend', 330, -30, 62, 50], ['stall', -140, 185, 120, 74], ['stall', 140, -185, 120, 74], ['crate', 400, 200, 58, 54], ['crate', -400, -190, 58, 54]],
  };
  const boxesOf = (map, f) => (MAPS[map] || MAPS.crossing).map(([kind, x, y, w, h]) => ({ kind, x: x * f, y: y * f, w: w / 2, h: h / 2 }));

  // f is how much bigger the street is than usual: more players need more room.
  const newWorld = (map = 'crossing', f = 1) => ({ t: 1, ph: 'lobby', end: 0, age: 0, mid: 0, round: 0, map, f, boxes: boxesOf(map, f), people: [], past: [], shots: [], lamps: [], solo: 0, ev: [], n: 1 });
  const setMap = (w, map, f) => { w.map = map; w.f = f; w.boxes = boxesOf(map, f); };
  const newPerson = (id, k) => ({ id, k, x: 0, y: 0, vx: 0, vy: 0, a: 0, ix: 0, iy: 0, fire: 0, dash: 0, wait: 0, dashT: 0, dashWait: 0, ammo: SHOTS, out: 0 });
  const free = w => w.ph === 'lobby' || w.ph === 'over';

  // ---- places ----
  // Is this spot open street, with `pad` to spare on every side?
  const open = (w, x, y, pad = BODY) => Math.abs(x) < HALF_W * w.f - pad && Math.abs(y) < HALF_H * w.f - pad && !w.boxes.some(b => Math.abs(x - b.x) < b.w + pad && Math.abs(y - b.y) < b.h + pad);
  // Can something `pad` wide travel straight from one spot to another?
  const clear = (w, x1, y1, x2, y2, pad = 6) => {
    const n = Math.ceil(hypot(x2 - x1, y2 - y1) / 14);
    for (let i = 1; i <= n; i++) { const f = i / n, x = x1 + (x2 - x1) * f, y = y1 + (y2 - y1) * f; if (w.boxes.some(b => Math.abs(x - b.x) < b.w + pad && Math.abs(y - b.y) < b.h + pad)) return false; }
    return true;
  };
  // Push a person out of walls and boxes.
  const unstick = (w, p) => {
    for (const b of w.boxes) {
      const dx = p.x - b.x, dy = p.y - b.y, ox = b.w + BODY - Math.abs(dx), oy = b.h + BODY - Math.abs(dy);
      if (ox > 0 && oy > 0) { if (ox < oy) { p.x += ox * (dx < 0 ? -1 : 1); p.vx = 0; } else { p.y += oy * (dy < 0 ? -1 : 1); p.vy = 0; } }
    }
    p.x = clamp(p.x, -HALF_W * w.f + BODY, HALF_W * w.f - BODY); p.y = clamp(p.y, -HALF_H * w.f + BODY, HALF_H * w.f - BODY);
  };

  // ---- recordings: this is what makes a past self ----
  // x, y, a: position and aim every 3rd step. shots: [age, x, y, aim]. dashes: the ages they began.
  const newTape = (p, r) => ({ id: p.id, k: p.k, r, x: [round(p.x)], y: [round(p.y)], a: [round(p.a * 100)], shots: [], dashes: [], len: ROUND });
  const record = (tape, p, age) => { if (age % EVERY === 0) { tape.x.push(round(p.x)); tape.y.push(round(p.y)); tape.a.push(round(p.a * 100)); } };
  // Where was this past self, that many steps into the round?
  const at = (tape, age) => {
    const f = clamp(age / EVERY, 0, tape.x.length - 1), i = min(floor(f), max(0, tape.x.length - 2)), g = f - i, j = min(i + 1, tape.x.length - 1);
    return { x: tape.x[i] + (tape.x[j] - tape.x[i]) * g, y: tape.y[i] + (tape.y[j] - tape.y[i]) * g, a: tape.a[i] / 100 + turnTo(tape.a[i] / 100, tape.a[j] / 100) * g, vx: (tape.x[j] - tape.x[i]) / EVERY, vy: (tape.y[j] - tape.y[i]) / EVERY };
  };
  const dashing = (tape, age) => tape.dashes.some(d => age >= d && age < d + DASH_TIME);
  const here = (w, g) => !g.out && w.age <= g.tape.len; // still standing, and not faded away yet

  const event = (w, kind, ...rest) => { w.ev.push([w.n++, kind, ...rest]); if (w.ev.length > 16) w.ev.shift(); };
  // `from` is the round the shooter belongs to, so we can say which past self it was.
  const shoot = (w, id, from, x, y, a, dud) => { w.shots.push({ x: x + cos(a) * 26, y: y + sin(a) * 26, a, life: SHOT_LIFE, id, from, turns: 1, dud: dud ? 1 : 0 }); };

  // `boss` is true only on the host: it alone decides who is hit.
  function step(w, boss, on) {
    w.t++;
    if (w.ph === 'ready' && w.t >= w.end) { w.ph = 'play'; w.age = 0; }
    if (w.ph !== 'play' && !free(w)) return;
    if (w.ph === 'play') w.age++;

    for (const p of w.people) move(w, p, on);
    if (w.ph === 'play') for (const g of w.past) {
      if (!here(w, g)) continue;
      for (const [age, x, y, a] of g.tape.shots) if (age === w.age) { shoot(w, g.tape.id, g.tape.r, x, y, a / 1000); on?.shot?.(x, y, 0); }
    }
    w.shots = w.shots.filter(s => fly(w, s, boss, on));
    for (const p of w.people) if (p.tape && w.ph === 'play') record(p.tape, p, w.age);

    if (w.solo && w.ph === 'play') for (const p of w.people) if (!p.out) w.lamps.forEach((l, i) => { if (l.on && hypot(l.x - p.x, l.y - p.y) < BODY + 16) smash(w, i); });
    if (w.ph === 'play' && w.age >= ROUND) { w.ph = 'done'; w.end = w.t + 130; }
  }
  const smash = (w, i) => { w.lamps[i].on = 0; event(w, 'lamp', i); };

  function move(w, p, on) {
    if (p.wait) p.wait--; if (p.dashWait) p.dashWait--;
    const mag = min(1, hypot(p.ix, p.iy));
    if (p.dash && !p.dashWait) {
      const a = mag > .2 ? atan2(p.iy, p.ix) : p.a;
      p.vx = cos(a) * DASH; p.vy = sin(a) * DASH; p.dashT = DASH_TIME; p.dashWait = DASH_WAIT; p.tape?.dashes.push(w.age); on?.dash?.(p);
    }
    if (p.dashT) { p.dashT--; if (!p.dashT) { p.vx *= .35; p.vy *= .35; } } // too fast to steer, and too fast to hit
    else { const grip = .28; p.vx += (p.ix * RUN - p.vx) * grip; p.vy += (p.iy * RUN - p.vy) * grip; }
    p.x += p.vx; p.y += p.vy; unstick(w, p);
    if (p.fire && !p.wait && p.ammo > 0 && !p.dashT) {
      const x = round(p.x), y = round(p.y), a = round(p.a * 1000);
      p.wait = SHOT_WAIT; if (!free(w)) p.ammo--;
      shoot(w, p.id, w.round, x, y, a / 1000, p.out); p.tape?.shots.push([w.age, x, y, a]); on?.shot?.(x, y, p.id);
    }
  }

  function fly(w, s, boss, on) {
    if (--s.life <= 0) return false;
    let nx = s.x + cos(s.a) * SHOT, ny = s.y + sin(s.a) * SHOT;
    // Every shot bounces off one wall and dies at the next.
    const wall = (x, y) => Math.abs(x) > HALF_W * w.f - 4 || Math.abs(y) > HALF_H * w.f - 4 || w.boxes.some(b => Math.abs(x - b.x) < b.w + 4 && Math.abs(y - b.y) < b.h + 4);
    if (wall(nx, ny)) {
      if (!s.turns) { on?.spark?.(s.x, s.y); return false; }
      const side = wall(nx, s.y), end = wall(s.x, ny); s.turns = 0;
      if (side) s.a = PI - s.a; if (end || !side) s.a = -s.a;
      nx = s.x; ny = s.y; on?.spark?.(s.x, s.y, 1);
    }
    s.x = nx; s.y = ny;
    if (free(w)) { const p = w.people.find(p => p.id !== s.id && hypot(p.x - s.x, p.y - s.y) < BODY + 6); if (p) on?.spark?.(s.x, s.y); return !p; }
    if (s.dud || w.age < SAFE) return true;

    // Your shots go through your own past selves. Playing alone it is the other way round: they are after you.
    const enemy = (id, live) => w.solo ? live !== (s.from === w.round) : id !== s.id;
    for (const p of w.people) if (!p.out && !p.dashT && enemy(p.id, true) && hypot(p.x - s.x, p.y - s.y) < BODY + 2) {
      if (boss) { p.out = w.age; event(w, 'out', p.id, w.round, s.id, s.from); } return false;
    }
    for (const g of w.past) if (here(w, g) && enemy(g.tape.id, false)) {
      const q = at(g.tape, w.age); if (hypot(q.x - s.x, q.y - s.y) >= BODY + 2 || dashing(g.tape, w.age)) continue;
      if (boss) { g.out = w.age; event(w, 'out', g.tape.id, g.tape.r, s.id, s.from); } return false;
    }
    if (w.solo) { const i = w.lamps.findIndex(l => l.on && hypot(l.x - s.x, l.y - s.y) < 22); if (i >= 0) { smash(w, i); return false; } }
    return true;
  }

  // ---- where people start ----
  function startSpot(w, id, random, taken) {
    const enemies = [...taken, ...w.past.filter(g => g.tape.id !== id).flatMap(g => [at(g.tape, 0), at(g.tape, 60)])], own = w.past.filter(g => g.tape.id === id).map(g => at(g.tape, 0));
    const near = (list, x, y) => list.reduce((m, q) => min(m, hypot(q.x - x, q.y - y)), 400);
    let best = null;
    for (let i = 0; i < 40; i++) {
      const x = (random() * 2 - 1) * (HALF_W * w.f - 50), y = (random() * 2 - 1) * (HALF_H * w.f - 50); if (!open(w, x, y, 34)) continue;
      const score = near(enemies, x, y) + near(own, x, y) * .4 + random() * 60; if (!best || score > best.score) best = { x: round(x), y: round(y), score };
    }
    return best || { x: 0, y: 90 };
  }

  // ---- the world as a short list of whole numbers, for the network ----
  // Past selves are not in here: everybody already has the recordings, so one number each (when they were hit) is enough.
  const KEYS = ['id', 'k', 'x', 'y', 'vx', 'vy', 'a', 'ix', 'iy', 'fire', 'dash', 'wait', 'dashT', 'dashWait', 'ammo', 'out'];
  const FINE = { x: 10, y: 10, vx: 100, vy: 100, a: 1000, ix: 100, iy: 100 };
  const pack = w => [w.t, w.ph, w.end, w.age, w.mid, w.round, w.map, w.f, w.past.map(g => g.out), w.shots.map(s => [round(s.x), round(s.y), round(s.a * 1000), s.life, s.id, s.from, s.turns, s.dud]), w.ev,
    w.people.map(p => KEYS.map(k => round(p[k] * (FINE[k] || 1))))];
  const unpack = (s, tapes) => {
    const w = newWorld(s[6], s[7]);
    Object.assign(w, { t: s[0], ph: s[1], end: s[2], age: s[3], mid: s[4], round: s[5], ev: s[10], n: 0 });
    w.past = s[8].flatMap((out, i) => tapes?.mid === w.mid && tapes.list[i] ? [{ tape: tapes.list[i], out }] : []);
    w.shots = s[9].map(([x, y, a, life, id, from, turns, dud]) => ({ x, y, a: a / 1000, life, id, from, turns, dud }));
    w.people = s[11].map(v => Object.fromEntries(KEYS.map((k, i) => [k, v[i] / (FINE[k] || 1)])));
    return w;
  };
  // Recordings travel as differences from one moment to the next, which are small numbers.
  const diff = list => list.map((v, i) => i ? v - list[i - 1] : v), sum = list => { let t = 0; return list.map(v => t += v); };
  const packTape = t => [t.id, t.k, t.r, t.len, t.died || 0, diff(t.x), diff(t.y), diff(t.a), t.shots, t.dashes];
  const unpackTape = s => ({ id: s[0], k: s[1], r: s[2], len: s[3], died: s[4], x: sum(s[5]), y: sum(s[6]), a: sum(s[7]), shots: s[8], dashes: s[9] });

  Object.assign(MA, { ROUND, SHOTS, SAFE, BODY, SHOT, DASH_WAIT, DASH_TIME, HALF_W, HALF_H, MAPS, newWorld, setMap, newPerson, newTape, step, at, here, dashing, open, clear, startSpot, seeded, free, event, pack, unpack, packTape, unpackTape, turnTo, clamp });
}
if (typeof module !== 'undefined') module.exports = MA;
