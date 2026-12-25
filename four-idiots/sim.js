// The body, the jobs and the surprises, 60 steps a second. No browser code in here: the host's browser runs
// it for real, and every other browser runs the same thing slightly ahead (see sync.js).
//
// Coordinates: x grows to the right, y grows DOWN, and the floor is y = 0. So "higher" is a smaller y.
var FI = globalThis.FI || (globalThis.FI = {});
{
  const { abs, min, max, hypot, sin, cos, sqrt, sign } = Math;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  // ---- the body ----
  // Seven moving points. Elbows and knees are only worked out when drawing.
  const PELVIS = 0, CHEST = 1, HEAD = 2;           // points
  const LEFT_ARM = 0, RIGHT_ARM = 1, LEFT_LEG = 2; // limbs; limb i moves point i + 3
  const TORSO = 80, NECK = 46, ARM = 96, LEG = 122, SHOULDER = 27, HIP = 15, FOOT_LIFT = 16;
  const SAVE = 34, HANG = 52; // steps you get to put a foot down or grab the wall again before he falls
  const isLeg = i => i >= LEFT_LEG, side = i => i % 2 ? 1 : -1;
  const REST = [[-20, 84], [20, 84], [-9, 114], [9, 114]]; // where each limb hangs, measured from its shoulder or hip

  // ---- the jobs, in the order they can come in a day (game.js picks five) ----
  const JOBS = [
    { id: 'alarm', name: 'Slap the alarm', tip: 'Legs: take turns stepping. Arms: hit the clock.', secs: 70, stars: [25, 42] },
    { id: 'road', name: 'Cross the road', tip: 'Raise a hand to stop traffic. Buses and cows never stop.', secs: 90, stars: [40, 62] },
    { id: 'puri', name: 'Eat the golgappas', tip: 'Hands: take one and put it in his mouth. Legs: step closer.', secs: 80, stars: [27, 45] },
    { id: 'chai', name: 'Carry the chai', tip: 'Arms: keep the tray level. Legs: slowly!', secs: 90 },
    { id: 'climb', name: 'Get the kite', tip: 'Let go one at a time. Always keep a hand on the wall.', secs: 120, stars: [50, 85] },
    { id: 'bite', name: 'Slap the mosquito', tip: 'It sits on him? Slap him. On a foot? Stamp on it with the other one.', secs: 999 },
    { id: 'dance', name: 'Survive the wedding dance', tip: 'Put your hand or foot on its ring before it closes.', secs: 999 },
  ];
  const JOB = Object.fromEntries(JOBS.map(j => [j.id, j])), DAY = ['alarm', 'road', 'chai', 'climb', 'dance'];
  const ROAD = { from: 130, lane: 190, lanes: 4, end: 130 + 190 * 4 + 90 };
  // With one mouse the hand must come down before a foot can move: for one or two people, drivers wait longer and come less often.
  const patience = w => w.n === 1 ? 480 : w.n === 2 ? 420 : 260;
  const CLOCKS = [[640, -262], [560, -150], [700, -296]], CLIMB_TOP = 860, LEDGE = 430;
  const CHAI_END = 1060, TRAY = 74;
  // Things on the floor that a foot must not land on: [middle, half width, height].
  const PETS = { alarm: [[300, 34, 30]], chai: [[600, 40, 34]] };
  // Where the mosquito can sit: 0 his face, 1 his belly, 2 to 5 one of his limbs, 6 and 7 the pictures on the wall.
  const FACE = 0, BELLY = 1, WALL = 6, PICTURE = 190, BUGS = 10, BUG_FLY = 66;
  const PURIS = 14, MOUTH = 24; // golgappas to eat, and how far the mouth is below the middle of the head
  const NEED_CALL = 480, SNEEZE = 200, CHAPPAL = 46; // steps you get to answer Mummy, warning before a sneeze, flight of a slipper
  // Each pose: where the left hand, right hand, left foot and right foot belong.
  const POSES = [
    [[-125, -212], [125, -212], [-34, 0], [34, 0]], [[-70, -276], [70, -276], [-34, 0], [34, 0]], [[-78, -268], [84, -122], [-60, 0], [30, 0]],
    [[-84, -122], [78, -268], [-30, 0], [60, 0]], [[-44, -128], [44, -128], [-72, 0], [72, 0]], [[-118, -160], [70, -276], [-26, 0], [26, 0]],
    [[-70, -276], [118, -160], [-60, 0], [60, 0]],
    [[-96, -262], [96, -262], [-8, 0], [84, -62]], [[-96, -262], [96, -262], [-84, -62], [8, 0]], [[-122, -200], [52, -128], [-6, 0], [96, -40]], [[-52, -128], [122, -200], [-96, -40], [6, 0]],
  ], TWO_FEET = 7; // the first seven keep both feet on the floor

  const ground = (w, x) => {
    if (w.job === 'road') return x < ROAD.from || x > ROAD.from + ROAD.lane * ROAD.lanes ? -14 : 0;
    if (w.job === 'chai') return x > 880 ? 0 : x > 830 ? -22 : x > 350 ? -44 : x > 270 ? -22 : 0;
    if (w.job === 'climb') return w.s.ck ? -LEDGE : 0;
    return 0;
  };
  const petAt = (w, x) => (PETS[w.job] || []).find(p => abs(x - p[0]) < p[1]);

  // The wall is the same in every browser because it comes from the seed.
  const walls = new Map();
  const holds = seed => {
    if (walls.has(seed)) return walls.get(seed);
    let r = seed; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647, list = [];
    for (const y of [0, -LEDGE]) for (const x of [-66, -22, 22, 66]) list.push({ x, y, ledge: true });
    for (let y = -58, row = 0; y > -CLIMB_TOP - 40; y -= 50, row++) {
      if (abs(y + LEDGE) < 26) continue;
      const shift = row % 2 ? 26 : -26;
      for (const c of [-104, 0, 104]) list.push({ x: Math.round(c + shift + (rnd() - .5) * 34), y: Math.round(y + (rnd() - .5) * 20), loose: row > 2 && rnd() < .2 });
    }
    walls.clear(); walls.set(seed, list); return list;
  };

  // ---- the world: plain numbers and lists, so that it can be copied and sent as it is ----
  const newWorld = () => ({ t: 0, ph: 'lobby', job: 'lobby', no: -1, end: 0, t0: 0, n: 1, ev: [], evn: 1, seed: 1, b: Array(28).fill(0), lim: [0, 1, 2, 3].map(i => ({ on: 0, x: REST[i][0], y: REST[i][1], at: 0, up: 0 })), ln: 0, lv: 0, air: 0, one: 0, limp: 0, down: 0, safe: 0, s: {}, q: null, nx: 1e9 });
  const event = (w, ...e) => { w.ev.push([w.evn++, ...e]); if (w.ev.length > 14) w.ev.shift(); };
  const X = i => i * 4, Y = i => i * 4 + 1, VX = i => i * 4 + 2, VY = i => i * 4 + 3;
  const at = (w, i) => ({ x: w.b[X(i)], y: w.b[Y(i)] });
  const put = (w, i, x, y) => { const b = w.b; b[X(i)] = x; b[Y(i)] = y; b[VX(i)] = b[VY(i)] = 0; };
  // The shoulder or hip that limb i hangs from.
  const joint = (w, i) => { const p = at(w, isLeg(i) ? PELVIS : CHEST), d = (isLeg(i) ? HIP : SHOULDER) * side(i), l = isLeg(i) ? w.ln * .4 : w.ln; return { x: p.x + cos(l) * d, y: p.y + sin(l) * d }; };
  const reach = i => isLeg(i) ? LEG : ARM;

  function stand(w, x) {
    const g = ground(w, x), hip = g - 114;
    put(w, PELVIS, x, hip); put(w, CHEST, x, hip - TORSO); put(w, HEAD, x, hip - TORSO - NECK);
    Object.assign(w, { ln: 0, lv: 0, air: 0, one: 0, limp: 0, safe: 50 });
    for (let i = 0; i < 4; i++) { const L = w.lim[i]; L.on = 0; [L.x, L.y] = REST[i]; L.at = 0; L.up = 0; if (isLeg(i)) { put(w, i + 3, x + side(i) * 24, ground(w, x + side(i) * 24)); L.at = 1; } else put(w, i + 3, x + side(i) * 47, hip - TORSO + 84); }
    if (w.job === 'chai') holdTray(w);
    if (w.job === 'climb') hang(w, g);
  }
  function holdTray(w) { for (const i of [0, 1]) { w.lim[i].x = side(i) * (TRAY - SHOULDER); w.lim[i].y = 40; } }
  // Start on the wall: feet on the ledge, hands on the nearest holds above.
  function hang(w, y) {
    const hs = holds(w.seed), ideal = [[-46, y - 226], [46, y - 226], [-22, y], [22, y]], used = new Set();
    for (let i = 0; i < 4; i++) {
      let best = -1, d = 1e9; hs.forEach((h, k) => { const e = hypot(h.x - ideal[i][0], h.y - ideal[i][1]) + (h.loose ? 60 : 0); if (!used.has(k) && e < d) { d = e; best = k; } });
      used.add(best); w.lim[i].at = best + 1; put(w, i + 3, hs[best].x, hs[best].y);
    }
  }

  function startJob(w, no, players, id = DAY[no], rnd = Math.random) {
    const job = JOB[id]; Object.assign(w, { q: null, nx: no ? 300 + rnd() * 460 : 1e9, no, job: job?.id || 'lobby', ph: job ? 'intro' : 'lobby', end: w.t + 210, n: players, seed: 1 + Math.floor(rnd() * 1e6), s: {} });
    if (w.job === 'alarm') w.s = { hit: 0, cd: 0 };
    if (w.job === 'road') w.s = { cars: Array.from({ length: ROAD.lanes }, (_, i) => ({ k: 0, z: -9, stop: 0, wait: 60 + i * 70 })) };
    if (w.job === 'chai') w.s = { cups: [], max: 5, new: 0 };
    if (w.job === 'puri') w.s = { o: [0, 1].map(i => ({ k: 0, x: 0, y: 0, t: 0, till: 0, wait: 20 + i * 70 })), h: [0, 0], pts: 0, chew: 0, hot: 0 };
    if (w.job === 'bite') w.s = { i: 0, from: 0, far: 0, pts: 0, up: [0, 0, 0, 0, 0, 0], order: bugOrder(rnd) };
    if (w.job === 'climb') w.s = { ck: 0, cr: {}, won: 0 };
    if (w.job === 'dance') w.s = { i: 0, from: 0, due: 0, pts: 0, last: [0, 0, 0, 0], order: danceOrder(players, rnd) };
    if (w.job === 'chai') pour(w);
    stand(w, 0);
  }
  function danceOrder(players, rnd) { // someone moving two limbs cannot also hold a foot in the air
    const easy = [0, 1, 2, 3, 4, 5, 6].sort(() => rnd() - .5), hard = [7, 8, 9, 10].sort(() => rnd() - .5);
    return players < 3 ? [...easy, ...easy.slice(0, 3)] : [easy[0], easy[1], easy[2], hard[0], easy[3], hard[1], easy[4], hard[2], easy[5], hard[3]];
  }
  const bugOrder = rnd => { // his face first: that explains the whole job
    const mix = a => a.map(v => [rnd(), v]).sort((p, q) => p[0] - q[0]).map(p => p[1]); return [FACE, ...mix([BELLY, 2, 3, 4]), ...mix([FACE, 5, WALL, WALL + 1, 2 + Math.floor(rnd() * 2)])];
  };
  const bugStay = w => (w.n === 1 ? 230 : w.n === 2 ? 185 : 150) - w.s.i * 7;
  const bugSpot = (w, p) => { if (p >= WALL) return { x: p === WALL ? -PICTURE : PICTURE, y: -222 }; const h = at(w, p === FACE ? HEAD : p === BELLY ? PELVIS : p + 1); return p === FACE ? { x: h.x, y: h.y + 4 } : p === BELLY ? { x: h.x + sin(w.ln) * 34, y: h.y - 34 } : { x: h.x, y: h.y - (p > 3 ? 14 : 4) }; };
  const BEAT = 30, poseTicks = w => BEAT * (w.n < 2 ? 10 : w.n < 3 ? 8 : w.s.i < 4 ? 6 : 5);
  const pour = w => { w.s.cups = Array.from({ length: w.s.max }, (_, i) => ({ x: (i - (w.s.max - 1) / 2) * 25, v: 0, on: 1 })); };

  // Muscles off. `limb` gets the blame, `why` picks the words.
  function fall(w, limb, why, vx = 0, vy = 0, by = 0) {
    if (w.limp || w.safe && why !== 'hit') return; w.limp = 110; w.down = 0; w.lim.forEach(l => { l.at = 0; }); w.air = w.one = 0;
    for (let p = 0; p < 7; p++) { w.b[VX(p)] += vx * (p === 0 ? 1 : .8 + p * .06) + w.ln * (p < 3 ? 3 + p * 1.4 : 0); w.b[VY(p)] += vy; if (why === 'hit') w.b[VX(p)] += p < 3 ? p * 3.4 : p > 4 ? -5 : 4; } // a car takes his feet from under him
    event(w, 'fall', limb, why, by);
    if (w.job === 'chai' && w.s.cups.some(c => c.on)) { w.s.cups.forEach(c => { c.on = 0; }); event(w, 'smash', limb, 9); }
    if (w.job === 'puri') w.s.h.forEach((k, i) => { if (k) event(w, 'drop', i, k); w.s.h[i] = 0; });
  }

  // ---- one step ----
  // real: this is the host, so it also decides chance events and scores.
  function step(w, real) {
    w.t++; if (w.safe) w.safe--;
    if (w.limp) tumble(w); else if (w.job === 'climb') wallStep(w); else floorStep(w);
    if (w.ph === 'intro' && w.t >= w.end) { w.ph = 'play'; w.t0 = w.t; event(w, 'go'); }
    if (w.ph === 'play') { jobs[w.job]?.(w, real); surprise(w, real); if (real && w.ph === 'play' && w.t - w.t0 > JOB[w.job].secs * 60) finish(w, 0); }
    else if (w.job === 'chai') cups(w, false);
  }
  function finish(w, stars) { w.ph = 'done'; w.q = null; w.end = w.t + 330; w.stars = stars; w.took = w.t - w.t0; event(w, stars ? 'win' : 'late', stars); }
  const speedStars = w => { const s = (w.t - w.t0) / 60, [a, b] = JOB[w.job].stars, easier = w.n === 1 ? 1.35 : 1; return s < a * easier ? 3 : s < b * easier ? 2 : 1; };

  const spring = (w, p, x, y, k, c) => { const b = w.b; b[VX(p)] = (b[VX(p)] + (x - b[X(p)]) * k) * c; b[VY(p)] = (b[VY(p)] + (y - b[Y(p)]) * k) * c; b[X(p)] += b[VX(p)]; b[Y(p)] += b[VY(p)]; };
  // A hand or foot heads for where its player wants it, never further than the limb is long.
  function follow(w, i, tx, ty) {
    const j = joint(w, i), R = reach(i), d = hypot(tx - j.x, ty - j.y); if (d > R) { tx = j.x + (tx - j.x) * R / d; ty = j.y + (ty - j.y) * R / d; }
    spring(w, i + 3, tx, ty, .2, .56); leash(w, i);
  }
  function leash(w, i) { const j = joint(w, i), b = w.b, p = i + 3, R = reach(i) + 3, dx = b[X(p)] - j.x, dy = b[Y(p)] - j.y, d = hypot(dx, dy); if (d > R) { b[X(p)] = j.x + dx * R / d; b[Y(p)] = j.y + dy * R / d; } }
  function arms(w) {
    for (const i of [0, 1]) {
      const L = w.lim[i], j = joint(w, i);
      if (!L.on && w.job !== 'dance' && w.job !== 'lobby') { // tired arms sag, less when one person has to do everything
        const f = w.job === 'bite' ? .04 : .0045 * min(w.n, 4) / 4; /* slapping arms drop at once, ready for the next one */ if (w.job === 'chai') L.y += (i ? .1 : .14) * (.35 + min(w.n, 4) * .16) * (L.y < 88 ? 1 : 0); else { L.x += (REST[i][0] - L.x) * f; L.y += (REST[i][1] - L.y) * f; }
      }
      let tx = j.x + L.x, ty = j.y + L.y;
      if (w.job === 'chai') { tx = at(w, CHEST).x + side(i) * TRAY; ty = j.y + clamp(L.y, -60, 88); } // both hands stay on the tray
      if (w.job === 'puri' && w.s.hot) { tx += sin(w.t * 1.1 + i * 2) * 10; ty += cos(w.t * 1.3 + i) * 7; } // too spicy to hold still
      follow(w, i, tx, ty);
    }
  }

  function floorStep(w) {
    const b = w.b, feet = [2, 3], legs = w.lim;
    for (const i of feet) {
      const L = legs[i], p = i + 3, j = joint(w, i);
      if (L.on) {
        if (L.at) { L.at = 0; L.up = w.t; event(w, 'lift', i); }
        const x = j.x + L.x; follow(w, i, x, min(j.y + L.y, ground(w, b[X(p)]) - FOOT_LIFT));
        const g = ground(w, b[X(p)]) - 4; if (b[Y(p)] > g) b[Y(p)] = g;
      } else if (!L.at) {
        b[VX(p)] *= .8; b[VY(p)] = min(b[VY(p)] + 1.1, 15); b[X(p)] += b[VX(p)]; b[Y(p)] += b[VY(p)]; leash(w, i);
        const g = ground(w, b[X(p)]);
        if (b[Y(p)] >= g) { b[Y(p)] = g; b[VX(p)] = b[VY(p)] = 0; L.at = 1; L.x = b[X(p)] - j.x; L.y = b[Y(p)] - j.y; const pet = petAt(w, b[X(p)]); event(w, pet ? 'pet' : 'step', i); if (pet) { w.safe = 0; return fall(w, i, 'pet', -2, -4); } }
      }
    }
    const down = feet.filter(i => legs[i].at), px = b[X(PELVIS)], py = b[Y(PELVIS)], foot = i => b[X(i + 3)];
    if (down.length) {
      const st = down[0], other = st === 2 ? 3 : 2, one = down.length === 1; w.air = 0; w.one = one ? w.one + 1 : 0;
      const tx = one ? foot(st) + clamp((foot(other) - foot(st)) * .5, -56, 56) : (foot(2) + foot(3)) / 2;
      // Stand as tall as the planted legs allow.
      let ty = -1e9; for (const i of feet) if (!legs[i].on) { const dx = tx - foot(i), l = LEG * .94; ty = max(ty, ground(w, foot(i)) - sqrt(max(900, l * l - dx * dx))); } // a foot on its way down counts too, or it would dangle above a stair
      spring(w, PELVIS, tx, ty, .032, .82);
      // Balance. Weight away from the standing foot tips the body over, and it gets worse the longer you wait.
      const hands = (b[X(3)] + b[X(4)]) / 2 - b[X(CHEST)], off = one ? (px - foot(st)) * .75 + hands * .7 : (px - tx) * .4 + hands * .22;
      const tired = one ? clamp((w.one - 50) / 150, 0, 1) : 0, stiff = one ? .0085 * (1 - tired * .8) : .02;
      w.lv = (w.lv + off * .0000625 * (1 + tired) + (one ? sin(w.t * .13) * .00045 * (1 + tired * 3) : 0) - w.ln * stiff) * .94; w.ln += w.lv;
      if (abs(w.ln) > .78) return fall(w, abs(hands) > 45 && sign(hands) === sign(w.ln) ? (w.ln > 0 ? 1 : 0) : other, 'tip');
    } else {
      w.air++; b[VY(PELVIS)] = b[VY(PELVIS)] * .97 + .15; b[VX(PELVIS)] *= .97; b[X(PELVIS)] += b[VX(PELVIS)]; b[Y(PELVIS)] += b[VY(PELVIS)];
      if (w.air > SAVE) return fall(w, legs[2].up > legs[3].up ? 2 : 3, 'air');
    }
    upper(w); arms(w);
    // Walls at both ends of the stage.
    const [lo, hi] = { alarm: [-60, 730], road: [-40, ROAD.end + 60], chai: [-40, CHAI_END + 60], dance: [-170, 170], bite: [-150, 150], puri: [-110, 110], lobby: [-260, 260] }[w.job] || [-1e4, 1e4];
    if (px < lo || px > hi) { const d = clamp(px, lo, hi) - px; b[X(PELVIS)] += d; for (const i of feet) b[X(i + 3)] += d; }
  }
  function upper(w) { const p = at(w, PELVIS); spring(w, CHEST, p.x + sin(w.ln) * TORSO, p.y - cos(w.ln) * TORSO, .3, .58); const c = at(w, CHEST), l = w.ln * 1.35; spring(w, HEAD, c.x + sin(l) * NECK, c.y - cos(l) * NECK, .2, .66); }

  function wallStep(w) {
    const b = w.b, hs = holds(w.seed); let sx = 0, sy = 0, sum = 0, on = 0, hands = 0;
    for (let i = 0; i < 4; i++) {
      const L = w.lim[i], p = i + 3, leg = isLeg(i);
      if (L.on && L.at) { L.at = 0; L.up = w.t; event(w, 'lift', i); }
      if (!L.on && !L.at) { // let go of the screen near a hold and the limb grabs it
        let best = -1, d = w.air ? 56 : 34; hs.forEach((h, k) => { const e = hypot(h.x - b[X(p)], h.y - b[Y(p)]); if (e < d && !(w.s.cr[k] > 190) && !w.lim.some(o => o.at === k + 1)) { d = e; best = k; } });
        if (best >= 0) { L.at = best + 1; event(w, 'grab', i); }
        else { L.x += (REST[i][0] * 2 - L.x) * .04; L.y += (REST[i][1] - L.y) * .04; }
      }
      if (L.at) { const h = hs[L.at - 1]; b[X(p)] += (h.x - b[X(p)]) * .4; b[Y(p)] += (h.y - b[Y(p)]) * .4; b[VX(p)] = b[VY(p)] = 0; on++; if (!leg) hands++; sx += h.x - side(i) * (leg ? 22 : 40); sy += leg ? h.y - 100 : h.y + 54 + TORSO; sum++; const j = joint(w, i); L.x = b[X(p)] - j.x; L.y = b[Y(p)] - j.y; }
      else { const j = joint(w, i); follow(w, i, j.x + L.x, j.y + L.y); if (L.on) { const k = 1.6; sx += (b[X(PELVIS)] + clamp(L.x - side(i) * 14, -60, 60)) * k; sy += (b[Y(PELVIS)] + (leg ? (L.y - 95) * .4 : L.y + 40)) * k; sum += k; } }
    }
    const held = hands >= 1 && on >= 2;
    if (held) { w.air = 0; spring(w, PELVIS, sx / sum, min(sy / sum, ground(w, 0) - 60), .035, .82); }
    else { w.air++; b[VY(PELVIS)] += .07; b[Y(PELVIS)] += b[VY(PELVIS)]; b[X(PELVIS)] += b[VX(PELVIS)]; if (w.air > HANG) { const last = [0, 1, 2, 3].reduce((a, i) => w.lim[i].up > w.lim[a].up ? i : a, 0); return fall(w, last, hands ? 'grip' : 'hands'); } }
    w.ln += (clamp((b[X(3)] + b[X(4)]) / 2 - b[X(PELVIS)], -60, 60) * .004 - w.ln) * .08; upper(w);
    // Limbs that hold on drag the body back when it would stretch them too far.
    for (let k = 0; k < 3; k++) for (let i = 0; i < 4; i++) if (w.lim[i].at) { const j = joint(w, i), dx = b[X(i + 3)] - j.x, dy = b[Y(i + 3)] - j.y, d = hypot(dx, dy), R = reach(i); if (d > R) { const f = (d - R) / d * .7; for (const p of [PELVIS, CHEST, HEAD]) { b[X(p)] += dx * f; b[Y(p)] += dy * f; } } }
    for (let i = 0; i < 4; i++) if (!w.lim[i].at) leash(w, i); else { const j = joint(w, i); if (hypot(b[X(i + 3)] - j.x, b[Y(i + 3)] - j.y) > reach(i) + 34) { w.lim[i].at = 0; w.lim[i].up = w.t; event(w, 'slip', i); } }
  }

  // Limp: seven points, some strings, gravity.
  function tumble(w) {
    const b = w.b; w.limp--;
    for (let p = 0; p < 7; p++) { b[VY(p)] = min(b[VY(p)] + .55, 20); b[VX(p)] *= .99; b[X(p)] += b[VX(p)]; b[Y(p)] += b[VY(p)]; }
    const tie = (p, q, len, only) => { const dx = b[X(q)] - b[X(p)], dy = b[Y(q)] - b[Y(p)], d = hypot(dx, dy) || 1; if (only && d < len) return; const f = (d - len) / d / 2; for (const [k, s] of [[p, f], [q, -f]]) { b[X(k)] += dx * s; b[Y(k)] += dy * s; b[VX(k)] += dx * s * .6; b[VY(k)] += dy * s * .6; } };
    for (let k = 0; k < 4; k++) {
      tie(0, 1, TORSO); tie(1, 2, NECK); for (const p of [3, 4]) tie(1, p, ARM, true); for (const p of [5, 6]) tie(0, p, LEG, true); tie(0, 2, 90, false);
      for (let p = 0; p < 7; p++) { const g = ground(w, b[X(p)]) - [16, 18, 24, 5, 5, 3, 3][p]; if (b[Y(p)] > g) { b[Y(p)] = g; if (b[VY(p)] > 0) b[VY(p)] *= -.28; b[VX(p)] *= .86; } }
    }
    w.ln = Math.atan2(b[X(1)] - b[X(0)], b[Y(0)] - b[Y(1)]);
    if (!w.down && max(b[Y(PELVIS)], b[Y(CHEST)]) > ground(w, b[X(PELVIS)]) - 26) { w.down = 1; event(w, 'thud'); }
    if (!w.limp) getUp(w);
  }
  function getUp(w) {
    const x = clamp(w.b[X(PELVIS)], -150, 2000), keep = w.b.slice(); let sx = w.job === 'climb' || w.job === 'dance' ? 0 : x;
    if (w.job === 'road') { const n = Math.round((sx - ROAD.from) / ROAD.lane); if (n >= 0 && n <= ROAD.lanes) sx = ROAD.from + n * ROAD.lane - (n ? 0 : 30); } // up again on the line between two lanes, not in front of the next bus
    while (petAt(w, sx - 24) || petAt(w, sx + 24) || petAt(w, sx)) sx -= 6;
    stand(w, sx); if (w.job !== 'climb') for (let k = 0; k < 20; k++) w.b[k] = k % 4 < 2 ? keep[k] : 0; // rise from the floor instead of popping up
    w.safe = 60; event(w, 'up'); if (w.job === 'chai' && w.ph === 'play') refill(w);
  }
  function refill(w) { w.s.max = max(1, w.s.max - 1); pour(w); w.s.new = w.t; for (const i of [0, 1]) if (!w.lim[i].on) w.lim[i].y = 40; event(w, 'tray', w.s.max); }

  // ---- what each job checks ----
  const tilt = w => Math.atan2(w.b[Y(4)] - w.b[Y(3)], w.b[X(4)] - w.b[X(3)]);
  function cups(w, playing) {
    if (w.limp) return; const a = tilt(w), hold = abs(a) < (w.n < 3 ? .2 : .15); // fewer people, stickier tray
    for (const c of w.s.cups) { if (!c.on) continue; c.v = (c.v + sin(a) * (w.n < 3 ? .13 : .19)) * (hold ? .7 : .965); c.x += c.v; if (!playing) c.x = clamp(c.x, -60, 60); else if (abs(c.x) > 70) { c.on = 0; event(w, 'smash', c.x > 0 ? 1 : 0, 1); } }
    const on = w.s.cups.filter(c => c.on).sort((p, q) => p.x - q.x); // glasses push each other along
    for (let k = 0; k < 2; k++) for (let i = 1; i < on.length; i++) { const d = 19 - (on[i].x - on[i - 1].x); if (d > 0) { on[i].x += d / 2; on[i - 1].x -= d / 2; const v = (on[i].v + on[i - 1].v) / 2; on[i].v = on[i - 1].v = v; } }
  }

  // ---- surprises: once or twice in a job, something that has nothing to do with it ----
  // call: a hand takes the phone from his pocket and holds it to his ear, or Mummy throws her slipper (chappal).
  // sneeze: both feet down, or a hand on his nose.
  const SURPRISES = { alarm: [], road: ['call', 'sneeze'], puri: ['call', 'sneeze'], chai: ['sneeze'], climb: ['call', 'sneeze'], bite: ['sneeze'], dance: ['call', 'sneeze'] };
  const pocket = (w, q) => ({ x: w.b[X(PELVIS)] + q.s * 22, y: w.b[Y(PELVIS)] + 4 }), ear = (w, i) => ({ x: w.b[X(HEAD)] + side(i) * 32, y: w.b[Y(HEAD)] + 2 });
  const near = (w, i, p, d) => hypot(w.b[X(i + 3)] - p.x, w.b[Y(i + 3)] - p.y) < d;
  function start(w, kind, rnd = Math.random) {
    w.q = kind === 'call' ? { k: 'call', t: w.t, end: w.t + NEED_CALL * (w.n === 1 || w.job === 'climb' ? 1.5 : 1), s: rnd() < .5 ? -1 : 1, h: -1 } : { k: 'sneeze', t: w.t, end: w.t + SNEEZE * (w.n === 1 ? 1.2 : 1) }; event(w, kind === 'call' ? 'call' : 'tickle');
  }
  function surprise(w, real) {
    const q = w.q, now = w.t - w.t0;
    if (!q) { if (real && now > w.nx && !w.limp && !w.safe) { const can = SURPRISES[w.job]; w.nx = now + 1300 + Math.random() * 700; if (can.length) start(w, can[Math.floor(Math.random() * can.length)]); } return; }
    if (w.limp) { if (q.k === 'call') { q.end++; q.h = -1; } else w.q = null; return; }
    if (q.k === 'call') {
      for (const i of [0, 1]) if (w.lim[i].on && q.h < 0 && near(w, i, pocket(w, q), 42)) { q.h = i; event(w, 'pick', i); }
      if (q.h >= 0 && near(w, q.h, ear(w, q.h), 34)) { event(w, 'hello', q.h, w.t % 5); w.q = null; } else if (w.t >= q.end) { w.q = { k: 'chappal', t: w.t, end: w.t + CHAPPAL, h: q.h < 0 ? w.t % 2 : q.h }; event(w, 'angry'); }
    } else if (w.t >= q.end) {
      w.q = null; if (q.k === 'chappal') { w.safe = 0; return fall(w, q.h, 'mummy', 9, -7); }
      const hand = [0, 1].find(i => near(w, i, { x: w.b[X(HEAD)], y: w.b[Y(HEAD)] + 8 }, 32)); if (hand !== undefined) return event(w, 'phew', hand);
      event(w, 'sneeze'); const loose = w.lim.findIndex((l, i) => !l.at && (w.job === 'climb' || isLeg(i))), few = w.job === 'climb' && w.n < 3 && w.lim.filter(l => l.at).length > 2;
      if (loose >= 0 && !few) return fall(w, loose, 'sneeze', -4, -5); if (w.job !== 'climb') w.lv += w.t % 2 ? .03 : -.03; w.b[VX(HEAD)] += 12; w.b[VY(HEAD)] += 14;
      if (w.job === 'chai') w.s.cups.forEach((c, i) => { c.v += (i % 2 ? 1 : -1) * (w.n < 3 ? .7 : 1.1); });
    }
  }

  const raised = w => !w.limp && [3, 4].some(p => w.b[Y(p)] < w.b[Y(HEAD)] - 4);
  const jobs = {
    alarm(w, real) {
      const s = w.s; if (s.cd) s.cd--; if (w.limp || s.hit > 2) return; const [cx, cy] = CLOCKS[s.hit];
      for (const i of [0, 1]) if (!s.cd && hypot(w.b[X(i + 3)] - cx, w.b[Y(i + 3)] - cy) < 40) { s.hit++; s.cd = 26; event(w, 'slap', i, s.hit); if (s.hit > 2 && real) finish(w, speedStars(w)); return; }
    },
    road(w, real) {
      const s = w.s, px = w.b[X(PELVIS)], up = raised(w);
      s.cars.forEach((c, i) => {
        const x = ROAD.from + ROAD.lane * (i + .5), inside = abs(px - x) < 78;
        if (c.k) {
          const stops = c.k < 4;
          if (stops && up && !c.stop && c.z > .12 && c.z < .62) { c.stop = 1; event(w, 'brake', i); }
          if (c.stop && c.z < .3) { if (++c.stop > patience(w)) { c.stop = 0; c.k += 10; event(w, 'horn', i, c.k % 10); } }
          else { const was = c.z; c.z -= (c.k % 10 === 5 ? .0052 : c.k % 10 === 4 ? .0085 : .0075) * (c.stop ? .6 : 1); if (was > 0 && c.z <= 0 && inside && !w.limp && !w.safe) { fall(w, slowLeg(w), 'hit', px < x ? -9 : -6, -14, c.k % 10); } }
          if (c.z < -.35) { c.k = 0; c.stop = 0; c.wait = 0; }
        } else if (real && --c.wait <= 0) { c.k = 1 + Math.floor(Math.random() * (w.n < 3 && Math.random() < (w.n === 1 ? .7 : .45) ? 3 : 5)); c.z = 1; c.wait = 0; c.stop = 0; c.gap = 0; event(w, 'horn', i, c.k); }
        if (!c.k && c.wait <= 0 && real) c.wait = (50 + Math.random() * 130) * (w.n === 1 ? 2 : w.n === 2 ? 1.6 : 1);
      });
      if (real && !w.limp && px > ROAD.end - 60 && w.lim[2].at && w.lim[3].at && min(w.b[X(5)], w.b[X(6)]) > ROAD.from + ROAD.lane * ROAD.lanes) finish(w, speedStars(w));
    },
    chai(w, real) {
      cups(w, true); const left = w.s.cups.filter(c => c.on).length;
      if (!left && !w.limp && real) { if (!w.s.gone) w.s.gone = w.t; else if (w.t - w.s.gone > 70) { w.s.gone = 0; refill(w); } } else if (real) w.s.gone = 0;
      if (real && left && !w.limp && w.b[X(PELVIS)] > CHAI_END - 60) { w.s.left = left; finish(w, left > 3 ? 3 : left > 1 ? 2 : 1); }
    },
    puri(w, real) {
      const s = w.s, mouth = { x: w.b[X(HEAD)], y: w.b[Y(HEAD)] + MOUTH }; if (s.chew) s.chew--; if (s.hot) { s.hot--; if (!w.limp) w.lv += sin(w.t * .35) * .0011; }
      s.o.forEach((o, i) => {
        if (o.k) { if (w.t > o.till) { o.k = 0; o.wait = 40; event(w, 'soggy', i); } }
        else if (real && --o.wait <= 0) Object.assign(o, { k: Math.random() < .28 && !s.hot && s.pts > 1 ? 2 : 1, x: Math.round(side(i) * (105 + Math.random() * 80)), y: -Math.round(115 + Math.random() * 130), t: w.t, till: w.t + (w.n === 1 ? 420 : w.n === 2 ? 320 : 240) });
      });
      if (w.limp) return;
      for (const i of [0, 1]) {
        if (!s.h[i] && w.lim[i].on) for (const o of s.o) if (o.k && near(w, i, o, 34)) { s.h[i] = o.k; o.k = 0; o.wait = 30 + (w.t % 4) * 12; event(w, 'take', i); break; }
        if (s.h[i] && !s.chew && near(w, i, mouth, 34)) { const hot = s.h[i] === 2; s.pts += hot ? 2 : 1; s.h[i] = 0; s.chew = 34; if (hot) s.hot = 260; event(w, 'gup', i, hot ? 2 : 1, s.pts); if (s.pts >= PURIS && real) return finish(w, speedStars(w)); }
      }
    },
    bite(w, real) {
      const s = w.s; if (!s.from) { s.from = w.t; s.far = 0; } if (s.i >= s.order.length) { if (real && w.t - s.from > 40) finish(w, s.pts > 8 ? 3 : s.pts > 5 ? 2 : s.pts > 1 ? 1 : 0); return; }
      const p = s.order[s.i], age = w.t - s.from - BUG_FLY; if (age < 0) return; if (w.limp) { s.from++; return; } const spot = bugSpot(w, p), next = () => { s.i++; s.from = w.t + 26; s.far = 0; };
      for (let i = 0; i < 4; i++) { // a limb must come from somewhere else: one that was already there does not count
        if (i + 2 === p || isLeg(i) && p < 4) continue; if (isLeg(i) || !near(w, i, spot, 46)) s.far |= 1 << i;
        if (w.lim[i].on && s.far >> i & 1 && near(w, i, spot, isLeg(i) ? 24 : 34)) {
          s.pts++; event(w, 'splat', i, p, s.pts); const d = -side(i); if (p === FACE) { w.b[VX(HEAD)] += d * 26; w.lv += d * .016; } if (p === BELLY) { w.b[VY(CHEST)] += 9; w.b[VX(PELVIS)] -= d * 5; } if (p > 1 && p < WALL) { w.b[VY(p + 1)] += 12; w.b[VX(p + 1)] += d * 9; }
          return next();
        }
      }
      if (age > bugStay(w)) { if (p < WALL) s.up[p]++; event(w, 'bite', p === 2 ? 1 : p === 3 ? 0 : p === 4 ? 3 : p === 5 ? 2 : p === WALL ? 0 : p > WALL ? 1 : s.i % 2, p); next(); }
    },
    climb(w, real) {
      const s = w.s, hs = holds(w.seed); if (w.limp) return;
      if (!s.ck && w.b[Y(PELVIS)] < -LEDGE - 90) { s.ck = 1; event(w, 'ledge'); }
      for (const k in s.cr) { const g = w.lim.some(l => l.at === +k + 1); if (s.cr[k] > 190 || !g) { s.cr[k] += s.cr[k] > 190 ? 1 : -1; if (s.cr[k] <= 0 || s.cr[k] > 420) delete s.cr[k]; } }
      w.lim.forEach((l, i) => { const k = l.at - 1; if (k >= 0 && hs[k].loose) { s.cr[k] = (s.cr[k] || 0) + 1; if (s.cr[k] > 190) { l.at = 0; l.up = w.t; l.on = 0; event(w, 'crack', i, k); } } });
      if (real) for (const p of [3, 4]) if (hypot(w.b[X(p)], w.b[Y(p)] + CLIMB_TOP + 60) < 46) return finish(w, speedStars(w));
    },
    dance(w, real) {
      const s = w.s; if (!s.due) { s.from = w.t; s.due = w.t + poseTicks(w); return; } if (w.t < s.due) return;
      const pose = POSES[s.order[s.i]];
      s.last = pose.map((q, i) => { if (w.limp) return 0; const d = hypot(w.b[X(i + 3)] - q[0], w.b[Y(i + 3)] - q[1]); return d < 30 ? 2 : d < 56 ? 1 : 0; });
      const sum = s.last.reduce((a, v) => a + v, 0); s.pts += sum; event(w, 'pose', sum, s.i); s.i++; s.from = w.t; s.due = w.t + (s.i < s.order.length ? poseTicks(w) : 1e6);
      if (s.i >= s.order.length && real) { const f = s.pts / (s.order.length * 8); finish(w, f > .78 ? 3 : f > .5 ? 2 : f > .2 ? 1 : 0); }
    },
  };
  const slowLeg = w => w.lim[2].up <= w.lim[3].up ? 2 : 3;

  // ---- sending the world ----
  const pack = w => JSON.stringify(w, (k, v) => typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * (abs(v) < 3 ? 1e4 : 100)) / (abs(v) < 3 ? 1e4 : 100) : v);
  const unpack = s => JSON.parse(s);

  Object.assign(FI, { JOBS, JOB, DAY, PICTURE, BUGS, BUG_FLY, bugStay, bugSpot, PURIS, MOUTH, SNEEZE, CHAPPAL, pocket, ear, surprise: start, ROAD, patience, CLOCKS, CLIMB_TOP, LEDGE, CHAI_END, TRAY, PETS, POSES, TORSO, NECK, ARM, LEG, BEAT, REST, clamp, ground, holds, newWorld, startJob, stand, step, joint, at, reach, tilt, raised, pack, unpack, event, isLeg, side, petAt });
}
if (typeof module !== 'undefined') module.exports = FI;
