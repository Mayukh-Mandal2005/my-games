// The way a climber came: where they were, about 15 times a second, from the camp to where they
// stand now. The browser writes it down and sends it along with a death or a new camp, and the
// server checks that legs could have done it. So nobody can just claim to be at the top.
var PU = globalThis.PU || (globalThis.PU = {});
{
  const { sim, level } = PU;
  const EVERY = 4;                 // ticks between two notes
  const CLIMB = 2.45 + .1;         // the highest jump, and a little for rounding
  const MOST = 3000;               // notes in one trail
  const near = (a, b, d) => Math.abs(a - b) <= d;

  // One note is [ticks since the last one, x * 100, y * 100, on the ground?]
  PU.Trail = class {
    constructor(p) { this.restart(p); }
    restart(p) { this.notes = [[0, Math.round(p.x * 100), Math.round(p.y * 100), 1]]; this.ticks = 0; this.ground = true; }
    // Call after every tick. camps: how many rooms have an open camp
    add(p, tower, camps) {
      this.ticks++;
      if (this.ticks < EVERY && p.ground === this.ground) return;   // also note every take-off and landing
      const note = [this.ticks, Math.round(p.x * 100), Math.round(p.y * 100), p.ground ? 1 : 0], last = this.notes.at(-1);
      this.ticks = 0; this.ground = p.ground;
      if (last[1] === note[1] && last[2] === note[2] && last[3] === note[3]) return;
      if (p.ground) {
        const room = level.roomAt(tower, p.y), start = tower.rooms[room].start;
        if (room < camps && near(p.x, start.x, .25) && near(p.y, start.y, .02)) return this.restart(p);
        // Back where we have stood before? Then forget the detour.
        const i = this.notes.findIndex(n => n[3] && near(n[1], note[1], 45) && near(n[2], note[2], 1));
        if (i >= 0) { this.notes.length = i + 1; note[0] = EVERY; }
      }
      this.notes.push(note);
    }
    get list() { return this.notes.flat(); }
  };

  const stands = (tower, piles, dust, x, y) => {
    const floor = Math.round(y); if (near(y, floor, .02)) for (const e of [x - sim.HALF - .01, x, x + sim.HALF + .01]) if ('#='.includes(level.tile(tower, Math.floor(e), floor - 1)) && level.tile(tower, Math.floor(e), floor) !== '#') return true;
    const on = b => near(b.y + sim.THICK, y, .03) && Math.abs(b.x - x) < sim.BODY + sim.HALF;
    const r = level.roomAt(tower, y); return [piles[r - 1], piles[r], piles[r + 1], dust].some(pile => pile?.some(on));
  };
  const inWall = (tower, x, y) => {
    for (const ty of [y + .03, y + sim.TALL - .03]) for (const tx of [x - sim.HALF + .03, x + sim.HALF - .03]) if (level.tile(tower, Math.floor(tx), Math.floor(ty)) === '#') return true;
  };

  // Returns { x, y, ticks } for where the trail ends, or null if it can't be true.
  // Saws and the stomper are left out, because they depend on the exact moment.
  PU.checkTrail = (list, { tower, piles, dust = [], camps }) => {
    if (!Array.isArray(list) || !list.length || list.length % 4 || list.length > MOST * 4 || !list.every(Number.isInteger)) return null;
    let [, x, y] = list, ticks = 0; x /= 100; y /= 100;
    if (!tower.rooms.slice(0, camps).some(r => near(r.start.x, x, .3) && near(r.start.y, y, .05))) return null;
    let ground = 1, from = y, air = 0;
    for (let i = 4; i < list.length; i += 4) {
      const t = list[i], nx = list[i + 1] / 100, ny = list[i + 2] / 100, g = list[i + 3];
      if (t < 1 || t > EVERY) return null;
      const s = t * sim.STEP, walk = ground && g && near(ny, y, .02);
      if (Math.abs(nx - x) > (walk ? .95 : 7 * s + .04) || ny - y > 14 * s + .04 || y - ny > 17 * s + .04) return null;
      if (ny < 0 || ny > tower.height + 12 || nx < 0 || nx > level.W || inWall(tower, nx, ny)) return null;
      const soft = { x: nx, y: ny + .02 };
      if (sim.spiked(soft, tower) || sim.beamed(soft, tower, piles)) return null;
      if (g) { if (!stands(tower, piles, dust, nx, ny)) return null; from = ny; air = 0; }
      else {   // up at most one jump from the last place to stand, then down again
        air += s; const late = Math.max(0, air - .5);
        if (ny > from + CLIMB - Math.min(20 * late * late, 17 * late)) return null;
      }
      [x, y, ground] = [nx, ny, g]; ticks += t;
    }
    return { x, y, ground, ticks };
  };
}
