// The parts of the picture that do not move: road, shops, neon signs, their reflections, taxis and stalls.
// They are drawn once and kept, so each frame only has to copy them.
var MA = globalThis.MA || (globalThis.MA = {});
{
  const { PI, max, min, round, sin, cos, ceil } = Math;
  const Q = .8;       // the ground is seen at a slant, so depth looks this much shorter
  const WALL = 165;   // how tall the shops are
  const NEON = '"Tilt Neon", "Arial Rounded MT Bold", sans-serif', SIGN = '"Barlow Semi Condensed", sans-serif';
  const RED = '#ff4b55', AMBER = '#ffb627', MINT = '#5ff0c4', ICE = '#d8f6ff', ROSE = '#ff7ab8';
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = max(1, ceil(w)); c.height = max(1, ceil(h)); return c; };
  const box = (c, x, y, w, h, r, fill) => { c.beginPath(); c.roundRect(x, y, w, h, r); if (fill) { c.fillStyle = fill; c.fill(); } };
  const glow = (c, x, y, rx, ry, color, a = 1) => { c.save(); c.translate(x, y); c.scale(1, ry / rx); const g = c.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, color); g.addColorStop(1, color + '00'); c.globalAlpha *= a; c.fillStyle = g; c.fillRect(-rx, -rx, 2 * rx, 2 * rx); c.restore(); };

  const tube = (c, text, x, y, size, color, blur = 18, font = NEON) => {
    c.font = `${size}px ${font}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.shadowColor = color; c.shadowBlur = blur; c.fillStyle = color; c.fillText(text, x, y); c.fillText(text, x, y); c.shadowBlur = 0; c.globalAlpha *= .55; c.fillStyle = '#fff'; c.fillText(text, x, y); c.globalAlpha /= .55;
  };
  // [text, where along the wall from -1 to 1, height above the road, size, colour]. The middle is left free for the clock.
  const SIGNS = [
    ['Déjà Vu', -.80, 112, 50, ROSE], ['24 hr', -.555, 74, 30, MINT], ['Encore', -.36, 118, 44, AMBER],
    ['Same Again', .43, 116, 42, RED], ['Twice', .665, 76, 32, AMBER], ['Mirror', .86, 116, 44, MINT],
  ];
  const SHOPS = [['#2b1d38', .2], ['#17303a', .15], ['#3a2027', .17], ['#1b2740', .16], ['#2f2a1c', .15], ['#1c3530', .17]];

  const lit = []; // the open doors, which shine on the road too
  function shops(c, W) { // stands on y = 0 and goes up
    let x = -W; lit.length = 0; const total = SHOPS.reduce((s, q) => s + q[1], 0);
    SHOPS.forEach(([color, part], n) => {
      const w = part / total * 2 * W; c.fillStyle = color; c.fillRect(x, -WALL, w + 1, WALL);
      c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x, -WALL, 4, WALL); c.fillStyle = 'rgba(255,255,255,.05)'; c.fillRect(x + 4, -WALL, w - 4, 7);
      const doors = max(2, round(w / 80)), dw = (w - 24) / doors;
      for (let i = 0; i < doors; i++) {
        const dx = x + 14 + i * dw, shine = (n * 3 + i * 5) % 4 === 0;
        if (shine) lit.push([dx, dw - 10]); c.fillStyle = shine ? '#ffd48a' : '#0c151b'; c.fillRect(dx, -46, dw - 10, 46);
        if (shine) { c.fillStyle = 'rgba(120,50,10,.35)'; c.fillRect(dx, -20, dw - 10, 20); c.fillStyle = '#5a2c12'; c.fillRect(dx + dw * .3, -34, 3, 34); }
        else { c.fillStyle = 'rgba(255,255,255,.06)'; for (let y = -43; y < 0; y += 6) c.fillRect(dx, y, dw - 10, 2); } // a rolled-down shutter
      }
      x += w;
    });
    c.strokeStyle = 'rgba(4,9,12,.8)'; c.lineWidth = 2; for (const [a, b, d] of [[-W, W * .1, 26], [-W * .3, W, 34], [W * .2, W, 18]]) { c.beginPath(); c.moveTo(a, -WALL + 12); c.quadraticCurveTo((a + b) / 2, -WALL + 12 + d * 2, b, -WALL + 16); c.stroke(); }
  }
  const signs = (c, W) => { for (const [text, x, y, size, color] of SIGNS) tube(c, text, x * W, -y, size, color); };

  // ---- things standing in the street. Each is drawn around the middle of its patch of ground. ----
  const THINGS = {
    taxi: { tall: 44, draw(c, w, h) {
      const g = h * Q; c.lineJoin = 'round';
      box(c, -w, -g - 12, 2 * w, 2 * g + 8, 17, '#c98a10'); box(c, -w, -g - 14, 2 * w, 2 * g - 6, 17, '#ffc524');
      c.fillStyle = '#17212a'; for (const x of [-w * .62, w * .62]) { c.beginPath(); c.ellipse(x, g - 6, 13, 12, 0, 0, 7); c.fill(); } c.fillStyle = '#8c9aa3'; for (const x of [-w * .62, w * .62]) { c.beginPath(); c.arc(x, g - 6, 5, 0, 7); c.fill(); }
      c.fillStyle = '#17212a'; c.fillRect(-w + 3, g - 22, 2 * w - 6, 4);
      box(c, -w * .5, -g - 34, w * 1.02, 2 * g + 6, 15, '#1b2c38'); box(c, -w * .43, -g - 40, w * .88, 2 * g - 14, 13, '#ffd75a');
      c.fillStyle = 'rgba(170,225,240,.5)'; c.beginPath(); c.moveTo(-w * .4, g - 30); c.lineTo(-w * .02, g - 30); c.lineTo(-w * .02, g - 47); c.lineTo(-w * .33, g - 47); c.fill(); c.beginPath(); c.moveTo(w * .04, g - 30); c.lineTo(w * .43, g - 30); c.lineTo(w * .36, g - 47); c.lineTo(w * .04, g - 47); c.fill();
      box(c, -19, -g - 38, 38, 15, 4, '#fff3cf'); c.fillStyle = '#7a2d12'; c.font = `700 13px ${SIGN}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('TAXI', 0, -g - 30);
      for (const y of [-g + 2, g - 22]) { box(c, w - 6, y, 7, 13, 3, '#fffbe0'); box(c, -w - 1, y, 6, 12, 3, RED); }
    }, light(c, w, h) { glow(c, w + 74, 0, 90, 44, '#fff0b8', .42); glow(c, -w - 22, 4, 50, 34, RED, .4); } },
    stall: { tall: 62, draw(c, w, h) {
      const g = h * Q; box(c, -w + 4, -g - 10, 2 * w - 8, 2 * g + 10, 4, '#4a2616'); box(c, -w + 4, g - 32, 2 * w - 8, 32, 4, '#7d3d1c');
      c.fillStyle = '#ffd98f'; c.fillRect(-w + 8, g - 47, 2 * w - 16, 17);
      for (const [x, k] of [[-34, '#b9c6cc'], [-10, '#8d9ba3'], [16, '#b9c6cc'], [36, '#d55b3c']]) box(c, x - 8, g - 42, 16, 11, 3, k);
      c.fillStyle = '#5b2a12'; c.font = `700 17px ${SIGN}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffd98f'; c.fillText('LOOP NOODLES', 0, g - 15);
      const top = -g - 62, bottom = g - 45, n = 7, sw = 2 * w / n;
      for (let i = 0; i < n; i++) { const x = -w + i * sw; c.fillStyle = i % 2 ? '#f6e7cf' : '#e0394a'; c.beginPath(); c.moveTo(x, top + 8); c.lineTo(x + sw + .5, top + 8); c.lineTo(x + sw + .5, bottom); c.arc(x + sw / 2, bottom, sw / 2, 0, PI); c.lineTo(x, top + 8); c.fill(); }
      const s = c.createLinearGradient(0, top, 0, bottom); s.addColorStop(0, 'rgba(8,16,26,.5)'); s.addColorStop(.6, 'rgba(8,16,26,.05)'); c.fillStyle = s; c.fillRect(-w, top + 8, 2 * w, bottom - top - 8);
      c.shadowColor = AMBER; c.shadowBlur = 12; c.fillStyle = '#fff2c4'; for (const x of [-w * .7, 0, w * .7]) { c.beginPath(); c.arc(x, bottom + 11, 3.6, 0, 7); c.fill(); } c.shadowBlur = 0;
    }, light(c, w, h) { glow(c, 0, h * Q + 14, 120, 58, AMBER, .5); } },
    vend: { tall: 58, draw(c, w, h) {
      const g = h * Q; box(c, -w, -g - 58, 2 * w, 2 * g + 58, 6, '#0f3a4a'); box(c, -w, -g - 58, 2 * w, 2 * g, 6, '#1d5a6d');
      const y = g - 56; box(c, -w + 4, y, 2 * w - 8, 36, 3, '#eafcff'); const cans = [RED, '#2f9e6e', '#f0a51d', '#3b6fd4', '#c44a9a'];
      for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) box(c, -w + 7 + i * (2 * w - 14) / 6, y + 4 + r * 16, 6, 12, 2, cans[(i * 2 + r * 3) % 5]);
      box(c, -w + 6, g - 16, 2 * w - 12, 9, 3, '#06141a'); c.fillStyle = MINT; c.fillRect(w - 11, g - 14, 3, 4);
    }, light(c, w, h) { glow(c, 0, h * Q + 16, 82, 50, '#aef0ff', .55); } },
    crate: { tall: 40, draw(c, w, h) {
      const g = h * Q; box(c, -w, -g - 40, 2 * w, 2 * g + 40, 4, '#1c3f7a'); box(c, -w, -g - 40, 2 * w, 2 * g, 4, '#3a6fc0');
      c.strokeStyle = '#122a55'; c.lineWidth = 3; for (let i = 0; i < 2; i++) { box(c, -w + 4, g - 37 + i * 18, 2 * w - 8, 14, 3); c.stroke(); } c.fillStyle = '#122a55'; for (let i = 0; i < 2; i++) for (let j = 0; j < 5; j++) c.fillRect(-w + 9 + j * (2 * w - 18) / 5, g - 33 + i * 18, 5, 6);
      c.strokeStyle = 'rgba(255,255,255,.2)'; box(c, -w + 5, -g - 35, 2 * w - 10, 2 * g - 10, 3); c.stroke();
    }, light() {} },
  };

  // One picture per taxi, stall and so on, at the size the screen needs.
  MA.thing = (b, s) => { const T = THINGS[b.kind], pad = 16, c = canvas((2 * b.w + 2 * pad) * s, (2 * b.h * Q + T.tall + 2 * pad) * s), g = c.getContext('2d'); g.scale(s, s); g.translate(b.w + pad, b.h * Q + T.tall + pad); T.draw(g, b.w, b.h); return { c, x: b.x - b.w - pad, y: b.y * Q - b.h * Q - T.tall - pad, foot: b.y + b.h, kind: b.kind }; };

  // The whole street. `area` is the rectangle to cover, measured from the middle of the road; s is the scale.
  MA.street = (w, s, area) => {
    const W = MA.HALF_W * w.f, H = MA.HALF_H * w.f, rnd = MA.seeded(w.map.length * 97 + 5), out = canvas(area.w, area.h), c = out.getContext('2d'), y0 = -H * Q;
    const place = c => { c.setTransform(s, 0, 0, s, -area.x, -area.y); }; place(c);
    const far = max(4000, area.w / s);
    c.fillStyle = '#0a1419'; c.fillRect(-far, -far, 2 * far, 2 * far);
    // pavement around the road
    c.fillStyle = '#1a272e'; c.fillRect(-far, y0, 2 * far, far); c.strokeStyle = '#121d23'; c.lineWidth = 2; c.beginPath(); for (let x = -W - 1512; x < W + 1500; x += 54) { c.moveTo(x, y0); c.lineTo(x, y0 + 2 * H + 1500); } for (let y = y0; y < H * Q + 1200; y += 40) { c.moveTo(-far, y); c.lineTo(far, y); } c.stroke();
    // the road
    const road = () => { c.beginPath(); c.roundRect(-W, y0, 2 * W, 2 * H * Q, [0, 0, 18, 18]); };
    c.save(); road(); const g = c.createLinearGradient(0, y0, 0, -y0); g.addColorStop(0, '#1a2c36'); g.addColorStop(1, '#101d24'); c.fillStyle = g; c.fill(); c.clip();
    for (let i = 0; i < 2600; i++) { c.fillStyle = rnd() < .5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.16)'; c.fillRect((rnd() * 2 - 1) * W, (rnd() * 2 - 1) * H * Q, 1 + rnd() * 2.4, 1 + rnd() * 1.4); }
    c.fillStyle = 'rgba(214,232,238,.17)'; for (let i = 0; i < 9; i++) c.fillRect(-W * .52 + i * 30 - 130, H * Q - 78, 17, 78); for (let i = 0; i < 9; i++) c.fillRect(W * .52 + i * 30 - 110, y0, 17, 74); // zebra crossings
    c.fillStyle = 'rgba(255,196,60,.2)'; for (let x = -W + 30; x < W; x += 110) c.fillRect(x, -3, 58, 6);
    // puddles
    const pools = []; for (let i = 0; i < 9; i++) { const x = (rnd() * 2 - 1) * W * .9, y = (rnd() * 2 - 1) * H * Q * .85; for (let j = 0; j < 4; j++) pools.push([x + (rnd() - .5) * 90, y + (rnd() - .5) * 26, 34 + rnd() * 44, 11 + rnd() * 15]); }
    const puddles = () => { c.beginPath(); for (const [x, y, rx, ry] of pools) { c.moveTo(x + rx, y); c.ellipse(x, y, rx, ry, 0, 0, 7); } }; puddles(); c.strokeStyle = 'rgba(170,215,230,.16)'; c.lineWidth = 3; c.stroke(); { const g = c.createLinearGradient(0, y0, 0, -y0); g.addColorStop(0, '#2c4653'); g.addColorStop(1, '#1a3140'); c.fillStyle = g; c.fill(); }
    // light from the stalls, taxis and signs lying on the wet road
    c.globalCompositeOperation = 'lighter'; for (const [, x, , size, color] of SIGNS) glow(c, x * W, y0 + 10, 190, 150, color, .3);
    for (const b of w.boxes) { c.save(); c.translate(b.x, b.y * Q); THINGS[b.kind].light(c, b.w, b.h); c.restore(); } c.globalCompositeOperation = 'source-over';
    for (const b of w.boxes) { c.fillStyle = 'rgba(2,8,12,.5)'; c.beginPath(); c.ellipse(b.x, (b.y + b.h * .6) * Q, b.w + 10, b.h * Q * .8 + 6, 0, 0, 7); c.fill(); }
    c.restore();
    // the kerb, painted so that everyone can see where the street ends
    c.save(); c.lineWidth = 11; c.strokeStyle = '#e8edf0'; const kerb = () => { c.beginPath(); c.moveTo(-W - 5, y0); c.lineTo(-W - 5, H * Q - 8); c.arcTo(-W - 5, H * Q + 5, -W + 10, H * Q + 5, 14); c.lineTo(W - 10, H * Q + 5); c.arcTo(W + 5, H * Q + 5, W + 5, H * Q - 10, 14); c.lineTo(W + 5, y0); };
    c.globalAlpha = .75; kerb(); c.stroke(); c.setLineDash([34, 34]); c.strokeStyle = '#d4313f'; kerb(); c.stroke(); c.restore();
    // shops along the back
    c.save(); c.translate(0, y0); shops(c, W + 26); signs(c, W); c.restore();
    const fade = c.createLinearGradient(0, y0 - WALL, 0, y0 - WALL - 120); fade.addColorStop(0, '#0a141900'); fade.addColorStop(1, '#0a1419'); c.fillStyle = '#060d11'; c.fillRect(-far, y0 - WALL - far, 2 * far, far); // the night above the roofs
    for (const d of [-1, 1]) { const g = c.createLinearGradient(d * (W + 20), 0, d * (W + 340), 0); g.addColorStop(0, '#060d1100'); g.addColorStop(1, '#060d11'); c.fillStyle = g; c.fillRect(d < 0 ? -far : W + 20, y0 - 2, far - W - 20, far); c.fillStyle = '#060d11'; c.fillRect(d < 0 ? -far : W + 26, y0 - WALL, far - W - 26, WALL); }
    { const g = c.createLinearGradient(0, H * Q + 10, 0, H * Q + 170); g.addColorStop(0, '#060d1100'); g.addColorStop(1, '#060d11'); c.fillStyle = g; c.fillRect(-far, H * Q + 10, 2 * far, far); }

    // What the signs look like upside down in the wet road: squashed small and stretched again, which blurs it.
    const deep = WALL * 2.5, small = canvas(W * 2 * .06, 10), t = small.getContext('2d'), big = canvas(2 * W, WALL), bc = big.getContext('2d'); bc.translate(W, WALL); for (const [text, x, y, size, color] of SIGNS) { bc.font = `${size * 1.15}px ${NEON}`; bc.textAlign = 'center'; bc.textBaseline = 'middle'; bc.fillStyle = bc.strokeStyle = color; bc.lineWidth = 7; bc.strokeText(text, x * W, -y); } bc.globalAlpha = .3; for (const [x, w] of lit) { bc.fillStyle = '#ff9d3c'; bc.fillRect(x, -46, w, 46); }
    t.translate(0, 10); t.scale(1, -1); t.imageSmoothingQuality = 'high'; t.globalCompositeOperation = 'lighter'; for (let i = 0; i < 2; i++) t.drawImage(big, 0, 0, small.width, 10);
    const shine = canvas(2 * W * min(s, 1.2), deep * min(s, 1.2)), r = shine.getContext('2d'); r.imageSmoothingQuality = 'high'; r.drawImage(small, 0, 0, shine.width, shine.height);
    r.globalCompositeOperation = 'destination-in'; const m = r.createLinearGradient(0, 0, 0, shine.height); m.addColorStop(0, '#000'); m.addColorStop(.45, 'rgba(0,0,0,.6)'); m.addColorStop(1, 'rgba(0,0,0,0)'); r.fillStyle = m; r.fillRect(0, 0, shine.width, shine.height);
    c.save(); road(); c.clip(); puddles(); c.clip(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1; c.drawImage(shine, -W, y0, 2 * W, deep); c.restore();
    return { c: out, shine, deep };
  };
  Object.assign(MA, { Q, WALL, NEON, SIGN, INKS: { RED, AMBER, MINT, ICE, ROSE }, glow, canvas, tube });
}
