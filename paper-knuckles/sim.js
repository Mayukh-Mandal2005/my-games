// The physics: a drawing becomes a creature with a body, legs that walk and arms that swing.
// No browser code here, so it also runs in Node (see test.js).
var PK = globalThis.PK || (globalThis.PK = {});
{
  const PAD = 600, GAP = 18, W = 1600, H = 900, FLOOR = 800, G = 2300, DT = 1 / 120, BODY = 0, ARM = 1, LEG = 2, HEAL = 3;
  PK.PAD = PAD; PK.W = W; PK.H = H; PK.FLOOR = FLOOR; PK.G = G;
  PK.R = 15; PK.EYE = 27;                      // radius of a bead of ink and of an eye, on the drawing pad
  // Each ink makes one kind of part. The order of the numbers is kept from drawing to drawing, so don't change it.
  PK.INKS = [
    { name: 'Body', does: 'takes the hits', hex: '#1d1b26' },
    { name: 'Arms', does: 'hit people', hex: '#ee2a35' },
    { name: 'Legs', does: 'walk and jump', hex: '#1766ff' },
    { name: 'Healing', does: 'grows back', hex: '#12a150' },
  ];
  // What a creature can hold. hit, slow, knock and life multiply what the drawing gives; len = how far it sticks out, in pad units.
  PK.WEAPONS = [
    { key: 'hands', name: 'Bare hands', does: 'More life', power: 'Whirlwind', about: 'Spins and hits everyone around', len: 0, hit: 1.04, slow: .92, knock: 1.1, life: 1.1, wait: 6 },
    { key: 'hammer', name: 'Mjolnir', does: 'Slow and heavy', power: 'Lightning', about: 'Calls lightning down on somebody', len: 165, hit: 1.3, slow: 1.28, knock: 1.35, life: 1, wait: 6 },
    { key: 'gun', name: 'Ink gun', does: 'Hits from far away', power: 'Big shot', about: 'One huge blot of ink', len: 105, hit: .6, slow: .72, knock: .4, life: 1, wait: 6 },
    { key: 'knife', name: 'Knife', does: 'Very fast', power: 'Dash', about: 'Rushes straight through people', len: 125, hit: .56, slow: .64, knock: .7, life: 1, wait: 5.5 },
    { key: 'pan', name: 'Frying pan', does: 'Sends them flying', power: 'Ground slam', about: 'Shakes the floor, so jump', len: 130, hit: 1.3, slow: 1.15, knock: 1.9, life: 1, wait: 6 },
    { key: 'bow', name: 'Bow', does: 'Lobs three arrows and hops back', power: 'Arrow rain', about: 'Arrows fall from above', len: 90, hit: .55, slow: 1.6, knock: .5, life: 1, wait: 10 },
    { key: 'sword', name: 'Glow sword', does: 'Longest reach', power: 'Light wave', about: 'Goes through everyone', len: 195, hit: .66, slow: 1.05, knock: .8, life: 1, wait: 6 },
  ];
  const HANDS = 0, HAMMER = 1, GUN = 2, KNIFE = 3, PAN = 4, BOW = 5, SWORD = 6, AMMO = 6, shoots = w => w === GUN || w === BOW;
  // What a creature is busy with. These numbers go over the network.
  const SWING = 1, HURT = 2, CHEER = 3, KICK = 4, SHOOT = 5, CAST = 6, STAB = 7, SPIN = 8;
  PK.ACT = { SWING, HURT, CHEER, KICK, SHOOT, CAST, STAB, SPIN };
  PK.TUNE = { life: 62, body: .8, hit: 9, arm: .36, butt: 5, knock: 1, heal: .13, torn: .44, swing: .56, reach: .0016 };

  // A drawing is { s: [{ c: ink, p: [x, y, ...] }], e: [x, y, x, y] }. This lays beads along its lines.
  PK.strokeBeads = p => {
    const out = [[p[0], p[1]]]; let left = GAP;
    for (let i = 2; i < p.length; i += 2) {
      let x = p[i - 2], y = p[i - 1], d = Math.hypot(p[i] - x, p[i + 1] - y);
      while (d >= left && d > 0) { x += (p[i] - x) * left / d; y += (p[i + 1] - y) * left / d; d -= left; left = GAP; out.push([x, y]); }
      left -= d;
    }
    return out;
  };
  PK.beads = d => {
    const out = [];
    d.s.forEach((s, i) => { for (const [x, y] of PK.strokeBeads(s.p)) out.push({ x, y, c: s.c, s: i }); });
    for (const i of [0, 2]) out.push({ x: d.e[i], y: d.e[i + 1], c: 4, s: -1 });
    return out;
  };
  // How much of each ink a drawing uses.
  PK.inkUsed = d => { const n = [0, 0, 0, 0]; for (const s of d.s) n[s.c] += PK.strokeBeads(s.p).length; return n; };
  // Checks a drawing that came over the network, and cuts it down to the ink its owner has: [body, arms, legs, healing].
  PK.cleanDesign = (d, ink) => {
    if (!d || !Array.isArray(d.s) || !Array.isArray(d.e)) return null;
    const n = v => Math.max(PK.R, Math.min(PAD - PK.R, Math.round(+v) || 0)), s = [], left = [...ink];
    for (const q of d.s.slice(0, 250)) {
      if (!q || !Array.isArray(q.p) || q.p.length < 2) continue; const c = [0, 1, 2, 3].includes(q.c) ? q.c : 0; if (left[c] <= 0) continue;
      let p = q.p.slice(0, 3000).map(n); if (p.length % 2) p.pop();
      while (p.length > 2 && PK.strokeBeads(p).length > left[c]) p = p.slice(0, -2);
      left[c] -= PK.strokeBeads(p).length; s.push({ c, p });
    }
    return { s, e: [0, 1, 2, 3].map(i => n(d.e[i] ?? 300)), w: PK.WEAPONS[d.w] ? d.w : 0 };
  };
  PK.middle = beads => { let x = 0, y = 0; for (const b of beads) { x += b.x; y += b.y; } return [x / beads.length, y / beads.length]; };

  // ---- from drawing to creature ----
  // Finds the arms and legs. A red or blue line is pinned where it meets the body, and what sticks out can move.
  // Lines that touch the body at both ends (a crown, a collar) stay put.
  const NEAR = 36, far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  PK.rig = d => {
    const bs = PK.beads(d), eyes = bs.slice(-2), strokes = d.s.map((s, i) => bs.filter(b => b.s === i)); bs.forEach((b, i) => { b.i = i; b.limb = -1; });
    let torso = bs.filter(b => b.c === BODY || b.c === HEAL);
    if (!torso.length) torso = [...strokes].sort((a, b) => b.length - a.length)[0] || []; // no body drawn: the longest line has to do
    const isTorso = new Set(torso), core = [...torso, ...eyes];
    const inside = p => { const a = core.filter(b => b !== p).map(b => Math.atan2(b.y - p.y, b.x - p.x)).sort((x, y) => x - y); if (a.length < 6) return false; let gap = a[0] + Math.PI * 2 - a.at(-1); for (let i = 1; i < a.length; i++) gap = Math.max(gap, a[i] - a[i - 1]); return gap < 1.75; };
    const touches = p => core.some(b => far(b, p) < (b.c === 4 ? 30 : NEAR)) || inside(p), limbs = [], loose = [];
    const add = (c, run, pin) => { // run starts at the pin
      const len = Math.max(...run.map(b => far(b, pin))); if (len < (c === ARM ? 56 : 45)) return; const tip = run.reduce((a, b) => far(b, pin) > far(a, pin) ? b : a), n = limbs.length;
      limbs.push({ k: c === ARM ? 'arm' : tip.y > pin.y + len * .3 ? 'leg' : 'tail', px: pin.x, py: pin.y, len, dir: Math.atan2(tip.y - pin.y, tip.x - pin.x), c, runs: [run] }); for (const b of run) b.limb = n;
    };
    for (const run of strokes) {
      if (!run.length || isTorso.has(run[0]) || ![ARM, LEG].includes(run[0].c)) continue; const on = run.map(touches), a = on.indexOf(true), z = on.lastIndexOf(true);
      if (a < 0) { loose.push(run); continue; }
      if (a > 1) add(run[0].c, run.slice(0, a + 1).reverse(), run[a]); if (z < run.length - 2) add(run[0].c, run.slice(z), run[z]);
    }
    for (let pass = 0; pass < 3; pass++) for (const run of [...loose]) { // hands and feet drawn as lines of their own
      let hit = null; for (const [n, l] of limbs.entries()) if (l.c === run[0].c && l.runs.flat().some(b => run.some(q => far(b, q) < NEAR + 4))) { hit = [n, l]; break; }
      if (!hit) continue; const [n, l] = hit; l.runs.push(run); for (const b of run) { b.limb = n; l.len = Math.max(l.len, Math.hypot(b.x - l.px, b.y - l.py)); } loose.splice(loose.indexOf(run), 1);
    }
    for (const run of loose) { let pin = run[0], near = 1e9; for (const b of run) for (const q of core) if (far(b, q) < near) { near = far(b, q); pin = b; } add(run[0].c, run, pin); } // floats beside the body
    limbs.forEach((l, n) => { l.runs = l.runs.map(r => r.map(b => b.i)); l.n = limbs.filter((q, i) => q.k === l.k && (q.px < l.px || q.px === l.px && i < n)).length; });
    let hold = -1, front = -1, best = -1e9, ahead = -1e9; // the arm that holds the weapon, and the leg that kicks: whichever is furthest forward
    limbs.forEach((l, i) => { const v = l.px + Math.cos(l.dir) * l.len; if (l.k === 'arm' && v > best) { best = v; hold = i; } if (l.k === 'leg' && l.px > ahead) { ahead = l.px; front = i; } });
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const b of core) { x0 = Math.min(x0, b.x); x1 = Math.max(x1, b.x); y0 = Math.min(y0, b.y); y1 = Math.max(y1, b.y); }
    let ax = x0, bx = x1, ay = y0, by = y1; for (const b of bs) { ax = Math.min(ax, b.x); bx = Math.max(bx, b.x); ay = Math.min(ay, b.y); by = Math.max(by, b.y); }
    return { beads: bs, limbs, hold, front, mid: [(x0 + x1) / 2, (y0 + y1) / 2], hw: (x1 - x0) / 2 + PK.R, top: ay, size: Math.max(bx - ax, by - ay, 120) };
  };
  // Small drawings are blown up a little and huge ones shrunk, so that everyone can be seen.
  PK.scaleOf = (rig, n) => (n > 5 ? .33 : n > 3 ? .39 : .44) * Math.max(.8, Math.min(1.45, Math.sqrt(430 / rig.size)));

  // How every arm and leg is held at one moment, as [turn, bend]. Used for drawing and for hitting, so what you see is what counts.
  // s: ph = where in the step, run = 0..1, act = see PK.ACT, p = how far into it (0..1), air = off the ground, t = seconds
  const mix = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k), wrap = a => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; };
  PK.WIND = .44; PK.STRIKE = .64;
  PK.pose = (rig, s) => rig.limbs.map((l, i) => {
    if (s.still) return [0, 0];
    const o = l.n * Math.PI, sway = Math.sin(s.t * 3.2 + l.n * 2), held = i === rig.hold, there = (d, from, till) => wrap(d - l.dir) * ease(Math.max(0, Math.min(1, s.p / from))) * ease(Math.max(0, Math.min(1, (1 - s.p) / (1 - till)))); // goes to a direction and back
    if (l.k === 'leg' && s.act === KICK && i === rig.front) return s.p < .32 ? [mix(0, .7, ease(s.p / .32)), .9] : s.p < .55 ? [mix(.7, wrap(-.15 - l.dir), (s.p - .32) / .23), 0] : [mix(wrap(-.15 - l.dir), 0, ease((s.p - .55) / .45)), 0];
    if (l.k === 'arm' && s.act === SHOOT && held) return [there(0, .2, .75) - (s.p > .3 && s.p < .7 ? Math.sin((s.p - .3) / .4 * Math.PI) * .35 : 0), 0];
    if (l.k === 'arm' && s.act === CAST) return held ? [there(-1.57, .35, .8), 0] : [sway * .1, .1];
    if (l.k === 'arm' && s.act === STAB) return held ? s.p < .28 ? [wrap(2.6 - l.dir) * .45 * ease(s.p / .28), .5] : s.p < .45 ? [mix(wrap(2.6 - l.dir) * .45, wrap(-l.dir), (s.p - .28) / .17), 0] : [wrap(-l.dir) * ease(Math.min(1, (1 - s.p) / .3)), 0] : [.3, .3];
    if (l.k === 'arm' && s.act === SPIN) return [0, .15];
    if (l.k === 'leg') return s.air ? [l.n % 2 ? .55 : -.6, .75] : [-Math.sin(s.ph + o) * .62 * s.run, Math.max(0, Math.cos(s.ph + o)) * 1 * s.run];
    if (l.k === 'tail') return [sway * .14 + s.run * .15, sway * .3];
    if (s.act === CHEER) return [wrap(-1.57 - l.dir) + Math.sin(s.t * 13 + l.n) * .45, 0];
    if (s.act === HURT) return [Math.sin(s.t * 34 + l.n) * .4, .3];
    if (s.act === SWING) {
      const back = wrap(-2.35 - l.dir), end = back + 2.95, late = l.n * .03, p = s.p - late; // both arms go up and back, then come down in front
      if (p < PK.WIND) return [mix(0, back, ease(Math.max(0, Math.min(1, p / (PK.WIND - .1))))), .25];
      if (p < PK.STRIKE) { const q = (p - PK.WIND) / (PK.STRIKE - PK.WIND); return [mix(back, end, q), -1.1 * Math.sin(q * Math.PI)]; }
      return [mix(wrap(end), 0, ease(Math.min(1, (p - PK.STRIKE) / (1 - PK.STRIKE - late)))), 0];
    }
    return s.air ? [wrap(-1.1 - l.dir) * .35, .2] : [Math.sin(s.ph + o + Math.PI) * .38 * s.run + sway * .07, .1 + sway * .1];
  });
  // Turns a point of an arm or leg about its pin. The further out, the more it bends.
  PK.bend = (l, [turn, bend], x, y) => { const dx = x - l.px, dy = y - l.py, q = Math.hypot(dx, dy) / l.len, a = turn + bend * q * q, c = Math.cos(a), s = Math.sin(a); return [l.px + dx * c - dy * s, l.py + dx * s + dy * c]; };

  // Where the weapon is: the hand, and which way it points, in pad units. on = the beads that are left.
  PK.grip = (rig, on, pose, s, w) => {
    const up = ease(Math.max(0, Math.min(1, s.p / .25, (1 - s.p) / .2))), l = rig.limbs[rig.hold]; let x, y, a;
    if (l) {
      let j = -1, out = -1; for (const r of l.runs) for (const i of r) { const d = Math.hypot(rig.beads[i].x - l.px, rig.beads[i].y - l.py); if (on(i) && d > out) { out = d; j = i; } } const b = j < 0 ? { x: l.px, y: l.py } : rig.beads[j], q = pose[rig.hold];
      [x, y] = PK.bend(l, q, b.x, b.y); const [u, v] = PK.bend(l, q, l.px + (b.x - l.px) * .7, l.py + (b.y - l.py) * .7); a = j < 0 ? 0 : Math.atan2(y - v, x - u);
    } else { x = rig.mid[0] + rig.hw + 8; y = rig.mid[1] + 12; a = s.act === SWING ? s.p < PK.WIND ? mix(-.6, -2.2, s.p / PK.WIND) : mix(-2.2, .8, Math.min(1, (s.p - PK.WIND) / (PK.STRIKE - PK.WIND))) : 0; if (s.act === STAB && s.p > .28) x += 40 * up; } // no arms: it floats in front
    if (shoots(w)) a = s.act === CHEER ? -1.2 : s.act === SHOOT ? (s.p > .3 && s.p < .7 ? -.4 * Math.sin((s.p - .3) / .4 * Math.PI) : 0) : .2;
    else if (s.act === CAST) a = mix(a - .9, -1.57, up); else if (s.act === STAB) a = mix(a - .9, s.p < .28 ? -.2 : 0, up); else if (s.act === SWING) a -= .9 * (1 - up); else if (s.act !== SPIN && l) a -= .9;
    return [x, y, a];
  };

  // ---- places to fight ---- x, y, width, height; b = bounce. You can jump up through everything and stand on top.
  PK.ARENAS = [
    { name: 'The ruler', sky: '#19b5ad', far: '#109a94', solid: [{ x: 540, y: 560, w: 520, h: 30, k: 'ruler' }] },
    { name: 'The bookshelf', sky: '#f7a928', far: '#ee9412', solid: [{ x: 170, y: 585, w: 360, h: 34, k: 'book' }, { x: 1070, y: 585, w: 360, h: 34, k: 'book' }, { x: 630, y: 385, w: 340, h: 34, k: 'book' }] },
    { name: 'The jelly', sky: '#a98bf0', far: '#9474e2', solid: [{ x: 500, y: 740, w: 600, h: 70, k: 'jelly', b: 760 }, { x: 90, y: 540, w: 270, h: 30, k: 'ruler' }, { x: 1240, y: 540, w: 270, h: 30, k: 'ruler' }] },
    { name: 'The tins', sky: '#ff8a70', far: '#f4745a', solid: [{ x: 330, y: 640, w: 200, h: 170, k: 'tin' }, { x: 1070, y: 640, w: 200, h: 170, k: 'tin' }, { x: 650, y: 440, w: 300, h: 30, k: 'jelly', b: 640 }] },
  ];
  const ground = { x: -400, y: FLOOR, w: W + 800, k: 'floor' };

  // How fast to leave the ground so that the leap passes through (dx, dy), as far as strength allows.
  PK.TWISTS = [
    { key: 'moon', name: 'Moon jump', about: 'Everybody floats' },
    { key: 'glass', name: 'Thin paper', about: 'Every hit hurts much more' },
    { key: 'bouncy', name: 'Rubber day', about: 'Hits send people flying' },
    { key: 'charged', name: 'Full power', about: 'Special moves come back fast' },
    { key: 'hail', name: 'Paper rain', about: 'Watch out above' },
  ];

  PK.aim = (dx, dy, max, g = G) => {
    dy = Math.min(dy, -90); const up = Math.min(max, Math.sqrt(2 * g * (-dy + 45))), T = up / g; // reaches the point at the top of the leap
    return [Math.max(-640, Math.min(640, dx / T)), -up];
  };

  PK.Sim = class {
    // fighters: [{ id, design }]
    constructor(fighters, arena, { shrink = 32, twist = null } = {}) {
      this.twist = twist; this.g = twist === 'moon' ? G * .55 : G; this.hail = 2.5;
      this.arena = arena; this.solid = [ground, ...PK.ARENAS[arena].solid]; this.t = 0; this.clock = 0; this.freeze = 0; this.froze = 0; this.slowTo = 0; this.acc = 0; this.shrink = shrink; this.wall = -80;
      this.events = []; this.balls = []; this.shots = []; this.bolts = []; this.ballId = 0; this.outs = []; const n = fighters.length, T = PK.TUNE;
      this.f = fighters.map((q, i) => {
        const rig = PK.rig(q.design), k = PK.scaleOf(rig, n) * (q.design.big || 1), x = n === 1 ? W / 2 : n === 2 ? [560, 1040][i] : 190 + (W - 380) * i / (n - 1), ink = PK.inkUsed(q.design), wn = PK.WEAPONS[q.design.w] ? q.design.w : 0, arm = PK.WEAPONS[wn], life = (T.life + T.body * Math.min(90, ink[BODY] + ink[HEAL] * .5)) * arm.life;
        const f = { i, id: q.id, rig, k, wn, arm, ammo: AMMO, full: 2.5, wish: null, special: false, tool: [], x, y: 300, vx: 0, vy: 0, a: 0, w: 0, face: x > W / 2 ? -1 : 1, hp: life, life, ph: i, act: 0, actAt: 0, dur: 1, struck: new Set(), stun: 0, ready: .5, air: true, on: null, thru: 0, leapt: 0, ghostCd: 0, safe: 0,
          go: null, dir: 0, up: false, alive: true, by: null, byT: -9, kos: 0, dealt: 0, eyes: 2, heal: 0, b: rig.beads.map(b => ({ c: b.c, limb: b.limb, lx: b.x - rig.mid[0], ly: b.y - rig.mid[1], r: (b.c === 4 ? PK.EYE : PK.R) * k, on: true, x: 0, y: 0 })) };
        f.root = rig.limbs.map(l => l.runs[0].reduce((a, j) => far(rig.beads[j], { x: l.px, y: l.py }) < far(rig.beads[a], { x: l.px, y: l.py }) ? j : a)); this.shape(f, true); f.legs0 = f.legs; if (q.design.life) f.hp = f.life = f.life * q.design.life; f.might = q.design.hit || 1; if (twist === 'charged') f.arm = { ...f.arm, wait: 2 };
        return f;
      });
    }
    // What this creature can do with the parts it still has.
    shape(f, first) {
      const n = [0, 0, 0, 0], T = PK.TUNE; let foot = 0, reach = 0; f.legs = 0; f.arms = 0;
      for (const b of f.b) if (b.on) { if (b.c < 4) n[b.c]++; if (b.limb < 0 || f.rig.limbs[b.limb].k === 'leg') foot = Math.max(foot, b.ly * f.k + b.r); }
      f.rig.limbs.forEach(l => {
        let out = 0; for (const r of l.runs) for (const j of r) if (f.b[j].on) out = Math.max(out, far(f.rig.beads[j], { x: l.px, y: l.py })); l = { ...l, out };
        if (l.k === 'leg' && out > l.len * .5) f.legs++; if (l.k === 'arm' && out > 25) { f.arms++; reach = Math.max(reach, (l.px - f.rig.mid[0]) * f.k + out * f.k); }
      });
      f.foot = foot; f.hw = f.rig.hw * f.k; f.bare = f.arms ? Math.max(f.hw + 34, reach) : f.hw + 34; f.reach = f.bare + (shoots(f.wn) ? 0 : f.arm.len * f.k * .8); f.ink = n; if (first) f.ink0 = [...n];
      const legs = f.legs ? .55 + .45 * f.legs / Math.max(f.legs, f.legs0 || f.legs) : 0;
      f.speed = legs ? (250 + 5.5 * Math.min(40, n[LEG])) * legs : 150; f.leap = legs ? (1080 + 8 * Math.min(40, n[LEG])) * (.7 + .3 * legs) : 760;
      f.base = f.arms ? T.hit + T.arm * Math.min(70, Math.max(n[ARM], f.ink0[ARM] * .6)) : T.butt + .12 * Math.min(40, n[ARM]); f.power = f.base * f.arm.hit; f.dur0 = (T.swing + (f.arms ? f.bare - f.hw : 0) * T.reach) * f.arm.slow;
    }

    // What a player asks for: { x, y } go there, { foe } go and hit them, { dir, up } from the keyboard,
    // and { hit }, { kick } or { power } from the keys and buttons.
    order(id, m) {
      const f = this.f.find(f => f.id === id); if (!f || !m) return false; const x = +m.x, y = +m.y, at = Number.isFinite(x) && Number.isFinite(y);
      if (!f.alive) { // knocked out: drop a paper ball instead
        if (!at || f.ghostCd > this.t) return false; f.ghostCd = this.t + 2.6;
        this.balls.push({ id: ++this.ballId, x: Math.max(40, Math.min(W - 40, x)), y: 40, vx: 0, vy: 250, r: 30, until: this.t + 4, hit: new Set(), by: f }); return true;
      }
      if (m.dir !== undefined || m.up || m.hit || m.kick || m.power) { if ([-1, 0, 1].includes(m.dir)) { f.dir = m.dir; f.go = null; } if (m.up) f.up = this.t + .2; if (m.hit || m.kick || m.power) f.wish = { k: m.power ? 'power' : m.kick ? 'kick' : 'hit', until: this.t + .35 }; return true; }
      const g = Number.isInteger(m.foe) ? this.f[m.foe] : null;
      if (g && g !== f && g.alive) f.go = { foe: g, until: this.t + 2.4 }; else if (at) f.go = { x: Math.max(0, Math.min(W, x)), y, until: this.t + 5, hop: y < f.y - 110 || y < f.y + f.foot - 230 }; else return false;
      f.dir = 0; return true;
    }

    // `clock` is real time. Time in the fight stops for a moment on a big hit, and slows down for the last knockout.
    step(dt) {
      this.clock += dt; const wait = Math.min(this.freeze, dt); this.freeze -= wait; dt -= wait; if (this.slowTo > this.clock) dt *= .28;
      this.acc = Math.min(this.acc + dt, .25); while (this.acc >= DT) { this.acc -= DT; this.tick(); }
    }
    tick() {
      this.t += DT; const live = this.left();
      if (this.t > this.shrink) this.wall = Math.min(W / 2 + 10, -60 + (this.t - this.shrink) * 34);
      if (this.twist === 'hail' && this.t > this.hail) { this.hail = this.t + .9; this.balls.push({ id: ++this.ballId, x: 60 + Math.random() * (W - 120), y: 30, vx: 0, vy: 260, r: 26, until: this.t + 3, hit: new Set(), by: { i: -1 } }); }
      for (const f of live) { this.think(f); this.move(f); }
      for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) this.crowd(live[i], live[j]);
      for (const f of live) if (f.alive && this.busy(f)) this.attack(f, live);
      if (this.shots.length) this.fly(live); if (this.bolts.length) this.storm(live); if (this.balls.length) this.rollBalls(live);
      for (const f of live) if (f.alive && f.hp <= 0) this.out(f);
    }
    foes(f) { return this.left().filter(g => g !== f).sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y)); }
    busy(f) { return f.act === SWING || f.act >= KICK; }
    // Starts an attack: 'hit' uses the weapon, 'kick' a leg, 'power' is the weapon's special move.
    begin(f, kind, g) {
      if (kind === 'power' && this.t < f.full) return false; if (g) f.face = g.x < f.x ? -1 : 1; f.actAt = this.t; f.struck.clear(); f.done = false; f.special = kind === 'power'; f.at = g || null;
      if (kind === 'kick') { f.act = KICK; f.dur = .44; } else f.act = (f.special ? [SPIN, CAST, SHOOT, STAB, CAST, CAST, SWING] : [SWING, SWING, SHOOT, STAB, SWING, SHOOT, SWING])[f.wn];
      if (kind === 'hit') f.dur = f.dur0; if (f.special) { f.dur = [.8, .75, .6, .55, .75, .8, .6][f.wn]; f.full = this.t + f.arm.wait; this.events.push(['y', f.i, f.wn]); } else this.events.push(['s', f.i, kind === 'kick' ? 9 : f.wn]);
      f.ready = this.t + f.dur + .1; if (f.act === SHOOT && f.wn === GUN && !f.special && --f.ammo <= 0) { f.ready += 1.5; f.ammo = AMMO; this.events.push(['r', f.i]); } return true;
    }
    jump(f, vx, vy) { f.vx = vx; f.vy = vy; f.air = true; f.on = null; f.leapt = this.t; this.events.push(['j', f.i]); }

    // Turns what the player asked for into walking, jumping and swinging.
    think(f) {
      const t = this.t; if (f.act && t > f.actAt + (f.act === HURT ? .3 : f.dur)) f.act = 0; if (t < f.stun) { f.want = 0; return; }
      const busy = this.busy(f); let want = f.dir * f.speed, g = f.go; if (g && t > g.until || g?.foe && !g.foe.alive) g = f.go = null;
      if (g?.foe) {
        const e = g.foe, dx = e.x - f.x, d = Math.abs(dx), gap = d - e.hw * .7, high = e.y - f.y; if (!busy) f.face = dx < 0 ? -1 : 1;
        if (shoots(f.wn) ? gap < 620 && Math.abs(high) < (f.wn === BOW ? 420 : Math.max(150, d * .5)) : gap < f.reach * .92 && Math.abs(high) < (f.foot + e.foot) * .75 + 20) { if (!busy && t > f.ready) { this.begin(f, 'hit', e); f.go = null; } }
        else if (!busy) { want = Math.sign(dx) * f.speed; if (!f.air && high < -110 && d < 420 && t > f.leapt + .5) this.jump(f, ...PK.aim(dx, high, f.leap, this.g)); if (!f.air && high > 110 && f.on?.k !== 'floor') f.thru = t + .25; }
        if (gap < f.reach * .7) want = 0;
      } else if (g) {
        const dx = g.x - f.x; if (g.hop && !f.air && !busy) { g.hop = false; this.jump(f, ...PK.aim(dx, g.y - f.y, f.leap, this.g)); if (Math.abs(dx) > 30) f.face = Math.sign(dx); }
        if (Math.abs(dx) > 16) { want = Math.sign(dx) * Math.min(f.speed, Math.abs(dx) * 9); if (!busy && Math.abs(dx) > 40) f.face = Math.sign(dx); } else if (!f.air) f.go = null;
        if (!f.air && g.y > f.y + f.foot + 60 && f.on?.k !== 'floor' && Math.abs(dx) < 260) f.thru = t + .25;
      } else if (f.dir && !busy) f.face = f.dir;
      if (f.up > t && !f.air) { f.up = false; this.jump(f, f.dir * f.speed * 1.15, -f.leap * .92); }
      if (f.wish && !busy && (t > f.ready || f.wish.k !== 'hit' && t > f.actAt + f.dur)) { // turns to whoever is near enough, otherwise straight ahead
        const { k, until } = f.wish, far = k !== 'kick' && (shoots(f.wn) || k === 'power' && (f.wn === HAMMER || f.wn === SWORD)) ? 900 : k === 'power' && (f.wn === KNIFE || f.wn === PAN) ? 440 : f.reach + 130; f.wish = null; if (until > t) this.begin(f, k, this.foes(f).find(e => Math.abs(e.x - f.x) < far));
      }
      f.want = this.busy(f) ? want * .35 : want;
    }
    move(f) {
      const t = this.t, still = t < f.stun, pull = f.air ? 1100 : still ? 700 : 3000, by = (f.want || 0) - f.vx; if (!(f.air && !f.want)) f.vx += Math.sign(by) * Math.min(Math.abs(by), pull * DT); else f.vx *= 1 - .4 * DT;
      if (!f.legs && !f.air && !still && Math.abs(f.want) > 20) { f.vy = -330; f.air = true; f.on = null; } // no legs left: hop along on the belly
      f.vy = Math.min(1500, f.vy + this.g * DT); const act = this.busy(f) ? f.act : 0, p = act ? (t - f.actAt) / f.dur : 0, go = act === SWING ? PK.WIND : .28;
      if ((act === SWING || act === KICK || act === STAB && !f.special) && p > go && !f.lunged) { f.lunged = true; f.vx += f.face * (act === KICK ? 260 : act === STAB ? 420 : f.arms ? 240 + 7 * Math.max(0, 85 - f.reach + f.hw) : 560); } if (!act || p < go) f.lunged = false;
      const dash = act === STAB && f.special && p > .25 && p < .8; if (dash) { f.vx = f.face * 1350; f.vy = Math.min(0, f.vy); } else if (f.dashed) f.vx *= .3; f.dashed = dash;
      const lean = act === SWING ? (p < PK.WIND ? -.2 : p < PK.STRIKE + .1 ? (f.arms ? .22 : .75) : 0) : act === KICK ? -.28 : act === STAB ? .2 : act ? 0 : Math.min(.13, Math.abs(f.vx) / 3200) * Math.sign(f.vx * f.face || 1);
      f.w += ((lean - f.a) * 260 - f.w * 20) * DT; f.a += f.w * DT; f.ph += Math.abs(f.vx) * DT / Math.max(26, f.foot * .33);
      const was = f.y + f.foot; f.x += f.vx * DT; f.y += f.vy * DT;
      if (f.x < f.hw + 8 || f.x > W - f.hw - 8) { f.x = Math.max(f.hw + 8, Math.min(W - f.hw - 8, f.x)); f.vx *= -.3; } if (f.y < 30) { f.y = 30; f.vy = Math.max(0, f.vy); }
      let on = null; if (f.vy >= 0) for (const s of this.solid) if (f.x > s.x - f.hw * .4 && f.x < s.x + s.w + f.hw * .4 && was <= s.y + 9 && f.y + f.foot >= s.y && (s === ground || f.thru < t)) if (!on || s.y < on.y) on = s;
      if (f.y + f.foot > FLOOR) on ||= ground;
      if (on) {
        const v = f.vy; f.y = on.y - f.foot;
        if (on.b && v > 120) { f.vy = -Math.max(on.b, Math.min(1150, v * .95)); f.air = true; f.on = null; this.events.push(['l', f.i, Math.round(v), 1]); }
        else { if (f.air && v > 260) this.events.push(['l', f.i, Math.round(v), 0]); f.vy = 0; f.air = false; f.on = on; f.landed = t; }
      } else if (f.vy > 60) { f.air = true; f.on = null; }
      if (this.wall > 0) { // the erasers close in from both sides
        const l = this.wall - (f.x - f.hw), r = f.x + f.hw - (W - this.wall); for (const [d, side] of [[l, 1], [r, -1]]) if (d > 0) { f.x += side * Math.min(d, 5); f.vx = side * Math.max(f.vx * side, 90); if (f.safe < t) { f.safe = t + .16; const y = f.y + (Math.random() - .5) * f.foot; this.hurt(f, 4, f.x - side * f.hw, y, null); this.events.push(['w', Math.round(f.x - side * f.hw), Math.round(y)]); } }
      }
      if (f.ink[HEAL] && f.hp < f.life) { f.hp = Math.min(f.life, f.hp + f.ink[HEAL] * PK.TUNE.heal * DT); if (t > f.heal) { f.heal = t + .5; this.regrow(f); } }
    }
    // Creatures don't stand inside each other, and landing on a head hurts it.
    crowd(f, g) {
      if (f.dashed || g.dashed) return; const dx = f.x - g.x, room = (f.hw + g.hw) * .72, over = room - Math.abs(dx), dy = f.y - g.y; if (over <= 0 || Math.abs(dy) > (f.foot + g.foot) * .8) return;
      const [up, down] = dy < 0 ? [f, g] : [g, f];
      if (up.air && up.vy > 330 && up.y + up.foot < down.y + down.foot * .35 && this.t > (up.stomp || 0)) {
        up.stomp = this.t + .5; up.vy = -640; const x = (f.x + g.x) / 2, y = down.y - down.foot * .5; this.events.push(['h', Math.round(x), Math.round(y), 3, 0, down.i, up.i]); down.a += .3; this.hurt(down, 7, x, y, up); return;
      }
      const s = Math.sign(dx) || (f.i < g.i ? -1 : 1), push = Math.min(over, 3.2) * .5; f.x += s * push; g.x -= s * push;
    }
    state(f) { return { ph: f.ph, run: Math.min(1, Math.abs(f.vx) / 210), act: f.act, p: this.busy(f) ? (this.t - f.actAt) / f.dur : 0, air: f.air, t: this.t }; }
    // Puts every bead where it is right now.
    lay(f) {
      if (f.laid === this.t) return; f.laid = this.t; const L = f.rig.limbs, st = this.state(f), pose = PK.pose(f.rig, st), c = Math.cos(f.a), s = Math.sin(f.a), [mx, my] = f.rig.mid;
      for (const b of f.b) { let x = b.lx, y = b.ly; if (b.limb >= 0) { const q = PK.bend(L[b.limb], pose[b.limb], x + mx, y + my); x = q[0] - mx; y = q[1] - my; } b.x = f.x + (x * c - y * s) * f.k * f.face; b.y = f.y + (x * s + y * c) * f.k; }
      f.tool = []; if (f.wn) { const [x, y, a] = PK.grip(f.rig, j => f.b[j].on, pose, st, f.wn), head = f.wn === HAMMER || f.wn === PAN ? 44 : 20; for (const q of [.3, .55, .8, 1]) { const u = x + Math.cos(a) * f.arm.len * q - mx, v = y + Math.sin(a) * f.arm.len * q - my; f.tool.push({ x: f.x + (u * c - v * s) * f.k * f.face, y: f.y + (u * s + v * c) * f.k, r: (q > .6 ? head : 16) * f.k }); } }
    }
    // What an attack does at this moment.
    attack(f, live) {
      const p = (this.t - f.actAt) / f.dur, a = f.act;
      if (a === SWING && f.special) { // the glow sword throws its swing forward
        if (p > PK.WIND && !f.done) { f.done = true; this.shots.push({ id: ++this.ballId, x: f.x + f.face * (f.hw + 30), y: f.y, vx: f.face * 900, vy: 0, r: 52, by: f, style: f.face > 0 ? 3 : 6, dmg: f.base * 1.15, knock: 1.1, hit: new Set(), until: this.t + .85 }); this.events.push(['q', f.i, Math.round(f.x + f.face * f.hw), Math.round(f.y), 3]); }
      } else if (a === SWING && p > PK.WIND + .02 && p < PK.STRIKE + .06) this.strike(f, live, 'arm', f.power, f.arm.knock, 1);
      else if (a === STAB && p > .3 && p < .82) this.strike(f, live, 'arm', f.power * (f.special ? 1.55 : 1), f.arm.knock * (f.special ? 1.4 : 1), 1);
      else if (a === KICK && p > .34 && p < .68) this.strike(f, live, f.legs ? 'leg' : 'body', 7, 1.75, 3);
      else if (a === SPIN && p > .12 && p < .88) { for (const g of live) if (g !== f && g.alive && !f.struck.has(g) && Math.abs(g.x - f.x) - g.hw * .7 < f.reach * 1.1 && Math.abs(g.y - f.y) < (f.foot + g.foot) * .75) this.land(f, g, g.x - Math.sign(g.x - f.x) * g.hw * .6, g.y, f.base * .95, 1.5, 1); }
      else if (a === SHOOT && p > .32 && !f.done) {
        f.done = true; this.lay(f); const m = f.tool[3], g = f.at?.alive ? f.at : null, tilt = g ? Math.max(-.6, Math.min(.6, Math.atan2(g.y - m.y, Math.max(60, Math.abs(g.x - m.x))))) : 0, v = f.special ? 1000 : 1350;
        if (f.wn === BOW && !f.special) return this.volley(f, m, g);
        this.shots.push({ id: ++this.ballId, x: m.x, y: m.y, vx: Math.cos(tilt) * v * f.face, vy: Math.sin(tilt) * v, r: f.special ? 30 : 12, by: f, style: f.special ? 1 : 0, dmg: f.base * (f.special ? 1.05 : f.arm.hit), knock: f.special ? 1.5 : .32, until: this.t + .8 }); f.vx -= f.face * (f.special ? 330 : 50); this.events.push(['q', f.i, Math.round(m.x), Math.round(m.y), f.special ? 1 : 0]);
      } else if (a === CAST && p > .5 && !f.done) { f.done = true; const g = f.at?.alive ? f.at : null;
        if (f.wn === PAN) this.slam(f, live); else if (f.wn === BOW) this.rain(f, g); else this.bolts.push({ id: ++this.ballId, x: Math.max(40, Math.min(W - 40, g ? g.x + g.vx * .15 : f.x + f.face * 260)), from: this.t, at: this.t + .55, by: f }); }
    }
    // The bow is not a gun: three arrows lobbed in an arc, so they drop on people from above, and a hop back.
    volley(f, m, g) {
      const tx = g ? g.x : f.x + f.face * 420, ty = g ? g.y : f.y, fall = this.g * .9, T = Math.max(.42, Math.min(.75, Math.abs(tx - m.x) / 750));
      for (const off of [-85, 0, 85]) this.shots.push({ id: ++this.ballId, x: m.x, y: m.y, vx: (tx + off - m.x) / T, vy: (ty - m.y) / T - fall * T / 2, ay: fall, r: 13, by: f, style: 2, dmg: f.base * .14, knock: .5, until: this.t + 1.4 });
      this.events.push(['q', f.i, Math.round(m.x), Math.round(m.y), 2]); if (!f.air) { this.jump(f, -f.face * 330, -520); }
    }
    slam(f, live) { // the floor jumps: anybody standing near, at the same height, is thrown
      const y = f.y + f.foot; this.events.push(['w', Math.round(f.x), Math.round(y)]);
      for (const g of live) if (g !== f && g.alive && !g.air && Math.abs(g.x - f.x) < 420 && Math.abs(g.y + g.foot - y) < 70) this.land(f, g, g.x, g.y + g.foot * .5, f.base * 1.15, .9, 3);
    }
    rain(f, g) {
      const x = g ? g.x + g.vx * .2 : f.x + f.face * 300;
      for (let i = -3; i <= 3; i++) this.shots.push({ id: ++this.ballId, x: x + i * 48, y: -40 - Math.abs(i) * 60, vx: 0, vy: 1000, r: 12, by: f, style: 4, dmg: f.base * .5, knock: .3, until: this.t + 1.5 });
    }
    // Whoever the arms, the weapon or the leg touch gets hit, once.
    strike(f, live, part, power, knock, kind) {
      const armed = part === 'arm' && (f.arms || f.wn); if (part === 'arm' && !armed) part = 'body';
      for (const g of live) {
        if (g === f || !g.alive || f.struck.has(g) || Math.abs(g.x - f.x) > f.reach + g.reach + 140 || Math.abs(g.y - f.y) > 420) continue; this.lay(f); this.lay(g); let best = null, near = 1e9, body = false;
        for (const a of armed ? [...f.b, ...f.tool] : f.b) {
          if (a.limb !== undefined && (!a.on || (part === 'body' ? a.limb >= 0 : a.limb < 0 || f.rig.limbs[a.limb].k !== part))) continue;
          for (const b of g.b) { if (!b.on) continue; const d = Math.hypot(a.x - b.x, a.y - b.y) - (a.r + b.r) * 1.15; if (d > 0) continue; const arm = b.limb >= 0 && g.rig.limbs[b.limb].k === 'arm'; if (!arm && !body) { body = true; near = 1e9; } if (arm && body) continue; if (d < near) { near = d; best = b; } }
        }
        if (!best) continue; const block = !body && (g.act === SWING || g.act === STAB); this.land(f, g, best.x, best.y, power * (block ? .3 : 1), knock * (block ? .7 : 1), block ? 2 : kind);
      }
    }
    // A hit arrives. kind: 1 = arm or weapon, 2 = blocked by another arm, 3 = kick, 4 = ink, 5 = lightning.
    land(f, g, x, y, dmg, knock, kind) {
      if (this.twist === 'glass') dmg *= 1.6; dmg *= f.might; if (this.twist === 'bouncy') knock *= 1.8;
      f.struck.add(g); const way = Math.sign(g.x - f.x) || f.face, block = kind === 2, soft = kind === 4 && knock < 1;
      g.vx = way * (330 + dmg * 13) * knock; if (!soft) { g.vy = -(230 + dmg * 7) * Math.min(1.5, knock); g.air = true; g.on = null; g.stun = this.t + (block ? .16 : kind === 5 ? .55 : .3); g.act = HURT; g.actAt = this.t; g.w += way * g.face * 7; } if (kind < 3) f.vx -= way * (block ? 420 : f.dashed ? 0 : 160);
      this.events.push(['h', Math.round(x), Math.round(y), Math.round(Math.min(9, dmg / 3)), kind, g.i, f.i]); if (!soft && this.clock > this.froze) { this.freeze = block ? .04 : .075; this.froze = this.clock + .3; } this.hurt(g, dmg, x, y, f);
    }
    fly(live) { // ink, arrows and waves of light
      this.shots = this.shots.filter(q => q.until > this.t && q.x > -20 && q.x < W + 20 && q.y < FLOOR);
      for (const q of this.shots) { if (q.ay) q.vy += q.ay * DT; q.x += q.vx * DT; q.y += q.vy * DT; for (const g of live) { if (g === q.by || !g.alive || q.hit?.has(g) || Math.abs(g.x - q.x) > g.reach + 60 || Math.abs(g.y - q.y) > g.foot * 1.6 + 40) continue; this.lay(g); if (!g.b.some(b => b.on && Math.hypot(b.x - q.x, b.y - q.y) < b.r + q.r + 5)) continue; if (q.hit) q.hit.add(g); else q.until = 0; this.land(q.by, g, q.x, q.y, q.dmg, q.knock, q.hit ? 1 : 4); if (!q.hit) break; } }
    }
    storm(live) { // lightning: a mark on the ground first, so that there is time to run
      for (const q of this.bolts) if (this.t >= q.at) { this.events.push(['z', Math.round(q.x)]); for (const g of live) if (g !== q.by && g.alive && Math.abs(g.x - q.x) < 62 + g.hw * .6) this.land(q.by, g, g.x, g.y - g.foot * .3, q.by.base * 1.35, .55, 5); }
      this.bolts = this.bolts.filter(q => this.t < q.at);
    }
    // Takes life, and tears off as much ink as that life was worth, nearest to the hit first.
    hurt(f, dmg, x, y, by) {
      if (!f.alive) return; const was = f.hp; f.hp -= dmg; if (by) { f.by = by.id; f.byT = this.t; by.dealt += Math.min(dmg, was); } this.lay(f);
      const pins = f.rig.limbs, guard = f.b.map((b, j) => b.c === 4 || !b.on || b.limb < 0 && pins.some(l => Math.hypot(f.rig.beads[j].x - l.px, f.rig.beads[j].y - l.py) < 42) || b.limb >= 0 && (f.root[b.limb] === j || f.rig.limbs[b.limb].k === 'arm' && Math.hypot(b.lx + f.rig.mid[0] - f.rig.limbs[b.limb].px, b.ly + f.rig.mid[1] - f.rig.limbs[b.limb].py) < f.rig.limbs[b.limb].len * .5)); // an arm always keeps a stump to fight with
      const all = f.b.length - 2, gone = f.b.filter(b => b.c < 4 && !b.on).length, n = Math.ceil(all * PK.TUNE.torn * (1 - Math.max(0, f.hp) / f.life) - gone);
      if (n > 0) { const off = f.b.map((b, j) => [guard[j] ? 1e9 : Math.hypot(b.x - x, b.y - y), j]).sort((a, b) => a[0] - b[0]).slice(0, n).filter(q => q[0] < 1e8).map(q => q[1]); for (const j of off) f.b[j].on = false; if (off.length) this.events.push(['d', f.i, off]); this.loose(f); this.shape(f); }
      if (f.hp < f.life / 2 && f.eyes === 2) { f.eyes = 1; const e = [f.b.length - 2, f.b.length - 1].sort((a, b) => Math.hypot(f.b[a].x - x, f.b[a].y - y) - Math.hypot(f.b[b].x - x, f.b[b].y - y))[0]; f.b[e].on = false; this.events.push(['e', f.i, e, by ? by.i : -1]); }
    }
    // An arm or leg that is cut through falls off from there.
    loose(f) {
      f.rig.limbs.forEach((l, n) => {
        const all = l.runs.flat(), root = f.root[n], seen = new Set([root]), go = [root]; while (go.length) { const a = f.rig.beads[go.pop()]; for (const j of all) if (!seen.has(j) && f.b[j].on && (f.rig.beads[j].s === a.s ? Math.abs(j - a.i) === 1 : far(a, f.rig.beads[j]) < NEAR + 6)) { seen.add(j); go.push(j); } }
        const off = all.filter(j => f.b[j].on && !seen.has(j)); if (!off.length) return; for (const j of off) f.b[j].on = false; this.events.push(off.length > 2 ? ['c', f.i, off, n] : ['d', f.i, off]);
      });
    }
    regrow(f) { // only next to ink that is still there
      const gone = f.b.filter(b => b.c < 4 && !b.on).length; if (gone <= (f.b.length - 2) * PK.TUNE.torn * (1 - f.hp / f.life)) return; let best = -1, near = 60;
      f.b.forEach((d, j) => { if (d.on || d.c === 4) return; for (const b of f.b) if (b.on && b.limb === d.limb) { const q = Math.hypot(d.lx - b.lx, d.ly - b.ly); if (q < near) { near = q; best = j; } } });
      if (best >= 0) { f.b[best].on = true; this.shape(f); this.events.push(['g', f.i, best]); }
    }
    rollBalls(live) {
      this.balls = this.balls.filter(q => q.until > this.t);
      for (const q of this.balls) {
        q.vy += this.g * DT; q.x += q.vx * DT; q.y += q.vy * DT; for (const s of this.solid) if (q.vy > 0 && q.x > s.x && q.x < s.x + s.w && q.y + q.r > s.y && q.y + q.r - q.vy * DT <= s.y + 12) { q.y = s.y - q.r; q.vy *= -.45; q.vx += (Math.random() - .5) * 160; }
        for (const f of live) if (f.alive && !q.hit.has(f) && q.vy > 200 && Math.abs(f.x - q.x) < f.hw + q.r && Math.abs(f.y - q.y) < f.foot) { q.hit.add(f); q.vy = -380; q.vx = (q.x - f.x) * 4; f.stun = this.t + .25; f.act = HURT; f.actAt = this.t; this.events.push(['h', Math.round(q.x), Math.round(q.y), 2, 0, f.i, q.by.i]); this.hurt(f, 6, q.x, q.y, null); }
      }
    }
    out(f) {
      f.alive = false; f.ghostCd = this.t + 1.5; this.outs.push(f.id);
      const by = f.byT > this.t - 6 && this.f.find(g => g.id === f.by); if (by) by.kos++;
      this.events.push(['k', f.i, by ? by.i : -1]); const last = this.left(); if (last.length === 1) { this.freeze = .14; this.slowTo = this.clock + 1.1; this.won = this.t + .5; }
    }
    left() { return this.f.filter(f => f.alive); }

    // ---- for the network ---- one row per living fighter:
    // number, x, y, tilt, facing, life left in %, speed, place in the step, in the air, act, how far into the act,
    // how ready the special move is in %
    snap(full) {
      const cheer = this.won && this.t > this.won, s = { T: Math.round(this.clock * 1000), f: this.left().map(f => { const act = cheer ? CHEER : f.act; return [f.i, Math.round(f.x), Math.round(f.y), Math.round(f.a * 100), f.face, Math.max(1, Math.round(f.hp / f.life * 100)), Math.round(Math.abs(f.vx) / 10), Math.round(f.ph * 100), f.air ? 1 : 0, act, !cheer && this.busy(f) ? Math.round((this.t - f.actAt) / f.dur * 100) : 0, Math.max(0, Math.min(100, Math.round(100 - (f.full - this.t) / f.arm.wait * 100)))]; }) };
      if (this.balls.length) s.b = this.balls.map(q => [q.id, Math.round(q.x), Math.round(q.y)]);
      if (this.shots.length) s.p = this.shots.map(q => [q.id, Math.round(q.x), Math.round(q.y), q.style, q.by.i, Math.round(Math.atan2(q.vy, q.vx) * 100)]);
      if (this.bolts.length) s.z = this.bolts.map(q => [Math.round(q.x), Math.round((this.t - q.from) / (q.at - q.from) * 100)]);
      if (this.wall > -80) s.w = Math.round(this.wall);
      if (full) s.m = this.f.map(f => f.alive ? PK.pack(f.b.map(b => b.on)) : '');
      return s;
    }
  };
  // Which beads are left, as a short text.
  PK.pack = bits => { let s = ''; for (let i = 0; i < bits.length; i += 5) { let v = 0; for (let j = 0; j < 5; j++) if (bits[i + j]) v |= 1 << j; s += v.toString(32); } return s; };
  PK.unpack = (s, n) => Array.from({ length: n }, (_, i) => !!(parseInt(s[Math.floor(i / 5)] || '0', 32) >> (i % 5) & 1));
}
if (typeof module !== 'undefined') module.exports = PK;
