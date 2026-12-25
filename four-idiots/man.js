// The man in 3D. The simulation only knows seven points (hip, chest, head, two hands, two feet). Everything
// else is worked out here for the eye alone: elbows and knees, fingers, the belly that keeps moving after he stops.
//
// Three.js coordinates: x to the right, y UP (the simulation has y down), z towards the viewer.
var FI = globalThis.FI || (globalThis.FI = {});
{
  const T = THREE, { sin, cos, abs, min, max, hypot, PI, sqrt, sign } = Math, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = FI.clamp, mix = (a, b, t) => a + (b - a) * t, soft = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const SKIN = '#b9754a', HAIR = '#17100c';

  // A soft pipe through a list of points, reshaped every frame. size(k) gives [sideways, front, back] of ring k.
  class Tube {
    // arc: only this part of the way round, 0 to 1. weave: how often the cloth repeats, compared with a limb.
    constructor(rings, seg, mat, tint, arc = [0, 1], weave = [1, 1]) {
      this.n = rings; this.m = seg; this.arc = arc; const N = rings * (seg + 1), g = this.geo = new T.BufferGeometry(), idx = [], uv = new Float32Array(N * 2), col = new Float32Array(N * 3).fill(1), c = new T.Color(tint || '#fff');
      this.p = new Float32Array(N * 3); this.q = new Float32Array(N * 3); for (let i = 0; i < rings; i++) for (let j = 0; j <= seg; j++) { const k = i * (seg + 1) + j; uv[k * 2] = j / seg * weave[0]; uv[k * 2 + 1] = i / (rings - 1) * weave[1]; c.toArray(col, k * 3); if (i < rings - 1 && j < seg) idx.push(k, k + 1, k + seg + 1, k + 1, k + seg + 2, k + seg + 1); }
      for (const [n, a, s] of [['position', this.p, 3], ['normal', this.q, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(n, new T.BufferAttribute(a, s)); g.setIndex(idx); g.attributes.position.usage = g.attributes.normal.usage = T.DynamicDrawUsage;
      this.mesh = new T.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
    }
    // at: middles of the rings, front: which way is "front" for the whole pipe, size: see above, grow: extra thickness
    shape(at, front, size, grow = 0) {
      const { n, m, p, q } = this, t = V(), s = V(), f = V(); let k = 0;
      for (let i = 0; i < n; i++) {
        t.subVectors(at[min(n - 1, i + 1)], at[max(0, i - 1)]).normalize(); s.crossVectors(t, front[i] || front).normalize(); f.crossVectors(s, t); const [a, b, c] = size(i), [a2] = size(min(n - 1, i + 1)), [a1] = size(max(0, i - 1)), step = at[min(n - 1, i + 1)].distanceTo(at[max(0, i - 1)]) || 1, lean = (a1 - a2) / step;
        for (let j = 0; j <= m; j++, k += 3) { const u = (this.arc[0] + j / m * (this.arc[1] - this.arc[0])) * PI * 2, x = -sin(u), y = -cos(u), d = y > 0 ? b : c, X = x * (a + grow), Y = y * (d + grow); p[k] = at[i].x + s.x * X + f.x * Y; p[k + 1] = at[i].y + s.y * X + f.y * Y; p[k + 2] = at[i].z + s.z * X + f.z * Y; let nx = x * d, ny = y * a; const l = hypot(nx, ny) || 1; nx /= l; ny /= l; const N = V(s.x * nx + f.x * ny + t.x * lean, s.y * nx + f.y * ny + t.y * lean, s.z * nx + f.z * ny + t.z * lean).normalize(); q[k] = N.x; q[k + 1] = N.y; q[k + 2] = N.z; }
      }
      this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
    }
  }

  // What he wears on his body, painted flat: front in the middle, bottom of the picture = his hips.
  const vest = () => FI.paint(512, (g, s) => {
    const Y = v => s - v * s; g.fillStyle = '#f3efe6'; g.fillRect(0, 0, s, s); for (let x = 0; x < s; x += 5) { g.fillStyle = 'rgba(60,50,40,.07)'; g.fillRect(x, 0, 2, s); }
    for (let k = 0; k < 40; k++) { const x = Math.random() * s, y = Y(.2 + Math.random() * .6), w = 30 + Math.random() * 70; g.strokeStyle = k % 2 ? 'rgba(90,75,60,.1)' : 'rgba(255,255,255,.5)'; g.lineWidth = 3 + Math.random() * 5; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x, y + 16, x + w, y - 8); g.stroke(); } // folds
    g.fillStyle = SKIN; g.beginPath(); g.rect(0, 0, s, Y(.744)); g.ellipse(s / 2, Y(.75), 74, 112, 0, 0, PI * 2); g.ellipse(0, Y(.75), 60, 46, 0, 0, PI * 2); g.ellipse(s, Y(.75), 60, 46, 0, 0, PI * 2); g.fill(); g.strokeStyle = '#d9d2c3'; g.lineWidth = 7; g.beginPath(); g.ellipse(s / 2, Y(.75), 77, 115, 0, 0, PI); g.stroke();
    g.fillStyle = '#17100c'; g.globalAlpha = .4; for (let k = 0; k < 26; k++) g.fillRect(s / 2 - 28 + Math.random() * 56, Y(.56 + Math.random() * .07), 2, 10); g.globalAlpha = 1; // chest hair, proudly
  }, false);
  const folds = () => FI.paint(128, (g, s) => { g.fillStyle = '#808080'; g.fillRect(0, 0, s, s); for (let k = 0; k < 46; k++) { const y = Math.random() * s, x = Math.random() * s, w = 20 + Math.random() * 50; g.strokeStyle = k % 2 ? 'rgba(0,0,0,.24)' : 'rgba(255,255,255,.26)'; g.lineWidth = 2 + Math.random() * 5; for (const o of [0, s, -s]) { g.beginPath(); g.moveTo(x - w + o, y); g.quadraticCurveTo(x + o, y + 12, x + w + o, y - 4); g.stroke(); } } });

  // His shape: height above the hip, half width, front, back. The vest is tucked into the trousers, whose seat is one
  // half in the colour of each leg and closed underneath, so that no pose shows a gap.
  const SHAPE = [[-29, 1, 1, 1], [-28, 10, 9, 9], [-24, 19, 15, 16], [-17, 26, 19.5, 20], [-8, 30.5, 22.5, 20.5], [2, 31.5, 25, 18.5], [12, 31, 27.5, 17], [24, 32, 31, 17], [36, 31.5, 29, 17], [48, 31, 25, 18], [60, 33, 22, 18], [70, 34, 20, 18], [79, 33, 17, 17], [87, 27, 14, 15], [93, 18, 12, 13], [98, 12.5, 11, 12], [106, 11.5, 10.5, 11.5], [120, 11.5, 10.5, 12]];
  const VEST = [8, 16, 24, 36, 48, 60, 70, 79, 87, 93, 98, 106, 120], SEAT = [-29, -28, -24, -17, -8, 2, 10, 17], BELT = [13.5, 13.6, 16.5, 19.4, 19.5];
  const girth = h => { let i = 0; while (i < SHAPE.length - 2 && SHAPE[i + 1][0] < h) i++; const a = SHAPE[i], b = SHAPE[i + 1], t = clamp((h - a[0]) / (b[0] - a[0]), 0, 1); return [1, 2, 3].map(k => mix(a[k], b[k], t)); };
  const profile = (list, t) => { const x = t * (list.length - 1), i = min(list.length - 2, Math.floor(x)), f = x - i, e = f * f * (3 - 2 * f); return mix(list[i], list[i + 1], e); };
  const ARM = [15, 15.5, 14, 11.6, 10.5, 12.3, 11.8, 9.6, 9.4, 10.2], LEG = [18.5, 20.5, 19.5, 16.5, 14.6, 16, 15.6, 13, 12.6, 13.6];

  // One hand: fingers up, palm towards the viewer, thumb towards -x (mirrored for the other one). bend 0 = open, 1 = fist.
  const hand = (m, bend, spread) => {
    const k = new FI.Kit(), F = (x, y, z, len, r, rz, b) => { k.push(x * m, y, z, 0, 1, -rz * m, b); k.rod('skin', SKIN, [0, 0, 0], [0, len * .42, 0], r, r * .95, 8); k.ball('skin', SKIN, 0, 0, 0, r * 1.06); k.push(0, len * .42, 0, 0, 1, 0, b * 1.15); k.rod('skin', SKIN, [0, 0, 0], [0, len * .32, 0], r * .95, r * .88, 8); k.ball('skin', SKIN, 0, 0, 0, r); k.push(0, len * .32, 0, 0, 1, 0, b * .8); k.rod('skin', SKIN, [0, 0, 0], [0, len * .2, 0], r * .88, r * .8, 8); k.ball('skin', SKIN, 0, 0, 0, r * .9); k.ball('skin', SKIN, 0, len * .2, 0, r * .82); k.ball('skin', '#d9a184', 0, len * .17, -r * .62, r * .55, r * .7, r * .3); k.pop().pop().pop(); };
    k.ball('skin', SKIN, 0, 8, 0, 10.5, 12, 5.8, 0, true); k.ball('skin', SKIN, -4.5 * m, 4, 1.8, 6, 8, 5.4); k.rod('skin', SKIN, [0, -6, 0], [0, 4, 0], 6.8, 7.6);
    [[-6.900, 17, 17.5, 2.900], [-2.300, 18.600, 19.5, 3], [2.400, 18, 18, 2.900], [6.600, 15.600, 14.500, 2.500]].forEach(([x, y, l, r], n) => F(x, y, 0, l, r, (n - 1.4) * .17 * spread, bend * 1.35 + .1)); F(-8.6, 3.5, 2.4, 16, 3.3, -.95 * (.45 + spread * .55) + bend * .5, bend * .62 + .08);
    return k.build().children[0];
  };
  const makeHand = m => { const open = hand(m, .06, 1), fist = hand(m, 1, .15), loose = hand(m, .34, .3), g = open.geometry; g.morphAttributes.position = [fist, loose].map(h => h.geometry.attributes.position); g.morphAttributes.normal = [fist, loose].map(h => h.geometry.attributes.normal); const mesh = new T.Mesh(g, FI.material('skin').clone()); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; return mesh; };
  const makeFoot = m => {
    const k = new FI.Kit(); k.ball('skin', SKIN, 0, 5, 9, 9, 7.5, 18, 0, true); k.ball('skin', SKIN, 0, 8, -4, 7.8, 9, 9); k.rod('skin', SKIN, [0, 6, -4], [0, 20, -5], 8, 7.5); k.ball('skin', SKIN, 7.6 * m, 13, -4, 2.4); k.ball('skin', SKIN, -7.6 * m, 13, -4, 2.4);
    for (let n = 0; n < 5; n++) { const r = n ? 2.7 - n * .12 : 4; k.ball('skin', SKIN, (-7 + n * 3.6 + (n ? 1.2 : 0)) * m, 3.6, 25 - n * n * .5 - (n ? 0 : .5), r, r * .9, r * 1.5); k.ball('gloss', '#d9a184', (-7 + n * 3.6 + (n ? 1.2 : 0)) * m, 5.6, 27 - n * n * .5, r * .55, r * .3, r * .6); }
    k.box('matt', '#2a2333', 0, -2.2, 6, 21, 4.5, 46, 2); k.box('matt', '#4d4260', 0, .6, 6, 20, 2, 45, 1); k.rod('matt', '#2a2333', [-3 * m, 2, 22], [-9.5, 8, 8], 2.4); k.rod('matt', '#2a2333', [-3 * m, 2, 22], [9.5, 8, 8], 2.4); k.rod('matt', '#2a2333', [-9.5, 8, 8], [-10, 1, 0], 2.2); k.rod('matt', '#2a2333', [9.5, 8, 8], [10, 1, 0], 2.2);
    return k.build();
  };

  // The head: a ball pushed into the shape of a skull, jaw and cheeks.
  const bump = (d, x, y, z, w) => { const l = hypot(x, y, z), k = (d.x * x + d.y * y + d.z * z) / l; return Math.exp(-(1 - k) / w); };
  const skull = d => { const y = d.y, jaw = y < 0 ? 1 - .2 * y * y - .06 * abs(y) : 1 - .05 * y; let r = 1; r += .05 * bump(d, .6, -.32, .72, .05) + .05 * bump(d, -.6, -.32, .72, .05); r += .055 * bump(d, 0, -.86, .5, .04); r += .03 * bump(d, 0, .3, .95, .05); r -= .075 * bump(d, .42, .1, .9, .03) + .075 * bump(d, -.42, .1, .9, .03); r += .03 * bump(d, 0, -.42, .9, .05); return V(d.x * 28.5 * jaw * r, y * 36 * r, (d.z > 0 ? d.z * 27.5 : d.z * 30) * r); };
  const sculpt = (fn, mat, color, a = 44, b = 34) => { const g = new T.SphereGeometry(1, a, b), p = g.attributes.position, d = V(), c = new T.Color(color), col = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { d.fromBufferAttribute(p, i).normalize(); const v = fn(d, c); p.setXYZ(i, v.x, v.y, v.z); c.toArray(col, i * 3); } g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals(); /* the seam at the back is under his hair */ const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; };
  function makeHead() {
    const h = new T.Group(), skin = FI.material('skin').clone(), add = (o, x = 0, y = 0, z = 0, into = h) => { o.position.set(x, y, z); into.add(o); return o; }, kit = (fn, m) => { const k = new FI.Kit(); fn(k); const g = k.build(); if (m) g.traverse(o => { if (o.isMesh && o.material === FI.material('skin')) o.material = m; }); return g; };
    const base = new T.Color(SKIN), red = new T.Color('#c4694a'), beard = new T.Color('#8d6450');
    add(sculpt((d, c) => { c.copy(base); const ch = bump(d, .62, -.2, .72, .04) + bump(d, -.62, -.2, .72, .04); c.lerp(red, min(.5, ch * .5)); if (d.y < -.25 && d.z > -.2) c.lerp(beard, soft(-.25, -.5, d.y) * .28 * soft(-.2, .3, d.z)); return skull(d); }, skin, SKIN));
    // hair: the same skull, a little bigger, sunk back into it wherever there is no hair
    const line = d => d.y - (d.z > 0 ? .56 - .16 * abs(d.x) + .3 * soft(.35, .75, d.z) * .3 + (d.x < -.2 && d.z > .4 ? .02 : 0) : mix(.3, -.42, soft(0, -.5, d.z))) + (abs(d.x) > .8 && d.z > -.1 && d.z < .28 ? .42 : 0);
    add(sculpt(d => { const v = skull(d), k = soft(-.03, .06, line(d)), lock = .012 * sin(d.x * 34 + d.z * 9) + .02 * sin(d.x * 11 + d.y * 7), part = .05 * bump(d, -.42, .82, .4, .004); return v.multiplyScalar(.93 + k * (.155 + lock - part + .06 * soft(.3, 1, d.y))); }, FI.material('hair'), HAIR, 64, 44));
    add(kit(k => { for (let n = 0; n < 7; n++) k.ball('hair', HAIR, -11 + n * 4.4, 30.5 + sin(n * .6) * 4.500, 15.5 - n * .7, 7.500, 5.500, 9, -.45); }), 0, 0, 0); // a very confident parting
    add(kit(k => { for (const s of [-1, 1]) { k.ball('skin', SKIN, s * 29, -1, -2, 4.6, 9.5, 6.5, -s * .16); k.ball('skin', '#9a5a3a', s * 32, -.5, .5, 1.8, 6, 3.8, -s * .16); k.ball('skin', SKIN, s * 29.5, -9, 0, 3, 3.6, 3); } k.ball('skin', '#a5654a', 0, -21.500, 25.800, 6.500, 2.300, 3); }, skin));
    const nose = add(kit(k => { k.ball('skin', SKIN, 0, 0, 1, 5.8, 5.4, 6); for (const s of [-1, 1]) { k.ball('skin', SKIN, s * 4.4, -1.6, -1.500, 3.500, 3.300, 4); k.ball('matt', '#5a2c1c', s * 2.700, -4.200, 1.300, 1.500, 1, 1.700); } k.rod('skin', SKIN, [0, 0, 0], [0, 13, -5], 4.6, 3.1); }, FI.material('skin').clone()), 0, -4, 28);
    const eyes = [-1, 1].map(s => { const e = add(new T.Group(), s * 11.2, 5.5, 20.500); const ball = add(kit(k => { k.ball('gloss', '#f7f2ea', 0, 0, 0, 7.4, 7.4, 7.4, 0, true); k.ball('gloss', '#3a2013', 0, 0, 5, 3.500, 3.500, 2.800, 0, true); k.ball('gloss', '#080504', 0, 0, 6.400, 1.900, 1.900, 1.500); k.ball('lamp', '#ffffff', -1.100, 1.300, 7.700, .7); }), 0, 0, 0, e); const lid = new T.Mesh(new T.SphereGeometry(8.1, 20, 10, 0, PI * 2, 0, PI / 2), skin); lid.geometry.setAttribute('color', new T.BufferAttribute(new Float32Array(lid.geometry.attributes.position.count * 3).map((_, i) => [base.r, base.g, base.b][i % 3] * .9), 3)); const low = lid.clone(); e.add(lid, low); const brow = add(kit(k => { k.rod('hair', HAIR, [-s * 6.500, -.5, 2.500], [0, 1.200, 3], 2.300, 2.700); k.rod('hair', HAIR, [0, 1.200, 3], [s * 7.500, 0, -.5], 2.700, 1.300); }), s * 11.500, 17, 23.500); return { ball, lid, low, brow, s }; });
    const tache = add(kit(k => { for (const s of [-1, 1]) { const P = [[0, 0, 4], [s * 5, .4, 3.600], [s * 10, -1.300, 1.800], [s * 15, -1.200, -2], [s * 18.500, 2.400, -5.500]], R = [4, 4.200, 3.700, 2.700, 1.200]; P.slice(1).forEach((p, n) => { k.rod('hair', HAIR, P[n], p, R[n], R[n + 1], 9); k.ball('hair', HAIR, ...p, R[n + 1]); }); } }), 0, -12.500, 26);
    const mouth = add(kit(k => { k.ball('gloss', '#4a0f14', 0, 0, 0, 8, 7, 4, 0, true); k.ball('gloss', '#c8525a', 0, -3.400, 1.700, 5, 2.700, 2.500); k.box('gloss', '#f6f0e2', 0, 4.200, 2.500, 9.500, 2.700, 2, 1); }), 0, -20, 25.200), smile = add(kit(k => { k.ball('gloss', '#4a0f14', 0, 0, -1, 11, 3, 3.500, 0, true); k.box('gloss', '#f8f3e8', 0, .8, 1.500, 17, 3.800, 2.200, 1.200); for (const s of [-1, 1]) { k.rod('skin', '#a5654a', [s * 11.500, 2.500, -2], [s * 6, -2.600, 2.500], 1.300); k.rod('skin', '#a5654a', [s * 6, -2.600, 2.500], [0, -3.700, 3.200], 1.500); } }), 0, -20, 25);
    const puff = [-1, 1].map(s => add(kit(k => k.ball('skin', SKIN, 0, 0, 0, 9.5), skin), s * 17, -14, 16)), print = add(kit(k => { for (let n = 0; n < 4; n++) k.ball('matt', '#c62f22', -4 + n * 3.4, 8, 0, 1.500, 5.500, 1.200, .5 - n * .3); k.ball('matt', '#c62f22', 1, 0, 0, 5.500, 4.700, 1.200); }), 17, -9, 23.500); print.rotation.y = .7;
    // what was in the pot
    const curd = add(kit(k => { const C = '#fbf8ee'; for (let n = 0; n < 11; n++) { const a = n * 2.4, r = 8 + (n % 4) * 6; k.ball('gloss', C, Math.sin(a) * r * 1.1, 45 - r * .45, Math.cos(a) * r - 2, 14, 8, 14, Math.sin(a) * -.5); } for (const [x, y, l] of [[-19, 16, 9], [-6, 21, 6], [9, 19, 11], [22, 11, 8]]) k.ball('gloss', C, x, y + 9 - l * .5, 28 - Math.abs(x) * .42, 4.4, l + 4, 3.4); }));
    return Object.assign(h, { skin, curd, nose, eyes, tache, mouth, smile, puff, print });
  }

  FI.Man = class {
    constructor() {
      const g = this.group = new T.Group(), cloth = new T.MeshStandardMaterial({ map: FI.tex('cloth').clone(), bumpMap: folds(), bumpScale: .5, roughness: .84, vertexColors: true }); cloth.map.repeat.set(3, 6); cloth.map.needsUpdate = true;
      this.halo = new T.MeshBasicMaterial({ color: '#ffffff', side: T.BackSide }); this.limbs = FI.LIMBS.map((l, i) => { const leg = i > 1, t = new Tube(21, 16, cloth, l.c), h = new Tube(21, 12, this.halo), end = leg ? makeFoot(i % 2 ? 1 : -1) : makeHand(i % 2 ? 1 : -1); h.mesh.castShadow = h.mesh.receiveShadow = false; g.add(t.mesh, h.mesh, end); return { t, h, end, k: V(), kv: V(), fist: 0, loose: 1, roll: 0, z: 0, size: 1 }; });
      const wear = vest(); this.torso = new Tube(VEST.length * 2 - 1, 28, new T.MeshStandardMaterial({ map: wear, roughness: .86, vertexColors: true })); g.add(this.torso.mesh); this.seat = [2, 3].map((l, k) => { const t = new Tube(SEAT.length * 2 - 1, 16, cloth, FI.LIMBS[l].c, [k / 2, k / 2 + .5], [.7, .4]); g.add(t.mesh); return t; }); this.belt = new Tube(BELT.length, 28, new T.MeshStandardMaterial({ color: '#3b2415', roughness: .45, vertexColors: true })); this.buckle = new FI.Kit().box('metal', '#e2b94c', 0, 0, 0, 13, 9, 3, 2).box('matt', '#3b2415', 0, 0, 1.2, 7, 4, 2, 1).build(); g.add(this.belt.mesh, this.buckle); this.head = makeHead(); g.add(this.head); this.lump = new FI.Kit().ball('skin', '#d8523f', 0, 0, 0, 9, 9, 6).build(); g.add(this.lump);
      this.yaw = 0; this.belly = [0, 0, 0, 0]; this.nod = [0, 0, 0, 0]; this.look = [0, 0]; this.was = null; this.spread = 0; this.first = true;
    }
    // Where limb i starts, in 3D.
    root(b, w, i) { const leg = i > 1, p = leg ? 0 : 1, l = leg ? w.ln * .4 : w.ln, d = (leg ? 15 : 27) * (i % 2 ? 1 : -1); return V(b[p * 4] + cos(l) * d * (leg ? 1 : .96), -(b[p * 4 + 1] + sin(l) * d) + (leg ? 1 : -3), -sin(this.yaw) * d * .9); }
    // face: which way he would like to turn. grip: hands are holding on to something behind him.
    update(w, b, o, dt, T0) {
      const f = min(3, dt * 60) || 0, limp = w.limp > 0, still = this.first; this.first = false; const v = w.b, busyLeg = [2, 3].find(i => w.lim[i].on), walk = !limp && ['road', 'chai', 'alarm', 'goal'].includes(w.job); let want = walk ? .5 : 0; if (busyLeg !== undefined && !limp) want = clamp(w.lim[busyLeg].x * .011, -.75, .75); if (w.job === 'climb' || w.job === 'dance') want *= .35;
      this.yaw += (want - this.yaw) * (1 - Math.exp(-4 * dt)); const face = V(sin(this.yaw), 0, cos(this.yaw)), P = V(b[0], -b[1]), C = V(b[4], -b[5]), H = V(b[8], -b[9]), up = V().subVectors(C, P).normalize(); this.face = face;
      // the belly is a weight on a spring
      const s = this.belly, d = this.nod; if (still || abs(b[0] - s[0]) > 90) { s[0] = b[0]; s[1] = -b[1]; s[2] = s[3] = 0; d.fill(0); } const n = max(1, Math.round(f)); if (dt) for (let k = 0; k < n; k++) { s[2] = (s[2] + (b[0] - s[0]) * .16) * .84; s[3] = (s[3] + (-b[1] - s[1]) * .16) * .84; s[0] += s[2]; s[1] += s[3]; } const jx = clamp(s[0] - b[0], -9, 9), jy = clamp(s[1] + b[1], -10, 10);
      // spine: a curve through hip, chest and neck
      const neck = V().subVectors(H, C).normalize(), breathe = limp ? 0 : sin(T0 * 2.4) * .8;
      const mid = h => { const q = V(); if (h < 80) { const t = h / 80, bow = sin(clamp(t, 0, 1) * PI); q.copy(P).addScaledVector(V().subVectors(C, P), t); q.x += jx * .55 * bow; q.y += jy * .3 * bow; } else q.copy(C).addScaledVector(up, min(h - 80, 12)).addScaledVector(neck, max(0, h - 92)); return q; };
      const size = (h, more = 0) => { const [a, f, k] = girth(h), gut = Math.exp(-(((h - 24) / (h < 24 ? 13 : 20)) ** 2)), chest = Math.exp(-(((h - 66) / 16) ** 2)); return [a + gut * abs(jy) * .25 + chest * breathe * .5 + more, f + gut * (4 - jy * .5) + chest * breathe + more, k + more]; };
      const wrap = (tube, heights, more) => { const R = tube.n, hs = Array.from({ length: R }, (_, i) => profile(heights, i / (R - 1))); tube.shape(hs.map(mid), face, i => size(hs[i], more(hs[i]))); };
      wrap(this.torso, VEST, () => 0); for (const t of this.seat) wrap(t, SEAT, h => h > 0 ? 1.3 : 0); wrap(this.belt, BELT, h => h > 14 && h < 19 ? 2.6 : 1.2);
      this.buckle.position.copy(mid(16.5)).addScaledVector(face, size(16.5)[1] + 2.6); this.buckle.rotation.set(0, this.yaw, Math.atan2(-up.x, up.y), 'ZYX');
      const bitten = w.s.up?.[1]; this.lump.visible = !!bitten; if (bitten) { this.lump.scale.setScalar(.8 + bitten * .3); this.lump.position.copy(P).addScaledVector(up, 34).addScaledVector(face, 31).add(V(6)); }
      for (let i = 0; i < 4; i++) this.limb(w, b, o, i, dt, T0, limp, still); this.top(w, b, o, H, dt, T0, limp);
    }
    limb(w, b, o, i, dt, T0, limp, still) {
      const L = this.limbs[i], leg = i > 1, sd = i % 2 ? 1 : -1, A = this.root(b, w, i), E = V(b[(i + 3) * 4], -b[(i + 3) * 4 + 1]), on = w.lim[i].on && !limp, held = w.lim[i].at > 0, g = w.job === 'climb' ? -1e9 : -FI.ground(w, E.x), u = leg ? 62 : 50, ease = 1 - Math.exp(-9 * dt || -99);
      // depth: a hand that passes in front of him must not go through him
      let z = leg ? -sin(this.yaw) * 15 * sd : 6; if (!leg) { const mid = V(b[4], -b[5]).lerp(V(b[0], -b[1]), clamp((-b[5] - E.y) / 80, 0, 1)), in_ = soft(56, 26, abs(E.x - mid.x)) * soft(-b[1] - 34, -b[1] - 6, E.y) * soft(-b[5] + 26, -b[5] + 8, E.y), hd = soft(52, 22, hypot(E.x - b[8], (E.y + b[9]) * .8)); z += max(in_ * 38, hd * 34); for (const n of [2, 3]) { const a = this.root(b, w, n), c = this.limbs[n].k, f = this.limbs[n].end.position; for (const [p, q] of [[a, c], [c, f]]) { const X = q.x - p.x, Y = q.y - p.y, t = clamp(((E.x - p.x) * X + (E.y - p.y) * Y) / (X * X + Y * Y || 1), 0, 1), d = hypot(E.x - p.x - X * t, E.y - p.y - Y * t), k = soft(40, 20, d); if (k) z = max(z, mix(z, mix(p.z, q.z, t) + 27, k)); } } // in front of his thigh, not through it
      if (w.job === 'chai' && !limp) z = 34; if (limp) z *= .6; } else if (on) z += 14 * soft(4, 40, E.y - g); if (leg && w.job === 'pot') z += 4; L.z = still ? z : mix(L.z, z, ease); E.z = L.z;
      if (leg) { const lift = max(0, E.y - g); E.y += 15; const heel = on || limp ? 1 : 0; L.roll = mix(L.roll, heel * clamp(lift / 60, 0, 1) * .75 + (limp ? .5 : 0), still ? 1 : ease); }
      // elbow or knee: where two bones of fixed length meet, pointing where a real one would
      const D = V().subVectors(E, A); let len = D.length(); const most = u * 2 - .5; if (len > most) { E.copy(A).addScaledVector(D, most / len); D.subVectors(E, A); len = most; } len = max(len, 14); const dir = D.clone().divideScalar(len), h = sqrt(max(0, u * u - len * len / 4)); let pole;
      if (leg) pole = limp ? V(sd * .8, 0, .6) : V(sin(this.yaw) * 1.3 + sd * (w.job === 'climb' ? .95 : .3), .2, cos(this.yaw)); else { const high = soft(-20, 40, E.y - A.y); pole = V(sd * mix(.75, .95, high), mix(-.55, -.35, high), mix(-.6, -.15, high)); if (w.job === 'chai') pole.set(sd * .5, -.9, -.2); }
      pole.addScaledVector(dir, -pole.dot(dir)); if (pole.lengthSq() < .01) pole.set(sd, 0, .2).addScaledVector(dir, -dir.x * sd - dir.z * .2); pole.normalize(); const K = A.clone().addScaledVector(D, .5).addScaledVector(pole, h);
      // joints lag a little behind and swing past: that is what weight looks like
      if (still || K.distanceTo(L.k) > 120 || !dt) { L.k.copy(K); L.kv.set(0, 0, 0); } else { for (let k = max(1, Math.round(dt * 60)); k > 0; k--) { L.kv.addScaledVector(V().subVectors(K, L.k), .3).multiplyScalar(.68); L.k.add(L.kv); } }
      const Q = L.k.clone(); const gy = w.job === 'climb' ? -1e9 : -FI.ground(w, Q.x); if (Q.y < gy + 12) Q.y = gy + 12; const N = L.t.n - 3, at = [], P1 = Q.clone().lerp(A, .36), P2 = Q.clone().lerp(E, .36); for (let k = 0; k < N; k++) { const t = k / (N - 1); if (t < .34) at.push(A.clone().lerp(P1, t / .34)); else if (t > .66) at.push(P2.clone().lerp(E, (t - .66) / .34)); else { const q = (t - .34) / .32, r = 1 - q; at.push(V().addScaledVector(P1, r * r).addScaledVector(Q, 2 * r * q).addScaledVector(P2, q * q)); } }
      const first = V().subVectors(at[1], at[0]).normalize(), r0 = leg ? LEG[0] : ARM[0]; for (const k of [.42, .78, .98]) at.unshift(A.clone().addScaledVector(first, -r0 * k)); // a round shoulder
      const bend = clamp(1 - len / most, 0, 1), prof = leg ? LEG : ARM, flex = !leg && on ? bend * 2.4 : 0, front = pole.clone().multiplyScalar(-1); if (leg) front.multiplyScalar(-1); const size = n => { if (n < 3) { const r = r0 * [.2, .63, .91][n]; return [r, r, r]; } const k = n - 3, t = k / (N - 1), r = profile(prof, t) + flex * Math.exp(-(((t - .25) / .13) ** 2)) + sin(k * 2.6) * .22 * soft(.3, .5, t) * soft(.75, .5, t) * (1 + bend * 3); const hem = k === N - 1 ? .72 : 1; return [r * hem, r * (leg ? 1.04 : 1) * hem, r * hem]; }; L.t.shape(at, front, size);
      const mine = o.hover === i || o.mine?.includes(i) && o.mine.length < 4; L.h.mesh.visible = !!mine; if (mine) L.h.shape(at, front, size, 3.2);
      const n = w.s.up?.[i + 2] || 0, paw = !leg && w.tw === 'paws' ? 1.55 : 1, big = paw * (1 + n * .4 + (n ? sin(T0 * 7) * .04 : 0)); L.size = mix(L.size, big, ease); const end = L.end; end.scale.setScalar(L.size); const fore = V().subVectors(E, Q).normalize();
      if (leg) { end.position.set(E.x, E.y - 15 + (L.roll > .02 ? 1 : 3.500), E.z); const turn = this.yaw * 1.15 + sd * .3; if (limp) { const X = V(), Z = V(), Y = fore.clone().negate(); Z.copy(this.face || V(0, 0, 1)).addScaledVector(Y, -Y.dot(this.face)).normalize(); X.crossVectors(Y, Z); end.position.copy(E).addScaledVector(fore, 15); end.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(X, Y, Z)); } else end.rotation.set(L.roll * .8, turn, 0, 'YXZ'); return; }
      // hands: open to slap and to stop traffic, a fist round a brick, a glass or a handle, loose when he forgets about them
      const grab = held || (w.job === 'puri' && w.s.h?.[i]) || w.q?.k === 'call' && w.q.h === i, tray = w.job === 'chai' && !limp; L.fist = mix(L.fist, grab ? .82 : 0, ease); L.loose = mix(L.loose, grab ? 0 : tray ? .35 : on ? .08 : limp ? .5 : 1, ease); end.morphTargetInfluences[0] = L.fist; end.morphTargetInfluences[1] = L.loose; const hang = soft(.25, -.75, fore.y), Z = tray ? V(0, 1, 0) : V(-sd * hang * .9, 0, 1 - hang * .75), Y = tray ? V(-sd * .8, 0, .5).normalize() : fore, X = V(); Z.addScaledVector(Y, -Z.dot(Y)).normalize(); X.crossVectors(Y, Z); end.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(X, Y, Z)); end.position.copy(E).addScaledVector(fore, -2); end.material.color.set(n ? '#ff9a86' : '#ffffff'); if (tray) end.position.y -= 7;
    }
    top(w, b, o, H, dt, T0, limp) {
      const h = this.head, q = w.q, happy = w.ph === 'done' && w.stars > 0, sad = w.ph === 'done' && !w.stars, sneeze = q?.k === 'sneeze' ? clamp((w.t - q.t) / (q.end - q.t), 0, 1) : 0, hot = w.job === 'puri' && w.s.hot > 0, scared = q && ['quake', 'gust', 'dark'].includes(q.k), worry = !limp && (hot || scared || abs(w.ln) > .2 || w.air > 3 || w.one > 70), chew = w.job === 'puri' ? w.s.chew : 0, ease = 1 - Math.exp(-10 * dt || -99);
      const busy = w.lim.findIndex(l => l.on), e = o.look || (busy >= 0 ? [b[(busy + 3) * 4] - b[8], b[(busy + 3) * 4 + 1] - b[9]] : [sin(T0 * .7) * 60, 20]), far = hypot(...e) || 1; this.look[0] = mix(this.look[0], clamp(e[0] / 160, -1, 1), ease * .6); this.look[1] = mix(this.look[1], clamp(e[1] / 200, -1, 1), ease * .6);
      // the head arrives a moment after the body
      const d = this.nod, vx = b[8] - (this.was?.[0] ?? b[8]), vy = b[9] - (this.was?.[1] ?? b[9]); this.was = [b[8], b[9]]; if (dt && abs(vx) < 60) for (let k = max(1, Math.round(dt * 60)); k > 0; k--) { d[1] = (d[1] - d[0] * .11 - vx * .004) * .86; d[0] += d[1]; d[3] = (d[3] - d[2] * .12 + vy * .005) * .84; d[2] += d[3]; }
      const tilt = -w.ln * 1.2 + clamp(d[0], -.5, .5) + (limp ? sin(T0 * 9) * .05 : 0); h.position.copy(H).add(V(0, 0, 3)); h.rotation.set(clamp(d[2], -.4, .4) + this.look[1] * .3 - sneeze * .5 + (sad ? .3 : 0), this.yaw * .75 + this.look[0] * .5, tilt, 'ZYX');
      const m = limp || worry || sneeze > .3 || chew > 20, blink = sneeze > .35 || sin(T0 * 1.3 + 1) > .985 || chew > 26, open = limp ? .35 : happy ? .5 : worry ? 1.15 : .74; h.eyes.forEach(E => { E.ball.rotation.set(this.look[1] * .45, this.look[0] * .55, 0); if (limp && w.down) E.ball.rotation.set(sin(T0 * 9 + E.s) * .5, cos(T0 * 9 + E.s) * .5, 0); const lid = blink ? 0 : open; E.lid.rotation.x = -lid * .82 + .12; E.low.rotation.x = PI - .1 + lid * .62 - (happy ? .4 : 0); const lift = worry || limp ? 4.500 : happy ? 3 : sad ? 1 : 0; E.brow.position.y = mix(E.brow.position.y, 17 + lift, ease); E.brow.rotation.z = mix(E.brow.rotation.z, E.s * (worry || sad || limp ? -.32 : on(w) ? .12 : -.04), ease); });
      h.mouth.visible = m; h.smile.visible = happy && !m; const yell = sneeze ? sneeze * .8 : 0; h.mouth.scale.set(.85 + yell * .5, limp ? 1 : .75 + yell + (chew > 20 ? sin(T0 * 26) * .3 : 0), 1); h.tache.rotation.z = sin(T0 * 26) * (chew ? .07 : 0); h.tache.position.y = -12.500 + (worry ? 1.500 : 0) + (m && yell ? 2 : 0);
      const bite = w.s.up?.[0] || 0, big = 1 + bite * .75 + sneeze * .5; h.nose.scale.setScalar(big); h.nose.position.x = sneeze * sin(T0 * 40) * .8; h.nose.traverse(k => { if (k.isMesh) k.material.color.set(bite || sneeze > .2 ? '#ff7a66' : '#ffffff'); }); h.skin.color.set(hot ? '#ff7a5c' : '#ffffff'); h.puff.forEach((p, k) => { p.visible = chew > 0; p.scale.setScalar(1 + sin(T0 * 26 + k) * .22); }); h.curd.visible = w.job === 'pot' && w.s.hits > 4; h.print.visible = !!(this.printed && T0 - this.printed < 3);
    }
  };
  const on = w => w.lim.some(l => l.on);
  FI.Tube = Tube;
}
