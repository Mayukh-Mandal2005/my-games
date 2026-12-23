// The physics. No browser code and no networking: step(world) moves everything by 1/60 of a second.
// The host runs it for real. Every other player runs the same code to guess ahead, so their own
// car answers at once instead of waiting for the network (see sync.js).
var DK = globalThis.DK || (globalThis.DK = {});
{
  const DT = 1 / 60, CAR = 34, BIG = 54, { hypot, atan2, cos, sin, exp, min, max, PI } = Math;
  const clamp = (v, a, b) => max(a, min(b, v)), turnTo = (a, b) => atan2(sin(b - a), cos(b - a));
  const TWISTS = {
    plain: ['Plain biscuit', 'Last car on the biscuit wins.'],
    spoon: ['Stir it', 'Someone is stirring. Mind the spoon.'],
    tilt: ['Wobbly cup', 'The whole cup is tipping about.'],
    butter: ['Too much butter', 'Hardly any grip out there.'],
    sugar: ['Sugar rush', 'Power-ups everywhere.'],
    quick: ['Ram raid', 'Your ram is ready again almost at once.'],
  };
  const ITEMS = { big: 'Giant', blast: 'Blast', butter: 'Butter trail', turbo: 'Turbo', ring: 'Spare doughnut' };

  const newCar = (id, k) => ({ id, k, x: 0, y: 0, vx: 0, vy: 0, a: 0, av: 0, ix: 0, iy: 0, rm: 0, cd: 0, rt: 0, hit: 0, big: 0, tb: 0, bt: 0, fl: 0, jm: 0, by: 0, byT: -999, out: 0 });
  const newWorld = () => ({ t: 1, ph: 'lobby', end: 0, age: 0, fast: 0, R0: 400, R: 400, tw: 'plain', dir: 1, bites: [], items: [], pud: [], cubes: [], cars: [], ev: [], n: 1 });
  const radius = c => c.big ? BIG : CAR, mass = c => c.big ? 3.2 : 1;
  const free = w => w.ph === 'lobby' || w.ph === 'over';

  // Is there biscuit under this spot? `pad` asks for some room to spare; `soon` counts bites that are about to happen.
  const onBiscuit = (w, x, y, pad = 0, soon = false) => {
    if (hypot(x, y) > w.R - pad) return false;
    for (const b of w.bites) if ((soon || w.t >= b.t) && hypot(x - b.x, y - b.y) < b.r + pad) return false;
    return true;
  };
  // The biscuit holds for ten seconds, then goes soggy from the outside in.
  const biscuitAt = (R0, age) => R0 * clamp(1 - (age - 600) / 3300, 0, 1);
  const spoonAt = w => w.dir * w.age * .0085 + 1;
  const tiltAt = w => { const a = w.dir * w.age * .013, f = min(1, w.age / 120) * (.75 + .25 * sin(w.age * .031)); return [cos(a) * f, sin(a) * f]; };
  const event = (w, k, a, b = 0) => { w.ev.push([w.n++, k, a, b]); if (w.ev.length > 10) w.ev.shift(); };

  function shove(c, nx, ny, power, by, w) {
    c.vx += nx * power / mass(c); c.vy += ny * power / mass(c);
    const v = hypot(c.vx, c.vy); if (v > 1150) { c.vx *= 1150 / v; c.vy *= 1150 / v; }
    if (by && by !== c.id) { c.by = by; c.byT = w.t; }
  }

  // `boss` is true only on the host: it alone decides who falls, who gets which power-up, and where bites land.
  function step(w, boss, on) {
    w.t++;
    if (w.ph === 'ready' && w.t >= w.end) { w.ph = 'play'; w.age = 0; }
    if (w.ph === 'play' || w.ph === 'done') { w.age += w.ph === 'play' && w.fast ? 2 : 1; if (w.ph === 'play') w.R = biscuitAt(w.R0, w.age); }
    if (w.ph === 'ready') return;
    const live = w.cars.filter(c => !c.out), tilt = w.tw === 'tilt' && !free(w) ? tiltAt(w) : null;

    for (const c of w.cars) {
      for (const k of ['cd', 'rt', 'hit', 'big', 'tb', 'bt', 'jm']) if (c[k] > 0) c[k]--;
      if (c.out) { floater(w, c, boss, on); continue; }
      const slip = !c.jm && w.pud.some(p => hypot(c.x - p.x, c.y - p.y) < p.r + 8), mag = min(1, hypot(c.ix, c.iy));
      if (mag > .15 && !c.jm) {
        const d = turnTo(c.a, atan2(c.iy, c.ix)), most = (slip ? 4 : c.hit ? 5 : 10) * DT; c.a += clamp(d, -most, most);
        const pull = 800 * mag * max(.2, cos(d)) * (slip ? .4 : 1) * (c.hit ? .3 : 1) * (c.tb ? 1.4 : 1) * DT; c.vx += cos(c.a) * pull; c.vy += sin(c.a) * pull;
      }
      if (c.rm && !c.cd && !c.jm) {
        c.vx += cos(c.a) * 400; c.vy += sin(c.a) * 400; c.rt = 22; c.cd = w.tw === 'quick' && !free(w) ? 40 : c.tb ? 45 : 130; on?.ram?.(c);
      }
      const h = [cos(c.a), sin(c.a)], f = (c.vx * h[0] + c.vy * h[1]) * exp(-(c.jm ? 0 : c.hit ? 2.3 : slip ? .8 : c.rt ? 1 : 2.1) * DT), s = (c.vy * h[0] - c.vx * h[1]) * exp(-(c.jm ? 0 : c.hit ? 2.3 : slip ? .5 : 5.5) * DT);
      c.vx = h[0] * f - h[1] * s; c.vy = h[1] * f + h[0] * s;
      if (tilt && !c.jm) { c.vx += tilt[0] * 300 * DT; c.vy += tilt[1] * 300 * DT; }
      c.x += c.vx * DT; c.y += c.vy * DT; c.a += c.av * DT; c.av *= .93;
      if (boss && c.bt && c.bt % 11 === 0) w.pud.push({ x: Math.round(c.x - h[0] * 40), y: Math.round(c.y - h[1] * 40), r: 26, till: w.t + 420 });
    }

    // cars against cars
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j], dx = b.x - a.x, dy = b.y - a.y, d = hypot(dx, dy) || .01, gap = radius(a) + radius(b) - d;
      if (gap <= 0 || a.jm || b.jm) continue;
      const nx = dx / d, ny = dy / d, ma = mass(a), mb = mass(b), rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      a.x -= nx * gap * mb / (ma + mb); a.y -= ny * gap * mb / (ma + mb); b.x += nx * gap * ma / (ma + mb); b.y += ny * gap * ma / (ma + mb);
      if (rel < 15) continue;
      const J = 1.75 * rel / (1 / ma + 1 / mb), kick = min(80, rel * .35), side = (a.vx - b.vx) * -ny + (a.vy - b.vy) * nx;
      // Whoever rams throws the other car; whoever gets rammed flies.
      shove(b, nx, ny, J * (a.rt ? 1.1 : 1) + kick + (a.rt ? 120 * ma : 0), a.id, w); shove(a, -nx, -ny, J * (a.rt && !b.rt ? .55 : 1) + kick + (b.rt ? 120 * mb : 0), b.id, w);
      const hard = rel > 160; if (hard || a.rt) { b.hit = 16 + (a.rt ? 10 : 0); } if (hard && !a.rt || b.rt) { a.hit = 16 + (b.rt ? 10 : 0); }
      a.av = clamp(side * .012, -9, 9); b.av = clamp(side * .012 + (a.rt ? 4 * w.dir : 0), -9, 9);
      if (rel > 60) on?.hit?.((a.x + b.x) / 2, (a.y + b.y) / 2, rel + (a.rt || b.rt ? 250 : 0), a, b);
    }

    if (w.tw === 'spoon' && !free(w) && w.age > 200) { // the teaspoon sweeps everything along with it
      const an = spoonAt(w), ux = cos(an), uy = sin(an), spin = w.dir * .51 * (w.fast ? 2 : 1);
      for (const c of live) {
        if (c.jm) continue;
        const along = clamp(c.x * ux + c.y * uy, 105, w.R0 * 1.5), dx = c.x - ux * along, dy = c.y - uy * along, d = hypot(dx, dy) || .01, reach = radius(c) + (along < 150 ? 34 : 13);
        if (d >= reach) continue;
        const nx = dx / d, ny = dy / d; c.x += nx * (reach - d); c.y += ny * (reach - d);
        const push = (-uy * spin * along - c.vx) * nx + (ux * spin * along - c.vy) * ny; if (push > 0) { c.vx += nx * push; c.vy += ny * push; c.hit = max(c.hit, 8); }
      }
    }

    // sugar cubes flicked in by the dunked
    w.cubes = w.cubes.filter(q => {
      q.x += q.vx * DT; q.y += q.vy * DT;
      const c = live.find(c => !c.jm && hypot(c.x - q.x, c.y - q.y) < radius(c) + 13);
      if (c) { const v = hypot(q.vx, q.vy); shove(c, q.vx / v, q.vy / v, 290, q.by, w); c.hit = 16; on?.hit?.(q.x, q.y, 260, c, null, true); return false; }
      return hypot(q.x, q.y) < w.R0 + 120;
    });
    if (w.pud.length) w.pud = w.pud.filter(p => w.t < p.till);
    if (boss) judge(w, live);
  }

  // Dunked players bob around the biscuit on a doughnut and flick sugar cubes at the rest.
  function floater(w, c, boss, on) {
    const gone = w.t - c.out;
    if (gone < 26) { c.x += c.vx * DT * .8; c.y += c.vy * DT * .8; c.vx *= .94; c.vy *= .94; c.a += c.av * DT; return; }
    if (free(w)) { if (boss && gone > 60) land(w, c); return; }
    let an = atan2(c.y, c.x); const ring = w.R + 66, r = hypot(c.x, c.y);
    an += clamp(c.iy * cos(an) - c.ix * sin(an), -1, 1) * 260 / max(ring, 120) * DT;
    const d = r + clamp(ring - r, -5, 5); c.x = cos(an) * d; c.y = sin(an) * d; c.a += turnTo(c.a, an + PI) * .2; c.vx = c.vy = 0;
    if (c.rm && !c.cd && gone > 50) {
      c.cd = 150; on?.flick?.(c);
      if (boss) w.cubes.push({ x: c.x, y: c.y, vx: -cos(an) * 560, vy: -sin(an) * 560, by: c.id });
    }
  }
  const drop = (w, c) => Object.assign(c, { out: 0, vx: 0, vy: 0, av: 0, hit: 0, by: 0, byT: -999, big: 0, tb: 0, bt: 0, fl: 0, rt: 0, jm: 30, cd: 30 });
  function land(w, c) { const a = Math.random() * 2 * PI, r = Math.random() * w.R * .6; drop(w, c); c.x = cos(a) * r; c.y = sin(a) * r; c.a = a + PI; }

  function judge(w, live) {
    for (const c of live) {
      if (!c.jm && !onBiscuit(w, c.x, c.y) && w.ph !== 'done') {
        if (c.fl) { // a spare doughnut bounces you back on, once
          const r = hypot(c.x, c.y) || 1; Object.assign(c, { fl: 0, jm: 34, vx: -c.x / r * 480, vy: -c.y / r * 480, hit: 0 }); event(w, 'save', c.id); continue;
        }
        const by = w.t - c.byT < 260 && w.cars.some(q => q.id === c.by) ? c.by : 0;
        c.out = w.t; c.rt = c.big = c.tb = c.bt = 0; c.cd = 90; event(w, 'out', c.id, by); continue;
      }
      const i = c.jm ? -1 : w.items.findIndex(q => hypot(q.x - c.x, q.y - c.y) < radius(c) + 22);
      if (i >= 0) { const [it] = w.items.splice(i, 1); take(w, c, it.k); }
    }
    w.items = w.items.filter(q => onBiscuit(w, q.x, q.y));
  }
  function take(w, c, k) {
    event(w, 'get', c.id, k);
    if (k === 'big') c.big = 380; if (k === 'turbo') { c.tb = 330; c.cd = 0; } if (k === 'butter') c.bt = 260; if (k === 'ring') c.fl = 1;
    if (k === 'blast') for (const q of w.cars) {
      const dx = q.x - c.x, dy = q.y - c.y, d = hypot(dx, dy); if (q === c || q.out || d > 260) continue;
      shove(q, dx / d, dy / d, 640 * (1 - d / 420), c.id, w); q.hit = 26; q.av = 8 * w.dir;
    }
  }

  // ---- the world as a short list of whole numbers, for the network ----
  const CAR_KEYS = ['id', 'k', 'x', 'y', 'vx', 'vy', 'a', 'av', 'ix', 'iy', 'rm', 'cd', 'rt', 'hit', 'big', 'tb', 'bt', 'fl', 'jm', 'by', 'out'], FINE = { x: 10, y: 10, a: 1000, av: 100, ix: 100, iy: 100 };
  const r = Math.round;
  const pack = w => [w.t, w.ph, w.end, w.age, w.fast, w.R0, r(w.R * 10), w.tw, w.dir, w.bites.map(b => [b.x, b.y, b.r, b.t]), w.items.map(q => [q.k, q.x, q.y]),
    w.pud.map(p => [p.x, p.y, p.r, p.till]), w.cubes.map(q => [r(q.x), r(q.y), r(q.vx), r(q.vy), q.by]), w.ev, w.cars.map(c => CAR_KEYS.map(k => r((k === 'a' ? turnTo(0, c.a) : c[k]) * (FINE[k] || 1))))];
  const unpack = s => ({
    t: s[0], ph: s[1], end: s[2], age: s[3], fast: s[4], R0: s[5], R: s[6] / 10, tw: s[7], dir: s[8], bites: s[9].map(([x, y, r, t]) => ({ x, y, r, t })), items: s[10].map(([k, x, y]) => ({ k, x, y })),
    pud: s[11].map(([x, y, r, till]) => ({ x, y, r, till })), cubes: s[12].map(([x, y, vx, vy, by]) => ({ x, y, vx, vy, by })), ev: s[13], n: 0,
    cars: s[14].map(v => { const c = { byT: -999 }; CAR_KEYS.forEach((k, i) => { c[k] = v[i] / (FINE[k] || 1); }); return c; }),
  });

  Object.assign(DK, { TWISTS, ITEMS, newCar, newWorld, step, onBiscuit, spoonAt, tiltAt, radius, free, land, event, pack, unpack, turnTo, clamp });
}
if (typeof module !== 'undefined') module.exports = DK;
