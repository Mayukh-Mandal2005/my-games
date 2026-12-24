// Drawings the computer players know, as pen strokes. Same units as the canvas (1600 x 1200).
// Colours are positions in DJ.COLORS (see ink.js).
var DJ = globalThis.DJ || (globalThis.DJ = {});
{
  const K = 0, GREY = 2, RED = 3, OR = 4, YE = 5, GR = 6, LG = 7, BL = 8, SKY = 9, PU = 10, PI = 11, BR = 12, SK = 13;
  const line = (c, w, ...p) => ({ k: 'l', c, w, p });
  // Ellipse, or part of one. Angles in turns, clockwise from the right.
  const oval = (c, w, x, y, rx, ry = rx, a = 0, b = 1.02) => {
    const p = [], n = Math.max(8, Math.round(34 * Math.abs(b - a)));
    for (let i = 0; i <= n; i++) { const t = (a + (b - a) * i / n) * Math.PI * 2; p.push(x + Math.cos(t) * rx, y + Math.sin(t) * ry); }
    return { k: 'l', c, w, p };
  };
  const fill = (c, x, y) => ({ k: 'f', c, p: [x, y] });
  const dot = (c, w, x, y) => line(c, w, x, y, x + 1, y + 1);

  DJ.doodles = {
    'sun': [oval(K, 14, 800, 600, 210), fill(YE, 800, 600), ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); return line(OR, 24, 800 + c * 270, 600 + s * 270, 800 + c * 400, 600 + s * 400); }), dot(K, 34, 730, 560), dot(K, 34, 870, 560), oval(K, 14, 800, 620, 90, 70, 0.05, 0.45)],
    'house': [line(K, 16, 450, 560, 450, 1000, 1150, 1000, 1150, 560, 450, 560), line(K, 16, 380, 560, 800, 240, 1220, 560, 380, 560), fill(RED, 800, 400), fill(YE, 500, 900), line(K, 14, 730, 1000, 730, 760, 880, 760, 880, 1000), fill(BR, 800, 900), line(K, 12, 520, 640, 640, 640, 640, 760, 520, 760, 520, 640), fill(SKY, 580, 700), line(K, 12, 950, 640, 1070, 640, 1070, 760, 950, 760, 950, 640), fill(SKY, 1000, 700), dot(K, 24, 850, 890)],
    'fish': [oval(K, 16, 740, 600, 330, 200), line(K, 16, 1050, 600, 1290, 420, 1240, 600, 1290, 780, 1050, 600), fill(OR, 740, 600), fill(OR, 1180, 600), dot(K, 40, 560, 550), oval(K, 12, 470, 650, 70, 50, 0, 0.25), oval(K, 12, 740, 600, 90, 130, 0.8, 1.2), oval(BL, 10, 330, 400, 34), oval(BL, 10, 290, 290, 24)],
    'cat': [oval(K, 16, 800, 620, 280, 240), line(K, 16, 570, 480, 560, 260, 730, 390), line(K, 16, 870, 390, 1040, 260, 1030, 480), dot(K, 44, 700, 570), dot(K, 44, 900, 570), line(PI, 22, 775, 660, 825, 660, 800, 690, 775, 660), oval(K, 12, 760, 700, 40, 40, 0, 0.5), oval(K, 12, 840, 700, 40, 40, 0, 0.5), line(K, 10, 640, 670, 420, 630), line(K, 10, 640, 700, 420, 730), line(K, 10, 960, 670, 1180, 630), line(K, 10, 960, 700, 1180, 730)],
    'tree': [line(K, 16, 720, 1050, 740, 700), line(K, 16, 880, 1050, 860, 700), line(K, 16, 690, 1050, 910, 1050), oval(K, 16, 800, 480, 320, 270), fill(GR, 800, 480), line(BR, 80, 800, 1000, 800, 790), dot(RED, 44, 680, 430), dot(RED, 44, 880, 370), dot(RED, 44, 930, 560), dot(RED, 44, 740, 610)],
    'sailing boat': [line(K, 16, 420, 800, 1180, 800, 1040, 980, 560, 980, 420, 800), fill(BR, 800, 890), line(K, 16, 800, 800, 800, 220), line(K, 14, 830, 260, 1120, 730, 830, 730, 830, 260), fill(RED, 900, 620), line(K, 14, 770, 340, 560, 730, 770, 730, 770, 340), fill(YE, 710, 620), line(BL, 22, 240, 1040, 360, 1000, 480, 1040, 600, 1000, 720, 1040, 840, 1000, 960, 1040, 1080, 1000, 1200, 1040, 1320, 1000)],
    'snowman': [oval(K, 16, 800, 840, 240, 220), oval(K, 16, 800, 480, 160, 150), dot(K, 34, 745, 450), dot(K, 34, 855, 450), line(OR, 24, 800, 490, 920, 520), line(K, 14, 640, 350, 960, 350), line(K, 14, 700, 350, 700, 200, 900, 200, 900, 350), fill(K, 800, 280), dot(K, 32, 800, 750), dot(K, 32, 800, 850), dot(K, 32, 800, 950), line(BR, 16, 570, 760, 380, 610), line(BR, 16, 1030, 760, 1220, 610)],
    'umbrella': [oval(K, 16, 800, 620, 440, 400, 0.5, 1), oval(K, 14, 654, 620, 146, 60, 0.5, 1), oval(K, 14, 946, 620, 146, 60, 0.5, 1), line(K, 14, 360, 620, 420, 570, 508, 620), line(K, 14, 1092, 620, 1180, 570, 1240, 620), fill(PU, 800, 400), line(K, 18, 800, 560, 800, 980), oval(K, 18, 740, 980, 60, 60, 0, 0.5), line(BL, 12, 300, 300, 270, 380), line(BL, 12, 1320, 300, 1290, 380), line(BL, 12, 400, 160, 370, 240)],
    'ice cream': [line(K, 16, 610, 560, 800, 1080, 990, 560), oval(K, 16, 800, 440, 230, 210), line(K, 16, 560, 560, 1040, 560), fill(OR, 800, 760), fill(PI, 800, 400), fill(PI, 800, 610), line(BR, 8, 660, 690, 920, 750), line(BR, 8, 940, 690, 690, 770), dot(RED, 70, 800, 200), dot(K, 16, 720, 370), dot(YE, 20, 860, 340), dot(BL, 20, 880, 460), dot(GR, 20, 720, 480)],
    'rocket': [line(K, 16, 650, 860, 650, 480, 700, 330, 800, 200, 900, 330, 950, 480, 950, 860, 650, 860), line(K, 16, 650, 660, 510, 880, 650, 860), line(K, 16, 950, 660, 1090, 880, 950, 860), fill(RED, 600, 820), fill(RED, 1000, 820), oval(K, 14, 800, 520, 80), fill(SKY, 800, 520), line(OR, 40, 720, 920, 760, 1060, 800, 940, 840, 1080, 880, 920), dot(YE, 24, 350, 300), dot(YE, 24, 1240, 420), dot(YE, 24, 420, 700)],
    'mushroom': [oval(K, 16, 800, 580, 400, 320, 0.5, 1), line(K, 16, 400, 580, 1200, 580), fill(RED, 800, 400), line(K, 16, 690, 580, 660, 960, 940, 960, 910, 580), dot(1, 100, 660, 440), dot(1, 120, 900, 390), dot(1, 80, 1050, 500), dot(1, 70, 800, 520), line(GR, 18, 480, 960, 520, 890, 550, 960, 590, 880, 620, 960)],
    'cactus': [line(K, 16, 720, 1000, 720, 340, 760, 260, 840, 260, 880, 340, 880, 1000), line(K, 16, 720, 740, 560, 740, 530, 700, 530, 520, 610, 520, 610, 640, 720, 640), line(K, 16, 880, 640, 1020, 640, 1020, 440, 1100, 440, 1100, 700, 1060, 740, 880, 740), line(BR, 20, 500, 1000, 1100, 1000), fill(GR, 800, 600), line(K, 8, 770, 420, 800, 440), line(K, 8, 820, 560, 850, 580), line(K, 8, 760, 700, 790, 720), line(K, 8, 820, 860, 850, 880), dot(PI, 50, 800, 235)],
    'ghost': [line(K, 16, 520, 960, 520, 500, 580, 330, 700, 240, 800, 220, 900, 240, 1020, 330, 1080, 500, 1080, 960, 985, 880, 890, 960, 800, 880, 710, 960, 615, 880, 520, 960), dot(K, 74, 700, 480), dot(K, 74, 900, 480), oval(K, 14, 800, 640, 60, 80), line(K, 14, 520, 620, 400, 540), line(K, 14, 1080, 620, 1200, 540), fill(K, 800, 640)],
    'ladder': [line(BR, 26, 640, 1040, 640, 180), line(BR, 26, 960, 1040, 960, 180), line(BR, 22, 640, 300, 960, 300), line(BR, 22, 640, 440, 960, 440), line(BR, 22, 640, 580, 960, 580), line(BR, 22, 640, 720, 960, 720), line(BR, 22, 640, 860, 960, 860), line(BR, 22, 640, 980, 960, 980)],
    'kite': [line(K, 16, 900, 180, 1160, 470, 900, 860, 640, 470, 900, 180), line(K, 12, 900, 180, 900, 860), line(K, 12, 640, 470, 1160, 470), fill(RED, 820, 400), fill(YE, 980, 400), fill(YE, 840, 560), fill(RED, 980, 560), line(BL, 10, 900, 860, 820, 930, 860, 1000, 700, 1050, 560, 1130), line(PI, 24, 800, 900, 850, 960), line(PI, 24, 850, 1000, 830, 1050)],
    'snail': [oval(K, 16, 880, 620, 240, 230), oval(K, 14, 880, 640, 140, 130, 0, 0.8), oval(K, 14, 880, 640, 60, 60, 0, 0.9), line(K, 16, 1200, 880, 440, 880, 380, 800, 390, 640, 470, 600, 540, 660, 560, 780, 690, 780), line(K, 12, 420, 620, 370, 480), line(K, 12, 490, 600, 520, 460), dot(K, 34, 368, 470), dot(K, 34, 522, 450), line(K, 16, 1200, 880, 1080, 760), fill(OR, 880, 420), fill(LG, 470, 800)],
    'balloon': [oval(K, 16, 800, 440, 230, 270), fill(RED, 800, 440), line(K, 14, 800, 710, 760, 760, 840, 760, 800, 710), line(K, 10, 800, 760, 760, 860, 840, 960, 790, 1090), oval(1, 20, 730, 360, 70, 90, 0.5, 0.75)],
    'light bulb': [oval(K, 16, 800, 460, 240, 240, -0.18, 0.68), line(K, 16, 905, 676, 890, 800, 710, 800, 692, 676), fill(YE, 800, 440), line(K, 14, 710, 850, 890, 850), line(K, 14, 720, 900, 880, 900), oval(K, 14, 800, 900, 50, 50, 0, 0.5), line(K, 10, 760, 780, 740, 560, 800, 620, 860, 560, 840, 780), line(OR, 18, 450, 300, 370, 250), line(OR, 18, 1150, 300, 1230, 250), line(OR, 18, 800, 150, 800, 70)],
    'penguin': [oval(K, 16, 800, 620, 260, 380), oval(K, 14, 800, 700, 170, 270), fill(K, 800, 280), dot(1, 60, 730, 400), dot(1, 60, 870, 400), dot(K, 26, 740, 400), dot(K, 26, 860, 400), line(OR, 30, 770, 460, 830, 460, 800, 510, 770, 460), line(K, 40, 560, 520, 430, 760), line(K, 40, 1040, 520, 1170, 760), line(OR, 40, 620, 1020, 740, 1020), line(OR, 40, 860, 1020, 980, 1020)],
    'pizza': [line(K, 16, 420, 380, 800, 1060, 1180, 380), oval(K, 16, 800, 390, 390, 120, 0.5, 1), oval(K, 14, 800, 440, 360, 110, 0.5, 1), fill(BR, 800, 300), fill(YE, 800, 600), dot(RED, 110, 700, 510), dot(RED, 110, 920, 490), dot(RED, 100, 800, 720), dot(GR, 30, 820, 420), dot(GR, 30, 700, 660), dot(GR, 30, 880, 640)],
    'key': [oval(K, 18, 480, 600, 170), oval(K, 16, 480, 600, 80), line(K, 18, 648, 570, 1230, 570, 1230, 630, 1150, 630, 1150, 730, 1080, 730, 1080, 630, 1020, 630, 1020, 700, 950, 700, 950, 630, 648, 630), fill(YE, 380, 600), fill(YE, 800, 600)],
    'spider': [oval(K, 16, 800, 640, 190, 170), fill(K, 800, 640), oval(K, 16, 800, 420, 110, 90), dot(RED, 34, 760, 410), dot(RED, 34, 840, 410), line(K, 16, 640, 560, 460, 420, 360, 560), line(K, 16, 620, 640, 420, 600, 310, 740), line(K, 16, 640, 720, 450, 760, 390, 920), line(K, 16, 960, 560, 1140, 420, 1240, 560), line(K, 16, 980, 640, 1180, 600, 1290, 740), line(K, 16, 960, 720, 1150, 760, 1210, 920), line(GREY, 8, 800, 330, 800, 60)],
    'rainbow': [oval(RED, 50, 800, 900, 560, 560, 0.5, 1), oval(OR, 50, 800, 900, 510, 510, 0.5, 1), oval(YE, 50, 800, 900, 460, 460, 0.5, 1), oval(GR, 50, 800, 900, 410, 410, 0.5, 1), oval(BL, 50, 800, 900, 360, 360, 0.5, 1), oval(PU, 50, 800, 900, 310, 310, 0.5, 1), oval(GREY, 14, 300, 940, 180, 80), oval(GREY, 14, 1300, 940, 180, 80)],
    'dice': [line(K, 16, 480, 480, 480, 960, 940, 960, 940, 480, 480, 480), line(K, 16, 480, 480, 660, 300, 1120, 300, 940, 480), line(K, 16, 1120, 300, 1120, 780, 940, 960), dot(RED, 70, 600, 600), dot(RED, 70, 820, 600), dot(RED, 70, 710, 720), dot(RED, 70, 600, 840), dot(RED, 70, 820, 840), dot(K, 60, 800, 390), dot(K, 50, 1030, 560), dot(K, 50, 1030, 720)],
  };

  // Second and third ways to draw the words that have no sketches by real people.
  const MORE = {
    'rocket': [
      [line(K, 16, 700, 760, 700, 420, 740, 300, 800, 220, 860, 300, 900, 420, 900, 760, 700, 760), line(K, 16, 700, 620, 610, 780, 700, 760), line(K, 16, 900, 620, 990, 780, 900, 760), line(OR, 30, 730, 790, 760, 900, 800, 800, 840, 900, 870, 790), oval(GREY, 14, 640, 1000, 110, 60), oval(GREY, 14, 800, 1030, 130, 70), oval(GREY, 14, 960, 1000, 110, 60), line(K, 14, 420, 1100, 1180, 1100)],
      [line(K, 16, 420, 860, 760, 400, 960, 260, 1180, 220, 1140, 440, 1000, 640, 660, 1000, 420, 860), oval(K, 14, 930, 480, 70), line(K, 16, 620, 600, 440, 640, 520, 720), line(K, 16, 880, 790, 870, 980, 780, 890), line(OR, 34, 480, 930, 330, 1010, 440, 1020, 380, 1120, 560, 1000), oval(YE, 20, 1280, 800, 130), oval(YE, 12, 1250, 770, 26), oval(YE, 12, 1320, 840, 34)],
    ],
    'ghost': [
      [oval(K, 16, 800, 480, 240, 260, 0.5, 1), line(K, 16, 560, 480, 540, 700, 470, 900, 600, 850, 690, 960, 800, 860, 900, 960, 1000, 850, 1130, 900, 1060, 700, 1040, 480), dot(K, 60, 720, 480), dot(K, 60, 880, 480), oval(K, 14, 800, 630, 40, 60), line(K, 14, 560, 640, 430, 560, 380, 600), line(K, 14, 1050, 640, 1170, 560, 1220, 600), oval(YE, 14, 330, 260, 90, 90, 0.1, 0.75)],
      [line(K, 16, 420, 1080, 420, 560, 720, 340, 1020, 560, 1020, 1080, 420, 1080), line(K, 14, 540, 1080, 540, 860, 660, 860, 660, 1080), line(K, 16, 900, 760, 890, 420, 960, 280, 1070, 240, 1180, 300, 1240, 420, 1240, 760, 1170, 700, 1110, 760, 1040, 700, 970, 760, 900, 760), dot(K, 50, 1020, 440), dot(K, 50, 1130, 440), oval(K, 12, 1075, 560, 36, 50)],
    ],
    'kite': [
      [line(K, 16, 1100, 160, 1280, 330, 1120, 560, 940, 360, 1100, 160), line(K, 12, 1100, 160, 1120, 560), line(K, 12, 940, 360, 1280, 330), line(BL, 8, 1110, 370, 900, 600, 640, 760), oval(K, 14, 480, 700, 70), line(K, 14, 480, 770, 480, 960), line(K, 14, 480, 830, 640, 760), line(K, 14, 480, 830, 380, 900), line(K, 14, 480, 960, 410, 1100), line(K, 14, 480, 960, 550, 1100), line(PI, 14, 1120, 560, 1190, 650, 1140, 740, 1220, 840)],
      [line(K, 16, 800, 200, 1080, 520, 800, 960, 520, 520, 800, 200), line(RED, 14, 800, 200, 800, 960), line(RED, 14, 520, 520, 1080, 520), line(PU, 14, 800, 960, 720, 1010, 840, 1060, 760, 1120), oval(SKY, 14, 300, 320, 150, 70), oval(SKY, 14, 1330, 260, 150, 70)],
    ],
    'balloon': [
      [oval(K, 16, 620, 380, 130, 160), oval(K, 16, 830, 300, 130, 160), oval(K, 16, 1010, 440, 130, 160), fill(RED, 620, 380), fill(YE, 830, 220), fill(SKY, 1040, 440), line(K, 10, 620, 540, 780, 960), line(K, 10, 830, 460, 780, 960), line(K, 10, 1010, 600, 780, 960), line(K, 10, 780, 960, 770, 1100)],
      [oval(K, 16, 960, 340, 170, 200), fill(RED, 960, 340), line(K, 14, 960, 540, 930, 580, 990, 580, 960, 540), line(K, 10, 960, 580, 900, 700, 740, 800), oval(K, 14, 580, 700, 80), line(K, 14, 580, 780, 580, 960), line(K, 14, 580, 850, 740, 800), line(K, 14, 580, 850, 480, 920), line(K, 14, 580, 960, 510, 1100), line(K, 14, 580, 960, 650, 1100)],
    ],
    'dice': [
      [line(K, 16, 340, 440, 340, 800, 700, 800, 700, 440, 340, 440), dot(K, 60, 430, 530), dot(K, 60, 610, 530), dot(K, 60, 520, 620), dot(K, 60, 430, 710), dot(K, 60, 610, 710), line(K, 16, 900, 440, 900, 800, 1260, 800, 1260, 440, 900, 440), ...[530, 620, 710].flatMap(y => [dot(K, 60, 990, y), dot(K, 60, 1170, y)])],
      [line(K, 16, 800, 260, 1110, 430, 800, 600, 490, 430, 800, 260), line(K, 16, 490, 430, 490, 790, 800, 970, 1110, 790, 1110, 430), line(K, 16, 800, 600, 800, 970), dot(RED, 80, 800, 430), dot(K, 56, 580, 560), dot(K, 56, 710, 810), dot(K, 56, 880, 650), dot(K, 56, 955, 700), dot(K, 56, 1030, 750)],
    ],
  };

  // Sketches by real people, from sketches.js. Each point is two characters: x, then y.
  const unpack = text => {
    const lines = text.split(' ').map(s => [...s].map(c => c.charCodeAt(0) - 33));
    let w = 0, h = 0; for (const p of lines) p.forEach((v, i) => { if (i % 2) h = Math.max(h, v); else w = Math.max(w, v); });
    const k = 960 / Math.max(w, h, 1);
    return lines.map(p => line(K, 14, ...p.map((v, i) => i % 2 ? 600 + (v - h / 2) * k : 800 + (v - w / 2) * k)));
  };
  DJ.canDraw = word => Object.hasOwn(DJ.doodles, word) || Object.hasOwn(DJ.sketches, word);
  // All the ways the computer players know to draw a word, and one of them at random.
  DJ.ways = word => [...(Object.hasOwn(DJ.doodles, word) ? [DJ.doodles[word]] : []), ...(MORE[word] || []), ...(Object.hasOwn(DJ.sketches, word) ? DJ.sketches[word].map(unpack) : [])];
  DJ.art = word => { const ways = DJ.ways(word); return ways[Math.floor(Math.random() * ways.length)] || null; };

  // The colour a thing is known for. `all`: the whole thing has it. Otherwise only the part that gives it away, like the hair of a beard.
  const HUES = [
    [RED, 'apple,strawberry,lobster,fire engine,crab,barn'], [OR, 'carrot,basketball,tiger,fire'], [GR, 'frog,crocodile,cactus,leaf,grass,broccoli,asparagus,peas,tortoise,watermelon,dragon,parrot'], [LG, 'pear,snake'],
    [YE, 'banana,star,moon,lion,duck,pineapple,bee,lightning,crown,giraffe,submarine,beach'], [PU, 'grapes,octopus'], [PI, 'pig,flamingo,brain'], [BL, 'whale,blueberry,trousers,ocean,river'], [SKY, 'dolphin,snowflake,pond,swimming pool,diamond'],
    [GREY, 'elephant,mouse,rhinoceros,raccoon,shark,axe,spoon,fork,tornado'], [BR, 'bear,monkey,horse,squirrel,teddy bear,kangaroo,camel,hedgehog,cookie,bread,potato,peanut,guitar,violin,cello,football,owl,suitcase'], [SK, 'hand,foot,nose,ear,elbow,knee'],
  ], PARTS = [[BR, 'beard'], [K, 'moustache'], [OR, 'fireplace,campfire'], [YE, 'candle,torch,lantern'], [GR, 'palm tree,house plant'], [PI, 'lollipop,birthday cake'], [RED, 'flower,ambulance'], [BL, 'police car,rain,bathtub,waterslide']];
  const hues = new Map([[HUES, true], [PARTS, false]].flatMap(([list, all]) => list.flatMap(([c, words]) => words.split(',').map(w => [w, { c, all }]))));
  DJ.hue = word => hues.get(word);
}
if (typeof module !== 'undefined') module.exports = DJ;
