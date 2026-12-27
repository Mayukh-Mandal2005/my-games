// The pen and the inks. Everything is drawn on one 2D canvas, printed like an old matchbox label: each place gets
// two or three tints of one ink, and only the man's four limbs are in full colour, so that you can find yours.
var FI = globalThis.FI || (globalThis.FI = {});
{
  const { sin, cos, abs, PI, floor } = Math, TAU = PI * 2;
  FI.INK = '#1b1842'; FI.PAPER = '#fffaf0'; FI.SKIN = '#d9996a';
  FI.LIMBS = [{ name: 'red arm', c: '#ee4433' }, { name: 'yellow arm', c: '#ffb81c' }, { name: 'green leg', c: '#12a45c' }, { name: 'blue leg', c: '#3467ea' }];
  const { INK, PAPER, SKIN } = FI, dots = new Map();

  FI.Pen = class {
    path(pts, close) { const g = this.g; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); if (close) g.closePath(); }
    shape(pts, fill, line, lw = 3) { const g = this.g; this.path(pts, true); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } }
    box(x, y, w, h, fill, line, r = 3, lw = 3) { const g = this.g; g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } }
    oval(x, y, a, b, fill, line, lw = 3, turn = 0) { const g = this.g; g.beginPath(); g.ellipse(x, y, a, b, turn, 0, TAU); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } }
    line(x1, y1, x2, y2, c, lw = 3) { const g = this.g; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.strokeStyle = c; g.lineWidth = lw; g.stroke(); }
    sign(t, x, y, size, fill, line, lw = 6) { const g = this.g; g.font = `${size}px Modak, sans-serif`; g.textAlign = 'center'; if (line) { g.strokeStyle = line; g.lineWidth = lw; g.strokeText(t, x, y); } g.fillStyle = fill; g.fillText(t, x, y); }
    // Rows of dots that shrink towards the top. The dots themselves are worked out once and then only moved along.
    halftone(c, x, y, w, h) {
      const g = this.g, step = 15, wide = Math.ceil(w / 300 + 1) * 300, key = wide + '/' + h, x0 = floor(x / step / 2) * step * 2; let p = dots.get(key);
      if (!p) { p = new Path2D(); for (let r = 0, yy = h; yy > 0; yy -= step, r++) { const R = step * .48 * yy / h; if (R < .8) break; for (let xx = r % 2 ? step / 2 : 0; xx < wide; xx += step) { p.moveTo(xx + R, yy); p.arc(xx, yy, R, 0, TAU); } } if (dots.size > 12) dots.clear(); dots.set(key, p); }
      g.save(); g.translate(x0, y); g.fillStyle = c; g.fill(p); g.restore();
    }
    // Somebody standing about, feet at y. The colours are those of the place, never those of a limb.
    folk(x, y, k, o = {}) {
      const g = this.g, lw = 4.5 / k, { shirt = PAPER, legs = INK, arms = 'down', hair = INK, tache, saree, cap, mouth, up = 0 } = o; g.save(); g.translate(x, y); g.scale(k, k); if (o.turn) g.rotate(o.turn);
      const arm = (s, high) => { g.beginPath(); g.moveTo(s * 18, -114); if (high) g.quadraticCurveTo(s * 40, -122, s * 34, -164 - up); else g.quadraticCurveTo(s * 33, -92, s * 27, -66); g.strokeStyle = INK; g.lineWidth = 13 + lw * 2; g.stroke(); g.strokeStyle = shirt; g.lineWidth = 13; g.stroke(); this.oval(s * (high ? 34 : 27), high ? -168 - up : -62, 7, 7, SKIN, INK, lw); };
      if (saree) this.shape([[-18, -80], [18, -80], [27, 0], [-27, 0]], shirt, INK, lw); else if (o.sit) { this.box(-19, -74, 38, 18, legs, INK, 8, lw); for (const s of [-1, 1]) this.box(s * 11 - 6, -62, 12, 62, legs, INK, 4, lw); } else for (const s of [-1, 1]) this.box(s * 10 - 7, -72, 14, 72, legs, INK, 4, lw);
      for (const s of [-1, 1]) if (arms !== 'none') arm(s, arms === 'up' || arms === 'one' && s > 0);
      this.box(-22, -128, 44, 64, shirt, INK, 15, lw); if (saree) { g.beginPath(); g.moveTo(-18, -112); g.quadraticCurveTo(6, -98, 20, -70); g.strokeStyle = INK; g.lineWidth = lw; g.stroke(); }
      this.box(-17, -168, 34, 44, SKIN, INK, 16, lw); g.beginPath(); g.arc(0, -152, 17, PI, 0); g.fillStyle = cap || hair; g.fill(); g.strokeStyle = INK; g.lineWidth = lw; g.stroke(); if (cap) this.line(-19, -152, 19, -152, INK, lw * 1.5); if (saree) this.oval(0, -174, 9, 7, hair, INK, lw);
      for (const s of [-1, 1]) this.oval(s * 6.5, -145, 2.4, 2.8, INK); if (mouth) this.oval(0, -133, 5, 5.5, '#8d2433', INK, 2.5); if (tache) this.line(-8, -136, 8, -136, hair === INK ? INK : PAPER, 5); else if (!mouth) this.line(-5, -133, 5, -133, INK, 2.5); g.restore();
    }
  };
}
