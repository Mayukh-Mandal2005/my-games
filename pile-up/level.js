// Today's tower. The same date always builds the same rooms, in every browser and on the server.
var PU = globalThis.PU || (globalThis.PU = {});
{
  const W = 16, H = 18;                       // one room, in tiles; y goes up
  const FIRST_DAY = Date.UTC(2026, 11, 24);   // tower number 1
  const DAY = 86400000, SHIFT = 5.5 * 3600000; // a new tower opens at midnight in India

  const dayOf = ms => Math.floor((ms + SHIFT - FIRST_DAY) / DAY) + 1;
  const endOf = day => FIRST_DAY + day * DAY - SHIFT;

  const random = seed => () => {              // mulberry32
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // A room is drawn as if you come in at the bottom left and leave at the top right.
  // Every second room is mirrored, so each way out leads to the next way in.
  // Tiles: # wall   = ledge you can jump up through   ^ v < > spikes (the way they point)
  const blank = () => Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => (y === 0 || x === 0 || x === W - 1 ? '#' : ' ')));

  const ROOMS = {
    // A spiked chimney. Nothing to stand on until bodies are stuck to its sides.
    chimney(r, set, room) {
      const left = 4 + Math.floor(r() * 2), wide = 5 + Math.floor(r() * 2), right = left + wide - 1, top = 11 + Math.floor(r() * 2);
      set(1, left - 1, 4, top, '#'); set(right + 1, 14, 4, top, '#');
      set(left, left, 4, top - 1, '>'); set(right, right, 4, top - 1, '<');
      set(left, left, 2, 2, '=');
      room.stairs(top + 1);
    },
    // Two long beds of spikes, one above the other.
    beds(r, set, room) {
      const a = 9 + Math.floor(r() * 2);
      set(4, a + 1, 1, 1, '^'); set(a + 2, 14, 1, 1, '#');
      set(13, 14, 3, 3, '='); set(11, 12, 5, 5, '='); set(13, 14, 7, 7, '=');
      set(1, 12, 8, 8, '#'); set(4, 10, 9, 9, '^');
      set(1, 2, 10, 10, '='); set(3, 4, 12, 12, '='); set(6, 7, 14, 14, '='); set(9, 10, 14, 14, '='); set(12, 14, 16, 16, '=');
    },
    // Saws run along three floors. Each one jams once it has eaten enough.
    saws(r, set, room) {
      set(1, 11, 5, 5, '#'); set(4, 14, 10, 10, '#');
      set(13, 14, 2, 2, '='); set(13, 14, 4, 4, '='); set(1, 2, 7, 7, '='); set(1, 2, 9, 9, '=');
      const fast = () => 3.2 + r() * 1.6;
      room.saw(5, 11, 1, fast()); room.saw(2.5, 10, 6, fast()); room.saw(5.5, 13, 11, fast());
      set(13, 14, 12, 12, '='); set(10, 11, 14, 14, '='); set(12, 14, 16, 16, '=');
    },
    // Beams cross the whole room. A body hanging in a beam shields everything behind it.
    beams(r, set, room) {
      const flip = r() < .5;
      [2, 4, 6, 8, 10, 12, 14, 16].forEach((y, i) => { const x = i === 7 ? 12 : i === 6 ? 8 : (i % 2 ? 9 : 4) + Math.floor(r() * 2); set(x, x + 2, y, y, '='); });
      room.beam(4.4, flip ? -1 : 1); room.beam(8.4, flip ? 1 : -1); room.beam(12.4, flip ? -1 : 1);
    },
    // The stomper. Its pile has to grow until you can step off it onto the ledge.
    stomper(r, set, room) {
      const x = 4 + Math.floor(r() * 3), ledge = 5 + Math.floor(r() * 2);
      set(x + 3, 14, 1, ledge, '#');
      room.stomp(x, 2, 1, 12);
      room.stairs(ledge + 2);
    },
    // One tall cliff with patches of spikes: pick the spot where you want to stick.
    cliff(r, set, room) {
      const x = 8 + Math.floor(r() * 2), top = 11 + Math.floor(r() * 2);
      set(x, 14, 1, top, '#');
      set(x - 1, x - 1, 2, top - 1, '<');
      const gap = 5 + Math.floor(r() * 3); set(x - 1, x - 1, gap, gap, ' ');
      set(1, 2, 2, 2, '='); set(1, 2, 4, 4, '=');
      set(4, x - 2, 1, 1, '^');
      room.stairs(top + 1);
    },
  };

  function build(day, count) {
    const r = random(day * 7919 + 17), rooms = [];
    let bag = [];
    for (let i = 0; i < count; i++) {
      if (!bag.length) bag = Object.keys(ROOMS).map(k => [r(), k]).sort((a, b) => a[0] - b[0]).map(e => e[1]);
      let kind = bag.pop();
      if (i === 0 && kind !== 'beds' && bag.includes('beds')) { bag[bag.indexOf('beds')] = kind; kind = 'beds'; } // the gentlest one first
      if (i && rooms[i - 1].kind === kind) { bag.unshift(kind); kind = bag.pop(); }
      rooms.push(make(kind, i, r));
    }
    return { day, rooms, W, H, height: count * H };
  }

  function make(kind, index, r) {
    const flip = index % 2 === 1, base = index * H, grid = blank(), saws = [], beams = [], stomps = [];
    const fx = (x, w = 0) => (flip ? W - x - w : x);
    const set = (x0, x1, y0, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x > 0 && x < W - 1 && y > 0 && y < H) grid[y][x] = c; };
    const room = {
      stairs(y) { for (let i = 0; y < 16; y += 2, i++) set(i % 2 ? 9 : 12, i % 2 ? 10 : 14, y, y, '='); set(12, 14, 16, 16, '='); },
      saw(a, b, y, speed) { saws.push({ a: flip ? W - b : a, b: flip ? W - a : b, y: base + y + .35, r: .8, speed, phase: r() * 10, eats: 5 }); },
      beam(y, dir) { beams.push({ y: base + y, dir: flip ? -dir : dir }); },
      stomp(x, w, low, high) { stomps.push({ x: fx(x, w), w, low: base + low, high: base + high, phase: r() * 3 }); },
    };
    ROOMS[kind](r, set, room);
    if (index) set0(grid, 1, 3, '=');           // the hatch you came up through
    if (flip) for (const row of grid) { row.reverse(); for (let x = 0; x < W; x++) row[x] = row[x] === '<' ? '>' : row[x] === '>' ? '<' : row[x]; }
    return { kind, index, base, grid, saws, beams, stomps, start: { x: fx(2), y: base + 1 }, flip };
  }
  const set0 = (grid, a, b, c) => { for (let x = a; x <= b; x++) grid[0][x] = c; };

  const tile = (tower, x, y) => {
    if (x < 0 || x >= W || y < 0) return '#';
    if (y === tower.height) { const x0 = tower.rooms.length % 2 ? 12 : 1; return x >= x0 && x < x0 + 3 ? '=' : '#'; } // the roof
    if (y > tower.height) return ' ';
    return tower.rooms[Math.floor(y / H)].grid[y % H][x];
  };
  const roomAt = (tower, y) => Math.max(0, Math.min(tower.rooms.length - 1, Math.floor((y + .01) / H)));

  // More deaths yesterday, taller tower today.
  const roomsFor = deaths => Math.max(5, Math.min(12, 5 + Math.floor(Math.log2(Math.max(1, deaths / 150)))));

  PU.level = { W, H, KINDS: Object.keys(ROOMS), dayOf, endOf, build, tile, roomAt, roomsFor, random };
}
