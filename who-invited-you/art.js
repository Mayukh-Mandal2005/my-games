// All the pictures, drawn in code: guests, furniture, the courtyard and the lights.
// Everything is drawn once at the size of your screen and then reused, which keeps slow laptops smooth.
var WY = globalThis.WY || (globalThis.WY = {});
{
  const { W, H, SPOTS, GATE, FLOOR } = WY, TAU = Math.PI * 2;
  const SKIN = ['#8d5a3b', '#a86f48', '#c58a5e', '#e0ad82'], HAIR = '#2a1620';
  // main colour, second colour, trim
  const SETS = [['#e0245e', '#ffb21a', '#ffe08a'], ['#ff8a1f', '#c2185b', '#fff0c2'], ['#7b2fa8', '#ff9ec4', '#ffd35c'], ['#19a974', '#ffd23f', '#fff0c2'], ['#fff1d6', '#d6336c', '#f0b429'], ['#2563c9', '#ffc94d', '#ffe9a8'], ['#ffcf33', '#c7254e', '#fff6d8'], ['#a11638', '#f6b73c', '#ffe08a']];
  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
  const blob = (c, x, y, rx, ry, f) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill(); };
  const poly = (c, f, ...p) => { c.fillStyle = f; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
  const line = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };

  // ---------------- people ---------------- feet at (0, 0), about 68 tall, facing right
  // Frames: 0 standing, 1 to 4 walking, 5 to 8 dancing.
  const FR = [[0, 0, 0, 0, 0], [0, 5, 6, -6, .02], [2, 0, 0, 0, 0], [0, -5, -6, 6, -.02], [2, 0, 0, 0, 0], [1, 2, -30, -8, .1], [5, 0, -36, -36, 0], [1, -2, -8, -30, -.1], [4, 0, -20, -20, .05]];
  function person(c, look, frame, kind) {
    const type = Math.floor(look / 32) % 5, set = SETS[Math.floor(look / 4) % 8], skin = SKIN[look % 4], [bob, leg, al, ar, tilt] = FR[frame];
    let [a, b, g] = set, lady = type < 2;
    if (kind === 'aunty') { a = '#d4145a'; b = '#7a0f46'; g = '#ffd35c'; lady = true; }
    c.save(); if (kind === 'aunty') c.scale(1.22, 1.16); if (kind === 'cousin') c.scale(.86, .82);
    const arm = (x, lift, col, side) => { // hand height follows `lift`
      const hx = x + side * (lift < -15 ? 7 : 4), hy = -24 + lift * .95 - bob; line(c, col, 6, x, -40 - bob, x + side * 5, (-40 + hy + bob) / 2 - bob, hx, hy); blob(c, hx, hy, 3, 3, skin); if (lady) line(c, g, 1.6, hx - 2.5, hy + 3.5, hx + 2.5, hy + 3.5);
    };
    const under = !lady && kind !== 'cousin';
    if (kind === 'cousin') { line(c, skin, 5, -5, -14, -5 - leg * .7, -3); line(c, skin, 5, 5, -14, 5 + leg * .7, -3); blob(c, -5 - leg * .7 + 2, -2, 5.5, 3, '#ff3d7f'); blob(c, 5 + leg * .7 + 2, -2, 5.5, 3, '#ff3d7f'); }
    else if (under) { const t = type === 4 ? '#3a2b4a' : type === 3 ? b : '#fff4e2'; line(c, t, 8, -5, -20, -5 - leg, -5); line(c, t, 8, 5, -20, 5 + leg, -5); blob(c, -4 - leg, -2.5, 6, 3, '#5a2a1c'); blob(c, 6 + leg, -2.5, 6, 3, '#5a2a1c'); }
    else { blob(c, -4 - leg, -2, 5, 2.6, g); blob(c, 5 + leg, -2, 5, 2.6, g); }
    c.translate(0, -bob); c.rotate(tilt); c.translate(0, bob);
    const back = al, sleeve = kind === 'cousin' ? '#19c2c2' : lady ? b : a;
    arm(-11, back, sleeve, -1);
    // body
    if (kind === 'cousin') { c.fillStyle = '#2b4a9b'; rr(c, -9.5, -22 - bob, 19, 11, 3); c.fill(); c.fillStyle = '#19c2c2'; rr(c, -11, -44 - bob, 22, 25, 7); c.fill(); poly(c, '#ffe14d', -4, -36 - bob, 5, -36 - bob, 1, -30 - bob, 6, -30 - bob, -3, -22 - bob, 0, -28 - bob, -5, -28 - bob); }
    else if (lady) {
      const w = type === 1 && kind !== 'aunty' ? 22 : 15, s = leg * .8;
      c.fillStyle = a; c.beginPath(); c.moveTo(-8, -32 - bob); c.quadraticCurveTo(-w * .75, -18, -w + s * .3, -4); c.quadraticCurveTo(0, 2, w + s * .3, -4); c.quadraticCurveTo(w * .75, -18, 8, -32 - bob); c.fill();
      c.strokeStyle = g; c.lineWidth = 3; c.beginPath(); c.moveTo(-w + 1 + s * .3, -6.5); c.quadraticCurveTo(0, -.5, w - 1 + s * .3, -6.5); c.stroke();
      if (type === 1 && kind !== 'aunty') for (const k of [-.5, 0, .5]) blob(c, k * w, -13 + Math.abs(k) * -2, 2, 2.6, g); else for (const k of [-5, 0, 5]) line(c, '#0002', 1, k * .6, -27, k * 1.3, -7);
      c.fillStyle = b; rr(c, -10, -45 - bob, 20, 16, 6); c.fill(); c.fillStyle = skin; rr(c, -7.5, -31 - bob, 15, 3.4, 1); c.fill();
      c.strokeStyle = a; c.lineWidth = 8; c.lineCap = 'butt'; c.beginPath(); c.moveTo(9, -29 - bob); c.quadraticCurveTo(2, -36 - bob, -7, -45 - bob); c.stroke(); c.strokeStyle = g; c.lineWidth = 1.6; c.beginPath(); c.moveTo(11.5, -32 - bob); c.quadraticCurveTo(5, -39 - bob, -4, -47 - bob); c.stroke();
      c.fillStyle = a; c.beginPath(); c.moveTo(-10, -45 - bob); c.quadraticCurveTo(-17, -30, -15 - s * .5, -14); c.lineTo(-9 - s * .5, -13); c.lineTo(-7, -42 - bob); c.fill();
    } else {
      const low = type === 3 ? -13 : type === 4 ? -21 : -16;
      c.fillStyle = a; c.beginPath(); c.moveTo(-10, -45 - bob); c.quadraticCurveTo(0, -49 - bob, 10, -45 - bob); c.lineTo(type === 4 ? 10.5 : 13, low); c.quadraticCurveTo(0, low + 3, type === 4 ? -10.5 : -13, low); c.fill();
      if (type === 2) { c.fillStyle = b; c.beginPath(); c.moveTo(-10.5, -45 - bob); c.lineTo(-2, -46 - bob); c.lineTo(-1, -25); c.lineTo(-11.5, -25); c.fill(); c.beginPath(); c.moveTo(10.5, -45 - bob); c.lineTo(3, -46 - bob); c.lineTo(2, -25); c.lineTo(11.5, -25); c.fill(); }
      if (type === 3) { line(c, g, 2, 0, -46 - bob, 0, low + 1); for (let i = 0; i < 4; i++) blob(c, 3.5, -42 - bob + i * 6, 1.1, 1.1, g); c.strokeStyle = g; c.lineWidth = 2; c.beginPath(); c.moveTo(-12.5, low - 1.5); c.quadraticCurveTo(0, low + 1.5, 12.5, low - 1.5); c.stroke(); line(c, b, 4, -8, -45 - bob, 5, -30, 9, low + 2); }
      if (type === 4) { poly(c, '#fff6e6', -4, -47 - bob, 4, -47 - bob, 0, -33 - bob); line(c, b, 2.6, 0, -45 - bob, 0, -36 - bob); line(c, '#0003', 1.2, 0, -33 - bob, 0, low); blob(c, 6, -39 - bob, 2, 2, g); }
    }
    arm(11, ar, sleeve, 1);
    // head
    const y = -55 - bob; c.fillStyle = skin; rr(c, -3.4, -49 - bob, 6.8, 7, 2); c.fill();
    if (lady) { blob(c, -6, y - 1, 9, 10, HAIR); blob(c, -10, y - 5, 6, 6, HAIR); for (const [dx, dy] of [[-14, -8], [-11, -11], [-15, -4]]) blob(c, dx, y + dy, 2.1, 2.1, kind === 'aunty' ? '#fff8e6' : g); }
    blob(c, 0, y, 9.6, 10.2, skin); blob(c, -8.8, y + 1, 2.4, 2.8, skin);
    c.fillStyle = HAIR; c.beginPath();
    if (lady) { c.moveTo(-9.8, y + 1); c.quadraticCurveTo(-11, y - 12, 1, y - 11.4); c.quadraticCurveTo(10, y - 11, 9.8, y - 1); c.quadraticCurveTo(6, y - 7, 2, y - 8.5); c.quadraticCurveTo(-6, y - 7, -9.8, y + 1); }
    else { c.moveTo(-9.8, y + 1); c.quadraticCurveTo(-12, y - 13, 1, y - 12.4); c.quadraticCurveTo(12, y - 12, 9.6, y - 2); c.quadraticCurveTo(7, y - 7, 1, y - 6); c.quadraticCurveTo(-6, y - 6, -8, y + 1); }
    c.fill();
    if (type === 3 && !kind) { c.fillStyle = b; c.beginPath(); c.moveTo(-11, y - 3); c.quadraticCurveTo(-14, y - 17, 1, y - 17.5); c.quadraticCurveTo(14, y - 16, 11, y - 3); c.quadraticCurveTo(0, y - 9, -11, y - 3); c.fill(); for (const k of [-3.5, 0, 3.5]) { c.strokeStyle = '#0002'; c.lineWidth = 1; c.beginPath(); c.moveTo(-9, y - 7 + k); c.quadraticCurveTo(1, y - 14 + k, 10, y - 5 + k); c.stroke(); } blob(c, 2, y - 11, 2.4, 3, g); poly(c, g, 1, y - 13, 3, y - 13, 4, y - 23, 0, y - 21); }
    blob(c, 0, y + .5, 1.3, 1.7, '#2a1620'); blob(c, 6, y + .5, 1.3, 1.7, '#2a1620');
    if (lady) blob(c, 3.2, y - 4, 1.2, 1.2, '#d4145a');
    if (type === 2 && !kind && look % 3 === 0) { c.fillStyle = HAIR; c.beginPath(); c.ellipse(3.2, y + 4, 4.6, 1.6, 0, 0, TAU); c.fill(); }
    if (kind === 'aunty') { c.strokeStyle = '#3a1030'; c.lineWidth = 1.5; for (const k of [-.4, 6.6]) { c.beginPath(); c.arc(k, y + .5, 3.7, 0, TAU); c.fillStyle = '#ffffff55'; c.fill(); c.stroke(); } line(c, '#2a1620', 1.6, -3.5, y - 5.6, 1.4, y - 4); line(c, '#2a1620', 1.6, 9.4, y - 5.6, 5, y - 4); c.strokeStyle = '#7c1f2f'; c.lineWidth = 1.5; c.beginPath(); c.arc(3.2, y + 8, 2.8, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); line(c, '#ffd35c', 2.4, -6, -46 - bob, 0, -41 - bob, 7, -46 - bob); c.fillStyle = '#ffb21a'; rr(c, 11, -24 - bob + ar * .9, 14, 11, 3); c.fill(); c.strokeStyle = '#7a0f46'; c.lineWidth = 1.6; c.beginPath(); c.arc(18, -24 - bob + ar * .9, 4, Math.PI, 0); c.stroke(); }
    else if (kind === 'cousin') { line(c, '#1a1030', 1.6, -8, y - .5, 9, y - .5); c.fillStyle = '#1a1030'; rr(c, -3.6, y - 3, 6.4, 5.4, 2); c.fill(); rr(c, 3.8, y - 3, 6, 5.4, 2); c.fill(); c.fillStyle = '#ffb21a'; c.beginPath(); c.arc(0, y - 4, 10.4, Math.PI, 0); c.fill(); rr(c, 5, y - 6, 11, 3.4, 1.7); c.fill(); c.strokeStyle = '#7c1f2f'; c.lineWidth = 1.5; c.beginPath(); c.arc(3.4, y + 3.4, 3, .3, 2.6); c.stroke(); }
    else { c.strokeStyle = '#7c1f2f'; c.lineWidth = 1.4; c.beginPath(); c.arc(3.2, y + 3.6, 2.8, .35, 2.7); c.stroke(); }
    c.restore();
  }

  // ---------------- furniture ---------------- origin on the ground at the middle of the front edge
  const garland = (c, x0, y0, x1, y1, sag, n = 9) => { for (let i = 0; i <= n; i++) { const t = i / n; blob(c, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag, 4.6, 4.6, i % 3 === 1 ? '#fff3cf' : i % 2 ? '#ff8a1f' : '#ffb21a'); } };
  const cloth = (c, w, h, d, top, side, trim) => { // a table: width, height, depth
    c.fillStyle = side; rr(c, -w / 2, -h, w, h, 4); c.fill(); for (let i = 0; i < w / 18; i++) { c.fillStyle = '#0000001c'; c.fillRect(-w / 2 + 6 + i * 18, -h + 6, 5, h - 6); }
    c.fillStyle = trim; for (let i = 0; i < w / 14; i++) { c.beginPath(); c.arc(-w / 2 + 7 + i * 14, -h + 2, 7, 0, Math.PI); c.fill(); }
    c.fillStyle = top; rr(c, -w / 2 - 4, -h - d, w + 8, d + 4, 6); c.fill();
  };
  const PROPS = {
    stage: { x: 900, y: 325, w: 440, h: 330, draw(c, mess) {
      c.fillStyle = '#7a0f46'; rr(c, -210, -34, 420, 34, 6); c.fill(); c.fillStyle = '#ffb21a'; c.fillRect(-210, -34, 420, 5); for (let i = 0; i < 15; i++) blob(c, -196 + i * 28, -14, 5, 5, i % 2 ? '#ffd35c' : '#e0245e');
      c.fillStyle = '#c2185b'; rr(c, -206, -96, 412, 64, 8); c.fill(); c.fillStyle = '#d4145a'; rr(c, -120, -92, 240, 58, 8); c.fill();
      c.fillStyle = '#8f1257'; c.beginPath(); c.moveTo(-150, -86); c.lineTo(-150, -230); c.quadraticCurveTo(0, -330, 150, -230); c.lineTo(150, -86); c.fill();
      for (let i = -3; i <= 3; i++) { c.fillStyle = i % 2 ? '#a81a68' : '#981460'; c.beginPath(); c.moveTo(i * 40 - 20, -86); c.lineTo(i * 40 - 14, -262 + Math.abs(i) * 14); c.lineTo(i * 40 + 14, -262 + Math.abs(i) * 14); c.lineTo(i * 40 + 20, -86); c.fill(); }
      const halo = c.createRadialGradient(0, -170, 10, 0, -170, 130); halo.addColorStop(0, '#ffe9a8cc'); halo.addColorStop(1, '#ffe9a800'); c.fillStyle = halo; c.fillRect(-150, -300, 300, 220);
      c.fillStyle = '#ffb21a'; rr(c, -78, -158, 156, 62, 26); c.fill(); c.fillStyle = '#e8921a'; rr(c, -84, -112, 168, 28, 12); c.fill(); c.fillStyle = '#c7254e'; rr(c, -66, -148, 132, 46, 18); c.fill();
      c.save(); c.translate(-26, -84); person(c, 3 * 32 + 4 * 4 + 2, mess ? 6 : 0); c.restore(); c.save(); c.translate(26, -84); c.scale(-1, 1); person(c, 32 + 2, mess ? 6 : 0); c.restore();
      if (mess) { c.save(); c.translate(0, -92); person(c, 2 * 32 + 5 * 4 + 1, 5); c.restore(); }
      for (const x of [-170, 170]) { c.fillStyle = '#fff1d6'; rr(c, x - 9, -250, 18, 220, 5); c.fill(); c.fillStyle = '#ffb21a'; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(x - 9, -232 + i * 36); c.lineTo(x + 9, -246 + i * 36); c.lineTo(x + 9, -238 + i * 36); c.lineTo(x - 9, -224 + i * 36); c.fill(); } }
      c.fillStyle = '#e0245e'; c.beginPath(); c.moveTo(-196, -240); c.quadraticCurveTo(0, -346, 196, -240); c.lineTo(196, -214); c.quadraticCurveTo(0, -300, -196, -214); c.fill();
      for (let i = 0; i < 14; i++) { const t = i / 13, x = -186 + t * 372, y = -222 - Math.sin(t * Math.PI) * 44; c.fillStyle = i % 2 ? '#ffb21a' : '#fff1d6'; c.beginPath(); c.arc(x, y, 14, 0, Math.PI); c.fill(); }
      garland(c, -170, -200, 0, -236, 34, 13); garland(c, 0, -236, 170, -200, 34, 13); garland(c, -176, -205, -176, -110, 0, 9); garland(c, 176, -205, 176, -110, 0, 9);
    } },
    dj: { x: 330, y: 302, w: 270, h: 190, draw(c, mess) {
      for (const x of [-98, 98]) { c.fillStyle = '#3b1d4d'; rr(c, x - 27, -128, 54, 128, 7); c.fill(); c.fillStyle = '#54306b'; rr(c, x - 27, -128, 54, 8, 4); c.fill(); for (const [y, r] of [[-96, 14], [-44, 21]]) { blob(c, x, y, r, r, '#1c0d28'); blob(c, x, y, r * .72, r * .72, '#6d4487'); blob(c, x, y, r * .28, r * .28, '#ffb21a'); } }
      c.save(); c.translate(0, -36); person(c, 2 * 32 + 3 * 4 + 1, mess ? 6 : 5); c.restore();
      line(c, '#1c0d28', 4, -10, -102, 0, -108, 10, -102); blob(c, -10, -95, 4, 6, '#ff3d7f'); blob(c, 11, -95, 4, 6, '#ff3d7f');
      cloth(c, 138, 52, 14, '#4b2a63', mess ? '#c7254e' : '#0fb5ae', '#ffd35c'); blob(c, -34, -58, 21, 7, '#170a20'); blob(c, 34, -58, 21, 7, '#170a20'); blob(c, -34, -58, 6, 2.4, '#ff3d7f'); blob(c, 34, -58, 6, 2.4, '#ffb21a');
    } },
    gifts: { x: 1470, y: 302, w: 280, h: 170, draw(c, mess) {
      cloth(c, 218, 46, 26, '#fff1d6', '#c7254e', '#ffb21a');
      const box = (x, y, w, h, a, b, r = 0) => { c.save(); c.translate(x, y); c.rotate(r); c.fillStyle = a; rr(c, -w / 2, -h, w, h, 3); c.fill(); c.fillStyle = '#ffffff30'; c.fillRect(-w / 2, -h, w, 5); c.fillStyle = b; c.fillRect(-4, -h, 8, h); c.fillRect(-w / 2, -h * .62, w, 6); blob(c, -7, -h - 4, 8, 5, b); blob(c, 7, -h - 4, 8, 5, b); c.restore(); };
      const m = mess ? 1 : 0; box(-66, -56, 58, 46, '#7b2fa8', '#ffd23f', m * .5); box(8, -54, 66, 60, '#19a974', '#fff1d6', m * -.35); box(74, -58, 48, 36, '#ff8a1f', '#c7254e', m * .9); box(-32 + m * 80, -98 + m * 30, 40, 30, '#e0245e', '#ffe08a', m * -1.2); if (!mess) box(20, -114, 34, 24, '#2563c9', '#ffc94d'); else box(-108, -2, 34, 24, '#2563c9', '#ffc94d', 1.8);
    } },
    sweets: { x: 300, y: 620, w: 250, h: 130, draw(c, mess) {
      cloth(c, 206, 42, 30, '#ffe7b0', '#7b2fa8', '#ffd23f');
      for (const [x, n] of [[-62, 0], [0, 1], [62, 2]]) {
        blob(c, x, -54, 27, 9, '#e8b23a'); blob(c, x, -56, 23, 7, '#fff1c9');
        if (mess && n !== 1) { for (const k of [-9, 3, 11]) blob(c, x + k, -56, 1.6, 1.2, '#d98a1a'); continue; }
        if (n === 1) { for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? '#ff9ec4' : '#fff8ec'; c.save(); c.translate(x - 14 + i * 7, -60 + (i % 2) * 3); c.rotate(.7); c.fillRect(-4, -4, 8, 8); c.restore(); } }
        else for (const [dx, dy] of [[-14, 0], [-5, 2], [5, 2], [14, 0], [-9, -8], [0, -7], [9, -8], [-5, -15], [5, -15], [0, -22]]) { blob(c, x + dx, -59 + dy, 5.6, 5.4, '#f08c1a'); blob(c, x + dx - 1.5, -61 + dy, 2, 1.7, '#ffc15c'); }
      }
    } },
    juice: { x: 1500, y: 620, w: 260, h: 190, draw(c, mess) {
      for (const x of [-100, 100]) { c.fillStyle = '#fff1d6'; c.fillRect(x - 4, -140, 8, 140); }
      cloth(c, 206, 46, 24, '#ffe7b0', '#e8621a', '#fff1d6');
      const j = mess ? '#e02a1f' : '#ffb21a'; for (const x of [-58, 48]) { c.fillStyle = '#ffffff55'; rr(c, x - 17, -104, 34, 46, 7); c.fill(); c.fillStyle = j; rr(c, x - 14, -92, 28, 32, 5); c.fill(); c.fillStyle = '#fff1d6'; rr(c, x - 19, -109, 38, 7, 3); c.fill(); }
      for (let i = 0; i < 5; i++) { const x = -26 + i * 12; poly(c, j, x - 5, -70, x + 5, -70, x + 3.5, -54, x - 3.5, -54); line(c, '#e0245e', 1.6, x, -68, x + 4, -80); }
      if (mess) for (const [x, y] of [[-58, -116], [48, -116]]) { c.strokeStyle = '#d3122a'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, 8, .3, 2.4); c.stroke(); }
      for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#fff1d6' : '#19a974'; c.beginPath(); c.moveTo(-112 + i * 28, -168); c.lineTo(-84 + i * 28, -168); c.lineTo(-84 + i * 28, -138); c.arc(-98 + i * 28, -138, 14, 0, Math.PI); c.fill(); }
    } },
    fountain: { x: 330, y: 1025, w: 270, h: 190, draw(c, mess) {
      blob(c, 0, -42, 108, 42, '#e7a77a'); blob(c, 0, -52, 108, 42, '#ffd0a3'); blob(c, 0, -52, 94, 34, '#0a8f9c'); blob(c, 0, -50, 84, 28, '#22b8c4'); blob(c, -24, -56, 34, 9, '#7be3e6');
      c.fillStyle = '#f0b585'; rr(c, -9, -116, 18, 66, 5); c.fill(); blob(c, 0, -112, 42, 13, '#e7a77a'); blob(c, 0, -116, 42, 13, '#ffd0a3'); blob(c, 0, -116, 34, 9, '#22b8c4');
      c.strokeStyle = '#d9fbff'; c.lineWidth = 3.4; c.lineCap = 'round'; for (const k of [-1, -.45, .45, 1]) { c.beginPath(); c.moveTo(0, -140); c.quadraticCurveTo(k * 32, -160, k * 58, -58 + Math.abs(k) * 6); c.stroke(); }
      for (let i = 0; i < 9; i++) blob(c, Math.cos(i * .7) * 66, -50 + Math.sin(i * .7) * 20, 4, 2.6, i % 2 ? '#ff3d7f' : '#ffb21a');
      if (mess) for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 20 + (i * 37 % 78); blob(c, Math.cos(a) * r, -62 + Math.sin(a) * r * .32 - (i % 4) * 6, 15 - i % 5, 14 - i % 5, i % 3 ? '#ffffff' : '#e3f4ff'); }
    } },
    shoes: { x: 690, y: 937, w: 190, h: 110, draw(c, mess) {
      c.fillStyle = '#8c4a2a'; rr(c, -75, -72, 150, 72, 5); c.fill(); for (const y of [-64, -34]) { c.fillStyle = '#4d2314'; rr(c, -68, y, 136, 26, 3); c.fill(); }
      const shoe = (x, y, f, s = 1) => { c.fillStyle = f; c.beginPath(); c.moveTo(x - 9 * s, y); c.lineTo(x - 9 * s, y - 9 * s); c.quadraticCurveTo(x - 2 * s, y - 9 * s, x + 2 * s, y - 5 * s); c.quadraticCurveTo(x + 9 * s, y - 5 * s, x + 12 * s, y - 9 * s); c.quadraticCurveTo(x + 13 * s, y, x + 8 * s, y); c.fill(); };
      ['#e0245e', '#2563c9', '#19a974', '#ffcf33', '#7b2fa8', '#ff8a1f'].forEach((f, i) => { const x = -56 + (i % 3) * 44, y = i < 3 ? -40 : -10; shoe(x, y, f); shoe(x + 14, y, f); });
      c.fillStyle = '#d4145a'; rr(c, -34, -82, 68, 11, 5); c.fill(); if (!mess) { shoe(-13, -82, '#ffd35c', 1.5); shoe(12, -82, '#ffd35c', 1.5); } else { c.strokeStyle = '#fff1d6'; c.lineWidth = 2.4; c.setLineDash([5, 5]); rr(c, -26, -102, 52, 18, 5); c.stroke(); c.setLineDash([]); }
    } },
    cake: { x: 1160, y: 952, w: 170, h: 190, draw(c, mess) {
      cloth(c, 104, 40, 20, '#fff1d6', '#d4145a', '#ffe08a');
      const tier = (y, w, h, f) => { c.fillStyle = f; rr(c, -w / 2, y - h, w, h, 6); c.fill(); blob(c, 0, y - h + 2, w / 2, 6, '#fffaf0'); c.fillStyle = '#fffaf0'; for (let i = 0; i < w / 10; i++) { c.beginPath(); c.arc(-w / 2 + 5 + i * 10, y - h + 4, 5, 0, Math.PI); c.fill(); } };
      tier(-48, 78, 30, '#ff9ec4'); tier(-76, 56, 28, '#ffb7d3'); tier(-102, 36, 24, '#ff9ec4'); for (const [x, y] of [[-28, -58], [-8, -58], [12, -58], [30, -58], [-16, -85], [4, -85], [20, -85]]) blob(c, x, y, 3.4, 3.4, '#ffb21a');
      line(c, '#ffd35c', 3, 0, -128, 0, -140); blob(c, -4, -142, 5, 5, '#e0245e'); blob(c, 4, -142, 5, 5, '#e0245e'); if (mess) { c.strokeStyle = '#a34a2a'; c.lineWidth = 11; c.lineCap = 'round'; c.beginPath(); c.moveTo(-22, -66); c.quadraticCurveTo(4, -78, 26, -64); c.stroke(); }
    } },
    table: { x: 1530, y: 985, w: 210, h: 120, draw(c) {
      for (const x of [-84, 84]) { c.fillStyle = '#e8921a'; rr(c, x - 15, -58, 30, 40, 6); c.fill(); c.fillStyle = '#c7254e'; rr(c, x - 16, -26, 32, 14, 5); c.fill(); }
      c.fillStyle = '#e9d6f2'; c.beginPath(); c.moveTo(-64, -48); c.lineTo(-58, -4); c.quadraticCurveTo(0, 14, 58, -4); c.lineTo(64, -48); c.fill(); blob(c, 0, -50, 66, 24, '#fffaf0'); blob(c, 0, -56, 11, 5, '#19a974'); for (const [x, y] of [[-6, -62], [5, -63], [0, -69], [-1, -58]]) blob(c, x, y, 6, 6, '#ff3d7f'); for (const x of [-38, 38]) { blob(c, x, -49, 13, 5, '#ffd35c'); blob(c, x, -51, 8, 3.4, '#e8621a'); }
    } },
  };
  PROPS.gate = { x: 900, y: 1172, w: 250, h: 150, draw(c) {
    for (const x of [-108, 108]) { c.fillStyle = '#fff1d6'; rr(c, x - 8, -128, 16, 128, 4); c.fill(); garland(c, x, -122, x, -8, 0, 12); blob(c, x, -132, 11, 11, '#e0245e'); }
    garland(c, -108, -126, 0, -122, 26, 11); garland(c, 0, -122, 108, -126, 26, 11); blob(c, 0, -118, 9, 9, '#e0245e');
  } };
  const LAMP = { w: 60, h: 210, draw(c) { blob(c, 0, -3, 15, 6, '#3f1236'); c.fillStyle = '#5a1a4c'; c.fillRect(-4, -176, 8, 174); garland(c, 0, -160, 0, -30, 0, 15); c.fillStyle = '#ffe9a8'; rr(c, -12, -202, 24, 30, 8); c.fill(); c.fillStyle = '#5a1a4c'; rr(c, -14, -206, 28, 7, 3); c.fill(); rr(c, -13, -176, 26, 6, 3); c.fill(); } };
  for (const [i, [x, y]] of [[562, 482], [1238, 482], [562, 832], [1238, 832]].entries()) PROPS['lamp' + i] = { ...LAMP, x, y };
  const LAMPS = [[562, 482], [1238, 482], [562, 832], [1238, 832]];

  // ---------------- the courtyard itself ----------------
  function ground(c) {
    c.fillStyle = '#0c6f73'; c.fillRect(-400, -400, W + 800, H + 800);
    const s = 60; for (let y = 180; y < H + 60; y += s) for (let x = -s; x < W + s; x += s) { // star tiles
      const o = ((x + y) / s) % 2; c.fillStyle = o ? '#0f7f82' : '#0d767a'; c.fillRect(x, y, s, s); c.save(); c.translate(x + s / 2, y + s / 2); c.fillStyle = o ? '#128b8c' : '#0b686d'; c.fillRect(-11, -11, 22, 22); c.rotate(Math.PI / 4); c.fillRect(-11, -11, 22, 22); c.restore();
    }
    // the carpet, from the gate to the stage
    c.fillStyle = '#8f1257'; c.fillRect(836, 320, 128, H - 320); c.fillStyle = '#d4145a'; c.fillRect(844, 320, 112, H - 320); c.fillStyle = '#ffb21a'; c.fillRect(850, 320, 3, H - 320); c.fillRect(947, 320, 3, H - 320);
    for (let y = 345; y < H; y += 44) { c.save(); c.translate(900, y); c.scale(1, .7); c.rotate(Math.PI / 4); c.fillStyle = '#ea3d7b'; c.fillRect(-11, -11, 22, 22); c.fillStyle = '#ffb21a'; c.fillRect(-4, -4, 8, 8); c.restore(); }
    // the dance floor: a ring of petals, squashed because we look from an angle
    c.save(); c.translate(FLOOR.x, FLOOR.y); c.scale(1, .62); blob(c, 0, 8, 262, 262, '#08474d'); blob(c, 0, 0, 260, 260, '#fff1d6'); blob(c, 0, 0, 250, 250, '#d4145a');
    const ring = (n, r, w, l, f, off = 0) => { for (let i = 0; i < n; i++) { c.save(); c.rotate((i + off) / n * TAU); c.fillStyle = f; c.beginPath(); c.moveTo(r, 0); c.quadraticCurveTo(r + l / 2, -w, r + l, 0); c.quadraticCurveTo(r + l / 2, w, r, 0); c.fill(); c.restore(); } };
    ring(24, 186, 26, 60, '#ffb21a'); ring(24, 192, 14, 42, '#fff1d6'); blob(c, 0, 0, 184, 184, '#7b2fa8'); ring(16, 112, 34, 70, '#ff9ec4'); ring(16, 118, 18, 50, '#e0245e'); blob(c, 0, 0, 112, 112, '#ffb21a'); ring(12, 44, 28, 64, '#fff1d6'); ring(12, 52, 14, 44, '#ff8a1f', .5); blob(c, 0, 0, 44, 44, '#d4145a'); ring(8, 6, 14, 34, '#ffd35c'); c.restore();
    // the palace wall
    c.fillStyle = '#4a0d35'; c.fillRect(-400, 0, W + 800, 186); const wall = c.createLinearGradient(0, 0, 0, 186); wall.addColorStop(0, '#e8577f'); wall.addColorStop(1, '#c93268'); c.fillStyle = wall; c.fillRect(-400, 0, W + 800, 180);
    c.fillStyle = '#ffd0b0'; c.fillRect(-400, 168, W + 800, 14); c.fillRect(-400, 26, W + 800, 7); for (let x = -400; x < W + 400; x += 26) { c.beginPath(); c.arc(x, 33, 9, 0, Math.PI); c.fill(); }
    for (let x = 60; x < W; x += 120) { const lit = (x / 60 | 0) % 4 !== 1; c.fillStyle = '#ffd0b0'; arch(c, x, 168, 76, 118); c.fillStyle = lit ? '#ffc04d' : '#8f1f55'; arch(c, x, 168, 60, 104); if (lit) { c.fillStyle = '#ffe39a'; arch(c, x, 168, 34, 74); } else { c.fillStyle = '#701644'; arch(c, x, 168, 40, 84); } garland(c, x - 38, 62, x + 38, 62, 14, 9); }
    // the bottom wall and the gate
    c.fillStyle = '#a3204f'; c.fillRect(-400, H - 26, W + 800, 440); c.fillStyle = '#ffd0b0'; c.fillRect(-400, H - 32, W + 800, 9); c.fillStyle = '#d4145a'; c.fillRect(830, H - 34, 140, 40); c.fillStyle = '#7a0f46'; c.fillRect(830, H - 6, 140, 60);
    for (const [x, d] of [[-400, 446], [W - 46, 446]]) { c.fillStyle = '#c93268'; c.fillRect(x, 180, d, H); c.fillStyle = '#ffd0b0'; c.fillRect(d === 446 && x < 0 ? 40 : x, 180, 7, H); }
    // pools of lamplight
    c.globalCompositeOperation = 'soft-light'; const pool = (x, y, r, a = 'ff') => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, '#ffe7a0' + a); g.addColorStop(1, '#ffe7a000'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
    for (const [x, y] of LAMPS) pool(x, y, 320); for (const s of SPOTS) pool(s.x, s.y - 20, 210, 'bb'); c.globalCompositeOperation = 'multiply'; const v = c.createRadialGradient(900, 640, 420, 900, 640, 1150); v.addColorStop(0, '#ffffff'); v.addColorStop(1, '#8a6aa8'); c.fillStyle = v; c.fillRect(0, 180, W, H); c.globalCompositeOperation = 'source-over';
    for (const [k, p] of Object.entries(PROPS)) { if (k === 'gate') continue; c.fillStyle = '#04343a66'; c.beginPath(); c.ellipse(p.x, p.y - 4, p.w * (p.h === 210 ? .4 : .46), p.h === 210 ? 9 : 20, 0, 0, TAU); c.fill(); }
  }
  const arch = (c, x, y, w, h) => { c.beginPath(); c.moveTo(x - w / 2, y); c.lineTo(x - w / 2, y - h * .55); c.quadraticCurveTo(x - w / 2, y - h * .86, x, y - h); c.quadraticCurveTo(x + w / 2, y - h * .86, x + w / 2, y - h * .55); c.lineTo(x + w / 2, y); c.fill(); };

  // ---------------- keeping finished pictures ----------------
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.ceil(w), height: Math.ceil(h) });
  let scale = 0, people = new Map(), props = new Map(), floor = null;
  function setScale(s) { // s: screen pixels for each step of the world
    if (Math.abs(s - scale) < .01) return; scale = s; people.clear(); props.clear(); const f = Math.min(s, 1.6); floor = canvas(W * f, H * f); const c = floor.getContext('2d', { alpha: false }); c.scale(f, f); ground(c);
  }
  const PW = 74, PH = 92;
  function sprite(look, frame, kind = '') {
    const k = look + '|' + frame + '|' + kind; let s = people.get(k);
    if (!s) { s = canvas(PW * scale, PH * scale); const c = s.getContext('2d'); c.scale(scale, scale); c.translate(PW / 2, PH - 5); person(c, look, frame, kind); people.set(k, s); }
    return s;
  }
  function prop(k, mess) { const id = k + (mess ? '!' : ''); let s = props.get(id); if (!s) { const p = PROPS[k]; s = canvas(p.w * scale, (p.h + 24) * scale); const c = s.getContext('2d'); c.scale(scale, scale); c.translate(p.w / 2, p.h); p.draw(c, mess); props.set(id, s); } return s; }
  const faces = new Map();
  WY.face = look => { let u = faces.get(look); if (!u) { const s = canvas(96, 96), c = s.getContext('2d'); c.fillStyle = SETS[Math.floor(look / 4) % 8][1]; c.fillRect(0, 0, 96, 96); c.scale(2.5, 2.5); c.translate(18, 76); person(c, look, 0); u = s.toDataURL(); faces.set(look, u); } return u; };
  WY.portrait = (cv, look, kind = '', frame = 0) => { const c = cv.getContext('2d'), s = cv.height / 92; c.clearRect(0, 0, cv.width, cv.height); c.save(); c.translate(cv.width / 2, cv.height - 6 * s); c.scale(s, s); person(c, look, frame, kind); c.restore(); };
  WY.art = { setScale, sprite, prop, PROPS, LAMPS, PW, PH, blob, get floor() { return floor; }, get scale() { return scale; } };
}
