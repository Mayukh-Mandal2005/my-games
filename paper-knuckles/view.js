// Everything that gets drawn: paper fighters cut out of the players' sketches, and the places they fight in.
var PK = globalThis.PK || (globalThis.PK = {});
{
  const TAU = Math.PI * 2, W = PK.W, H = PK.H, R = PK.R, PAD = PK.PAD, INK = '#1d1b26';
  const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const dot = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  const line = (g, p) => {
    g.beginPath(); g.moveTo(p[0], p[1]); if (p.length < 4) g.lineTo(p[0] + .1, p[1]);
    for (let i = 2; i < p.length - 2; i += 2) g.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2);
    if (p.length >= 4) g.lineTo(p[p.length - 2], p[p.length - 1]); g.stroke();
  };
  // The lines that are still there. A line that lost beads is drawn through the ones left.
  const lines = (d, beads, on) => {
    if (!on) return d.s; const out = [];
    d.s.forEach((s, i) => {
      const mine = []; beads.forEach((b, j) => { if (b.s === i) mine.push(j); });
      if (mine.every(j => on[j])) return out.push(s); let run = null;
      for (const j of mine) if (on[j]) { if (!run) out.push({ c: s.c, p: run = [] }); run.push(beads[j].x, beads[j].y); } else run = null;
    });
    return out;
  };

  // Shapes with a closed outline get filled with the player's colour.
  const N = 120, M = 10, maskC = {};
  const inside = (list, tint) => {
    const c = maskC.c ||= sheet(N, N), g = maskC.g ||= c.getContext('2d', { willReadFrequently: true }), k = (N - 2 * M) / PAD;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, N, N); g.setTransform(k, 0, 0, k, M, M); g.lineCap = g.lineJoin = 'round'; g.lineWidth = 30; g.strokeStyle = '#000'; for (const s of list) line(g, s.p);
    const img = g.getImageData(0, 0, N, N), d = img.data, seen = new Uint8Array(N * N), stack = [0]; seen[0] = 1;
    while (stack.length) { const i = stack.pop(), x = i % N; for (const [j, ok] of [[i - 1, x > 0], [i + 1, x < N - 1], [i - N, i >= N], [i + N, i < N * (N - 1)]]) if (ok && !seen[j] && d[j * 4 + 3] < 110) { seen[j] = 1; stack.push(j); } }
    const rgb = [1, 3, 5].map(i => parseInt(tint.slice(i, i + 2), 16));
    for (let i = 0; i < N * N; i++) { const o = i * 4; d[o] = rgb[0]; d[o + 1] = rgb[1]; d[o + 2] = rgb[2]; d[o + 3] = seen[i] ? 0 : 255; }
    const out = sheet(N, N); out.getContext('2d').putImageData(img, 0, 0); return out;
  };
  // Paints a fighter without eyes, in pad units.
  PK.paint = (g, d, tint, { on = null, beads = null, cut = false, limb = null } = {}) => { // limb: which beads to leave out, because they are drawn separately
    const list = lines(d, beads, limb ? beads.map((b, j) => on[j] && !limb[j]) : on), whole = limb ? lines(d, beads, limb.map(v => !v)) : d.s; g.lineCap = g.lineJoin = 'round';
    const fill = list.length ? inside(on ? whole : list, tint) : null, k = (N - 2 * M) / PAD, body = c => g.drawImage(c, -M / k, -M / k, N / k, N / k);
    if (fill && on) { // every lost bead of ink takes a bite out of the paper next to it
      const f = fill.getContext('2d'); f.setTransform(k, 0, 0, k, M, M); f.globalCompositeOperation = 'destination-out'; let gone = 0, ink = 0; beads.forEach((b, j) => { if (b.c === 4 || limb?.[j]) return; ink++; if (!on[j]) { gone++; dot(f, b.x, b.y, 44, '#000'); } }); if (gone > ink * .7) f.fillRect(0, 0, PAD, PAD);
    }
    if (cut) { g.strokeStyle = '#fff'; g.lineWidth = 30 + 22; for (const s of list) line(g, s.p); }
    if (fill) body(fill);
    for (const s of list) { g.strokeStyle = PK.INKS[s.c].hex; g.lineWidth = 30; line(g, s.p); }
    for (const s of list) { // a little mark of what each ink does
      g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,.55)';
      if (s.c === 2) { g.setLineDash([1, 15]); g.lineWidth = 9; line(g, s.p); g.setLineDash([]); } else if (s.c === 1) { g.setLineDash([3, 19]); g.lineWidth = 15; g.lineCap = 'butt'; g.strokeStyle = 'rgba(120,0,20,.38)'; line(g, s.p); g.setLineDash([]); g.lineCap = 'round'; }
    }
  };
  PK.eye = (g, x, y, r, lx, ly, shut) => {
    dot(g, x, y, r, INK); if (shut) { g.strokeStyle = '#fff'; g.lineWidth = r * .2; g.beginPath(); g.moveTo(x - r * .5, y); g.lineTo(x + r * .5, y); g.stroke(); return; }
    dot(g, x, y, r * .84, '#fff'); const d = Math.hypot(lx, ly) || 1, m = Math.min(1, d) * r * .4; dot(g, x + lx / d * m, y + ly / d * m, r * .43, INK);
  };
  // A still picture of a fighter, cropped to fit. `on` = which beads survived the fight.
  PK.portrait = (d, tint, size, on = null) => {
    const c = sheet(size, size), g = c.getContext('2d'); let x0 = 600, x1 = 0, y0 = 600, y1 = 0;
    for (const b of PK.beads(d)) { x0 = Math.min(x0, b.x); x1 = Math.max(x1, b.x); y0 = Math.min(y0, b.y); y1 = Math.max(y1, b.y); }
    const rig = d.w && PK.rig(d), hand = d.w && PK.grip(rig, j => !on || on[j], rig.limbs.map(() => [0, 0]), { act: 0, p: 0 }, d.w); if (hand) { const [x, y, a] = hand, r = PK.WEAPONS[d.w].len; x1 = Math.max(x1, Math.min(760, x + Math.cos(a) * r)); y0 = Math.min(y0, Math.max(-150, y + Math.sin(a) * r)); }
    const s = Math.max(x1 - x0, y1 - y0, 160) + 70, k = size / s; g.setTransform(k, 0, 0, k, size / 2 - (x0 + x1) / 2 * k, size / 2 - (y0 + y1) / 2 * k);
    const beads = PK.beads(d), n = beads.length - 2; PK.paint(g, d, tint, { cut: true, on, beads: on && beads }); if (hand) { g.save(); g.translate(hand[0], hand[1]); g.rotate(hand[2]); PK.weapon(g, d.w); g.restore(); } for (const i of [0, 1]) if (!on || on[n + i]) PK.eye(g, d.e[i * 2], d.e[i * 2 + 1], PK.EYE, 1, .1); else cross(g, d.e[i * 2], d.e[i * 2 + 1]); return c;
  };
  PK.rays = (g, x, y, r, n, color, turn = 0) => { g.fillStyle = color; for (let i = 0; i < n; i++) { const a = turn + i / n * TAU; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.lineTo(x + Math.cos(a + Math.PI / n) * r, y + Math.sin(a + Math.PI / n) * r); g.fill(); } };

  // ---- the scenery, painted once per fight ----
  const box = (g, s, c, shade) => { g.fillStyle = 'rgba(20,10,40,.22)'; g.beginPath(); g.roundRect(s.x + 10, s.y + 14, s.w, s.h, 6); g.fill(); g.fillStyle = c; g.beginPath(); g.roundRect(s.x, s.y, s.w, s.h, 6); g.fill(); if (shade) { g.fillStyle = shade; g.fillRect(s.x, s.y + s.h * .7, s.w, s.h * .3); } };
  const pencil = (g, x, y, a, len, c) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.fillRect(0, -26, len, 52); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, 8, len, 18); g.fillStyle = '#ffe2b8'; g.beginPath(); g.moveTo(len, -26); g.lineTo(len + 74, 0); g.lineTo(len, 26); g.fill(); g.fillStyle = INK; g.beginPath(); g.moveTo(len + 50, -8.5); g.lineTo(len + 74, 0); g.lineTo(len + 50, 8.5); g.fill(); g.restore(); };
  const X0 = -400, Y0 = -900, BW = 2400, BH = 2200, BK = .8;
  const scenery = n => {
    const a = PK.ARENAS[n], c = sheet(BW * BK, BH * BK), g = c.getContext('2d'); g.scale(BK, BK); g.translate(-X0, -Y0);
    g.fillStyle = a.sky; g.fillRect(X0, Y0, BW, BH); PK.rays(g, W / 2, 640, 2000, 18, a.far, .1);
    // a pot of pencils and a pile of paper on the back of the desk, in the colour of the place
    g.save(); g.globalAlpha = .9; g.fillStyle = a.far; for (const [x, w, h] of [[40, 250, 250], [1290, 210, 330], [900, 160, 160]]) { g.beginPath(); g.roundRect(x, 800 - h, w, h, 14); g.fill(); }
    g.restore(); g.save(); g.globalAlpha = .32; pencil(g, 1345, 560, -1.75, 250, '#fff'); pencil(g, 1400, 560, -1.5, 330, '#fff'); pencil(g, 1450, 560, -1.25, 220, '#fff'); pencil(g, 330, 770, -.07, 420, '#fff'); g.restore();
    g.fillStyle = '#ffe3ac'; g.fillRect(X0, PK.FLOOR, BW, 500); g.fillStyle = '#fff3d2'; g.fillRect(X0, PK.FLOOR, BW, 12); g.fillStyle = '#eec583'; g.fillRect(X0, PK.FLOOR + 74, BW, 500);
    g.strokeStyle = 'rgba(190,130,60,.28)'; g.lineWidth = 4; for (const [x, y, w] of [[60, 834, 420], [620, 846, 260], [980, 830, 500]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.stroke(); }
    for (const s of a.solid) {
      if (s.k === 'ruler') { box(g, s, '#ffd23f', '#e9b41f'); g.fillStyle = INK; for (let x = s.x + 14, i = 0; x < s.x + s.w - 8; x += 13, i++) g.fillRect(x, s.y, 2.5, i % 5 ? 7 : 14); }
      else if (s.k === 'book') { box(g, s, '#e8433f'); g.fillStyle = '#fff7e6'; g.fillRect(s.x + 16, s.y + 7, s.w - 16, s.h - 14); g.strokeStyle = '#dccfae'; g.lineWidth = 2; for (let y = s.y + 13; y < s.y + s.h - 8; y += 6) { g.beginPath(); g.moveTo(s.x + 20, y); g.lineTo(s.x + s.w, y); g.stroke(); } }
      else if (s.k === 'tin') { box(g, s, '#dfe6ee'); g.fillStyle = '#2f6fe4'; g.fillRect(s.x, s.y + 30, s.w, s.h - 60); dot(g, s.x + s.w / 2, s.y + s.h / 2, 38, '#fff'); g.fillStyle = INK; g.font = '26px "Gasoek One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PEAS', s.x + s.w / 2, s.y + s.h / 2 + 2); g.fillStyle = '#b9c4d0'; g.fillRect(s.x, s.y + 8, s.w, 5); g.fillRect(s.x, s.y + s.h - 14, s.w, 5); }
    }
    for (const x of [X0, W]) { g.fillStyle = 'rgba(43,39,64,.5)'; g.fillRect(x, Y0, 400, BH); g.fillStyle = '#2b2740'; g.fillRect(x === W ? W : -14, Y0, 14, BH); } // past the walls: the same room, in the shade
    return c;
  };

  // ---- weapons ---- drawn from the hand outwards, in pad units
  const shape = (...p) => { const q = new Path2D(); for (let i = 0; i < p.length; i += 2) i ? q.lineTo(p[i], p[i + 1]) : q.moveTo(p[0], p[1]); q.closePath(); return q; }, slab = (x, y, w, h, r) => { const q = new Path2D(); q.roundRect(x, y, w, h, r); return q; }, disc = (x, y, r) => { const q = new Path2D(); q.arc(x, y, r, 0, TAU); return q; };
  let arsenal; // made on first use
  const ARSENAL = () => arsenal ||= [null,
    // Thor's hammer the way Vikings wore it around the neck: a broad, pointed head on a short handle.
    [[slab(-6, -10, 110, 20, 6), '#8a5a33'], [slab(8, -11, 9, 22, 2), '#e8b93c'], [slab(34, -11, 9, 22, 2), '#e8b93c'], [slab(60, -11, 9, 22, 2), '#e8b93c'], [shape(94, -26, 108, -66, 146, -58, 170, 0, 146, 58, 108, 66, 94, 26), '#9fb0c6'], [shape(112, -44, 120, -48, 120, 48, 112, 44), '#e8b93c'], [shape(130, -20, 137, -20, 137, -12, 152, 0, 137, 12, 137, 20, 130, 20), '#4fd0ff']],
    [[shape(4, 6, 30, 6, 22, 54, -4, 54), '#ff8a1f'], [slab(-10, -18, 84, 34, 10), '#ffd23f'], [slab(72, -10, 24, 18, 3), '#ff8a1f'], [slab(94, -15, 12, 28, 4), '#1d1b26'], [disc(26, -30, 19), '#3a7bff']],
    [[shape(36, -13, 104, -17, 128, 6, 100, 16, 36, 14), '#dfe7f0'], [slab(-8, -11, 40, 22, 8), '#d0452f'], [slab(28, -19, 11, 38, 4), '#e8b93c']],
    [[slab(-8, -9, 70, 18, 7), '#8a5a33'], [disc(108, 0, 56), '#4a4a58'], [disc(108, 0, 42), '#6d6d7e'], [shape(84, -8, 96, -28, 118, -22, 138, -26, 140, 2, 130, 26, 108, 22, 90, 26), '#fff7e6'], [disc(112, -2, 13), '#ffb100']],
    [[shape(8, -86, 26, -84, 58, -46, 62, 0, 58, 46, 26, 84, 8, 86, 40, 40, 44, 0, 40, -40), '#c8702f'], [slab(10, -86, 5, 172, 2), '#f3f0e6'], [slab(-6, -5, 96, 10, 3), '#8a5a33'], [shape(86, -15, 116, 0, 86, 15), '#dfe7f0']],
    [[slab(-12, -10, 38, 20, 6), '#5b5870'], [slab(24, -18, 10, 36, 4), '#e8b93c'], [shape(34, -12, 196, -10, 216, 0, 196, 10, 34, 12), '#5df2c0'], [slab(38, -4, 160, 8, 4), '#eafff8']],
  ];
  PK.weapon = (g, w, cut = true) => { const list = ARSENAL()[w]; if (!list) return; g.lineJoin = 'round'; if (cut) { g.strokeStyle = '#fff'; g.lineWidth = 24; for (const [q] of list) g.stroke(q); } g.strokeStyle = INK; g.lineWidth = 9; for (const [q] of list) g.stroke(q); for (const [q, c] of list) { g.fillStyle = c; g.fill(q); g.lineWidth = 3; g.stroke(q); } };
  // A bolt of lightning from (x, y0) down to (x, y1).
  PK.bolt = (g, x, y0, y1, w = 16) => { const p = [[x + (Math.random() - .5) * 90, y0]], n = Math.max(4, Math.round((y1 - y0) / 80)); for (let i = 1; i < n; i++) p.push([x + (Math.random() - .5) * 74, y0 + (y1 - y0) * i / n]); p.push([x, y1]); g.lineJoin = 'round'; g.lineCap = 'round'; for (const [c, k] of [['rgba(120,200,255,.5)', 2.6], ['#ffe14d', 1.4], ['#fff', .6]]) { g.strokeStyle = c; g.lineWidth = w * k; g.beginPath(); for (const q of p) g.lineTo(...q); g.stroke(); } };
  // Small pictures for the buttons, drawn in a 100 x 100 square.
  PK.icon = (c, what) => {
    const g = c.getContext('2d'), k = c.width / 100; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, 100, 100); g.lineJoin = g.lineCap = 'round';
    const arm = w => { g.save(); if (w) { g.translate(...[[24, 76], [24, 76], [24, 76], [24, 76], [24, 76], [30, 70], [20, 80]][w]); g.rotate(-.8); const s = [0, .5, .72, .68, .5, .5, .38][w]; g.scale(s, s); PK.weapon(g, w); } g.restore(); }, stroke = (c, w, f) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); f(); g.stroke(); };
    if (/^hit[1-9]$/.test(what)) arm(+what[3]);
    else if (what === 'hit0') { for (const [col, w] of [['#fff', 34], ['#ee2a35', 24]]) stroke(col, w, () => { g.moveTo(16, 78); g.quadraticCurveTo(52, 74, 62, 42); }); dot(g, 64, 36, 23, '#fff'); dot(g, 64, 36, 18, '#ee2a35'); }
    else if (what === 'kick') { for (const [col, w] of [['#fff', 32], ['#1766ff', 22]]) stroke(col, w, () => { g.moveTo(22, 24); g.lineTo(46, 54); g.lineTo(80, 44); g.moveTo(80, 44); g.lineTo(74, 20); }); }
    else if (what === 'power1') { const q = shape(58, 4, 22, 56, 46, 56, 36, 96, 80, 40, 54, 40); g.strokeStyle = INK; g.lineWidth = 12; g.stroke(q); g.fillStyle = '#ffe14d'; g.fill(q); }
    else if (what === 'power2') { dot(g, 56, 50, 33, INK); dot(g, 56, 50, 28, '#3a7bff'); dot(g, 46, 40, 8, '#fff'); for (const [x, y, r] of [[16, 34, 6], [10, 54, 8], [18, 74, 5]]) dot(g, x, y, r, '#3a7bff'); }
    else if (what === 'power3') { stroke('#fff', 6, () => { for (const y of [28, 50, 72]) { g.moveTo(4, y); g.lineTo(30, y); } }); g.save(); g.translate(38, 50); g.scale(.5, .5); PK.weapon(g, 3); g.restore(); }
    else if (what === 'power4') { stroke('#fff', 8, () => { g.moveTo(8, 78); g.lineTo(92, 78); }); for (const [r, w] of [[20, 9], [38, 6]]) stroke('#ffe14d', w, () => g.arc(50, 78, r, Math.PI * 1.1, Math.PI * 1.9)); g.save(); g.translate(50, 8); g.rotate(1.57); g.scale(.33, .33); PK.weapon(g, 4); g.restore(); }
    else if (what === 'power5') { for (const [x, y] of [[24, 14], [50, 34], [76, 10]]) { stroke(INK, 11, () => { g.moveTo(x, y); g.lineTo(x, y + 48); }); stroke('#f3f0e6', 5, () => { g.moveTo(x, y); g.lineTo(x, y + 48); }); dot(g, x, y + 52, 9, INK); dot(g, x, y + 52, 6, '#dfe7f0'); } }
    else if (what === 'power6') { for (const [c, w] of [[INK, 22], ['#5df2c0', 16], ['#eafff8', 6]]) stroke(c, w, () => g.arc(22, 50, 46, -1.05, 1.05)); }
    else stroke('#ffe14d', 10, () => { for (let i = 0; i < 44; i++) { const a = i / 44 * TAU * 2.1, r = 6 + i * .85; g.lineTo(50 + Math.cos(a) * r, 50 + Math.sin(a) * r); } });
  };

  // ---- a living drawing: the body is a picture, the arms and legs are drawn fresh in every frame ----
  PK.doll = (design, tint) => { const rig = PK.rig(design); return { design, tint, rig, beads: rig.beads, on: rig.beads.map(() => true), limb: rig.beads.map(b => b.limb >= 0), art: sheet(360, 360), dirty: true, look: [1, 0], blink: Math.random() * 3000 }; };
  const paintBody = (f, now) => { f.dirty = false; f.painted = now; f.sh = f.white = null; const g = f.art.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 360, 360); g.setTransform(.5, 0, 0, .5, 30, 30); PK.paint(g, f.design, f.tint, { on: f.on, beads: f.beads, cut: true, limb: f.limb }); };
  // The lines of one arm or leg in its present pose, without the parts that were knocked off.
  const limbLines = (f, l, pose) => { const out = []; for (const run of l.runs) { let p = null; for (const j of run) if (f.on[j]) { if (!p) out.push(p = []); p.push(...PK.bend(l, pose, f.beads[j].x, f.beads[j].y)); } else p = null; } return out; };
  const inked = (g, c, list, cut) => { g.lineCap = g.lineJoin = 'round'; if (cut) { g.strokeStyle = '#fff'; g.lineWidth = 50; for (const p of list) line(g, p); } g.strokeStyle = PK.INKS[c].hex; g.lineWidth = 30; for (const p of list) line(g, p); g.lineWidth = 7; g.strokeStyle = c === 1 ? 'rgba(120,0,20,.3)' : 'rgba(255,255,255,.4)'; g.setLineDash([2, 17]); for (const p of list) line(g, p); g.setLineDash([]); };
  // Draws it in pad units. st: how it moves, see PK.pose.
  PK.drawDoll = (g, f, st, now, { shut = false, flash = false, shadow = 0 } = {}) => {
    if (f.dirty && (!f.painted || now - f.painted > 60)) paintBody(f, now); const L = f.rig.limbs, pose = PK.pose(f.rig, st), w = f.design.w || 0, lines = L.map((l, i) => limbLines(f, l, pose[i])), body = c => g.drawImage(c, -60, -60, 720, 720);
    g.save(); if (st.act === PK.ACT.SPIN) { const [mx, my] = f.rig.mid; g.translate(mx, my); g.rotate(st.p * TAU * 2); g.translate(-mx, -my); }
    if (shadow) { g.save(); g.globalAlpha = .2; g.translate(16 * shadow, 26); body(f.sh ||= flat(f.art, '#1a0f33')); g.strokeStyle = '#1a0f33'; g.lineWidth = 46; g.lineCap = g.lineJoin = 'round'; for (const q of lines) for (const p of q) line(g, p); g.restore(); }
    const some = arms => L.forEach((l, i) => { if ((l.k === 'arm') !== arms) return; inked(g, l.c, lines[i], true); });
    some(false); body(f.art); if (w) { const [x, y, a] = PK.grip(f.rig, j => f.on[j], pose, st, w); g.save(); g.translate(x, y); g.rotate(a); PK.weapon(g, w); g.restore(); } some(true); if (flash) { g.save(); g.globalAlpha = .75; body(f.white ||= flat(f.art, '#fff')); g.restore(); }
    L.forEach((l, i) => { if (!lines[i].length || l.k === 'tail') return; dot(g, l.px, l.py, 10, INK); dot(g, l.px, l.py, 7, '#ffcf4a'); dot(g, l.px - 2, l.py - 2, 2.5, '#fff8dc'); }); // held on by paper pins
    f.beads.forEach((b, j) => { if (b.c !== 4) return; if (f.on[j]) PK.eye(g, b.x, b.y, PK.EYE * (shut ? 1.15 : 1), f.look[0], f.look[1], shut || (now + f.blink) % 3700 < 110); else cross(g, b.x, b.y); });
    g.restore();
  };
  const cross = (g, x, y) => { g.lineCap = 'round'; for (const [c, w] of [['#fff', 17], [INK, 9]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x - 15, y - 15); g.lineTo(x + 15, y + 15); g.moveTo(x + 15, y - 15); g.lineTo(x - 15, y + 15); g.stroke(); } };
  // A copy in one flat colour, for shadows and for the flash when somebody is hit.
  const flat = (art, c) => { const s = sheet(180, 180), g = s.getContext('2d'); g.drawImage(art, 0, 0, 180, 180); g.globalCompositeOperation = 'source-in'; g.fillStyle = c; g.fillRect(0, 0, 180, 180); return s; };
  // Shows a doll on a small canvas of its own, cropped to fit.
  PK.drawOn = (c, f, st, now) => {
    const g = c.getContext('2d'), r = f.rig; if (!f.box) { let x0 = 600, x1 = 0, y0 = 600, y1 = 0; for (const b of f.beads) { x0 = Math.min(x0, b.x); x1 = Math.max(x1, b.x); y0 = Math.min(y0, b.y); y1 = Math.max(y1, b.y); } f.box = [(x0 + x1) / 2, (y0 + y1) / 2, Math.max(x1 - x0, y1 - y0, 160) + (f.design.w ? 210 : 100)]; }
    const k = c.width / f.box[2], hop = st.act === PK.ACT.CHEER ? Math.abs(Math.sin(st.t * 6.5)) * 26 : 0; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.setTransform(k, 0, 0, k, c.width / 2 - f.box[0] * k, c.height / 2 - (f.box[1] + hop - 10) * k); PK.drawDoll(g, f, st, now);
  };

  const WORDS = ['BIFF!', 'WHAM!', 'THWACK!', 'BONK!', 'SPLAT!', 'KAPOW!'];
  PK.Stage = class {
    constructor(canvas) { this.el = canvas; this.g = canvas.getContext('2d', { alpha: false }); this.f = []; this.bits = []; this.pops = []; this.snaps = []; this.quality = 1; this.slow = 0; this.shake = 0; this.queue = []; this.camX = W / 2; this.camB = PK.FLOOR + 80; this.vw = W; }
    // fighters: [{ id, name, tint, design }] in fighting order
    load(fighters, arena, me) {
      this.arena = arena; this.bg = scenery(arena); this.me = me; this.snaps = []; this.queue = []; this.bits = []; this.pops = []; this.offset = null; this.live = null; this.balls = []; this.shots = []; this.bolts = []; this.flash = 0; this.zap = []; this.wall = -80; this.mark = null; this.last = null; this.hint = false;
      this.f = fighters.map((q, i) => { const d = PK.doll(q.design, q.tint); return { ...d, ...q, i, k: PK.scaleOf(d.rig, fighters.length) * (q.design.big || 1), x: 0, y: -400, a: 0, face: 1, hp: 100, ghost: 100, vx: 0, ph: 0, air: 1, act: 0, p: 0, sq: 0, out: false, seen: false, ouch: 0, flash: 0, trail: [] }; });
      this.camX = W / 2; this.vw = W;
    }
    // A snapshot from the room's host. `direct` = this browser runs the fight, so positions come from `live`.
    feed(m, direct) {
      const now = performance.now(), s = m.s;
      if (s.m) s.m.forEach((t, i) => { const f = this.f[i]; if (f && !m.e && t) { const on = PK.unpack(t, f.beads.length); if (on.some((v, j) => v !== f.on[j])) { f.on = on; f.dirty = true; } } });
      if (direct) { for (const e of m.e || []) this.event(e); return; }
      const est = s.T - now; this.offset = this.offset == null || est > this.offset || est < this.offset - 700 ? est : this.offset + (est - this.offset) * .02;
      if (!this.snaps.length || s.T > this.snaps.at(-1).T) this.snaps.push(s); if (this.snaps.length > 30) this.snaps.shift();
      if (m.e) this.queue.push([s.T, m.e]);
    }
    state(f, now) { return { ph: f.ph, run: Math.min(1, f.vx / 210), act: f.act, p: f.p, air: f.air, t: now / 1000 }; }
    toStage(f, x, y) { const c = Math.cos(f.a), s = Math.sin(f.a), dx = x - f.rig.mid[0], dy = y - f.rig.mid[1]; return [f.x + (dx * c - dy * s) * f.k * f.face, f.y + (dx * s + dy * c) * f.k]; }
    world(f, j, now = performance.now()) { const b = f.beads[j]; let x = b.x, y = b.y; if (b.limb >= 0) { const L = f.rig.limbs; [x, y] = PK.bend(L[b.limb], PK.pose(f.rig, this.state(f, now))[b.limb], x, y); } return this.toStage(f, x, y); }
    top(f) { return f.y - (f.rig.mid[1] - f.rig.top) * f.k - 34; }
    event(e) {
      const f = this.f[e[1]], S = PK.sound, now = performance.now();
      switch (e[0]) {
        case 'd': if (!f) return; for (const j of e[2]) { if (!f.on[j]) continue; const [x, y] = this.world(f, j, now); f.on[j] = false; f.dirty = true; if (j % 2 || e[2].length < 6) this.scrap(x, y, PK.INKS[f.beads[j].c]?.hex); } break;
        case 'g': if (f && !f.on[e[2]]) { f.on[e[2]] = true; f.dirty = true; const [x, y] = this.world(f, e[2], now); this.pops.push({ x, y, s: 1.4, t: 0, c: '#5be08a' }); } break;
        case 'c': { if (!f) return; const l = f.rig.limbs[e[3]], [x, y] = this.world(f, e[2][0], now); this.chunk(f, l, e[2], now); for (const j of e[2]) f.on[j] = false; this.pops.push({ x, y, s: 5, t: 0, text: 'SNIP!', c: '#fff' }); S?.play('snip'); if (l.k !== 'tail') this.onnews?.('cut', f, null, l.k); break; }
        case 'e': { if (!f) return; const [x, y] = this.world(f, e[2], now); f.on[e[2]] = false; this.bits.push({ x, y, vx: Math.random() * 500 - 250, vy: -700, r: PK.EYE * f.k, eye: 1, t: 2.4 }); this.pops.push({ x, y, s: 6, t: 0, text: 'POP!' }); S?.play('eye'); this.onnews?.('eye', f, this.f[e[3]]); break; }
        case 'h': { const [, x, y, p, kind, v, a] = e, him = this.f[v], big = kind === 1 && p > 5, word = kind === 2 ? 'CLANG!' : kind === 3 ? 'BOOT!' : kind === 5 ? 'ZAP!' : kind === 4 ? p > 4 ? 'SPLOTCH!' : null : big ? WORDS[(x + y) % WORDS.length] : null; if (him) him.why = kind;
          if (kind === 4) for (let i = 0; i < (p > 4 ? 16 : 6); i++) this.scrap(x, y, '#3a7bff'); if (word) this.pops = this.pops.filter(q => !q.small || !q.text || Math.hypot(q.x - x, q.y - y) > 300); this.pops.push({ x, y, s: kind === 2 ? 4 : p + 1, t: 0, c: ['#fff', '#ffe14d', '#cfd8ea', '#ffb14d', '#7fb0ff', '#ffe14d'][kind], text: word, small: true });
          if (him) { him.flash = now + 90; him.ouch = now + 380; him.sq = .22; } const mine = him?.id === this.me || this.f[a]?.id === this.me; this.shake = Math.max(this.shake, mine ? p + 3 : p * .5); S?.play(['thud', 'hit', 'clang', 'kick', 'splat', 'hit'][kind], p); if (mine && !S?.hush) try { navigator.vibrate?.(him?.id === this.me ? 40 : 15); } catch { /* no buzzer */ } break; }
        case 'l': if (f) { f.sq = Math.min(.26, e[2] / 4200); if (!e[3]) this.puff(f.x, f.y + this.feet(f), e[2] / 500); } if (e[3]) S?.play('boing'); else if (e[2] > 700) S?.play('land'); break;
        case 'j': if (f) { f.sq = -.2; this.puff(f.x, f.y + this.feet(f), 1); if (f.id === this.me) S?.play('leap'); } break;
        case 's': S?.play(e[2] === 2 ? 'none' : 'swish'); break;
        case 'q': S?.play(e[4] === 1 ? 'cannon' : e[4] === 3 ? 'dash' : 'shot'); this.pops.push({ x: e[2], y: e[3], s: e[4] % 2 ? 5 : 1.6, t: 0, c: e[4] === 3 ? '#5df2c0' : e[4] === 2 ? '#fff' : '#7fb0ff' }); break;
        case 'w': this.shake = Math.max(this.shake, 14); S?.play('thunder'); this.pops.push({ x: e[1], y: e[2], s: 9, t: 0, c: '#ffe14d', text: 'SLAM!' }); for (let i = 0; i < 18; i++) this.scrap(e[1] + (i - 9) * 42, e[2] - 10, i % 2 ? '#ffe14d' : '#fff', 1.4); break;
        case 'y': S?.play(['spin', 'charge', 'none', 'dash', 'charge', 'charge', 'charge'][e[2]]); break;
        case 'r': if (f?.id === this.me) this.pops.push({ x: f.x, y: this.top(f) - 10, s: 0, t: 0, text: 'refilling ink', c: '#fff' }); break;
        case 'z': this.zap.push({ x: e[1], until: now + 480 }); this.flash = now + 90; this.shake = Math.max(this.shake, 12); S?.play('thunder'); for (let i = 0; i < 10; i++) this.scrap(e[1], PK.FLOOR - 20, i % 2 ? '#ffe14d' : '#fff', 1.4); break;
        case 'w': this.scrap(e[1], e[2], '#ff9fb8'); break;
        case 'k': if (f && !f.out) { f.out = true; f.hp = 0; this.last = { x: f.x, y: f.y, until: now + 1100 }; for (const l of f.rig.limbs) { const left = l.runs.flat().filter(j => f.on[j]); if (left.length) this.chunk(f, l, left, now, 1.8); }
          f.beads.forEach((b, j) => { if (!f.on[j]) return; const [x, y] = this.world(f, j, now); if (b.c === 4) this.bits.push({ x, y, vx: Math.random() * 700 - 350, vy: -800, r: PK.EYE * f.k, eye: 1, t: 3 }); else if (b.limb < 0) this.scrap(x, y, j % 2 ? f.tint : PK.INKS[b.c].hex, 2); }); f.fin = [...f.on]; f.on = f.on.map((v, j) => v && f.beads[j].c < 4);
          this.pops.push({ x: f.x, y: f.y, s: 13, t: 0, c: '#fff', text: 'OUT!' }); this.shake = 14; S?.play('out'); this.onnews?.('out', f, this.f[e[2]]); this.onout?.(f, this.f[e[2]]); } break;
      }
    }
    feet(f) { if (f.footOf !== f.dirty || !f.footY) { f.footOf = f.dirty; f.footY = Math.max(40, ...f.beads.map((b, j) => f.on[j] && (b.limb < 0 || f.rig.limbs[b.limb].k === 'leg') ? (b.y - f.rig.mid[1] + PK.R) * f.k : 0)); } return f.footY; }
    chunk(f, l, list, now, k = 1) { // an arm or a leg flies off in one piece
      const has = new Set(list), pose = PK.pose(f.rig, this.state(f, now))[f.rig.limbs.indexOf(l)], runs = []; for (const run of l.runs) { let p = null; for (const j of run) if (has.has(j)) { if (!p) runs.push(p = []); p.push(...PK.bend(l, pose, f.beads[j].x, f.beads[j].y)); } else p = null; }
      if (!runs.length) return; const all = runs.flat(); let mx = 0, my = 0; for (let i = 0; i < all.length; i += 2) { mx += all[i]; my += all[i + 1]; } mx /= all.length / 2; my /= all.length / 2; const [x, y] = this.toStage(f, mx, my);
      this.bits.push({ x, y, vx: (Math.random() * 380 - 190) * k - f.face * 120, vy: -(420 + Math.random() * 260) * k, r: 14, a: f.a, w: (Math.random() * 16 - 8), t: 3.2, runs: runs.map(p => p.map((v, i) => v - (i % 2 ? my : mx))), ink: l.c, k: f.k, flip: f.face });
    }
    scrap(x, y, c, k = 1) { if (c && this.bits.length < 220) this.bits.push({ x, y, vx: (Math.random() - .5) * 620 * k, vy: -Math.random() * 520 * k, r: 4 + Math.random() * 6, c, a: Math.random() * 6, w: Math.random() * 14 - 7, t: 1 + Math.random() }); }
    puff(x, y, k) { if (PK.calm || this.bits.length > 200) return; for (const s of [-1, 1]) this.bits.push({ x: x + s * 14, y: y - 6, vx: s * (90 + 60 * k), vy: -30, r: 7 + 5 * Math.min(2, k), puff: 1, t: .32 }); }

    place(now) { // where everyone is at this moment
      if (this.live) { const s = this.live(); if (s) this.set(s, s, 0); return; }
      if (this.offset == null || !this.snaps.length) return; const T = now + this.offset - (this.delay || 125); let i = this.snaps.length - 1;
      while (i > 0 && this.snaps[i].T > T) i--; const a = this.snaps[i], b = this.snaps[i + 1] || a, k = b === a ? 0 : Math.max(0, Math.min(1, (T - a.T) / (b.T - a.T))); this.set(a, b, k);
      while (this.queue.length && this.queue[0][0] <= T + 25) for (const e of this.queue.shift()[1]) this.event(e);
    }
    set(a, b, k) {
      const to = new Map(b.f.map(q => [q[0], q]));
      for (const q of a.f) {
        const f = this.f[q[0]], r = to.get(q[0]) || q; if (!f) continue; const mix = n => q[n] + (r[n] - q[n]) * k;
        f.x = mix(1); f.y = mix(2); f.a = (q[4] === r[4] ? mix(3) : q[3]) / 100; f.face = q[4]; f.hp = q[5]; f.vx = mix(6) * 10; f.ph = mix(7) / 100; f.air = q[8]; f.act = q[9]; f.p = (q[9] === r[9] && r[10] >= q[10] ? mix(10) : q[10] && r[9] !== q[9] ? q[10] + (100 - q[10]) * k : q[10]) / 100; f.full = q[11]; f.seen = true;
      }
      this.shots = (a.p || []).map(q => { const r = (b.p || []).find(r => r[0] === q[0]) || q; return [q[1] + (r[1] - q[1]) * k, q[2] + (r[2] - q[2]) * k, q[3], q[4]]; }); this.bolts = a.z || [];
      this.balls = (a.b || []).map(q => { const r = (b.b || []).find(r => r[0] === q[0]) || q; return [q[1] + (r[1] - q[1]) * k, q[2] + (r[2] - q[2]) * k, q[0]]; });
      this.wall = (a.w ?? -80) + ((b.w ?? -80) - (a.w ?? -80)) * k;
    }

    size() {
      const r = this.el.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 2) * this.quality, w = Math.min(1920, Math.round(r.width * k)), cw = Math.max(2, w), ch = Math.max(2, Math.round(w * r.height / Math.max(1, r.width)));
      if (this.el.width !== cw || this.el.height !== ch) { this.el.width = cw; this.el.height = ch; } this.css = r;
    }
    toWorld(px, py) { const r = this.css; return [this.left + (px - r.left) / r.width * this.el.width / this.z, this.top0 + (py - r.top) / r.height * this.el.height / this.z]; }
    // The opponent at this point, generously measured.
    foeAt(x, y) { let best = null, near = 1e9; for (const f of this.f) { if (f.out || !f.seen || f.id === this.me) continue; const d = Math.hypot(f.x - x, (f.y - y) * .8), r = Math.max(70, f.rig.size * f.k * .55 + 26); if (d < r && d < near) { near = d; best = f; } } return best; }

    // Keeps you and as many others as fit in the picture, and moves in closer when there are few.
    // `pads` = the room that the thumbs need at the bottom, `over` = the player cards on top. On a phone held upright the
    // fight sits between them; on its side it stays in the middle, so the camera may look past the walls.
    camera(now, dt, cw, ch, mine) {
      const shape = cw / ch, tall = shape < .8, pads = this.pads || [0, 0], css = this.css, room = pads[1] / Math.max(1, css.height), flat = !tall && room > .3, under = tall ? Math.max(.12, Math.min(.3, room + .035)) : Math.max(.1, Math.min(.17, room + .02)), roof = Math.min(.25, (this.over || 0) / Math.max(1, css.height)), most = tall ? 820 : Math.max(W, H * shape), least = tall ? 500 : Math.max(900, 560 * shape), alive = this.f.filter(f => !f.out && f.seen), me = mine && !mine.out ? mine : null;
      const list = alive.map(f => ({ x: f.x, y: this.top(f) - 40, d: me ? Math.abs(f.x - me.x) : Math.abs(f.x - this.camX) })).sort((a, b) => a.d - b.d); if (this.last && now < this.last.until) list.push({ x: this.last.x, y: this.last.y - 100 });
      let x0 = 1e9, x1 = -1e9, y0 = 640; for (const q of list) { const a = Math.min(x0, q.x), b = Math.max(x1, q.x); if (x1 > x0 - 1 && b - a + 300 > most) continue; x0 = a; x1 = b; y0 = Math.min(y0, q.y); } if (x0 > x1) { x0 = 400; x1 = 1200; }
      const need = Math.max(least, Math.min(most, Math.max(x1 - x0 + (tall ? 250 : flat ? 620 : 460), (PK.FLOOR - y0 + 20) / (1 - under - roof) * shape))), rate = PK.calm ? 1 : Math.min(1, dt * (need > this.vw ? 7 : 1.8)); this.vw += (need - this.vw) * rate; const vw = this.vw;
      const lean = flat ? Math.min(360, vw * .22) : 30, wantX = vw >= W ? W / 2 : Math.max(vw / 2 - lean, Math.min(W - vw / 2 + lean, (x0 + x1) / 2)); this.camX += (wantX - this.camX) * Math.min(1, dt * 4); this.z = cw / vw; this.left = this.camX - vw / 2; this.top0 = PK.FLOOR + ch / this.z * under - ch / this.z; return alive;
    }
    draw(now, aim) {
      const dt = Math.min(.05, (now - (this.was || now)) / 1000); this.was = now; const g = this.g; if (!this.bg) return;
      if (dt > .024) this.slow++; else if (this.slow > 0) this.slow -= .5; if (this.slow > 50 && this.quality > .55) { this.quality -= .2; this.slow = 0; } // weak machine: draw fewer pixels
      if (!this.css || now - (this.sized || 0) > 400) { this.size(); this.sized = now; }
      this.place(now); const cw = this.el.width, ch = this.el.height, mine = this.f.find(f => f.id === this.me), alive = this.camera(now, dt, cw, ch, mine), z = this.z, vw = this.vw; this.shake *= .86; const sh = PK.calm ? 0 : this.shake;
      g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = PK.ARENAS[this.arena].sky; g.fillRect(0, 0, cw, ch);
      g.setTransform(z, 0, 0, z, (-this.left + (Math.random() - .5) * sh) * z, (-this.top0 + (Math.random() - .5) * sh) * z);
      g.drawImage(this.bg, X0, Y0, BW, BH);
      for (const s of PK.ARENAS[this.arena].solid) if (s.k === 'jelly') { const q = Math.sin(now / 260) * 4; g.fillStyle = 'rgba(255,60,130,.86)'; g.beginPath(); g.roundRect(s.x - q / 2, s.y + q * .4, s.w + q, s.h - q * .4, 18); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.roundRect(s.x + 16, s.y + 7 + q * .4, s.w * .4, 6, 3); g.fill(); }
      if (mine && !mine.out) this.spot(g, mine, now); this.goal(g, now, aim, mine);
      for (const f of [...this.f].sort((a, b) => (a === mine) - (b === mine))) if (!f.out && f.seen) this.fighter(g, f, now, alive);
      for (const [x, y, id] of this.balls) { g.save(); g.translate(x, y); g.rotate(now / 200 + id); g.fillStyle = '#fff'; g.strokeStyle = '#b9b4c9'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 9; i++) { const r = i % 2 ? 25 : 32, a = i / 9 * TAU; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-14, -8); g.lineTo(4, 2); g.lineTo(-4, 14); g.moveTo(4, 2); g.lineTo(16, -10); g.stroke(); g.restore(); }
      for (const [x, p] of this.bolts) { // lightning is coming down here
        const k = p / 100, y = PK.FLOOR; g.globalAlpha = .25 + .35 * k; g.fillStyle = '#ffe14d'; g.beginPath(); g.moveTo(x - 20, this.top0); g.lineTo(x + 20, this.top0); g.lineTo(x + 70, y); g.lineTo(x - 70, y); g.fill(); g.globalAlpha = 1; g.strokeStyle = now % 160 < 80 ? '#fff' : '#ffe14d'; g.lineWidth = 8; g.beginPath(); g.ellipse(x, y, 74 * (1.5 - .5 * k), 17, 0, 0, TAU); g.stroke();
      }
      this.zap = this.zap.filter(q => q.until > now); for (const q of this.zap) PK.bolt(g, q.x, this.top0 - 20, PK.FLOOR, 26);
      for (const [x, y, style, by] of this.shots) {
        if (style === 2 || style === 4 || style === 5) { g.save(); g.translate(x, y); g.rotate(style === 4 ? Math.PI / 2 : style === 5 ? Math.PI : 0); for (const [c, w] of [['#fff', 16], [INK, 10], ['#c8702f', 4]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-42, 0); g.lineTo(12, 0); g.stroke(); } dot(g, 16, 0, 9, INK); dot(g, 16, 0, 6, '#dfe7f0'); dot(g, -40, 0, 7, '#ee2a35'); g.restore(); continue; }
        if (style === 3 || style === 6) { const d = style === 3 ? 1 : -1; for (const [c, w] of [['#fff', 30], ['#5df2c0', 20], ['#eafff8', 8]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x - d * 40, y, 62, d > 0 ? -1.1 : Math.PI - 1.1, d > 0 ? 1.1 : Math.PI + 1.1); g.stroke(); } continue; }
        const r = style ? 32 : 14, s = Math.sin(now / 40) * r * .12; dot(g, x, y, r + 5, '#fff'); dot(g, x, y, r + s, '#3a7bff'); dot(g, x - r * .3, y - r * .35, r * .24, '#fff'); }
      if (this.wall > -80) for (const s of [1, -1]) { g.save(); g.translate(s > 0 ? this.wall : W - this.wall, 0); g.scale(s, 1); g.fillStyle = '#ff86a6'; g.beginPath(); g.roundRect(-900, 120, 900, PK.FLOOR - 120, [0, 46, 14, 0]); g.fill(); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(-34, 170, 10, PK.FLOOR - 230); g.fillStyle = '#2f6fe4'; g.fillRect(-900, 120, 780, PK.FLOOR - 120); g.fillStyle = '#fff'; g.fillRect(-150, 120, 14, PK.FLOOR - 120); g.restore(); }
      this.effects(g, dt, now);
      for (const f of alive) if (!f.out) this.label(g, f, dt, now);
      if (vw < W) this.pointers(g, alive, vw, now); if (this.flash > now && !PK.calm) { g.globalAlpha = .35; g.fillStyle = '#fff'; g.fillRect(this.left - 40, this.top0 - 40, vw + 80, ch / z + 80); g.globalAlpha = 1; }
    }
    fighter(g, f, now, alive) {
      f.sq *= .87; const run = Math.min(1, f.vx / 210), breathe = Math.sin(now / 260 + f.i * 2) * .016 * (1 - run), sq = f.sq + breathe, foe = alive.filter(q => q !== f).sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))[0], foot = this.feet(f), hurt = f.flash > now, bob = f.air ? 0 : Math.abs(Math.sin(f.ph)) * 7 * run;
      if (foe) { const dx = (foe.x - f.x) * f.face, dy = foe.y - f.y, d = Math.hypot(dx, dy) || 1; f.look[0] += (dx / d - f.look[0]) * .14; f.look[1] += (dy / d - f.look[1]) * .14; }
      const A = PK.ACT; if (f.act === A.SWING && f.p > PK.WIND - .02 && f.p < PK.STRIKE + .1 || f.act === A.KICK && f.p > .3 && f.p < .7 || f.act === A.STAB && f.p > .26 && f.p < .85 || f.act === A.SPIN) this.trail(g, f, now); else f.trail.length = 0;
      const cheer = f.act === A.CHEER && !f.air ? Math.abs(Math.sin(now / 150)) * 24 : 0;
      g.save(); g.translate(f.x + (hurt && !PK.calm ? Math.sin(now) * 5 : 0), f.y + foot - bob - cheer); g.scale(1 + sq, 1 - sq); g.translate(0, -foot); g.scale(f.face, 1); g.rotate(f.a); g.scale(f.k, f.k); g.translate(-f.rig.mid[0], -f.rig.mid[1]);
      PK.drawDoll(g, f, this.state(f, now), now, { shut: f.ouch > now, flash: hurt, shadow: f.face }); g.restore();
    }
    trail(g, f, now) { // the sweep of a swing, in the owner's colour
      const st = this.state(f, now), pose = PK.pose(f.rig, st), w = f.design.w || 0, kick = f.act === PK.ACT.KICK, l = f.rig.limbs[kick ? f.rig.front : f.rig.hold]; let at;
      if (w && !kick) { const [x, y, a] = PK.grip(f.rig, j => f.on[j], pose, st, w), r = PK.WEAPONS[w].len * .9; at = [x + Math.cos(a) * r, y + Math.sin(a) * r]; }
      else { if (!l) return; let j = -1, out = 0; for (const r of l.runs) for (const i of r) if (f.on[i]) { const d = Math.hypot(f.beads[i].x - l.px, f.beads[i].y - l.py); if (d > out) { out = d; j = i; } } if (j < 0) return; at = PK.bend(l, pose[f.rig.limbs.indexOf(l)], f.beads[j].x, f.beads[j].y); }
      if (f.act === PK.ACT.SPIN) { const [mx, my] = f.rig.mid, a = st.p * TAU * 2, x = at[0] - mx, y = at[1] - my; at = [mx + x * Math.cos(a) - y * Math.sin(a), my + x * Math.sin(a) + y * Math.cos(a)]; }
      f.trail.push(this.toStage(f, ...at)); if (f.trail.length > 9) f.trail.shift(); const t = f.trail; if (t.length < 2) return; g.lineCap = 'round'; for (let i = 1; i < t.length; i++) { g.globalAlpha = .75 * i / t.length; g.strokeStyle = i > t.length - 3 ? '#fff' : f.tint; g.lineWidth = 6 + 30 * i / t.length; g.beginPath(); g.moveTo(...t[i - 1]); g.lineTo(...t[i]); g.stroke(); } g.globalAlpha = 1;
    }
    // Name and life above every head. The mark in the middle is where the first eye goes.
    label(g, f, dt, now) {
      const me = f.id === this.me, y = this.top(f) - 8, w = me ? 118 : 96, h = 13, x = f.x; f.ghost = f.hp > f.ghost ? f.hp : f.ghost + (f.hp - f.ghost) * Math.min(1, dt * 3.5);
      g.fillStyle = INK; g.beginPath(); g.roundRect(x - w / 2 - 4, y - 4, w + 8, h + 8, 6); g.fill(); g.fillStyle = '#5b566d'; g.fillRect(x - w / 2, y, w, h); g.fillStyle = '#fff'; g.fillRect(x - w / 2, y, w * f.ghost / 100, h); g.fillStyle = f.hp < 30 && now % 400 < 200 ? '#ff5b5b' : f.tint; g.fillRect(x - w / 2, y, w * f.hp / 100, h); g.fillStyle = INK; g.fillRect(x - 1.5, y, 3, h);
      const t = me ? 'You' : f.name; if (!t) return; g.font = `700 ${me ? 27 : 22}px Gabarito, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = INK; g.strokeText(t, x, y - 20); g.fillStyle = me ? '#ffe14d' : '#fff'; g.fillText(t, x, y - 20);
    }
    spot(g, f, now) { g.strokeStyle = '#ffe14d'; g.lineWidth = 5; g.globalAlpha = .8; g.beginPath(); g.ellipse(f.x, f.y + this.feet(f) - 2, 62 + Math.sin(now / 200) * 4, 13, 0, 0, TAU); g.stroke(); g.globalAlpha = 1; }
    // Where you told it to go, or whom to hit. Under the mouse: what a click would do.
    goal(g, now, aim, mine) {
      const ring = (f, a) => { g.globalAlpha = a; g.strokeStyle = '#ff3340'; g.lineWidth = 7; g.setLineDash([22, 14]); g.lineDashOffset = -now / 18; g.beginPath(); g.ellipse(f.x, f.y + this.feet(f) - 2, 78, 18, 0, 0, TAU); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; };
      if (mine?.out && aim) { g.setLineDash([14, 14]); g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.moveTo(aim[0], -300); g.lineTo(aim[0], 760); g.stroke(); g.setLineDash([]); return; }
      if (!mine || mine.out) return; const m = this.mark; if (m && now < m.until) { const f = m.foe; if (f) { if (!f.out) ring(f, 1); } else { const k = (m.until - now) / 700, r = 14 + 26 * (1 - k); g.globalAlpha = Math.min(1, k * 2); g.strokeStyle = '#ffe14d'; g.lineWidth = 6; g.beginPath(); g.arc(m.x, m.y, r, 0, TAU); g.stroke(); dot(g, m.x, m.y, 7, '#ffe14d'); g.globalAlpha = 1; } }
      const over = aim && this.foeAt(...aim); if (over && over !== m?.foe) ring(over, .45);
      if (this.hint) { const f = this.f.find(q => !q.out && q.seen && q !== mine); if (f) { ring(f, 1); const y = f.y - 20 + Math.sin(now / 160) * 10, x = f.x; this.hand = [x, y, this.hint]; } } else this.hand = null;
    }
    pointers(g, alive, vw, now) { // arrows at the edge for fighters you can't see
      for (const f of alive) { if (f.id === this.me) continue; const l = f.x < this.left - 20, r = f.x > this.left + vw + 20; if (!l && !r) continue; const x = l ? this.left + 34 : this.left + vw - 34, y = Math.max(this.top0 + 90, Math.min(760, f.y)), s = l ? -1 : 1; g.fillStyle = f.tint; g.strokeStyle = INK; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x + 18 * s, y); g.lineTo(x - 12 * s, y - 20); g.lineTo(x - 12 * s, y + 20); g.closePath(); g.stroke(); g.fill(); }
    }
    effects(g, dt, now) {
      this.bits = this.bits.filter(b => (b.t -= dt) > 0);
      for (const b of this.bits) {
        if (b.puff) { b.x += b.vx * dt; b.r += 26 * dt; g.globalAlpha = Math.min(.6, b.t * 2); dot(g, b.x, b.y, b.r, '#fff'); g.globalAlpha = 1; continue; }
        b.vy += 1500 * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.y > PK.FLOOR - b.r) { b.y = PK.FLOOR - b.r; b.vy *= -.5; b.vx *= .8; if (b.runs) b.w *= .6; } g.globalAlpha = Math.min(1, b.t * 3);
        if (b.eye) PK.eye(g, b.x, b.y, b.r, Math.sin(now / 60), Math.cos(now / 60)); else { b.a += b.w * dt; g.save(); g.translate(b.x, b.y); g.rotate(b.a); if (b.runs) { g.scale(b.k * b.flip, b.k); inked(g, b.ink, b.runs, true); } else { g.fillStyle = b.c; g.fillRect(-b.r, -b.r * .6, b.r * 2, b.r * 1.2); } g.restore(); }
      }
      g.globalAlpha = 1; this.pops = this.pops.filter(p => (p.t += dt) < (p.text ? .75 : .2));
      for (const p of this.pops) {
        const k = Math.min(1, p.t / .07), r = (14 + p.s * 8) * k, seed = p.x * 7 % 6;
        if (!p.text || p.t < .25) { g.fillStyle = p.c || '#fff'; g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); for (let i = 0; i < 16; i++) { const a = seed + i / 16 * TAU, q = i % 2 ? r * .55 : r; g.lineTo(p.x + Math.cos(a) * q, p.y + Math.sin(a) * q); } g.closePath(); g.fill(); if (r > 14) g.stroke(); }
        if (p.text) { g.font = `${(p.small ? 24 : 26) + p.s * 2.4}px "Gasoek One", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 9; g.strokeStyle = INK; const y = p.y - 46 - p.t * 60; g.save(); g.translate(p.x, y); g.rotate((p.x % 7 - 3) * .035); g.globalAlpha = Math.min(1, (.75 - p.t) * 6); g.strokeText(p.text, 0, 0); g.fillStyle = p.small && p.c || '#fff'; g.fillText(p.text, 0, 0); g.restore(); }
      }
      if (this.hand) { const [x, y, t] = this.hand; PK.finger(g, x, y, 1.3); g.font = '700 30px Gabarito, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 8; g.strokeStyle = INK; g.strokeText(t, x, y + 104); g.fillStyle = '#fff'; g.fillText(t, x, y + 104); }
    }
  };
  // A pointing finger, tip at (x, y).
  PK.finger = (g, x, y, k = 1) => { g.save(); g.translate(x, y); g.rotate(-.35); g.scale(k, k); g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); g.roundRect(-8, 0, 17, 42, 8); g.fill(); g.stroke(); g.beginPath(); g.roundRect(-10, 28, 44, 32, 11); g.fill(); g.stroke(); g.fillRect(-5, 22, 11, 14); g.beginPath(); for (const q of [12, 22]) { g.moveTo(q, 31); g.lineTo(q, 42); } g.stroke(); g.restore(); };

  // The souvenir: a fight poster with everyone on it. list = best first: { name, by, tint, design, score }
  PK.poster = list => {
    const c = sheet(1080, 1350), g = c.getContext('2d'); g.fillStyle = '#19b5ad'; g.fillRect(0, 0, 1080, 1350); PK.rays(g, 540, 640, 1400, 20, '#ffd23f'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK;
    g.fillRect(0, 0, 1080, 170); g.fillStyle = '#fff'; g.font = '92px "Gasoek One", sans-serif'; g.fillText('Paper Knuckles', 540, 92, 1000);
    const w = list[0]; g.drawImage(PK.portrait(w.design, w.tint, 620), 230, 215); g.save(); g.translate(540, 905); g.rotate(-.03); g.fillStyle = '#ee2a35'; g.fillRect(-470, -72, 940, 144); g.fillStyle = '#fff'; g.font = '76px "Gasoek One", sans-serif'; g.fillText(w.fighter, 0, -8, 880); g.font = '700 32px Gabarito, sans-serif'; g.fillText(`Champion, drawn by ${w.by}`, 0, 48, 880); g.restore();
    g.fillStyle = INK; g.fillRect(0, 1035, 1080, 315); const rest = list.slice(1), n = rest.length, s = Math.min(210, 1000 / Math.max(1, n)); rest.forEach((q, i) => { const x = 540 + (i - (n - 1) / 2) * s; g.drawImage(PK.portrait(q.design, q.tint, 300), x - s * .45, 1055, s * .9, s * .9); g.fillStyle = '#fff'; g.font = '700 24px Gabarito, sans-serif'; g.fillText(q.by, x, 1295, s * .92); }); return c;
  };
}
