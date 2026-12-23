// The physics: drawings become bodies made of beads of ink, and beads can be knocked off.
// No browser code here, so it also runs in Node (see test.js).
var PK = globalThis.PK || (globalThis.PK = {});
{
  const PAD = 600, GAP = 18, W = 1600, H = 900, FLOOR = 800, G = 1900, DT = 1 / 240;
  PK.PAD = PAD; PK.W = W; PK.H = H; PK.FLOOR = FLOOR; PK.G = G;
  PK.R = 15; PK.EYE = 27;                      // radius of a bead of ink and of an eye, on the drawing pad
  PK.INKS = [
    { name: 'Black', does: 'tough', hex: '#1d1b26', hp: 4 },
    { name: 'Red', does: 'hurts', hex: '#ee2a35', hp: 2 },
    { name: 'Blue', does: 'bouncy', hex: '#1766ff', hp: 1.5 },
    { name: 'Green', does: 'grows back', hex: '#12a150', hp: 1.5 },
  ];
  const EYE_HP = 7;

  // A drawing is { s: [{ c: ink, p: [x, y, ...] }], e: [x, y, x, y] }. This lays beads along its lines.
  PK.strokeBeads = p => {
    const out = [[p[0], p[1]]]; let left = GAP;
    for (let i = 2; i < p.length; i += 2) {
      let x = p[i - 2], y = p[i - 1], d = Math.hypot(p[i] - x, p[i + 1] - y);
      while (d >= left && d > 0) { x += (p[i] - x) * left / d; y += (p[i + 1] - y) * left / d; d -= left; left = GAP; out.push([x, y]); }
      left -= d;
    }
    return out;
  };
  PK.beads = d => {
    const out = [];
    d.s.forEach((s, i) => { for (const [x, y] of PK.strokeBeads(s.p)) out.push({ x, y, c: s.c, s: i }); });
    for (const i of [0, 2]) out.push({ x: d.e[i], y: d.e[i + 1], c: 4, s: -1 });
    return out;
  };
  PK.inkUsed = d => d.s.reduce((n, s) => n + PK.strokeBeads(s.p).length, 0);
  // Checks a drawing that came over the network, and cuts it down to the ink its owner has.
  PK.cleanDesign = (d, ink) => {
    if (!d || !Array.isArray(d.s) || !Array.isArray(d.e)) return null;
    const n = v => Math.max(PK.R, Math.min(PAD - PK.R, Math.round(+v) || 0)), s = []; let left = ink;
    for (const q of d.s.slice(0, 250)) {
      if (!q || !Array.isArray(q.p) || q.p.length < 2 || left <= 0) continue;
      let p = q.p.slice(0, 3000).map(n); if (p.length % 2) p.pop();
      while (PK.strokeBeads(p).length > left) p = p.length > 2 ? p.slice(0, -2) : p;
      left -= PK.strokeBeads(p).length; s.push({ c: [0, 1, 2, 3].includes(q.c) ? q.c : 0, p });
    }
    return { s, e: [0, 1, 2, 3].map(i => n(d.e[i] ?? 300)) };
  };
  PK.middle = beads => { let x = 0, y = 0; for (const b of beads) { x += b.x; y += b.y; } return [x / beads.length, y / beads.length]; };

  // ---- places to fight ---- x, y, width, height; b = bounce
  PK.ARENAS = [
    { name: 'The ruler', sky: '#19b5ad', far: '#109a94', solid: [{ x: 540, y: 520, w: 520, h: 30, k: 'ruler' }] },
    { name: 'The bookshelf', sky: '#f7a928', far: '#ee9412', solid: [{ x: 170, y: 560, w: 360, h: 34, k: 'book' }, { x: 1070, y: 560, w: 360, h: 34, k: 'book' }, { x: 630, y: 350, w: 340, h: 34, k: 'book' }] },
    { name: 'The jelly', sky: '#a98bf0', far: '#9474e2', solid: [{ x: 500, y: 740, w: 600, h: 70, k: 'jelly', b: 1.25 }, { x: 90, y: 500, w: 270, h: 30, k: 'ruler' }, { x: 1240, y: 500, w: 270, h: 30, k: 'ruler' }] },
    { name: 'The tins', sky: '#ff8a70', far: '#f4745a', solid: [{ x: 360, y: 640, w: 170, h: 170, k: 'tin' }, { x: 1070, y: 640, w: 170, h: 170, k: 'tin' }, { x: 650, y: 430, w: 300, h: 30, k: 'jelly', b: 1.15 }] },
  ];
  const edges = [{ x: -400, y: FLOOR, w: W + 800, h: 400 }, { x: -400, y: -2000, w: 400, h: 3200 }, { x: W, y: -2000, w: 400, h: 3200 }, { x: -400, y: -900, w: W + 800, h: 400 }];

  PK.scaleFor = n => n > 5 ? .31 : .37;
  // How fast to leave the ground so that the leap passes through (dx, dy), as far as strength allows.
  PK.aim = (dx, dy, max) => {
    const T = Math.max(.26, Math.min(.72, Math.hypot(dx, dy) / 1050)); let vx = dx / T, vy = dy / T - G * T / 2;
    const v = Math.hypot(vx, vy); if (v > max) { vx *= max / v; vy *= max / v; }
    return [vx, vy];
  };
  PK.maxLeap = blue => 1230 * (1 + .45 * Math.min(1, blue * 1.4));

  PK.Sim = class {
    // fighters: [{ id, design }]
    constructor(fighters, arena, { shrink = 24 } = {}) {
      this.arena = arena; this.solid = [...edges, ...PK.ARENAS[arena].solid]; this.t = 0; this.acc = 0; this.shrink = shrink; this.wall = -80;
      this.events = []; this.balls = []; this.ballId = 0; this.outs = []; this.scale = PK.scaleFor(fighters.length); this.push = new Map();
      const n = fighters.length;
      this.f = fighters.map((q, i) => {
        const bs = PK.beads(q.design), [mx, my] = PK.middle(bs), k = this.scale;
        const x = n === 1 ? W / 2 : 190 + (W - 380) * i / (n - 1);
        const f = { i, id: q.id, x, y: 260, vx: 0, vy: 0, a: 0, w: 0, flip: x > W / 2 ? -1 : 1, cd: 0, ghostCd: 0, roll: 0, alive: true, ground: 0, by: null, kos: 0, dealt: 0, lost: 0, grow: 0,
          b: bs.map(b => ({ lx: (b.x - mx) * k, ly: (b.y - my) * k, k: b.c, r: (b.c === 4 ? PK.EYE : PK.R) * k, hp: b.c === 4 ? EYE_HP : PK.INKS[b.c].hp, on: true, cool: 0, rx: 0, ry: 0 })), cx: 0, cy: 0 };
        this.weigh(f, true); return f;
      });
    }
    // Works out weight, centre and ink shares again after a change of shape.
    weigh(f, first) {
      let n = 0, x = 0, y = 0, blue = 0, green = 0, ink = 0;
      for (const b of f.b) if (b.on) { n++; x += b.lx; y += b.ly; if (b.k !== 4) ink++; if (b.k === 2) blue++; if (b.k === 3) green++; }
      if (!n) return;
      x /= n; y /= n;
      if (!first) { const c = Math.cos(f.a), s = Math.sin(f.a), dx = (x - f.cx) * f.flip, dy = y - f.cy; f.x += dx * c - dy * s; f.y += dx * s + dy * c; }
      f.cx = x; f.cy = y; let I = 0, r = 0;
      for (const b of f.b) if (b.on) { const q = (b.lx - x) ** 2 + (b.ly - y) ** 2; I += q; r = Math.max(r, Math.sqrt(q) + b.r); }
      f.m = 18 + n; f.I = Math.max(I + n * 60, 3000) * f.m / n; f.r = r; f.ink = ink; f.blue = ink ? blue / ink : 0; f.green = green;
      this.turn(f);
    }
    turn(f) { const c = Math.cos(f.a), s = Math.sin(f.a); for (const b of f.b) { const x = (b.lx - f.cx) * f.flip, y = b.ly - f.cy; b.rx = x * c - y * s; b.ry = x * s + y * c; } }
    // Where the middle of the original drawing is now: this is what gets sent and drawn.
    spot(f) { const c = Math.cos(f.a), s = Math.sin(f.a), x = -f.cx * f.flip, y = -f.cy; return [f.x + x * c - y * s, f.y + x * s + y * c]; }

    leap(id, tx, ty) {
      const f = this.f.find(f => f.id === id); if (!f || !Number.isFinite(tx) || !Number.isFinite(ty)) return false;
      if (!f.alive) { // knocked out: drop a paper ball instead
        if (f.ghostCd > this.t) return false; f.ghostCd = this.t + 2.6;
        this.balls.push({ id: ++this.ballId, x: Math.max(40, Math.min(W - 40, tx)), y: 40, vx: 0, vy: 250, r: 30, m: 45, until: this.t + 4 }); return true;
      }
      if (f.cd > this.t) return false;
      const [vx, vy] = PK.aim(tx - f.x, ty - f.y, PK.maxLeap(f.blue));
      f.cd = this.t + .85 * (1 - .4 * Math.min(1, f.blue * 1.4));
      const side = Math.abs(vx) < 40 ? f.flip : Math.sign(vx);
      if (side !== f.flip) { f.flip = side; f.a = -f.a; this.turn(f); }
      f.vx = f.vx * .1 + vx; f.vy = f.vy * .1 + (f.ground > this.t ? Math.min(vy, -160) : vy);
      f.w = side * 8.5; f.roll = this.t + .42; this.events.push(['j', f.i]); return true;
    }

    step(dt) { this.acc = Math.min(this.acc + dt, .25); while (this.acc >= DT) { this.acc -= DT; this.tick(); } }
    tick() {
      this.t += DT; const live = this.f.filter(f => f.alive);
      if (this.t > this.shrink) this.wall = Math.min(W / 2 + 10, -60 + (this.t - this.shrink) * 30);
      for (const f of live) {
        f.vy += G * DT; f.vx *= 1 - .25 * DT;
        let a = (f.a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; f.a = a - Math.PI;
        if (f.roll < this.t) f.w += (-f.a * 55 - f.w * 7) * DT;      // fighters like to stand the right way up
        f.w = Math.max(-16, Math.min(16, f.w)); const v = Math.hypot(f.vx, f.vy); if (v > 1700) { f.vx *= 1700 / v; f.vy *= 1700 / v; }
        f.x += f.vx * DT; f.y += f.vy * DT; f.a += f.w * DT; this.turn(f);
        if (f.green && this.t > f.grow) { f.grow = this.t + Math.max(.35, 7 / f.green); if (f.lost) this.regrow(f); }
      }
      for (const f of live) this.scenery(f);
      for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) this.clash(live[i], live[j]);
      if (this.balls.length) this.rollBalls(live);
      for (const f of live) if (f.alive && f.changed) { f.changed = false; if (!f.b.some(b => b.k === 4 && b.on)) this.out(f); else this.weigh(f); }
    }

    // One contact: point (rx, ry) on body f, optional point on body g, normal (nx, ny) pointing towards f.
    hit(f, rx, ry, g, sx, sy, nx, ny, bounce, grip) {
      const vx = f.vx - f.w * ry - (g ? g.vx - (g.w || 0) * sy : 0), vy = f.vy + f.w * rx - (g ? g.vy + (g.w || 0) * sx : 0);
      const vn = vx * nx + vy * ny; if (vn >= 0) return;
      const im = 1 / f.m + (g ? 1 / g.m : 0), rn = rx * ny - ry * nx, sn = g ? sx * ny - sy * nx : 0, gi = g?.I ? 1 / g.I : 0;
      const j = -(1 + (vn < -110 ? bounce : 0)) * vn / (im + rn * rn / f.I + sn * sn * gi);
      const tx = -ny, ty = nx, vt = vx * tx + vy * ty, rt = rx * ty - ry * tx, st = g ? sx * ty - sy * tx : 0;
      const jt = Math.max(-grip * j, Math.min(grip * j, -vt / (im + rt * rt / f.I + st * st * gi)));
      const px = nx * j + tx * jt, py = ny * j + ty * jt;
      f.vx += px / f.m; f.vy += py / f.m; f.w += (rx * py - ry * px) / f.I;
      if (g) { g.vx -= px / g.m; g.vy -= py / g.m; if (gi) g.w -= (sx * py - sy * px) * gi; }
    }
    scenery(f) {
      for (const s of this.solid) {
        if (f.x + f.r < s.x || f.x - f.r > s.x + s.w || f.y + f.r < s.y || f.y - f.r > s.y + s.h) continue;
        for (const b of f.b) {
          if (!b.on) continue; const n = this.touch(f.x + b.rx, f.y + b.ry, b.r, s); if (!n) continue;
          const speed = -(f.vx * n[0] + f.vy * n[1]);
          if (speed > 260) this.events.push(['l', f.i, Math.round(speed), s.k === 'jelly' ? 1 : 0]);
          this.hit(f, b.rx - n[0] * b.r, b.ry - n[1] * b.r, null, 0, 0, n[0], n[1], s.b || (b.k === 2 ? .85 : .15), .55);
          f.x += n[0] * n[2] * .5; f.y += n[1] * n[2] * .5; if (n[1] < -.5) f.ground = this.t + .1;
        }
      }
      if (this.wall > 0) for (const side of [1, -1]) { // the erasers close in from both sides
        const edge = side > 0 ? this.wall : W - this.wall; if ((f.x - edge) * side > f.r) continue;
        for (const b of f.b) {
          if (!b.on) continue; const d = b.r - (f.x + b.rx - edge) * side; if (d <= 0) continue;
          f.x += side * Math.min(d, 6) * .5; f.vx = side * Math.max(f.vx * side, 130);
          if (b.cool < this.t) this.hurt(f, b, 1.1, null, true);
        }
      }
    }
    touch(x, y, r, s) { // circle against box: [normal x, normal y, depth]
      const qx = Math.max(s.x, Math.min(x, s.x + s.w)), qy = Math.max(s.y, Math.min(y, s.y + s.h)), dx = x - qx, dy = y - qy, d = Math.hypot(dx, dy);
      if (d >= r) return null; if (d > 0) return [dx / d, dy / d, r - d];
      const o = [[-1, 0, x - s.x], [1, 0, s.x + s.w - x], [0, -1, y - s.y], [0, 1, s.y + s.h - y]].sort((a, b) => a[2] - b[2])[0]; return [o[0], o[1], o[2] + r];
    }
    clash(f, g) {
      const far = Math.hypot(f.x - g.x, f.y - g.y); if (far > f.r + g.r) return;
      let deep = 0, burst = null;
      for (const a of f.b) {
        if (!a.on) continue; const ax = f.x + a.rx, ay = f.y + a.ry; if (Math.hypot(ax - g.x, ay - g.y) > g.r + a.r) continue;
        for (const b of g.b) {
          if (!b.on) continue; const dx = f.x + a.rx - g.x - b.rx, dy = f.y + a.ry - g.y - b.ry, rr = a.r + b.r, q = dx * dx + dy * dy; if (q >= rr * rr) continue;
          const d = Math.sqrt(q) || .01; let nx = dx / d, ny = dy / d; deep++;
          const sx = b.rx + nx * b.r, sy = b.ry + ny * b.r, rx = a.rx - nx * a.r, ry = a.ry - ny * a.r;
          const speed = Math.hypot(f.vx - f.w * ry - g.vx + g.w * sy, f.vy + f.w * rx - g.vy - g.w * sx);
          const into = -((f.vx - g.vx) * nx + (f.vy - g.vy) * ny);
          this.hit(f, rx, ry, g, sx, sy, nx, ny, a.k === 2 || b.k === 2 ? .95 : .3, .3);
          const p = (rr - d) * .4, t = f.m + g.m; f.x += nx * p * g.m / t; f.y += ny * p * g.m / t; g.x -= nx * p * f.m / t; g.y -= ny * p * f.m / t;
          for (const [me, mine, you, yours] of [[f, a, g, b], [g, b, f, a]]) {
            if (yours.cool > this.t) continue;
            const dmg = mine.k === 1 ? (speed > 50 ? 2.6 + Math.min(4.6, speed / 230) : 0) : into > 380 ? Math.min(2, into / 600) : 0;
            if (dmg) { this.hurt(you, yours, dmg, me); if (mine.k === 1 || dmg > .9) burst = [ax, ay, Math.round(Math.min(9, dmg * 1.6)), mine.k === 1 ? 1 : 0]; }
          }
        }
      }
      if (!deep) return; const key = f.i * 10 + g.i, now = this.t, next = this.push.get(key) || 0;
      // A good hit, or a tangle, throws both fighters apart.
      if (now > next && (burst || deep > 14)) {
        this.push.set(key, now + .28); let nx = (f.x - g.x) / (far || 1), ny = (f.y - g.y) / (far || 1); if (far < 5) { nx = 1; ny = 0; }
        const kick = burst ? 330 + burst[2] * 25 : 260, t = f.m + g.m;
        f.vx += nx * kick * 2 * g.m / t; f.vy += (ny * kick - 170) * 2 * g.m / t; g.vx -= nx * kick * 2 * f.m / t; g.vy += (-ny * kick - 170) * 2 * f.m / t;
        if (burst) this.events.push(['h', Math.round(burst[0]), Math.round(burst[1]), burst[2], burst[3]]);
      }
    }
    hurt(f, b, dmg, by, wall) {
      b.cool = this.t + .11; b.hp -= dmg; if (by) { f.by = by.id; f.byT = this.t; by.dealt += Math.min(dmg, 3); }
      const j = f.b.indexOf(b);
      if (b.hp <= 0) { b.on = false; f.lost++; f.changed = true; this.events.push(['d', f.i, j]); }
      else if (b.k === 4) this.events.push(['o', f.i, j]);
      if (wall && Math.random() < .2) this.events.push(['w', Math.round(f.x + b.rx), Math.round(f.y + b.ry)]);
    }
    regrow(f) {
      let best = null, near = 60 * this.scale; near *= near;
      for (const d of f.b) if (!d.on && d.k !== 4) for (const b of f.b) if (b.on) { const q = (d.lx - b.lx) ** 2 + (d.ly - b.ly) ** 2; if (q < near) { near = q; best = d; } }
      if (best) { best.on = true; best.hp = PK.INKS[best.k].hp * .7; f.lost--; f.changed = true; this.events.push(['g', f.i, f.b.indexOf(best)]); }
    }
    rollBalls(live) {
      this.balls = this.balls.filter(q => q.until > this.t);
      for (const q of this.balls) {
        q.vy += G * DT; q.x += q.vx * DT; q.y += q.vy * DT;
        for (const s of this.solid) { const n = this.touch(q.x, q.y, q.r, s); if (!n) continue; q.x += n[0] * n[2]; q.y += n[1] * n[2]; const v = q.vx * n[0] + q.vy * n[1]; if (v < 0) { q.vx -= 1.5 * v * n[0]; q.vy -= 1.5 * v * n[1]; } }
        for (const f of live) {
          if (!f.alive || Math.hypot(f.x - q.x, f.y - q.y) > f.r + q.r) continue;
          for (const b of f.b) {
            if (!b.on) continue; const dx = f.x + b.rx - q.x, dy = f.y + b.ry - q.y, d = Math.hypot(dx, dy) || .01; if (d >= b.r + q.r) continue;
            const nx = dx / d, ny = dy / d, into = -((f.vx - q.vx) * nx + (f.vy - q.vy) * ny);
            this.hit(f, b.rx, b.ry, q, 0, 0, nx, ny, .3, .2); const p = (b.r + q.r - d) * .4; f.x += nx * p * .4; f.y += ny * p * .4; q.x -= nx * p * .6; q.y -= ny * p * .6;
            if (into > 380 && b.cool < this.t) { this.hurt(f, b, 1.2, null); this.events.push(['h', Math.round(f.x + b.rx), Math.round(f.y + b.ry), 2, 0]); }
          }
        }
      }
    }
    out(f) {
      if (!f.alive) return; f.alive = false; f.ghostCd = this.t + 1.5; this.outs.push(f.id);
      const by = f.byT > this.t - 6 && this.f.find(g => g.id === f.by); if (by) by.kos++;
      this.events.push(['k', f.i, by ? by.i : -1]);
    }
    left() { return this.f.filter(f => f.alive); }

    // ---- for the network ----
    snap(full) {
      const s = { T: Math.round(this.t * 1000), f: this.left().map(f => { const [x, y] = this.spot(f); return [f.i, Math.round(x), Math.round(y), Math.round(f.a * 100), f.flip, Math.max(0, Math.round((f.cd - this.t) * 1000))]; }) };
      if (this.balls.length) s.b = this.balls.map(q => [q.id, Math.round(q.x), Math.round(q.y)]);
      if (this.wall > -80) s.w = Math.round(this.wall);
      if (full) s.m = this.f.map(f => f.alive ? PK.pack(f.b.map(b => b.on)) : '');
      return s;
    }
  };
  // Which beads are left, as a short text.
  PK.pack = bits => { let s = ''; for (let i = 0; i < bits.length; i += 5) { let v = 0; for (let j = 0; j < 5; j++) if (bits[i + j]) v |= 1 << j; s += v.toString(32); } return s; };
  PK.unpack = (s, n) => Array.from({ length: n }, (_, i) => !!(parseInt(s[Math.floor(i / 5)] || '0', 32) >> (i % 5) & 1));
}
if (typeof module !== 'undefined') module.exports = PK;
