// Ready-made fighters for computer players and for "Draw one for me", and the name maker.
// Lines come in order of importance: when ink is short, the last ones are left out.
var PK = globalThis.PK || (globalThis.PK = {});
{
  const K = 0, R = 1, B = 2, G = 3, rad = Math.PI / 180;
  const l = (c, ...p) => ({ c, p });
  const arc = (c, x, y, rx, ry = rx, a = 0, b = 360) => { const p = [], n = Math.max(6, Math.round(Math.abs(b - a) / 12)); for (let i = 0; i <= n; i++) { const t = (a + (b - a) * i / n) * rad; p.push(Math.round(x + Math.cos(t) * rx), Math.round(y + Math.sin(t) * ry)); } return { c, p }; };
  PK.drawings = {
    king: { e: [285, 205, 350, 205], s: [arc(K, 310, 215, 88, 90), l(B, 280, 300, 262, 440, 295, 440), l(B, 342, 300, 352, 440, 385, 440), l(R, 395, 225, 440, 215, 560, 130), l(R, 228, 230, 165, 300), l(R, 250, 148, 238, 80, 280, 118, 310, 60, 340, 118, 384, 80, 372, 148), l(K, 262, 250, 290, 238, 312, 252, 335, 238, 362, 250), l(G, 285, 275, 340, 275), l(R, 560, 130, 575, 60), l(K, 235, 270, 310, 320, 385, 270)] },
    knight: { e: [285, 180, 345, 180], s: [arc(K, 310, 185, 72, 68), arc(K, 310, 325, 62, 72), l(B, 288, 390, 275, 520, 305, 520), l(B, 335, 390, 345, 520, 378, 520), l(R, 372, 320, 430, 310, 560, 170), l(R, 250, 320, 190, 350, 180, 420), l(R, 400, 260, 450, 330), l(G, 310, 290, 310, 360), l(K, 250, 140, 370, 140), l(R, 310, 115, 280, 50)] },
    cat: { e: [385, 215, 440, 215], s: [arc(K, 400, 225, 78, 66), l(K, 330, 265, 180, 275, 165, 370, 350, 375, 385, 295), l(B, 190, 378, 180, 460, 205, 460), l(B, 250, 378, 250, 460, 275, 460), l(B, 330, 378, 335, 460, 362, 460), l(R, 375, 320, 460, 345, 530, 290), l(R, 175, 290, 95, 250, 80, 130), l(K, 345, 175, 350, 105, 390, 160), l(K, 415, 158, 455, 105, 462, 180), l(R, 530, 290, 575, 320), l(G, 210, 325, 320, 325)] },
    hedgehog: { e: [420, 320, 478, 335], s: [arc(K, 300, 370, 185, 130, 180, 360), l(K, 115, 370, 485, 370), l(B, 200, 380, 195, 470, 225, 470), l(B, 390, 380, 395, 470, 425, 470), l(R, 470, 310, 530, 270, 585, 160), l(R, 130, 320, 75, 230, 165, 265, 175, 150, 235, 240, 290, 130, 330, 235), l(G, 210, 330, 370, 330), l(K, 150, 345, 350, 345), l(R, 330, 235, 400, 150, 405, 260)] },
    crab: { e: [265, 260, 340, 260], s: [arc(K, 300, 320, 140, 85), l(R, 435, 300, 500, 240, 490, 165, 530, 200, 570, 170, 555, 250), l(R, 165, 300, 100, 240, 110, 165, 70, 200, 35, 170), l(B, 205, 395, 170, 470), l(B, 265, 405, 250, 480), l(B, 335, 405, 350, 480), l(B, 395, 395, 430, 470), l(K, 240, 345, 360, 345), l(G, 230, 370, 370, 370)] },
    shark: { e: [420, 255, 372, 242], s: [l(K, 110, 290, 215, 225, 340, 195, 455, 220, 530, 285, 440, 350, 290, 365, 180, 335, 110, 290), l(B, 255, 372, 245, 475, 280, 475), l(B, 355, 368, 365, 475, 400, 475), l(R, 470, 340, 505, 395, 585, 325), l(R, 265, 212, 300, 110, 350, 198), l(R, 125, 285, 50, 195), l(K, 520, 298, 465, 308, 430, 298), l(G, 200, 295, 330, 295), l(R, 125, 300, 50, 375)] },
    robot: { e: [270, 175, 345, 175], s: [l(K, 215, 125, 400, 125, 400, 235, 215, 235, 215, 125), l(K, 240, 250, 240, 375, 375, 375, 375, 250), l(B, 265, 385, 250, 415, 282, 440, 250, 470, 270, 500), l(B, 350, 385, 335, 415, 368, 440, 335, 470, 355, 500), l(R, 385, 290, 480, 290, 550, 230), l(R, 230, 290, 150, 320), l(R, 480, 290, 560, 330), l(K, 305, 120, 305, 55), l(G, 270, 315, 345, 315), l(R, 150, 320, 100, 260)] },
    snail: { e: [425, 238, 480, 242], s: [arc(K, 250, 290, 100, 95), l(K, 340, 330, 400, 370, 450, 330, 448, 268), l(B, 205, 382, 195, 455), l(B, 275, 385, 275, 455), l(B, 392, 375, 402, 455), l(R, 460, 315, 525, 275, 585, 165), l(R, 165, 235, 95, 175, 60, 90), arc(R, 250, 290, 50, 46, 90, 340), l(G, 180, 325, 320, 325), l(K, 220, 385, 390, 390)] },
    duck: { e: [385, 165, 430, 165], s: [l(K, 360, 220, 310, 280, 190, 270, 165, 330, 220, 385, 360, 385, 415, 325, 415, 235, 455, 175, 420, 115, 365, 120, 345, 170, 360, 220), l(B, 250, 392, 245, 480, 285, 480), l(B, 330, 392, 335, 480, 375, 480), l(R, 422, 310, 495, 325, 585, 230), l(R, 458, 160, 545, 180, 445, 200), l(R, 180, 285, 105, 225), l(G, 230, 330, 340, 330), l(K, 395, 105, 380, 50, 425, 95)] },
    cactus: { e: [275, 220, 340, 220], s: [l(K, 240, 440, 240, 180, 270, 120, 340, 120, 372, 180, 372, 440, 240, 440), l(B, 270, 450, 260, 550, 235, 550), l(B, 345, 450, 355, 550, 385, 550), l(R, 382, 330, 480, 330, 485, 210), l(R, 230, 350, 150, 350, 145, 260), l(G, 300, 280, 300, 410), l(R, 485, 210, 540, 160), l(K, 280, 115, 305, 60, 330, 115), l(R, 145, 260, 100, 200)] },
    dragon: { e: [425, 160, 475, 165], s: [l(K, 395, 205, 385, 135, 450, 105, 515, 150, 515, 200, 430, 220, 425, 320, 375, 380, 225, 380, 210, 310, 330, 285, 395, 205), l(B, 250, 388, 240, 475, 275, 475), l(B, 350, 388, 360, 475, 395, 475), l(R, 432, 315, 510, 335, 585, 250), l(R, 212, 350, 110, 380, 60, 300), l(R, 300, 285, 255, 150, 220, 215, 165, 150, 215, 300), l(R, 400, 115, 370, 50), l(G, 260, 335, 370, 335)] },
    spider: { e: [270, 250, 335, 250], s: [arc(K, 300, 270, 105, 95), l(B, 385, 330, 430, 350, 445, 430), l(B, 215, 330, 170, 350, 155, 430), l(B, 335, 362, 355, 435), l(B, 265, 362, 245, 435), l(R, 395, 250, 470, 170, 560, 200), l(R, 205, 250, 130, 170, 40, 200), l(K, 250, 310, 350, 310), l(G, 260, 330, 340, 330), l(R, 560, 200, 580, 270)] },
    ghost: { e: [280, 210, 345, 210], s: [l(K, 215, 400, 215, 220, 255, 140, 312, 115, 370, 140, 410, 220, 410, 400, 365, 370, 312, 405, 260, 370, 215, 400), l(B, 275, 392, 268, 490, 300, 490), l(B, 352, 392, 360, 490, 392, 490), l(R, 418, 280, 500, 260, 585, 160), l(R, 208, 290, 125, 240, 80, 275), l(K, 285, 285, 312, 303, 342, 285), l(G, 250, 340, 375, 340), l(R, 420, 330, 545, 345)] },
  };
  PK.drawingNames = Object.keys(PK.drawings);
  PK.ready = (name, ink = PK.INK, w = 0) => PK.cleanDesign({ ...JSON.parse(JSON.stringify(PK.drawings[name])), w }, ink);

  // Simple parts that fit a drawing: shown as dotted lines on the pad, and given to people who run out of time.
  PK.suggest = (d, c) => {
    if (c === K) { const x = (d.e[0] + d.e[2]) / 2, y = (d.e[1] + d.e[3]) / 2; return [arc(K, x, Math.min(470, y + 18), 105, 108)]; }
    const r = PK.rig(d), bs = r.beads.filter(b => b.limb < 0), at = (v, axis, sign) => { let best = null; for (const b of bs) { const off = Math.abs(b[axis === 'x' ? 'y' : 'x'] - v); if (off < 45 && (!best || b[axis] * sign > best[axis] * sign)) best = b; } return best || { x: r.mid[0], y: r.mid[1] }; };
    const [mx, my] = r.mid, w = r.hw, low = Math.max(...bs.map(b => b.y)), put = (x, y) => [Math.max(15, Math.min(585, x)), Math.max(15, Math.min(585, y))];
    if (c === B) return [-1, 1].map(s => { const x = mx + s * w * .42, y = at(x, 'y', 1).y; return l(B, ...put(x, y), ...put(x + s * 6, Math.max(y + 60, low + 105)), ...put(x + s * 6 + 32, Math.max(y + 60, low + 105))); });
    if (c === R) { const y = my + 10, a = at(y, 'x', 1), b = at(y, 'x', -1); return [l(R, ...put(a.x, a.y), ...put(a.x + 65, a.y + 12), ...put(a.x + 145, a.y - 70)), l(R, ...put(b.x, b.y), ...put(b.x - 95, b.y + 75))]; }
    return [l(G, ...put(mx - w * .4, my + 40), ...put(mx + w * .4, my + 40))];
  };
  PK.finish = (d, ink) => {
    const out = { s: [...d.s], e: d.e, w: d.w }; for (const [c, k] of [[B, 'leg'], [R, 'arm']]) if (!PK.rig(out).limbs.some(l => l.k === k)) out.s.push(...PK.suggest(out, c)); return PK.cleanDesign(out, ink);
  };

  const FIRST = [['Iron', 'Grumpy', 'Solid', 'Midnight', 'Stubborn', 'Sleepy', 'Chunky', 'Retired', 'Hungry', 'Unpaid'], ['Stabby', 'Spiky', 'Furious', 'Pointy', 'Scarlet', 'Slappy', 'Angry', 'Itchy', 'Rowdy', 'Clingy'], ['Boingy', 'Bouncy', 'Springy', 'Wobbly', 'Hoppy', 'Leggy', 'Dizzy', 'Runaway', 'Jumpy', 'Tiptoe'], ['Mossy', 'Leafy', 'Sprouting', 'Pickled', 'Swampy', 'Minty', 'Soggy', 'Herbal', 'Mouldy', 'Overripe']];
  const LAST = { tall: ['Lamppost', 'Giraffe', 'Noodle', 'Chimney', 'Beanpole', 'Ladder', 'Candle', 'Bottle', 'Carrot', 'Umbrella'], wide: ['Sausage', 'Sofa', 'Canoe', 'Bus', 'Baguette', 'Scooter', 'Slipper', 'Mattress', 'Hammock', 'Crocodile'], round: ['Potato', 'Bun', 'Menace', 'Dumpling', 'Pudding', 'Meatball', 'Samosa', 'Teapot', 'Balloon', 'Onion'], tiny: ['Crumb', 'Pea', 'Speck', 'Button', 'Flea', 'Peanut', 'Crouton', 'Raisin', 'Pebble', 'Pickle'] };
  PK.fighterName = (d, id = '', taken = []) => { // the same drawing gets another name for another owner; words in `taken` are skipped
    const n = [0, 0, 0, 0]; let x0 = 600, x1 = 0, y0 = 600, y1 = 0, h = 7; for (const c of id) h = h * 131 + c.charCodeAt(0) * 977;
    for (const b of PK.beads(d)) { if (b.c < 4) n[b.c]++; x0 = Math.min(x0, b.x); x1 = Math.max(x1, b.x); y0 = Math.min(y0, b.y); y1 = Math.max(y1, b.y); h = (h * 31 + Math.round(b.x) * 7 + Math.round(b.y)) >>> 0; }
    n[1] *= 1.4; n[2] *= 1.8; n[3] *= 1.8; const w = x1 - x0, t = y1 - y0, kind = Math.max(w, t) < 210 ? 'tiny' : t > w * 1.25 ? 'tall' : w > t * 1.25 ? 'wide' : 'round';
    const free = (list, i) => { for (let k = 0; k < list.length; k++) if (!taken.includes(list[(i + k) % list.length])) return list[(i + k) % list.length]; return list[i]; };
    return `${free(FIRST[n.indexOf(Math.max(...n))], h % 10)} ${free(LAST[kind], (h >>> 5) % 10)}`;
  };
}
if (typeof module !== 'undefined') module.exports = PK;
