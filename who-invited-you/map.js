// The wedding courtyard: where things stand, where guests can walk, and how to find a way around.
var WY = globalThis.WY || (globalThis.WY = {});
{
  const W = 1800, H = 1200, LEFT = 60, RIGHT = 1740, TOP = 222, BOTTOM = 1150;
  // Each spot has a place to stand (x, y, with reach rx, ry) and one prank.
  const SPOTS = [
    { k: 'stage', x: 900, y: 385, rx: 170, ry: 48, name: 'Stage', task: 'Photobomb the couple', done: 'Someone photobombed the couple!' },
    { k: 'dj', x: 330, y: 352, rx: 115, ry: 46, name: 'DJ', task: 'Request a terrible song', done: 'Who asked for THIS song?' },
    { k: 'gifts', x: 1470, y: 352, rx: 115, ry: 46, name: 'Gifts', task: 'Swap the gift tags', done: 'The gift tags are all mixed up!' },
    { k: 'sweets', x: 300, y: 668, rx: 115, ry: 46, name: 'Sweets', task: 'Eat all the laddoos', done: 'The laddoos are gone!' },
    { k: 'juice', x: 1500, y: 668, rx: 115, ry: 46, name: 'Juice bar', task: 'Put chilli in the juice', done: 'There is chilli in the juice!' },
    { k: 'fountain', x: 330, y: 1075, rx: 130, ry: 46, name: 'Fountain', task: 'Put soap in the fountain', done: 'The fountain is foaming!' },
    { k: 'shoes', x: 690, y: 985, rx: 100, ry: 46, name: 'Shoe rack', task: 'Hide the groom’s shoes', done: 'The groom’s shoes are missing!' },
    { k: 'cake', x: 1160, y: 1000, rx: 100, ry: 46, name: 'Cake', task: 'Lick the icing', done: 'Someone licked the cake!' },
  ];
  const GATE = { x: 900, y: 1118, rx: 95, ry: 42 }, FLOOR = { x: 900, y: 660, rx: 225, ry: 135 };
  // Things nobody can walk through, as [left, top, right, bottom] on the ground.
  const SOLID = [[690, 0, 1110, 325], [220, 0, 440, 302], [1355, 0, 1585, 302], [195, 560, 405, 620], [1395, 560, 1605, 620], [225, 925, 435, 1025],
    [615, 895, 765, 937], [1110, 905, 1210, 952], [1455, 890, 1605, 985], [548, 462, 576, 482], [1224, 462, 1252, 482], [548, 812, 576, 832], [1224, 812, 1252, 832]];
  const PAD = 12;
  const free = (x, y) => x >= LEFT && x <= RIGHT && y >= TOP && y <= BOTTOM && !SOLID.some(s => x > s[0] - PAD && x < s[2] + PAD && y > s[1] - PAD && y < s[3] + PAD);
  const sees = (ax, ay, bx, by) => { const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 8); for (let i = 1; i <= n; i++) if (!free(ax + (bx - ax) * i / n, ay + (by - ay) * i / n)) return false; return true; };

  const C = 25, GW = W / C, GH = H / C, open = new Uint8Array(GW * GH);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) open[j * GW + i] = free((i + .5) * C, (j + .5) * C) ? 1 : 0;
  const cell = (x, y) => { // the nearest open square
    const ci = Math.min(GW - 1, Math.max(0, Math.floor(x / C))), cj = Math.min(GH - 1, Math.max(0, Math.floor(y / C)));
    for (let r = 0, best, bd; r < 20; r++) {
      best = -1; bd = 1e9;
      for (let j = Math.max(0, cj - r); j <= Math.min(GH - 1, cj + r); j++) for (let i = Math.max(0, ci - r); i <= Math.min(GW - 1, ci + r); i++) {
        const d = ((i + .5) * C - x) ** 2 + ((j + .5) * C - y) ** 2; if (open[j * GW + i] && d < bd) { bd = d; best = j * GW + i; }
      }
      if (best >= 0) return best;
    }
    return 0;
  };
  const mid = c => [(c % GW + .5) * C, (Math.floor(c / GW) + .5) * C];
  const STEPS = [[1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10], [1, 1, 14], [1, -1, 14], [-1, 1, 14], [-1, -1, 14]];
  function path(ax, ay, bx, by) { // corner points from a to b, around the furniture
    bx = Math.min(RIGHT, Math.max(LEFT, bx)); by = Math.min(BOTTOM, Math.max(TOP, by));
    if (!free(bx, by)) [bx, by] = mid(cell(bx, by));
    if (sees(ax, ay, bx, by)) return [[bx, by]];
    // Search outwards from the goal, in rings of equal cost, so the way back is already known.
    const from = cell(ax, ay), goal = cell(bx, by), cost = new Int32Array(GW * GH).fill(1e9), next = new Int32Array(GW * GH).fill(-1), rings = [[goal]]; cost[goal] = 0;
    search: for (let d = 0; d < rings.length; d++) for (const c of rings[d] || []) {
      if (cost[c] !== d) continue; if (c === from) break search;
      const i = c % GW, j = Math.floor(c / GW);
      for (const [dx, dy, w] of STEPS) {
        const x = i + dx, y = j + dy, n = y * GW + x; if (x < 0 || y < 0 || x >= GW || y >= GH || !open[n] || (dx && dy && !(open[j * GW + x] && open[y * GW + i]))) continue;
        if (d + w < cost[n]) { cost[n] = d + w; next[n] = c; (rings[d + w] ??= []).push(n); }
      }
    }
    const pts = []; for (let c = from; c >= 0; c = next[c]) pts.push(mid(c)); pts.push([bx, by]);
    const out = []; let x = ax, y = ay;
    for (let i = 0; i < pts.length;) { let k = i; for (let j = pts.length - 1; j > i; j--) if (sees(x, y, ...pts[j])) { k = j; break; } out.push(pts[k]); [x, y] = pts[k]; i = k + 1; }
    return out;
  }
  // Move somebody by `dist`: first along their corner points (q), then freely in direction d (0 to 15, or -1).
  function walk(c, dist) {
    c.moving = false;
    while (dist > 0 && c.q.length) {
      const [x, y] = c.q[0], dx = x - c.x, dy = y - c.y, l = Math.hypot(dx, dy);
      if (Math.abs(dx) > 1) c.left = dx < 0;
      if (l <= dist) { c.x = x; c.y = y; c.q.shift(); dist -= l; if (l > .5) c.moving = true; } else { c.x += dx / l * dist; c.y += dy / l * dist; dist = 0; c.moving = true; }
    }
    if (dist > 0 && c.d >= 0) {
      const a = c.d * Math.PI / 8, dx = Math.cos(a) * dist, dy = Math.sin(a) * dist, x = c.x, y = c.y;
      if (Math.abs(dx) > .05) c.left = dx < 0;
      if (free(x + dx, y + dy)) { c.x += dx; c.y += dy; } else if (free(x + dx, y)) c.x += dx; else if (free(x, y + dy)) c.y += dy;
      c.moving = Math.hypot(c.x - x, c.y - y) > dist * .2;
    }
  }
  const at = (c, s) => ((c.x - s.x) / s.rx) ** 2 + ((c.y - s.y) / s.ry) ** 2 <= 1.15;
  Object.assign(WY, { W, H, TOP, SPOTS, GATE, FLOOR, SOLID, free, sees, path, walk, at });
}
if (typeof module !== 'undefined') module.exports = WY;
