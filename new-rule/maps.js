// The terraces. Everything is measured in world units: a map is 1600 wide and 900 high, a person about 56 tall.
//   roofs: [left, top, width]  solid buildings that reach down to the street
//   lines: [left, top, width]  washing lines: jump up through them, press down to drop
var NR = globalThis.NR || (globalThis.NR = {});
NR.W = 1600; NR.H = 900;
NR.MAPS = [
  { name: 'Main terrace', paint: '#8fd0b2',
    roofs: [[0, 760, 520], [620, 640, 360], [1080, 760, 520]],
    lines: [[180, 600, 240], [1180, 600, 240], [420, 470, 220], [960, 470, 220], [680, 330, 240]] },
  { name: 'Two tanks', paint: '#f2a5b4',
    roofs: [[0, 800, 1600], [240, 640, 170], [1190, 640, 170]],
    lines: [[560, 620, 480], [60, 470, 260], [1280, 470, 260], [480, 440, 200], [920, 440, 200], [700, 290, 200]] },
  { name: 'Back stairs', paint: '#f0c063',
    roofs: [[0, 520, 220], [220, 640, 240], [460, 760, 300], [860, 760, 740], [1360, 580, 240]],
    lines: [[560, 560, 260], [900, 480, 300], [340, 380, 220], [700, 300, 240], [1100, 330, 240]] },
  { name: 'Three buildings', paint: '#a9b8ea',
    roofs: [[60, 700, 340], [600, 780, 400], [1200, 700, 340]],
    lines: [[400, 560, 190], [1010, 560, 190], [640, 600, 320], [160, 500, 200], [1240, 500, 200], [560, 390, 180], [860, 390, 180], [700, 240, 200]] },
  { name: 'The stairwell', paint: '#e8a07c',
    roofs: [[0, 800, 1600], [690, 520, 220]],
    lines: [[120, 650, 300], [1180, 650, 300], [440, 500, 200], [960, 500, 200], [120, 370, 260], [1220, 370, 260], [660, 320, 280]] },
];
// Places to stand, spread along every surface. Used for starting positions and for being sent somewhere else.
for (const m of NR.MAPS) {
  m.spots = [];
  for (const [x, y, w] of [...m.roofs, ...m.lines]) {
    const n = Math.max(1, Math.floor(w / 170));
    for (let i = 0; i < n; i++) {
      const px = x + w * (i + .5) / n, inside = m.roofs.some(([rx, ry, rw]) => px > rx - 30 && px < rx + rw + 30 && y > ry + 1);
      if (!inside) m.spots.push([Math.round(px), y]);
    }
  }
}
if (typeof module !== 'undefined') module.exports = NR;
