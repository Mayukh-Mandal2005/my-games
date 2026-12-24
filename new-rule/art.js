// Everything you see is drawn here in code, on one 2D canvas: the sky, the terraces, the people, the colour.
var NR = globalThis.NR || (globalThis.NR = {});
{
  const { PI, cos, sin, max, min, hypot, abs, random, floor, round, atan2 } = Math, TAU = PI * 2;
  const INK = '#1c2350', PLASTER = '#f7f8fd', SHADE = '#d8ddec', FONT = 'Khand, "Arial Narrow", sans-serif';
  const LOOKS = [
    { name: 'Topi', colour: '#ff2f8e', dark: '#b80f5e', skin: '#c98a5b' }, { name: 'Pagdi', colour: '#ffc400', dark: '#c98a00', skin: '#a9683c' },
    { name: 'Juda', colour: '#18b05a', dark: '#0b7439', skin: '#e0a878' }, { name: 'Balti', colour: '#1c7dff', dark: '#0b4fb0', skin: '#8d5530' },
    { name: 'Helmet', colour: '#ff7417', dark: '#b84700', skin: '#d39a69' }, { name: 'Chashma', colour: '#8d3ff0', dark: '#5a1bab', skin: '#b87a4b' },
    { name: 'Bandar', colour: '#e3202c', dark: '#930e17', skin: '#cf9362' }, { name: 'DJ', colour: '#00b3ab', dark: '#00736e', skin: '#7a4a2a' },
  ];
  const canvas = (w, h = w) => Object.assign(document.createElement('canvas'), { width: Math.ceil(max(1, w)), height: Math.ceil(max(1, h)) });
  const oval = (g, x, y, rx, ry = rx, a = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); };
  const box = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  const both = (g, fill, w = 3) => { g.fillStyle = fill; g.fill(); g.lineWidth = w; g.strokeStyle = INK; g.stroke(); };
  const line = (g, w, colour, ...pts) => { g.beginPath(); for (const [x, y] of pts) g.lineTo(x, y); g.lineWidth = w; g.strokeStyle = colour; g.stroke(); };

  // ---------------- people ----------------
  // A head about 34 wide, centred on (0, 0), looking along (dx, dy). Each person has something different on top.
  const HATS = [
    (g, c) => { g.beginPath(); g.moveTo(-17, -5); g.quadraticCurveTo(-15, -21, 3, -21); g.quadraticCurveTo(17, -20, 17, -5); g.closePath(); both(g, c.colour); line(g, 3, c.dark, [-15, -9], [16, -9]); },
    (g, c) => { oval(g, 0, -13, 20, 11, -.08); both(g, c.colour); line(g, 2.5, c.dark, [-17, -10], [6, -22]); line(g, 2.5, c.dark, [-10, -5], [16, -17]); oval(g, 3, -13, 3.4); both(g, '#fff', 2); },
    (g, c) => { oval(g, 0, -24, 8); both(g, '#2b2030'); g.beginPath(); g.arc(0, -1, 17.5, PI + .1, -.1); g.quadraticCurveTo(0, -12, -17, -3); both(g, '#2b2030'); box(g, -9, -21, 18, 6, 3); both(g, c.colour, 2); },
    (g, c) => { g.beginPath(); g.moveTo(-19, -5); g.lineTo(-14, -27); g.lineTo(14, -27); g.lineTo(19, -5); g.closePath(); both(g, c.colour); g.beginPath(); g.arc(0, -8, 20, PI * 1.12, -PI * .12); g.lineWidth = 2; g.stroke(); },
    (g, c) => { g.beginPath(); g.arc(0, -3, 20, PI, 0); g.closePath(); both(g, c.colour); g.fillStyle = '#fff'; g.fillRect(-4, -22, 8, 18); line(g, 3, INK, [-20, -3], [20, -3]); },
    (g, c) => { g.beginPath(); g.moveTo(-18, -2); g.lineTo(-20, -16); g.lineTo(-12, -14); g.lineTo(-9, -25); g.lineTo(-1, -17); g.lineTo(6, -26); g.lineTo(10, -15); g.lineTo(19, -17); g.lineTo(18, -2); g.quadraticCurveTo(0, -12, -18, -2); both(g, c.colour); },
    (g, c) => { g.beginPath(); g.arc(0, 0, 20, 0, TAU); g.moveTo(12, 1); g.ellipse(0, 1, 12, 12, 0, 0, TAU, true); both(g, c.colour); oval(g, 0, -22, 5.5); both(g, '#fff', 2.5); },
    (g, c) => { g.beginPath(); g.arc(0, 0, 17, PI + .2, -.2); g.quadraticCurveTo(0, -13, -16, -4); both(g, '#2b2030'); g.beginPath(); g.arc(0, 0, 21, PI + .15, -.15); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(); for (const s of [-1, 1]) { box(g, s * 19 - 5, -8, 10, 17, 5); both(g, c.colour); } },
  ];
  function head(g, k, dx = 0, dy = 0, mood = '') {
    const c = LOOKS[k]; g.lineJoin = g.lineCap = 'round';
    if (k !== 6) { oval(g, 0, 0, 17); both(g, c.skin); HATS[k](g, c); } else { oval(g, 0, 0, 17); both(g, c.skin); HATS[k](g, c); }
    const ex = 6, ey = 0; dx *= 2; dy *= 2;
    if (mood === 'shut') for (const s of [-1, 1]) { line(g, 2.4, INK, [s * ex - 3, ey - 3], [s * ex + 3, ey + 3]); line(g, 2.4, INK, [s * ex + 3, ey - 3], [s * ex - 3, ey + 3]); }
    else for (const s of [-1, 1]) { oval(g, s * ex + dx, ey, 4.7, 5.2); both(g, '#fff', 1.6); oval(g, s * ex + dx * 1.9, ey + dy, 2.3); g.fillStyle = INK; g.fill(); }
    if (k === 5 && mood !== 'shut') { g.lineWidth = 2.6; g.strokeStyle = INK; for (const s of [-1, 1]) { oval(g, s * 7 + dx, 0, 7); g.stroke(); } }
    if (mood === 'ouch' || mood === 'shut') { oval(g, dx, 10, 3, 3.6); g.fillStyle = INK; g.fill(); } else { g.beginPath(); g.arc(dx, 6.5, 4.5, .3, PI - .3); g.lineWidth = 2.2; g.strokeStyle = INK; g.stroke(); }
  }
  // One whole person standing on (0, 0). p: walk phase, air, a aim, f facing, am shots left, stains, mood
  function body(g, k, p) {
    const c = LOOKS[k], kick = p.air ? .5 : sin(p.walk) * p.go, bob = p.air ? 0 : abs(sin(p.walk)) * -2 * p.go; g.lineJoin = g.lineCap = 'round';
    for (const s of [-1, 1]) { const x = s * 6 + s * kick * 8, y = p.air ? -4 + s * 3 : -max(0, s * cos(p.walk)) * 6 * p.go; line(g, 8, INK, [s * 5, -16], [x, y - 2]); line(g, 3.4, c.skin, [s * 5, -16], [x, y - 3]); oval(g, x + p.f * 2, y - 2, 6.5, 3.6); both(g, c.dark, 2); }
    g.save(); g.translate(0, bob);
    g.beginPath(); g.moveTo(-10, -36); g.quadraticCurveTo(0, -40, 10, -36); g.lineTo(14, -12); g.quadraticCurveTo(0, -8, -14, -12); g.closePath(); g.fillStyle = '#fff'; g.fill();
    if (p.stains?.length) { g.save(); g.clip(); for (const [x, y, r, col] of p.stains) { oval(g, x, y, r, r * .85); g.fillStyle = col; g.fill(); } g.restore(); }
    g.beginPath(); g.moveTo(-10, -36); g.quadraticCurveTo(0, -40, 10, -36); g.lineTo(14, -12); g.quadraticCurveTo(0, -8, -14, -12); g.closePath(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke();
    line(g, 5, c.colour, [-9, -34], [0, -29], [9, -34]); // a scarf in their own colour
    g.save(); g.translate(0, -47); head(g, k, cos(p.a), sin(p.a), p.mood);
    for (const [x, y, r, col] of p.stains || []) if (r > 6) { oval(g, x * .8, y + 30, r * .42); g.fillStyle = col; g.fill(); }
    g.restore();
    // the pichkari: a brass water gun that shows how much colour is left
    g.translate(0, -27); g.rotate(p.a); const back = p.kick * 7;
    line(g, 9, INK, [2, 0], [14 - back, 0]); line(g, 4, c.skin, [2, 0], [13 - back, 0]);
    box(g, 9 - back, -5.5, 25, 11, 3); both(g, '#f3e2b0', 2.6); if (p.am) { box(g, 11 - back, -3.5, 21 * p.am / NR.SHOTS, 7, 2); g.fillStyle = c.colour; g.fill(); }
    box(g, 33 - back, -3, 6, 6, 1); both(g, '#c8963a', 2.2); g.restore();
  }
  function flyingKite(g, k, t, vx) {
    const c = LOOKS[k]; g.save(); g.rotate(vx * .0011 + sin(t * 2.2) * .06); g.lineJoin = 'round';
    g.beginPath(); g.moveTo(0, 30); for (let i = 1; i < 9; i++) g.lineTo(sin(t * 5 - i * .8) * i * 1.6 - vx * .008 * i, 30 + i * 9); g.lineWidth = 3; g.strokeStyle = c.dark; g.stroke();
    g.beginPath(); g.moveTo(0, -34); g.lineTo(30, 0); g.lineTo(0, 34); g.lineTo(-30, 0); g.closePath(); both(g, c.colour); line(g, 2, c.dark, [0, -34], [0, 34]); line(g, 2, c.dark, [-30, 0], [30, 0]);
    g.scale(.72, .72); head(g, k, 0, 1); g.restore();
  }
  const faces = {};
  // A portrait for buttons and score lists.
  function face(k, size = 44) {
    faces[k] ||= (() => { const f = canvas(104), g = f.getContext('2d'); oval(g, 52, 52, 48); g.fillStyle = LOOKS[k].colour; g.fill(); g.save(); g.clip(); oval(g, 52, 60, 46); g.fillStyle = '#ffffff55'; g.fill(); g.translate(52, 60); g.scale(1.85, 1.85); head(g, k, .3, 0); g.restore(); oval(g, 52, 52, 48); g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); return f; })();
    const c = canvas(104); c.className = 'face'; c.style.width = c.style.height = size + 'px'; c.getContext('2d').drawImage(faces[k], 0, 0); return c;
  }
  function cracker(g, t, r = 13) { // a round green cracker wound in string, with a lit fuse
    g.beginPath(); g.moveTo(0, -r + 2); g.quadraticCurveTo(5, -r - 8, 10, -r - 7); g.lineWidth = 3; g.strokeStyle = INK; g.stroke();
    oval(g, 0, 0, r); both(g, '#2f9e44'); g.save(); g.clip(); for (let i = -2; i < 3; i++) line(g, 2, '#1b6b2b', [-r, i * 6 - 3], [r, i * 6 + 4]); g.restore();
    for (let i = 0; i < 6; i++) { const a = i + t * 23, l = 4 + sin(t * 40 + i * 2) * 3; line(g, 2.5, i % 2 ? '#ffd21f' : '#ff5a1f', [10, -r - 7], [10 + cos(a) * (l + 4), -r - 7 + sin(a) * (l + 4)]); }
  }

  // ---------------- the terrace, drawn once for each round ----------------
  function terrace(map, scale) {
    const c = canvas(NR.W * scale, NR.H * scale), g = c.getContext('2d'); g.scale(scale, scale); g.lineJoin = 'round';
    for (const [x, y, w] of [...map.roofs].sort((a, b) => a[1] - b[1])) {
      const h = NR.H - y + 20; g.fillStyle = PLASTER; g.fillRect(x, y, w, h); g.fillStyle = SHADE; g.fillRect(x + w - 10, y, 10, h);
      g.fillStyle = SHADE; for (let i = 0, n = floor((w - 24) / 26); i < n; i++) { const px = x + (w - n * 26) / 2 + i * 26 + 13; g.beginPath(); g.moveTo(px, y + 23); g.lineTo(px + 9, y + 34); g.lineTo(px, y + 45); g.lineTo(px - 9, y + 34); g.fill(); } // the cut-out parapet
      line(g, 3, INK, [x, y + 54], [x + w, y + 54]);
      const n = floor((w - 30) / 118); // windows with painted shutters
      for (let row = 0; row < 3; row++) for (let i = 0; i < n; i++) {
        const px = x + (w - n * 118) / 2 + i * 118 + 59, py = y + 74 + row * 116; if (py > NR.H) continue;
        for (const s of [-1, 1]) { box(g, px + (s < 0 ? -42 : 20), py, 22, 60, 2); both(g, map.paint, 2.5); for (let l = 1; l < 6; l++) line(g, 1.5, '#1c235055', [px + (s < 0 ? -38 : 24), py + l * 10], [px + (s < 0 ? -24 : 38), py + l * 10]); }
        box(g, px - 20, py, 40, 60, 2); both(g, '#46558a', 2.5); for (const o of [-10, 0, 10]) line(g, 2, '#aeb9dc', [px + o, py + 2], [px + o, py + 58]);
        g.fillStyle = PLASTER; g.fillRect(px - 26, py + 61, 52, 7); line(g, 2.5, INK, [px - 26, py + 68], [px + 26, py + 68]);
      }
      g.beginPath(); g.rect(x, y, w, h); g.lineWidth = 4; g.strokeStyle = INK; g.stroke();
      box(g, x - 5, y, w + 10, 13, 3); both(g, map.paint, 3.5);
    }
    const CLOTH = ['#c9d6f5', '#f6d3dc', '#d5ead7', '#f6e6bf', '#dccff0'];
    map.lines.forEach(([x, y, w], n) => { // washing hung under a bamboo pole
      let px = x + 14; for (let i = 0; px < x + w - 40; i++) {
        const cw = 26 + NR.dice(n * 9 + i) * 34, ch = 34 + NR.dice(n * 7 + i * 3) * 40, col = CLOTH[floor(NR.dice(n * 5 + i * 11) * 5)];
        g.beginPath(); g.moveTo(px, y + 8); g.lineTo(px + cw, y + 8); g.lineTo(px + cw - 1, y + ch); g.quadraticCurveTo(px + cw * .75, y + ch - 7, px + cw / 2, y + ch); g.quadraticCurveTo(px + cw * .25, y + ch + 7, px + 1, y + ch - 1); g.closePath(); both(g, col, 2.5);
        if (i % 2) line(g, 4, '#ffffffaa', [px + 2, y + ch - 14], [px + cw - 2, y + ch - 14]); px += cw + 8 + NR.dice(i + n) * 22;
      }
      box(g, x - 4, y, w + 8, 11, 5); both(g, '#e2b266', 3); for (let k = x + 34; k < x + w; k += 46) line(g, 2.5, '#a87a33', [k, y + 2], [k, y + 9]);
    });
    return c;
  }
  function sky(w, h, horizon, unit) {
    const c = canvas(w, h), g = c.getContext('2d'), f = g.createLinearGradient(0, 0, 0, max(horizon, 60)); f.addColorStop(0, '#2d9be0'); f.addColorStop(.6, '#8fd0ee'); f.addColorStop(1, '#fdeccb'); g.fillStyle = f; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffffcc'; for (let i = 0; i < 7; i++) { const x = NR.dice(i + 60) * w, y = (.08 + NR.dice(i + 70) * .4) * horizon, r = unit * (26 + NR.dice(i) * 26); for (const [ox, s] of [[-1.3, .6], [0, 1], [1.2, .7]]) { oval(g, x + ox * r, y - s * r * .35, r * s, r * s * .7); g.fill(); } g.fillRect(x - r * 1.8, y - r * .1, r * 3.6, r * .32); }
    for (const [colour, base, seed] of [['#a9cfe6', .5, 3], ['#83b2d4', .33, 40]]) { // the rest of the city, with its water tanks and aerials
      g.fillStyle = g.strokeStyle = colour; g.lineWidth = max(1, unit * 3);
      for (let x = -20, i = seed; x < w; i++) {
        const bw = unit * (90 + NR.dice(i) * 130), y = horizon - unit * 900 * base * (.55 + NR.dice(i + .3) * .5); g.fillRect(x, y, bw + 1, h);
        const kind = floor(NR.dice(i + .7) * 4), mx = x + bw * .5;
        if (kind === 0) { g.beginPath(); g.roundRect(mx - 22 * unit, y - 44 * unit, 44 * unit, 38 * unit, 8 * unit); g.fill(); g.fillRect(mx - 16 * unit, y - 8 * unit, 5 * unit, 8 * unit); g.fillRect(mx + 11 * unit, y - 8 * unit, 5 * unit, 8 * unit); }
        if (kind === 1) { g.beginPath(); g.moveTo(mx, y); g.lineTo(mx, y - 70 * unit); for (const o of [30, 46, 60]) { g.moveTo(mx - (74 - o) * .5 * unit, y - o * unit); g.lineTo(mx + (74 - o) * .5 * unit, y - o * unit); } g.stroke(); }
        if (kind === 2) g.fillRect(x + bw * .15, y - 40 * unit, bw * .35, 42 * unit);
        x += bw;
      }
    }
    return c;
  }

  // ================================================================
  NR.View = class {
    constructor(el) {
      this.el = el; this.g = el.getContext('2d', { alpha: false }); this.s = 1; this.ox = 0; this.oy = 0; this.t = 0; this.sharp = 1.75; this.slow = 0; this.shake = 0; this.flip = false;
      this.bits = []; this.words = []; this.rings = []; this.stains = new Map(); this.moves = new Map(); this.people = []; this.key = ''; this.round = null;
      this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; this.resize();
      const h = this.glow = canvas(128), g = h.getContext('2d'), f = g.createRadialGradient(64, 64, 8, 64, 64, 64); f.addColorStop(0, '#000'); f.addColorStop(.55, '#000c'); f.addColorStop(1, '#0000'); g.fillStyle = f; g.fillRect(0, 0, 128, 128);
    }
    resize() { const d = this.d = min(devicePixelRatio || 1, this.sharp); this.vw = innerWidth; this.vh = innerHeight; this.el.width = round(this.vw * d); this.el.height = round(this.vh * d); this.key = ''; }
    // Drop to a softer picture if this device cannot keep up.
    pace(ms) { this.slow = ms > 24 ? this.slow + 1 : max(0, this.slow - .5); if (this.slow > 45 && this.sharp > .8) { this.sharp = this.sharp > 1.3 ? 1.25 : this.sharp > 1 ? 1 : .75; this.slow = 0; this.resize(); } }
    // From a point on the screen to a point on the terrace.
    spot(x, y) { const wy = (y - this.oy) / this.s; return [(x - this.ox) / this.s, this.flip ? NR.H - wy : wy]; }

    // ---- things that happen ----
    burst(x, y, n, colour, power = 300, size = 5) { if (this.calm) n = ceilHalf(n); for (let i = 0; i < n && this.bits.length < 260; i++) { const a = random() * TAU, v = power * (.25 + random()); this.bits.push({ x, y, vx: cos(a) * v, vy: sin(a) * v - power * .35, r: size * (.4 + random() * .8), c: Array.isArray(colour) ? colour[i % colour.length] : colour, l: .35 + random() * .35 }); } }
    word(x, y, text, colour = '#fff') { this.words.push({ x, y, text, colour, l: 1 }); }
    splat(b) { // colour stays on the wall for the rest of the round
      const c = LOOKS[b.k]?.colour; if (!c) return; this.burst(b.x, b.y, 5, c, 170, 4);
      if (!this.wall) return; const g = this.wall.getContext('2d'); g.save(); g.scale(this.ws, this.ws); g.globalCompositeOperation = 'source-atop'; g.fillStyle = c; g.globalAlpha = .88; const r = b.r * 1.9;
      oval(g, b.x, b.y, r, r * .92); g.fill(); for (let i = 0; i < 8; i++) { const a = random() * TAU, d = r * (.9 + random() * 1.2), q = r * (.12 + random() * .28); oval(g, b.x + cos(a) * d, b.y + sin(a) * d, q); g.fill(); }
      if (random() < .6) { const x = b.x + (random() - .5) * r, l = r * (1 + random() * 2); box(g, x - 2.5, b.y, 5, l + r * .5, 3); g.fill(); } g.restore();
    }
    stain(id, k) { const c = LOOKS[k]?.colour; if (!c) return; const s = this.stains.get(id) || []; s.push([(random() - .5) * 24, -14 - random() * 24, 6 + random() * 5, c]); if (s.length > 9) s.shift(); this.stains.set(id, s); }
    bang(x, y) { this.burst(x, y, 26, ['#ff5a1f', '#ffd21f', '#fff', '#2f9e44'], 520, 8); this.rings.push({ x, y, l: 1 }); if (!this.calm) this.shake = 11; }
    clean() { this.stains.clear(); this.bits = []; this.words = []; this.rings = []; this.fresh = true; }

    // ---- where the terrace sits on the screen ----
    frame(w, hole, focus, dt) {
      const fit = min(hole.w / NR.W, hole.h / NR.H), close = focus && fit < .4 ? min(.46, hole.h / NR.H) : 0; this.s = max(fit, close);
      let ox = hole.x + (hole.w - NR.W * this.s) / 2; const oy = hole.y + hole.h - NR.H * this.s; // any spare height is sky
      if (this.s > fit) { const want = NR.clamp(hole.x + hole.w / 2 - focus.x * this.s, hole.x + hole.w - NR.W * this.s, hole.x); this.cam = this.cam === undefined || abs(want - this.cam) > 700 ? want : this.cam + (want - this.cam) * min(1, dt * 7); ox = this.cam; } else this.cam = undefined;
      this.ox = ox; this.oy = oy; const key = [w.map, this.s.toFixed(3), this.vw, this.vh].join();
      if (key !== this.key || this.fresh) {
        const all = key !== this.key; this.key = key; this.fresh = false; this.ws = min(1.6, this.s * this.d);
        if (all || !this.clear) this.clear = terrace(NR.MAPS[w.map], this.ws);
        this.wall = canvas(this.clear.width, this.clear.height); this.wall.getContext('2d').drawImage(this.clear, 0, 0);
        if (all) this.back = sky(this.vw * min(1, this.d), this.vh * min(1, this.d), (oy + NR.H * this.s * .86) * min(1, this.d), this.s * min(1, this.d));
      }
    }

    // o: { hole, me, names, solid } names: id -> text
    draw(w, a, err, o, dt) {
      const g = this.g, d = this.d; this.t += dt; const t = this.t, dark = w.law.includes('dark'), level = NR.floodAt(w); this.flip = w.law.includes('flip');
      this.people = w.folk.map(c => { const e = err?.get(c.id) || [0, 0], far = abs(c.x - (c.px ?? c.x)) > 200 || abs(c.y - (c.py ?? c.y)) > 200, f = far ? 1 : a; return { c, x: (c.px ?? c.x) + (c.x - (c.px ?? c.x)) * f + e[0], y: (c.py ?? c.y) + (c.y - (c.py ?? c.y)) * f + e[1] }; });
      this.frame(w, o.hole, this.people.find(p => p.c.id === o.me), dt);
      const S = this.s, shake = this.shake > .3 ? [(random() - .5) * this.shake, (random() - .5) * this.shake] : [0, 0]; this.shake *= Math.exp(-7 * dt);
      g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.back, 0, 0, this.el.width, this.el.height);
      if (dark) { g.fillStyle = '#10184ccc'; g.fillRect(0, 0, this.el.width, this.el.height); }
      const world = () => { g.setTransform(d * S, 0, 0, d * S * (this.flip ? -1 : 1), d * (this.ox + shake[0]), d * (this.oy + shake[1] + (this.flip ? NR.H * S : 0))); }; world();
      const left = -this.ox / S - 20, right = (this.vw - this.ox) / S + 20, top = -this.oy / S - NR.H, low = (this.vh - this.oy) / S + NR.H;

      // the street below, and the taller buildings on both sides
      const map = NR.MAPS[w.map]; g.fillStyle = '#6f86ad'; g.fillRect(left, NR.H - 6, right - left, low);
      for (const [x, y, rw] of [...map.roofs].sort((a, b) => a[1] - b[1])) { g.fillStyle = PLASTER; g.fillRect(x, y + 20, rw, low); line(g, 4, INK, [x, y + 20], [x, low]); line(g, 4, INK, [x + rw, y + 20], [x + rw, low]); }
      for (const [x, width, s] of [[left, -left, 1], [NR.W, right - NR.W, -1]]) if (width > 0) { g.fillStyle = '#fbfaff'; g.fillRect(x, top, width, low - top); g.fillStyle = SHADE; const e = s > 0 ? -12 : NR.W; g.fillRect(e, top, 12, low - top); line(g, 5, INK, [s > 0 ? 0 : NR.W, top], [s > 0 ? 0 : NR.W, low]); }
      if (w.law.includes('wrap')) for (const s of [0, 1]) { g.save(); g.translate(s ? NR.W - 30 : 30, 200); for (let i = 0; i < 3; i++) { g.globalAlpha = .35 + .65 * max(0, sin(t * 5 - i)); const x = (s ? 1 : -1) * i * 14 - (s ? 20 : -20), q = s ? 9 : -9; line(g, 7, '#fff', [x, -14], [x + q, 0], [x, 14]); } g.restore(); }
      g.drawImage(this.wall, 0, 0, NR.W, NR.H);
      if (w.law.includes('ice')) for (const [x, y, rw] of [...map.roofs, ...map.lines]) { g.fillStyle = '#c9f3ffe0'; g.fillRect(x - 4, y - 1, rw + 8, 8); g.fillStyle = '#fff'; for (let i = 0; i < rw / 60; i++) g.fillRect(x + 14 + i * 60, y + 1, 22, 2); }
      if (w.law.includes('wind') && !NR.free(w)) { const v = NR.windAt(w); if (v) { g.lineCap = 'round'; for (let i = 0; i < 16; i++) { const l = 60 + NR.dice(i) * 120, x = ((NR.dice(i + 5) * 2000 + t * v * 1100 * (.7 + NR.dice(i + 9) * .6)) % 2000 + 2000) % 2000 - 200, y = 60 + NR.dice(i + 2) * 760; line(g, 3, '#ffffffb0', [x, y], [x + l * v, y + sin(t * 4 + i) * 6]); } } }

      for (const b of w.bombs) { g.save(); g.translate(b.x, b.y); const p = 1 + .12 * sin(t * (w.t > b.at - 30 ? 50 : 20)); g.scale(p, p); cracker(g, t, 11); g.restore(); }
      for (const p of this.people) if (p.c.out) this.gone(g, p, w, o); for (const p of this.people) if (!p.c.out && p.c.id !== o.me) this.person(g, p, w, o, dt); const mine = this.people.find(p => p.c.id === o.me && !p.c.out); if (mine) this.person(g, mine, w, o, dt);

      for (const b of w.balls) {
        const x = b.x + b.vx * a / 60, y = b.y + b.vy * a / 60, v = hypot(b.vx, b.vy), an = atan2(b.vy, b.vx);
        if (b.k < 0) { g.globalAlpha = min(1, b.l / 25) * .8; g.lineCap = 'round'; for (const q of [-12, 0, 12]) line(g, 5, '#fff', [x - cos(an) * 26 - sin(an) * q, y - sin(an) * 26 + cos(an) * q], [x + cos(an) * 14 - sin(an) * q, y + sin(an) * 14 + cos(an) * q]); g.globalAlpha = 1; continue; }
        const c = LOOKS[b.k]; g.globalAlpha = .45; line(g, b.r * 1.3, c.colour, [x, y], [x - cos(an) * min(46, v * .04), y - sin(an) * min(46, v * .04)]); g.globalAlpha = 1; oval(g, x, y, b.r); both(g, c.colour, 2.5); oval(g, x - b.r * .3, y - b.r * .35, b.r * .28); g.fillStyle = '#ffffffc0'; g.fill();
      }
      this.bits = this.bits.filter(b => { b.l -= dt; b.vy += 1100 * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.l <= 0) return false; oval(g, b.x, b.y, b.r * min(1, b.l * 4)); g.fillStyle = b.c; g.fill(); return true; });
      this.rings = this.rings.filter(r => { r.l -= dt * 3; if (r.l <= 0) return false; oval(g, r.x, r.y, 170 * (1 - r.l * r.l)); g.lineWidth = 16 * r.l; g.strokeStyle = '#ffffffd0'; g.stroke(); return true; });

      if (level < NR.H + 20) { // the flood, pink from everybody's colour
        g.beginPath(); g.moveTo(left, low); for (let x = max(left, -900); x <= min(right, 2500) + 40; x += 40) g.lineTo(x, level + sin(x * .013 + t * 2.4) * 6 + sin(x * .031 - t * 1.7) * 4); g.lineTo(right, low); g.closePath(); g.fillStyle = '#ff4d9ccc'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#ffffffd0'; g.stroke();
      }
      if (dark) this.night(g, w, o, world); this.labels(g, w, o);
      // Beside a menu the terrace slides along with you, so its wall is painted again where the menu ends.
      const edge = o.hole.x - 12; if (edge > 60 && this.ox < edge) { g.setTransform(this.d, 0, 0, this.d, 0, 0); const tall = innerHeight; g.fillStyle = '#fbfaff'; g.fillRect(0, 0, edge, tall); g.fillStyle = SHADE; g.fillRect(edge - 5, 0, 5, tall); line(g, 3, INK, [edge, 0], [edge, tall]); }
    }

    person(g, { c, x, y }, w, o, dt) {
      const m = this.moves.get(c.id) || { walk: 0, kick: 0, sq: 0, was: 0, sz: c.sz }; this.moves.set(c.id, m); const air = c.co < 5, go = min(1, abs(c.vx) / 260);
      m.walk += abs(c.vx) * dt * .045 / m.sz; m.kick = max(0, m.kick - dt * 9); if (c.cd > m.was) m.kick = 1; m.was = c.cd; m.sz += (c.sz - m.sz) * min(1, dt * 12); m.sq = air ? NR.clamp(-abs(c.vy) * .00016, -.16, 0) : m.sq < -.02 ? .18 : max(0, m.sq - dt * 1.4);
      const seen = c.hid ? (c.id === o.me ? .4 : c.hid < 25 ? .5 : .05) : c.iv && floor(this.t * 16) % 2 ? .55 : 1;
      g.save(); g.globalAlpha = seen; g.translate(x, y); g.scale(m.sz * (1 + m.sq), m.sz * (1 - m.sq));
      body(g, c.k, { walk: m.walk, go, air, a: c.a, f: c.f, am: c.am, kick: m.kick, stains: this.stains.get(c.id), mood: c.iv ? 'ouch' : '' });
      if (c.fz) { box(g, -27, -72, 54, 74, 9); g.fillStyle = '#a5e8ffb0'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); line(g, 3, '#ffffffd0', [-18, -60], [-18, -34]); }
      if (c.rv) for (let i = 0; i < 3; i++) { const q = this.t * 5 + i * 2.1; g.save(); g.translate(cos(q) * 24, -76 + sin(q) * 6); star(g, 6); both(g, '#ffd21f', 2); g.restore(); }
      g.restore();
      if (w.pot?.id === c.id) { const left = (w.pot.at - w.t) / 60; g.save(); g.translate(x, y - NR.tall(c) - 46); const p = 1.25 + .15 * sin(this.t * (left < 2 ? 40 : 14)); g.scale(p, p); cracker(g, this.t, 15); g.restore(); }
    }
    gone(g, { c, x, y }, w, o) {
      const n = w.t - c.out; g.save(); g.translate(x, y);
      if (n < 40 && !NR.free(w)) { g.globalAlpha = 1 - max(0, n - 25) / 15; g.translate(0, -28); g.rotate(n * .16 * (c.vx < 0 ? -1 : 1)); g.translate(0, 28); body(g, c.k, { walk: 0, go: 0, air: true, a: .8, f: 1, am: 0, kick: 0, stains: this.stains.get(c.id), mood: 'shut' }); }
      else { const f = min(1, (n - 40) / 20); g.globalAlpha = c.id === o.me ? 1 : .8; g.scale(f * .95, f * .95); flyingKite(g, c.k, this.t + c.id, c.vx); }
      g.restore();
    }
    // A power cut: only you, the colour in the air and lit fuses can be seen.
    night(g, w, o) {
      const q = .25, W = Math.ceil(this.vw * q), H = Math.ceil(this.vh * q); if (this.shadow?.width !== W || this.shadow.height !== H) this.shadow = canvas(W, H);
      const n = this.shadow.getContext('2d'); n.globalCompositeOperation = 'source-over'; n.clearRect(0, 0, W, H); n.fillStyle = o.me ? '#070a2cf5' : '#070a2cd0'; n.fillRect(0, 0, W, H); n.globalCompositeOperation = 'destination-out';
      const hole = (x, y, r) => { const px = (this.ox + x * this.s) * q, py = (this.oy + (this.flip ? NR.H - y : y) * this.s) * q, R = r * this.s * q; n.drawImage(this.glow, px - R, py - R, R * 2, R * 2); };
      for (const p of this.people) if (p.c.id === o.me || !o.me) hole(p.x, p.y - 30, o.me ? 270 : 150); else if (p.c.cd > 6) hole(p.x, p.y - 30, 130);
      for (const b of w.balls) if (b.k >= 0) hole(b.x, b.y, 75 + b.r); for (const b of w.bombs) hole(b.x, b.y, 130); const h = w.pot && this.people.find(p => p.c.id === w.pot.id); if (h) hole(h.x, h.y - 80, 170);
      g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(this.shadow, 0, 0, this.el.width, this.el.height);
    }
    // Names and drops of health. Drawn straight on the screen, so they stay upright and the same size.
    labels(g, w, o) {
      const d = this.d, S = this.s, dark = w.law.includes('dark') && o.me; g.setTransform(d, 0, 0, d, 0, 0); g.textAlign = 'center'; g.lineJoin = 'round'; const at = (x, y) => [this.ox + x * S, this.oy + (this.flip ? NR.H - y : y) * S], size = max(13, 21 * S);
      const text = (s, x, y, fill, px = size) => { g.font = `700 ${px}px ${FONT}`; g.lineWidth = px * .28; g.strokeStyle = INK; g.strokeText(s, x, y); g.fillStyle = fill; g.fillText(s, x, y); };
      const mine = this.people.find(p => p.c.id === o.me);
      for (const p of this.people) {
        const c = p.c, me = c.id === o.me; if (!me && (c.hid || dark && mine && hypot(mine.x - p.x, mine.y - p.y) > 230)) continue;
        const [x, y] = at(p.x, p.y - (c.out ? 44 : NR.tall(c) + 24)); if (c.out && w.t - c.out < 40) continue; const up = this.flip ? 1 : -1, y0 = this.flip ? y + size : y;
        if (o.names) text(o.names[c.id] || '', x, y0 + up * (c.out || NR.free(w) ? 0 : size * (this.flip ? 1 : .5)), LOOKS[c.k].colour === '#1c7dff' ? '#8cc0ff' : c.k === 5 ? '#cfa8ff' : c.k === 6 ? '#ff8f95' : LOOKS[c.k].colour);
        if (!c.out && !NR.free(w)) { const n = max(NR.HP, c.hp), q = max(3.4, 6.4 * S), gap = q * 1.45; for (let i = 0; i < n; i++) { oval(g, x + (i - (n - 1) / 2) * gap * 1.25, y0 + 1, q * .62, q * .8); g.lineWidth = 2; g.strokeStyle = INK; g.stroke(); g.fillStyle = i < c.hp ? '#fff' : '#1c2350'; g.fill(); } }
        if (me && w.ph === 'ready') { const b = y0 + up * (size * 1.6 + abs(sin(this.t * 5)) * 10); g.beginPath(); g.moveTo(x - 14, b + up * 16); g.lineTo(x + 14, b + up * 16); g.lineTo(x, b); g.closePath(); g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); g.fillStyle = '#ffd21f'; g.fill(); }
        if (w.pot?.id === c.id) text(String(max(0, Math.ceil((w.pot.at - w.t) / 60))), x + 26 * S + 10, y0 + up * 34 * S, '#fff', size * 1.4);
      }
      this.words = this.words.filter(q => { q.l -= .012; if (q.l <= 0) return false; const [x, y] = at(q.x, q.y); g.globalAlpha = min(1, q.l * 3); text(q.text, x, y - (1 - q.l) * 46, q.colour, max(18, 30 * S)); g.globalAlpha = 1; return true; });
    }
  };
  const ceilHalf = n => Math.ceil(n / 2);
  const star = (g, r) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * PI / 5 - PI / 2, q = i % 2 ? r * .45 : r; g.lineTo(cos(a) * q, sin(a) * q); } g.closePath(); };
  Object.assign(NR, { LOOKS, face });
}
