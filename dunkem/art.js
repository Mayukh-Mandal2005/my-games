// Everything you see is drawn here in code: the cars, the vegetables driving them, the biscuit, the cup.
var DK = globalThis.DK || (globalThis.DK = {});
{
  const INK = '#43101c', { PI, cos, sin, max, min, hypot, abs, random, floor, round } = Math, TAU = PI * 2;
  // name, car colour, its shade, its light side
  const DRIVERS = [
    ['Chilli', '#e3262b', '#9d1220', '#ff6b5e'], ['Lemon', '#ffffff', '#b9c3cc', '#ffffff'], ['Brinjal', '#7a35d1', '#4c1a8f', '#a870f0'], ['Onion', '#ff5ca8', '#b92b70', '#ff9bcb'],
    ['Pea', '#17993f', '#0a6328', '#55cc74'], ['Egg', '#1c78f0', '#0c489e', '#6cb0ff'], ['Carrot', '#ff7a00', '#b84e00', '#ffad5c'], ['Mushroom', '#3a4152', '#1d212c', '#6e7890'],
  ];
  const canvas = (w, h = w) => Object.assign(document.createElement('canvas'), { width: Math.ceil(w), height: Math.ceil(h) });
  const oval = (g, x, y, rx, ry = rx, a = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); };
  const box = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  const both = (g, fill, w = 2.4) => { g.fillStyle = fill; g.fill(); g.lineWidth = w; g.strokeStyle = INK; g.stroke(); };

  // A vegetable with a face, about 36 wide, standing on (0, 0). `look` is where the eyes point, `mood` 0 calm, 1 shocked.
  function driver(g, k, look = 0, mood = 0) {
    g.lineJoin = g.lineCap = 'round';
    const shape = [
      () => { g.beginPath(); g.moveTo(-13, -4); g.bezierCurveTo(-18, -26, -12, -34, 0, -34); g.bezierCurveTo(13, -34, 18, -24, 13, -4); g.quadraticCurveTo(0, 3, -13, -4); both(g, '#ee2b2b'); g.beginPath(); g.moveTo(-11, -31); g.quadraticCurveTo(0, -25, 11, -31); g.quadraticCurveTo(4, -39, 9, -47); g.quadraticCurveTo(-3, -44, -3, -37); g.closePath(); both(g, '#2f9e3f'); },
      () => { g.beginPath(); g.moveTo(-17, -16); g.bezierCurveTo(-17, -29, -9, -32, -4, -34); g.quadraticCurveTo(0, -40, 4, -34); g.bezierCurveTo(9, -32, 17, -29, 17, -16); g.bezierCurveTo(17, -3, 8, 0, 0, 0); g.bezierCurveTo(-8, 0, -17, -3, -17, -16); both(g, '#ffe11f'); g.beginPath(); g.ellipse(9, -38, 8, 4, -.5, 0, TAU); both(g, '#43b047', 2); },
      () => { g.beginPath(); g.moveTo(-15, -12); g.bezierCurveTo(-16, -26, -9, -34, 0, -34); g.bezierCurveTo(9, -34, 16, -26, 15, -12); g.bezierCurveTo(14, 2, -14, 2, -15, -12); both(g, '#8c46dc'); g.beginPath(); g.moveTo(-13, -30); g.lineTo(-5, -28); g.lineTo(0, -23); g.lineTo(5, -28); g.lineTo(13, -30); g.quadraticCurveTo(6, -37, 2, -37); g.lineTo(3, -45); g.lineTo(-3, -44); g.lineTo(-2, -37); g.quadraticCurveTo(-7, -37, -13, -30); both(g, '#3fae49'); },
      () => { g.beginPath(); g.moveTo(0, -45); g.quadraticCurveTo(-1, -35, -9, -32); g.bezierCurveTo(-25, -24, -19, 0, 0, 0); g.bezierCurveTo(19, 0, 25, -24, 9, -32); g.quadraticCurveTo(3, -36, 4, -46); g.closePath(); both(g, '#f77ab5'); g.beginPath(); g.moveTo(-12, -26); g.quadraticCurveTo(-18, -14, -11, -5); g.moveTo(12, -26); g.quadraticCurveTo(18, -14, 11, -5); g.lineWidth = 1.6; g.strokeStyle = '#c2407f'; g.stroke(); },
      () => { oval(g, 0, -17, 17); both(g, '#6fd36a'); g.beginPath(); g.moveTo(0, -33); g.quadraticCurveTo(-2, -42, 6, -44); g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); g.lineWidth = 2.6; g.strokeStyle = '#3fae49'; g.stroke(); },
      () => { g.beginPath(); g.moveTo(-16, -14); g.bezierCurveTo(-16, -30, -8, -40, 0, -40); g.bezierCurveTo(8, -40, 16, -30, 16, -14); g.bezierCurveTo(16, 4, -16, 4, -16, -14); both(g, '#fff6e6'); oval(g, 5, -32, 5, 3, .6); g.fillStyle = '#fff'; g.fill(); },
      () => { for (const [x, a] of [[-6, -.5], [6, .5], [0, 0]]) { oval(g, x, -40, 4, 9, a); both(g, '#43b047', 2); } g.beginPath(); g.moveTo(-15, -28); g.quadraticCurveTo(0, -38, 15, -28); g.quadraticCurveTo(15, -10, 6, -1); g.quadraticCurveTo(0, 2, -6, -1); g.quadraticCurveTo(-15, -10, -15, -28); both(g, '#ff9130'); },
      () => { box(g, -10, -19, 20, 20, 8); both(g, '#fff0dc'); g.beginPath(); g.moveTo(-22, -18); g.bezierCurveTo(-22, -44, 22, -44, 22, -18); g.quadraticCurveTo(0, -11, -22, -18); both(g, '#e8433e'); g.fillStyle = '#fff'; for (const [x, y, r] of [[-11, -26, 4], [2, -32, 4.6], [13, -25, 3.4]]) { oval(g, x, y, r, r * .85); g.fill(); } },
    ][k];
    shape();
    const y = [-19, -18, -15, -17, -20, -18, -19, -11][k], ex = k === 7 ? 4.6 : 6, er = (k === 7 ? 4 : 5) + mood * 1.2, dx = cos(look) * 2, dy = sin(look) * 1.8;
    for (const s of [-1, 1]) { oval(g, s * ex, y, er); both(g, '#fff', 1.7); oval(g, s * ex + dx, y + dy, mood ? 1.6 : 2.5); g.fillStyle = INK; g.fill(); }
    if (k !== 7) { g.lineWidth = 2; g.strokeStyle = INK; if (mood) { oval(g, 0, y + 10, 2.6, 3.4); g.fillStyle = INK; g.fill(); } else { g.beginPath(); g.arc(dx * .6, y + 6.5, 4, .25, PI - .25); g.stroke(); } }
  }
  const faces = {};
  // A driver's portrait for buttons and score lists.
  const face = (k, size = 44) => { const c = canvas(104); c.className = 'face'; c.style.width = c.style.height = size + 'px'; faces[k] ||= (() => { const f = canvas(104), g = f.getContext('2d'); oval(g, 52, 52, 49); g.fillStyle = DRIVERS[k][1]; g.fill(); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(); g.translate(52, 90); g.scale(1.72, 1.72); driver(g, k, .5); return f; })(); c.getContext('2d').drawImage(faces[k], 0, 0); return c; };

  // ---- cars: a stack of flat slices, each drawn a little higher than the last. It looks solid from every angle. ----
  const SL = 88, SR = 2, slices = {};
  function carSlices(k) {
    if (slices[k]) return slices[k];
    const [, col, dark, light] = DRIVERS[k];
    const cut = fn => { const c = canvas(SL * SR), g = c.getContext('2d'); g.scale(SR, SR); g.translate(SL / 2, SL / 2); fn(g); return c; };
    const shell = (g, grow, r = 22) => box(g, -31 - grow, -26 - grow, 62 + 2 * grow, 52 + 2 * grow, [r - 4, r + 5, r + 5, r - 4]);
    const rubber = c => cut(g => { shell(g, 4, 25); g.fillStyle = c; g.fill(); }), body = (c, i) => cut(g => { shell(g, -i, 21); g.fillStyle = c; g.fill(); });
    const top = cut(g => {
      shell(g, -4, 19); g.fillStyle = col; g.fill(); g.lineWidth = 2; g.strokeStyle = light; g.stroke();
      g.fillStyle = k === 1 ? '#ff5a4d' : '#fff'; box(g, 9, -5, 17, 10, 3); g.fill();                       // a stripe on the nose
      for (const s of [-1, 1]) { oval(g, 21, s * 14, 4.6); both(g, '#fff3a8', 1.8); }                     // headlamps
      box(g, -21, -16, 27, 32, 11); g.fillStyle = dark; g.fill(); box(g, -19, -13, 22, 26, 9); g.fillStyle = INK; g.fill();
    });
    const seat = cut(g => { box(g, -26, -15, 8, 30, 4); g.fillStyle = dark; g.fill(); }), seatTop = cut(g => { box(g, -26, -15, 8, 30, 4); g.fillStyle = light; g.fill(); });
    const black = rubber(INK), grey = rubber('#6d4450'), lo = body(dark, 0), mid = body(col, 1);
    return slices[k] = { base: [[black, 3], [black, 5.5], [grey, 8], [black, 10.5], [lo, 13], [lo, 15], [mid, 17], [mid, 19], [mid, 21], [top, 23]], seat: [[seat, 25], [seat, 27.5], [seat, 30], [seat, 32.5], [seatTop, 35]] };
  }

  const ICONS = {
    big: ['#ff5a4d', g => { g.beginPath(); g.moveTo(0, -11); g.lineTo(10, 1); g.lineTo(4, 1); g.lineTo(4, 10); g.lineTo(-4, 10); g.lineTo(-4, 1); g.lineTo(-10, 1); g.closePath(); }],
    blast: ['#ff7a00', g => { g.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? 5 : 12, a = i / 16 * TAU; g.lineTo(cos(a) * r, sin(a) * r); } g.closePath(); }],
    butter: ['#1c78f0', g => { box(g, -11, -6, 22, 13, 3); }, '#ffe45e'],
    turbo: ['#7a35d1', g => { g.beginPath(); for (const [x, y] of [[3, -12], [-8, 2], [-1, 2], [-3, 12], [8, -3], [1, -3]]) g.lineTo(x, y); g.closePath(); }, '#ffe45e'],
    ring: ['#17993f', g => { g.beginPath(); g.arc(0, 0, 11, 0, TAU); g.arc(0, 0, 4, 0, TAU, true); }, '#ff9bcb'],
  };

  // ================================================================
  DK.View = class {
    constructor(el) {
      this.el = el; this.g = el.getContext('2d', { alpha: false }); this.q = .88; this.s = 0; this.cx = 0; this.cy = 0; this.t = 0; this.bits = []; this.words = []; this.shake = 0; this.trail = []; this.eaten = new Set(); this.sharp = 1.75; this.slow = 0;
      this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; this.key = ''; this.resize();
    }
    resize() {
      const d = this.d = min(devicePixelRatio || 1, this.sharp), w = this.vw = innerWidth, h = this.vh = innerHeight; this.el.width = round(w * d); this.el.height = round(h * d); this.key = '';
      const c = canvas(120), g = c.getContext('2d'); g.fillStyle = '#17b3a8'; g.fillRect(0, 0, 120, 120); g.fillStyle = '#ffffff2e'; g.fillRect(0, 0, 60, 120); g.fillRect(0, 0, 120, 60); g.strokeStyle = '#ffffff30'; g.lineWidth = 2; for (const p of [8, 52]) { g.strokeRect(p, -9, 0, 140); g.strokeRect(-9, p, 140, 0); }
      this.cloth = this.g.createPattern(c, 'repeat'); this.cup = null;
    }
    // Drop to a softer picture if this device cannot keep up.
    pace(ms) { this.slow = ms > 24 ? this.slow + 1 : max(0, this.slow - .5); if (this.slow > 45 && this.sharp > .8) { this.sharp = this.sharp > 1.3 ? 1.25 : this.sharp > 1 ? 1 : .75; this.slow = 0; this.resize(); } }

    makeCup(R0) { // drawn once per arena size
      const C = R0 + 150, ext = C + 190, p = min(1500, ext * 2 * max(this.s, .4) * this.d * 1.1) / (ext * 2), c = canvas(ext * 2 * p), g = c.getContext('2d'); g.scale(p, p); g.translate(ext, ext);
      oval(g, 34, 52, C + 46); g.fillStyle = '#0b6f6b66'; g.fill();
      g.save(); g.rotate(-.55); g.lineWidth = 74; g.strokeStyle = '#c9d6df'; box(g, C - 30, -112, 170, 224, 96); g.stroke(); g.lineWidth = 58; g.strokeStyle = '#fff'; g.stroke(); g.restore();
      oval(g, 0, 0, C + 40); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 11; oval(g, 0, 0, C + 26); g.strokeStyle = '#2647c8'; g.stroke(); oval(g, 0, 0, C + 6); g.lineWidth = 12; g.strokeStyle = '#cfdae3'; g.stroke();
      const t = g.createRadialGradient(0, -C * .1, R0 * .5, 0, 0, C); t.addColorStop(0, '#dba066'); t.addColorStop(.86, '#c9854a'); t.addColorStop(1, '#8f5024'); oval(g, 0, 0, C); g.fillStyle = t; g.fill(); g.save(); g.clip();
      g.lineCap = 'round'; g.strokeStyle = '#edc08d66'; for (let i = 0; i < 9; i++) { g.lineWidth = 6 + i % 4 * 5; g.beginPath(); const a = i * 2.4; g.arc(0, 0, C * (.72 + i % 3 * .1), a, a + .5 + i % 4 * .22); g.stroke(); }
      g.fillStyle = '#f3d2a88a'; for (let i = 0; i < 34; i++) { const a = i * 2.399, r = C - 12 - (i * 37 % 26); oval(g, cos(a) * r, sin(a) * r, 3 + i % 5 * 2); g.fill(); } g.restore();
      return this.cup = { c, ext, R0, s: this.s };
    }
    texture(R0) { // the top of the biscuit
      const p = 1.4, c = canvas(R0 * 2 * p + 40), g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2); g.scale(p, p);
      const t = g.createRadialGradient(-R0 * .2, -R0 * .3, 0, 0, 0, R0); t.addColorStop(0, '#ffdc8c'); t.addColorStop(.7, '#f6c264'); t.addColorStop(1, '#e09a3e'); g.fillStyle = t; g.fillRect(-R0 - 20, -R0 - 20, 2 * R0 + 40, 2 * R0 + 40);
      const dent = (x, y, r) => { oval(g, x, y + 1.5, r); g.fillStyle = '#ffe7a8'; g.fill(); oval(g, x, y, r * .86); g.fillStyle = '#b8722c'; g.fill(); };
      for (const [r, w] of [[.9, 5], [.5, 5]]) { oval(g, 0, 2.5, R0 * r); g.lineWidth = w; g.strokeStyle = '#ffeab0'; g.stroke(); oval(g, 0, 0, R0 * r); g.strokeStyle = '#d18f3c'; g.stroke(); }
      for (let i = 0; i < 40; i++) dent(cos(i / 40 * TAU) * R0 * .82, sin(i / 40 * TAU) * R0 * .82, 4.5);
      for (const [n, r] of [[14, .4], [8, .26], [4, .12]]) for (let i = 0; i < n; i++) dent(cos((i + .5) / n * TAU) * R0 * r, sin((i + .5) / n * TAU) * R0 * r, 5.5);
      g.font = `${R0 * .2}px Chango, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const word = 'DUNKEM★DUNKEM★';
      [...word].forEach((ch, i) => { g.save(); g.rotate(i / word.length * TAU - .97); g.translate(0, -R0 * .66); g.fillStyle = '#ffeab0'; g.fillText(ch, 0, 3); g.fillStyle = '#cf8c39'; g.fillText(ch, 0, 0); g.restore(); });
      this.tex = { c, R0, p }; return this.tex;
    }
    rim(g, R, n = 240) { g.beginPath(); for (let i = 0; i <= n; i++) { const a = i / n * TAU, r = R + 7 * abs(sin(a * 22)); g.lineTo(cos(a) * r, sin(a) * r); } }
    // The biscuit as it is now, with its bites and its thickness. Rebuilt only when it changes.
    biscuit(w) {
      const gone = w.bites.filter(b => w.t >= b.t), key = [w.R0, round(w.R / 2.5), gone.length, round(this.s * 12), this.q, this.d, DK.fontReady].join(); if (key === this.key) return this.bis; this.key = key;
      const tex = this.tex?.R0 === w.R0 && this.tex.f === DK.fontReady ? this.tex : Object.assign(this.texture(w.R0), { f: DK.fontReady }), ext = w.R + 16, p = min(1000 / ext / 2, this.s * this.d), S = Math.ceil(ext * 2 * p); if (S < 8) return this.bis = null;
      const a = this.ca ||= canvas(8), b = this.cb ||= canvas(8), c = this.cc ||= canvas(8); a.width = a.height = b.width = b.height = S; c.width = S; c.height = Math.ceil(S * this.q + 40 * p);
      const g = a.getContext('2d'); g.translate(S / 2, S / 2); g.scale(p, p); this.rim(g, w.R); g.save(); g.clip(); g.drawImage(tex.c, -tex.c.width / 2 / tex.p, -tex.c.height / 2 / tex.p, tex.c.width / tex.p, tex.c.height / tex.p); g.restore();
      const chew = b => { g.beginPath(); for (let i = 0; i <= 90; i++) { const t = i / 90 * TAU, r = b.r + 4 - 9 * abs(sin(t * 8)); g.lineTo(b.x + cos(t) * r, b.y + sin(t) * r); } };
      g.globalCompositeOperation = 'destination-out'; for (const b of gone) { chew(b); g.fill(); }
      g.globalCompositeOperation = 'source-atop'; g.lineJoin = 'round'; for (const [lw, col] of [[34, '#a65d1f2e'], [18, '#a65d1f40'], [5, '#fff0bd']]) { g.lineWidth = lw; g.strokeStyle = col; this.rim(g, w.R); g.stroke(); for (const b of gone) { chew(b); g.stroke(); } }
      const h = b.getContext('2d'); h.fillStyle = '#a9632a'; h.fillRect(0, 0, S, S); h.globalCompositeOperation = 'destination-in'; h.drawImage(a, 0, 0); h.globalCompositeOperation = 'source-over';
      const o = c.getContext('2d'), H = S * this.q; o.globalAlpha = .28; o.drawImage(b, 0, 38 * p, S, H); o.globalAlpha = 1; for (let z = 22; z > 0; z -= max(1.5, 1 / p)) o.drawImage(b, 0, z * p, S, H); o.drawImage(a, 0, 0, S, H);
      return this.bis = { c, ext, p };
    }

    // Where on the screen a spot in the world is, z above the biscuit; and back again.
    at(x, y, z = 0) { return [this.ox + x * this.s, this.oy + y * this.s * this.q - z * this.s]; }
    spot(px, py) { return [(px - this.ox) / this.s, (py - this.oy) / this.s / this.q]; }

    // ---- small effects ----
    burst(x, y, n, cols, speed, size = 6, z = 12) { for (let i = 0; i < n && this.bits.length < 140; i++) { const a = random() * TAU, v = speed * (.3 + random()); this.bits.push({ x, y, z, vx: cos(a) * v, vy: sin(a) * v, vz: 120 + random() * 260, r: size * (.5 + random()), c: cols[floor(random() * cols.length)], l: 1 }); } }
    word(x, y, t, big = 1, col = '#fff') { this.words.push({ x, y, t, l: 1, big, col, a: (random() - .5) * .3 }); if (this.words.length > 7) this.words.shift(); }
    hit(x, y, p, sugar) { this.burst(x, y, min(14, 3 + p / 60), sugar ? ['#fff', '#e8eef2'] : ['#e09a3e', '#ffdc8c', '#fff'], 90 + p * .25, 5, 16); if (p > 330) this.word(x, y, ['Bonk!', 'Thud!', 'Doof!', 'Clonk!', 'Whump!'][floor(random() * 5)], min(1.4, p / 550), '#ffe45e'); if (p > 300 && !this.calm) this.shake = min(9, this.shake + p / 110); }
    splash(x, y) { this.burst(x, y, 26, ['#c9854a', '#e8b67e', '#a8642f'], 210, 11, 0); this.word(x, y, 'Dunked!', 1.15, '#fff'); this.rings.push({ x, y, l: 1 }); if (!this.calm) this.shake = 7; }
    rings = [];

    // ---- one frame ----
    draw(w, a, err, o, dt) {
      const g = this.g, d = this.d; this.t += dt;
      const hole = o.hole, tall = hole.h > hole.w * 1.05, view = max(255, w.R + (tall ? 88 : 108)); this.q = tall ? 1 : .88; // an upright screen looks straight down, which fills more of it
      const want = min(hole.w / 2 / view, hole.h / 2 / view / this.q / 1.04), k = this.s ? 1 - Math.exp(-dt * 5) : 1;
      this.s += (want - this.s) * k; this.cx += (hole.x + hole.w / 2 - this.cx) * k; this.cy += (hole.y + hole.h / 2 + 8 * want - this.cy) * k; if (abs(want - this.s) < .0005) this.s = want;
      this.shake *= Math.exp(-dt * 9); const tilt = w.tw === 'tilt' && !DK.free(w) && w.ph !== 'ready' ? DK.tiltAt(w) : [0, 0]; this.lean = this.lean || [0, 0]; this.lean = this.lean.map((v, i) => v + (tilt[i] - v) * min(1, dt * 6));
      this.ox = this.cx + (random() - .5) * this.shake + this.lean[0] * 26 * this.s; this.oy = this.cy + (random() - .5) * this.shake + this.lean[1] * 26 * this.s;
      const s = this.s, q = this.q, flat = (x, y, z = 0, f = 1) => { const [X, Y] = this.at(x, y, z); g.setTransform(d * s * f, 0, 0, d * s * f * q, X * d, Y * d); }, up = (x, y, z = 0, f = 1) => { const [X, Y] = this.at(x, y, z); g.setTransform(d * s * f, 0, 0, d * s * f, X * d, Y * d); };

      // table, cup, tea
      g.setTransform(d * s, 0, 0, d * s * q, this.ox * d, this.oy * d); const L = this.ox / s + 20, T = this.oy / s / q + 20; g.fillStyle = this.cloth; g.fillRect(-L, -T, this.vw / s + 40, this.vh / s / q + 40);
      const cup = this.cup && this.cup.R0 === w.R0 && abs(this.cup.s - s) < s * .9 ? this.cup : this.makeCup(w.R0); g.drawImage(cup.c, -cup.ext, -cup.ext, cup.ext * 2, cup.ext * 2);
      g.lineCap = 'round'; g.strokeStyle = '#f3d2a870'; g.lineWidth = 4; for (let i = 0; i < 3; i++) { const f = (this.t * .16 + i / 3) % 1; g.globalAlpha = (1 - f) * min(1, f * 5); this.rim(g, w.R + 14 + f * 76, 90); g.stroke(); } g.globalAlpha = 1;

      const bis = this.biscuit(w); if (bis) { const [X, Y] = this.at(0, 0); g.setTransform(d * s, 0, 0, d * s, X * d, Y * d); g.drawImage(bis.c, -bis.ext, -bis.ext * q, bis.c.width / bis.p, bis.c.height / bis.p); }
      for (const b of w.bites) {
        const left = b.t - w.t, id = b.x + ',' + b.y + ',' + b.t;
        if (left > 0) { flat(b.x, b.y); const pulse = .5 + .5 * sin(this.t * 16); oval(g, 0, 0, b.r); g.fillStyle = `rgba(227,38,43,${.16 + pulse * .2})`; g.fill(); g.setLineDash([b.r * .22, b.r * .14]); g.lineDashOffset = this.t * 40; g.lineWidth = 6; g.strokeStyle = '#fff'; g.stroke(); g.setLineDash([]); }
        else if (left > -40 && !this.eaten.has(id)) { this.eaten.add(id); for (let i = 0; i < 6; i++) this.burst(b.x + (random() - .5) * b.r, b.y + (random() - .5) * b.r, 5, ['#e09a3e', '#ffdc8c', '#a9632a'], 160, 13); this.word(b.x * .8, b.y * .8, 'Crunch!', 1.2, '#fff'); if (!this.calm) this.shake = 8; o.sound?.('crunch'); }
      }
      if (this.eaten.size > 60) this.eaten.clear();
      for (const p of w.pud) { flat(p.x, p.y); g.globalAlpha = min(1, (p.till - w.t) / 60); oval(g, 0, 3, p.r + 2, p.r * .93, p.x); g.fillStyle = '#e3a800'; g.fill(); oval(g, 0, 0, p.r, p.r * .9, p.x); g.fillStyle = '#ffe45e'; g.fill(); oval(g, -p.r * .3, -p.r * .3, p.r * .3, p.r * .16, -.5); g.fillStyle = '#fffbd0'; g.fill(); g.globalAlpha = 1; }
      this.rings = this.rings.filter(r => (r.l -= dt * 1.3) > 0); for (const r of this.rings) { flat(r.x, r.y); g.globalAlpha = r.l; g.lineWidth = 9 * r.l; g.strokeStyle = '#ffe9cc'; oval(g, 0, 0, 30 + (1 - r.l) * 110); g.stroke(); g.globalAlpha = 1; }

      // where everyone is this instant
      const cars = w.cars.map(c => { const e = err?.get(c.id) || [0, 0, 0], px = c.px ?? c.x, py = c.py ?? c.y; return { c, x: px + (c.x - px) * a + e[0], y: py + (c.y - py) * a + e[1], a: c.a - DK.turnTo(c.pa ?? c.a, c.a) * (1 - a) + e[2] }; });
      this.cars = cars; const blob = (x, y, r, al) => { flat(x, y); oval(g, 5, 8, r); g.fillStyle = `rgba(67,16,28,${al})`; g.fill(); };
      for (const v of cars) {
        const { c } = v; if (c.out) continue; const grow = v.f = this.grow(c, dt), jump = c.jm ? sin(c.jm / 34 * PI) : 0; blob(v.x, v.y, 34 * grow * (1 - jump * .3), .26);
        const ring = o.rings?.[c.id]; if (ring) { // your car wears a ring that fills as the ram recharges
          flat(v.x, v.y); const r = 34 * grow + 13, full = c.cd ? 1 - c.cd / 130 : 1; g.lineWidth = 12; g.strokeStyle = INK; oval(g, 0, 0, r); g.stroke(); g.lineWidth = 7; g.beginPath(); g.arc(0, 0, r, -PI / 2, -PI / 2 + TAU * full); g.strokeStyle = full === 1 ? ring[0] : '#ff9bcb'; g.stroke();
          g.rotate(v.a); g.beginPath(); g.moveTo(r + 20, 0); g.lineTo(r + 6, -9); g.lineTo(r + 6, 9); g.closePath(); both(g, ring[0], 3);
        }
        if ((c.rt || c.tb) && !this.calm) this.trail.push({ x: v.x - cos(v.a) * 20, y: v.y - sin(v.a) * 20, a: v.a, l: 1, c: DRIVERS[c.k][3], f: grow });
      }
      this.trail = this.trail.filter(t => (t.l -= dt * 4) > 0).slice(-40); for (const t of this.trail) { flat(t.x, t.y); g.rotate(t.a); g.globalAlpha = t.l * .35; box(g, -26 * t.f, -20 * t.f, 34 * t.f, 40 * t.f, 12); g.fillStyle = t.c; g.fill(); } g.globalAlpha = 1;

      // standing things, from the back of the cup to the front
      const list = cars.map(v => [v.y, () => v.c.out ? this.floater(w, v, up, flat) : this.car(v, w, o, d, s, q, up, flat)]);
      for (const it of w.items) list.push([it.y, () => { const z = 20 + sin(this.t * 4 + it.x) * 5, [col, path, ink] = ICONS[it.k]; blob(it.x - 4, it.y - 4, 19, .28); up(it.x, it.y, z, 1.25); oval(g, 0, 3, 19); g.fillStyle = INK; g.fill(); oval(g, 0, 0, 19); both(g, col, 2.6); path(g); g.fillStyle = ink || '#fff'; g.fill(); g.lineWidth = 1.4; g.strokeStyle = INK; g.stroke(); }]);
      for (const c of w.cubes) list.push([c.y, () => { blob(c.x, c.y, 11, .3); up(c.x, c.y, 26); g.rotate(this.t * 9); box(g, -11, -11, 22, 22, 4); both(g, '#fff'); box(g, -7, -7, 9, 9, 2); g.fillStyle = '#dfe8ee'; g.fill(); }]);
      list.sort((p, q) => p[0] - q[0]); for (const [, f] of list) f();
      if (w.tw === 'spoon' && !DK.free(w)) this.spoon(w, a, flat, g);

      this.bits = this.bits.filter(b => (b.l -= dt * 1.5) > 0); for (const b of this.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vz -= 760 * dt; if (b.z < 0) { b.z = 0; b.vx *= .8; b.vy *= .8; } const [X, Y] = this.at(b.x, b.y, b.z), r = b.r * s * min(1, b.l * 2); g.setTransform(d, 0, 0, d, X * d, Y * d); g.fillStyle = b.c; g.fillRect(-r, -r, r * 2, r * 2); }

      // whoever is ahead wears a crown: dunking them counts double
      const king = o.crown && cars.find(v => v.c.id === o.crown && !v.c.out); if (king) { up(king.x - cos(king.a) * 7, king.y - sin(king.a) * 7, 64 * (king.f || 1) + sin(this.t * 5) * 3, 1.15); g.lineJoin = 'round'; g.beginPath(); for (const [x, y] of [[-15, 0], [-18, -18], [-8, -10], [0, -22], [8, -10], [18, -18], [15, 0]]) g.lineTo(x, y); g.closePath(); both(g, '#ffd21f', 3); for (const x of [-7, 0, 7]) { oval(g, x, -5, 2); g.fillStyle = '#e3262b'; g.fill(); } }

      // names, then comic words
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      if (o.names) for (const v of cars) { const n = o.names[v.c.id]; if (!n) continue; const [X, Y] = this.at(v.x, v.y); g.setTransform(d, 0, 0, d, X * d, (Y + (v.c.out ? 26 : 32 * (v.f || 1)) * s + 10) * d); g.font = '700 14px "Baloo 2", sans-serif'; g.lineWidth = 4; g.strokeStyle = INK; g.strokeText(n, 0, 0); g.fillStyle = o.rings?.[v.c.id]?.[1] || '#fff'; g.fillText(n, 0, 0); }
      this.words = this.words.filter(m => (m.l -= dt * 1.15) > 0); for (const m of this.words) { const f = 1 - m.l, pop = f < .12 ? f / .12 * 1.25 : 1, px = max(17, 30 * s) * m.big * pop, [X, Y] = this.at(m.x, m.y, 60 + f * 50); g.setTransform(d, 0, 0, d, X * d, Y * d); g.rotate(m.a); g.globalAlpha = min(1, m.l * 3); g.font = `${px}px Chango, sans-serif`; g.lineWidth = px * .28; g.strokeStyle = INK; g.strokeText(m.t, 0, 0); g.fillStyle = m.col; g.fillText(m.t, 0, 0); g.globalAlpha = 1; }
    }
    grow(c, dt) { const m = this.sizes ||= new Map(), was = m.get(c.id) || 1, f = was + ((c.big ? 1.58 : 1) - was) * min(1, dt * 9); m.set(c.id, f); return f; }
    car(v, w, o, d, s, q, up, flat) {
      const g = this.g, { c } = v, f = v.f, sl = carSlices(c.k), C = cos(v.a), S = sin(v.a), jump = c.jm ? sin(c.jm / 34 * PI) * 90 : 0, bob = c.hit ? sin(this.t * 60) * 2 : 0;
      const put = ([img, z]) => { const [X, Y] = this.at(v.x, v.y, z * f + jump + bob), k = d * s * f; g.setTransform(k * C, k * S * q, -k * S, k * C * q, X * d, Y * d); g.drawImage(img, -SL / 2, -SL / 2, SL, SL); };
      if (c.fl) { flat(v.x, v.y, 6 + jump, f); g.lineWidth = 13; g.strokeStyle = INK; oval(g, 0, 0, 39); g.stroke(); g.lineWidth = 9; g.strokeStyle = '#ff9bcb'; g.stroke(); }
      sl.base.forEach(put);
      const pole = () => { // the old fairground pole, with a pennant
        const X = v.x - C * 25 * f, Y = v.y - S * 25 * f, sway = sin(this.t * 7 + c.id) * 3 - c.vx * .012; up(X, Y, jump, f); g.lineWidth = 3.4; g.strokeStyle = INK; g.beginPath(); g.moveTo(0, -24); g.lineTo(sway * .4, -82); g.stroke(); g.beginPath(); g.moveTo(sway * .4, -82); g.lineTo(sway * .4 + 22, -75 + sway); g.lineTo(sway * .4, -66); g.closePath(); both(g, DRIVERS[c.k][1], 2);
      }, seat = () => sl.seat.forEach(put), who = () => { up(v.x - C * 7 * f, v.y - S * 7 * f, 21 * f + jump + bob, f * .98); g.rotate(DK.clamp(-c.vx * .0004, -.25, .25)); driver(g, c.k, v.a, c.hit > 4 || jump ? 1 : 0); };
      if (S > 0) { pole(); seat(); who(); } else { who(); seat(); pole(); }
      if (c.tb && !this.calm && random() < .4) this.burst(v.x - C * 34, v.y - S * 34, 1, ['#ffe45e', '#ff7a00'], 60, 6);
    }
    floater(w, v, up, flat) {
      const g = this.g, { c } = v, gone = w.t - c.out;
      if (gone < 26) { const f = 1 - gone / 34; flat(v.x, v.y, -gone * .8, f); g.rotate(v.a + gone * .06); g.drawImage(carSlices(c.k).base[9][0], -SL / 2, -SL / 2, SL, SL); return; }
      const f = min(1, (gone - 26) / 14), bob = sin(this.t * 3 + c.id) * 2.5; flat(v.x, v.y, -4 + bob, f); g.lineWidth = 19; g.strokeStyle = INK; oval(g, 0, 0, 23); g.stroke(); g.lineWidth = 14; g.strokeStyle = DRIVERS[c.k][1]; g.stroke(); g.lineWidth = 9; g.strokeStyle = '#ff9bcb'; oval(g, 0, -2, 23); g.stroke();
      g.fillStyle = '#fff'; for (let i = 0; i < 7; i++) { const a = i * .9; g.fillRect(cos(a) * 23 - 2, sin(a) * 23 - 4, 4, 4); }
      up(v.x, v.y, 2 + bob, f * .9); driver(g, c.k, v.a, 0);
    }
    spoon(w, a, flat, g) {
      const an = DK.spoonAt(w), show = min(1, w.age / 160), far = w.R0 + 330, slide = (1 - show) * 420, body = c => { box(g, 150, -11, far, 22, 11); g.fillStyle = c; g.fill(); oval(g, 118, 0, 58, 35); g.fill(); };
      flat(0, 0); g.rotate(an); g.translate(slide + 6, 14); body('#43101c40');
      flat(0, 0, 18); g.rotate(an); g.translate(slide, 0); body(INK); g.save(); g.scale(1, .82); body('#b9c6d0'); g.restore(); box(g, 160, -7, far, 6, 3); g.fillStyle = '#eef4f8'; g.fill(); oval(g, 116, 0, 44, 22); g.fillStyle = '#8fa0ad'; g.fill(); oval(g, 108, -5, 28, 9); g.fillStyle = '#dbe5ec'; g.fill();
    }
  };
  Object.assign(DK, { DRIVERS, face });
}
