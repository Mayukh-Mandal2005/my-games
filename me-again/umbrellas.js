// The eight umbrellas, drawn in code. The same drawing is used in the street, the menus and the scores.
var MA = globalThis.MA || (globalThis.MA = {});
{
  const { PI, cos, sin } = Math, INK = '#0b1419';
  MA.UMBRELLAS = [
    { name: 'Frog', main: '#57dd86', dark: '#2a9c5a', coat: '#1f5a3c' },
    { name: 'Cat', main: '#ff86b7', dark: '#d94f8a', coat: '#7a2a50' },
    { name: 'Shark', main: '#4fadff', dark: '#2574c9', coat: '#1c4676' },
    { name: 'Melon', main: '#ff4f5e', dark: '#d42f45', coat: '#1e6b41' },
    { name: 'Lantern', main: '#ff9a2e', dark: '#d8701a', coat: '#6b3414' },
    { name: 'Daisy', main: '#ffe14d', dark: '#e0b51e', coat: '#6a5a17' },
    { name: 'Moon', main: '#ab88ff', dark: '#7a55dd', coat: '#3f2d80' },
    { name: 'Zebra', main: '#f4f8fa', dark: '#28323a', coat: '#39454e' },
  ];
  // The canopy is seen from above and a little in front: a flattened circle with eight ribs.
  const RX = 28, RY = 21, TOP = -9, N = 8;
  const rim = i => { const a = (i + .5) / N * 2 * PI; return [cos(a) * RX, sin(a) * RY]; };
  const dip = i => { const a = (i + 1) / N * 2 * PI; return [cos(a) * RX * .98, sin(a) * RY * .98]; }; // the cloth hangs in between the ribs
  const canopy = (c, scale = 1) => { c.beginPath(); for (let i = 0; i <= N; i++) { const [x, y] = rim(i), [u, v] = dip(i - 1); i ? c.quadraticCurveTo(u * scale, v * scale, x * scale, y * scale) : c.moveTo(x * scale, y * scale); } c.closePath(); };
  const rib = (c, i) => { const [x, y] = rim(i); c.moveTo(0, TOP); c.quadraticCurveTo(x * .62, y * .5 + TOP * .75, x, y); };
  const panel = (c, i) => { const [x, y] = rim(i), [u, v] = rim(i + 1), [m, n] = dip(i); c.beginPath(); c.moveTo(0, TOP); c.quadraticCurveTo(x * .62, y * .5 + TOP * .75, x, y); c.quadraticCurveTo(m, n, u, v); c.quadraticCurveTo(u * .62, v * .5 + TOP * .75, 0, TOP); };
  const dot = (c, x, y, r, r2 = r) => { c.beginPath(); c.ellipse(x, y, r, r2, 0, 0, 7); };

  // Shapes that stick out, so each umbrella can be told apart without its colour.
  const EARS = {
    0: (c, u, line) => { for (const x of [-13, 13]) { dot(c, x, -20, 8.5); c.fillStyle = u.main; c.fill(); if (line) c.stroke(); if (line !== 2) { dot(c, x, -21, 5.5); c.fillStyle = '#fff'; c.fill(); dot(c, x, -20, 2.8); c.fillStyle = INK; c.fill(); } } },
    1: (c, u, line) => { for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * 24, -8); c.lineTo(d * 23, -31); c.lineTo(d * 6, -20); c.closePath(); c.fillStyle = u.main; c.fill(); if (line) c.stroke(); if (line !== 2) { c.beginPath(); c.moveTo(d * 21, -13); c.lineTo(d * 20.5, -25); c.lineTo(d * 11, -19); c.fillStyle = u.dark; c.fill(); } } },
    2: (c, u, line) => { c.beginPath(); c.moveTo(-11, -14); c.quadraticCurveTo(-2, -36, 13, -37); c.quadraticCurveTo(6, -26, 12, -14); c.closePath(); c.fillStyle = u.dark; c.fill(); if (line) c.stroke(); },
    4: (c, u, line) => { c.beginPath(); c.moveTo(-5, -14); c.lineTo(-3, -30); c.lineTo(3, -30); c.lineTo(5, -14); c.closePath(); c.fillStyle = '#7a2d12'; c.fill(); if (line) c.stroke(); },
    5: (c, u, line) => { for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI; dot(c, cos(a) * 25, sin(a) * 18 - 1, 8.5, 7); c.fillStyle = '#fff'; c.fill(); if (line) c.stroke(); } },
  };
  const PRINT = {
    1: (c, u) => { c.strokeStyle = '#fff'; c.lineWidth = 1.8; c.beginPath(); for (const d of [-1, 1]) { c.moveTo(d * 9, 5); c.lineTo(d * 20, 3); c.moveTo(d * 9, 8.5); c.lineTo(d * 19, 10); } c.stroke(); dot(c, 0, 5, 3, 2.2); c.fillStyle = '#fff'; c.fill(); },
    2: c => { c.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { const x = -16 + i * 8, y = 17.5 - (x * x) * .016; c.beginPath(); c.moveTo(x - 4, y); c.lineTo(x, y - 7); c.lineTo(x + 4, y); c.fill(); } for (const d of [-1, 1]) { dot(c, d * 14, 1, 2.6); c.fillStyle = INK; c.fill(); c.fillStyle = '#fff'; } },
    3: (c, u) => { c.save(); canopy(c); c.clip(); c.lineWidth = 10; c.strokeStyle = '#2fae5c'; canopy(c); c.stroke(); c.lineWidth = 14; c.globalAlpha = .5; c.lineWidth = 1.6; c.globalAlpha = 1; c.strokeStyle = '#eafbe0'; canopy(c, .82); c.stroke(); c.restore(); c.fillStyle = INK; for (const [x, y] of [[-10, -6], [9, -7], [-15, 3], [15, 2], [-5, 5], [6, 6], [0, 11]]) { dot(c, x, y, 1.5, 2.3); c.fill(); } },
    4: (c, u) => { c.strokeStyle = '#ffe0a8'; c.lineWidth = 3; for (const f of [.78, .45]) { c.beginPath(); c.ellipse(0, TOP * (1 - f), RX * f, RY * f, 0, 0, 7); c.stroke(); } },
    5: (c, u) => { dot(c, 0, -2, 8, 6.4); c.fillStyle = '#ff9a2e'; c.fill(); },
    6: (c, u) => { c.beginPath(); c.arc(-3, -1, 10, .6, 5.2); c.arc(1.5, -3.5, 8.2, 5, .8, true); c.closePath(); c.fillStyle = '#fff6c9'; c.fill(); for (const [x, y] of [[13, -6], [16, 5], [-18, 6], [6, 12]]) { dot(c, x, y, 1.7); c.fill(); } },
  };

  // Draws umbrella k around (0, 0), about 56 wide. `ghost` gives a past self: see-through, with the round it came from.
  MA.umbrella = (c, k, ghost = 0) => {
    const u = MA.UMBRELLAS[k]; c.save(); c.lineJoin = c.lineCap = 'round';
    if (ghost) {
      c.strokeStyle = u.main; c.lineWidth = 2.4;
      c.save(); c.globalAlpha = .55; EARS[k]?.(c, u, 2); c.restore();
      canopy(c); c.fillStyle = k === 7 ? '#8fa3ad' : u.dark; c.globalAlpha = .62; c.fill(); c.globalAlpha = 1; c.stroke();
      c.lineWidth = 1; c.globalAlpha = .55; c.beginPath(); for (let i = 0; i < N; i++) rib(c, i); c.stroke();
      c.globalAlpha = 1; c.globalCompositeOperation = 'destination-out'; c.fillStyle = 'rgba(0,0,0,.42)'; for (let y = -40; y < 26; y += 4) c.fillRect(-40, y, 80, 1.5); // it flickers like an old recording
      c.globalCompositeOperation = 'source-over'; c.font = '700 23px "Barlow Semi Condensed", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 5; c.strokeStyle = INK; c.strokeText(ghost, 0, 1); c.fillStyle = '#fff'; c.fillText(ghost, 0, 1);
    } else {
      c.strokeStyle = INK; c.lineWidth = 2.6; EARS[k]?.(c, u, 1);
      canopy(c); c.fillStyle = u.main; c.fill();
      for (let i = 0; i < N; i += 2) { panel(c, i); c.fillStyle = k === 7 ? '#28323a' : u.dark; c.globalAlpha = k === 7 ? 1 : k === 3 ? .25 : .5; c.fill(); } c.globalAlpha = 1;
      PRINT[k]?.(c, u);
      const g = c.createLinearGradient(0, -24, 0, 22); g.addColorStop(0, 'rgba(255,255,255,.34)'); g.addColorStop(.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(6,14,30,.34)'); canopy(c); c.fillStyle = g; c.fill();
      c.strokeStyle = INK; c.lineWidth = 2.6; canopy(c); c.stroke(); dot(c, 0, TOP - 1, 2.4); c.fillStyle = INK; c.fill();
    }
    c.restore();
  };
  // A small picture of an umbrella for the page.
  MA.badge = (k, size) => {
    const e = document.createElement('canvas'), d = Math.min(3, window.devicePixelRatio || 1); e.width = e.height = size * d; e.style.width = e.style.height = size + 'px'; e.className = 'badge';
    const c = e.getContext('2d'); c.scale(size * d / 66, size * d / 66); c.translate(33, 40); MA.umbrella(c, k); return e;
  };
}
if (typeof module !== 'undefined') module.exports = MA;
