// All the drawing, on one 2D canvas. Printed like an old matchbox label: each place gets two or
// three tints of one ink, and only the body's four limbs are in full colour, so you can find yours.
var FI = globalThis.FI || (globalThis.FI = {});
{
  const { sin, cos, abs, min, max, hypot, PI, sqrt, floor, random } = Math, TAU = PI * 2;
  const INK = '#1b1842', PAPER = '#fffaf0', SKIN = '#d9996a', FACE = SKIN, CHAI = '#b4622a';
  FI.LIMBS = [{ name: 'red arm', c: '#ee4433' }, { name: 'yellow arm', c: '#ffb81c' }, { name: 'green leg', c: '#12a45c' }, { name: 'blue leg', c: '#3467ea' }];
  // sky, tint, deep tint, floor
  const PLACES = { lobby: ['#cfc9f7', '#b4abee', '#8f84d8', '#a79de6'], alarm: ['#cfc9f7', '#b4abee', '#8f84d8', '#a79de6'], road: ['#ffc2b0', '#f29c8f', '#8f4a72', '#b9708a'], chai: ['#c5ead9', '#9fd5c0', '#4f9a8a', '#7fbfab'], climb: ['#a9def2', '#f3c3b2', '#c97f7c', '#e0a396'], dance: ['#3b1a66', '#552a8c', '#2a1150', '#6e37a8'], puri: ['#fbe6b4', '#f1cd86', '#a5622f', '#dba868'], bite: ['#2f4487', '#3d55a0', '#1d2a63', '#5a70bd'] };
  const MUMMY = ['Khana khaya?', 'Where are you?', 'Sharma ji’s son is a doctor!', 'When will you marry?', 'Wear a sweater!'];
  const SHOUTS = ['My turn!', 'Wait!', 'Sorry!', 'Push!'];
  FI.SHOUTS = SHOUTS;
  const VEST = new Path2D('M-24 10C-42 -18 -34 -52 -31 -86Q0 -98 31 -86C34 -52 42 -18 24 10Q0 20 -24 10Z');
  const STAR = Array.from({ length: 10 }, (_, k) => { const a = k * PI / 5 - PI / 2, r = k % 2 ? 4.5 : 10; return [cos(a) * r, sin(a) * r]; });

  FI.View = class {
    constructor(cv) { this.cv = cv; this.g = cv.getContext('2d'); this.cam = null; this.bits = []; this.props = []; this.words = []; this.pet = 0; this.landed = 0; this.punch = 0; this.print = null; this.talk = null; this.snot = 0; this.says = []; this.shake = 0; this.time = 0; this.dots = {}; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; this.resize(); }
    resize() { const r = min(devicePixelRatio || 1, 2); this.r = r; this.W = innerWidth; this.H = innerHeight; this.cv.width = this.W * r; this.cv.height = this.H * r; }
    // screen spot to world spot
    spot(x, y) { const c = this.cam || { x: 0, y: 0, s: 1, ox: 0, oy: 0 }; return [(x - c.ox) / c.s + c.x, (y - c.oy) / c.s + c.y]; }
    get scale() { return this.cam?.s || 1; }

    // ---- small drawing helpers ----
    path(pts, close) { const g = this.g; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); if (close) g.closePath(); }
    shape(pts, fill, line, lw = 3) { const g = this.g; this.path(pts, true); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } }
    box(x, y, w, h, fill, line, r = 3, lw = 3) { const g = this.g; g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } }
    oval(x, y, a, b, fill, line, lw = 3, turn = 0) { const g = this.g; g.beginPath(); g.ellipse(x, y, a, b, turn, 0, TAU); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } }
    line(x1, y1, x2, y2, c, lw = 3) { const g = this.g; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.strokeStyle = c; g.lineWidth = lw; g.stroke(); }
    text(t, x, y, size, fill, line, lw = 6, font = 'Modak') { const g = this.g; g.font = `${size}px ${font}, sans-serif`; g.textAlign = 'center'; if (line) { g.strokeStyle = line; g.lineWidth = lw; g.strokeText(t, x, y); } g.fillStyle = fill; g.fillText(t, x, y); }
    halftone(c, x, y, w, h) { // rows of dots that shrink towards the top
      const g = this.g; g.fillStyle = c; g.beginPath(); const step = 15, x0 = floor(x / step) * step;
      for (let r = 0, yy = y + h; yy > y; yy -= step, r++) { const R = step * .48 * (yy - y) / h; if (R < .8) break; for (let xx = x0 + (r % 2 ? step / 2 : 0); xx < x + w; xx += step) { g.moveTo(xx + R, yy); g.arc(xx, yy, R, 0, TAU); } } g.fill();
    }

    // ---- one frame ----
    draw(w, prev, a, err, o, dt) {
      const g = this.g, b = w.b.map((v, i) => i % 4 < 2 ? (prev ? prev[i] + (v - prev[i]) * a : v) + (err?.[i] || 0) : v); this.time += dt;
      if (!w.limp) { const up = sin(this.time * 2.6) * 1.6; b[5] -= up; b[9] -= up * 1.7; } /* he breathes */ this.b = b; this.w = w; this.o = o;
      this.aim(w, b, o.hole, dt); const c = this.cam, j = this.shake > .3 && !this.calm ? this.shake : 0; this.shake *= Math.exp(-7 * dt);
      g.setTransform(this.r, 0, 0, this.r, 0, 0); const [sky] = PLACES[w.job]; g.fillStyle = sky; g.fillRect(0, 0, this.W, this.H);
      g.translate(c.ox + (random() - .5) * j, c.oy + (random() - .5) * j); g.scale(c.s, c.s); if (this.punch > .002 && !this.calm) { this.punch *= Math.exp(-5 * dt); g.translate(b[0] - c.x, b[1] - c.y); g.scale(1 + this.punch, 1 + this.punch); g.translate(c.x - b[0], c.y - b[1]); } g.translate(-c.x, -c.y); g.lineJoin = g.lineCap = 'round';
      const L = c.x - c.ox / c.s, T = c.y - c.oy / c.s; this.see = { l: L, t: T, r: L + this.W / c.s, b: T + this.H / c.s, w: this.W / c.s, h: this.H / c.s };
      this[w.job === 'lobby' ? 'alarm' : w.job](w, b, () => { this.body(w, b, o); this.extras(w, b); }); this.signpost(w); if (o.coach) this.coach(b, ...o.coach); this.labels(w, b, o); this.effects(dt);
    }
    aim(w, b, hole, dt) {
      const [vw, vh, dx, y, at] = { climb: [430, 660, 0, b[1] - 70, .5], dance: [440, 430, 0, 0, .86], bite: [470, 430, 0, 0, .84], puri: [500, 450, 0, 0, .84], lobby: [440, 420, 0, 0, .82], road: [470, 470, 50, 0, .74] }[w.job] || [470, 440, 60, 0, .8];
      const s = min(hole.h / vh, hole.w / vw), x = ['climb', 'dance', 'bite', 'puri', 'lobby'].includes(w.job) ? 0 : b[0] + dx, to = { x, y, s, ox: hole.x + hole.w / 2, oy: hole.y + hole.h * at }, c = this.cam;
      if (!c || this.job !== w.job || this.no !== w.no || abs(c.x - x) > 700 || !dt) { this.cam = to; this.job = w.job; this.no = w.no; this.says = []; this.bits = []; this.props = []; this.words = []; this.pet = 0; this.print = this.talk = null; return; }
      const f = 1 - Math.exp(-6 * dt); c.x += (to.x - c.x) * f; c.y += (to.y - c.y) * f; c.s = to.s; c.ox = to.ox; c.oy = to.oy;
    }

    // ---- the man ----
    limb(b, i, w) { // joint, elbow or knee, end
      const leg = i > 1, p = leg ? 0 : 1, l = leg ? w.ln * .4 : w.ln, d = (leg ? 15 : 27) * (i % 2 ? 1 : -1); const A = [b[p * 4] + cos(l) * d, b[p * 4 + 1] + sin(l) * d + (leg ? -2 : 6)], E = [b[(i + 3) * 4], b[(i + 3) * 4 + 1] - (leg ? 8 : 0)];
      const u = leg ? 62 : 50, dx = E[0] - A[0], dy = E[1] - A[1], D = max(8, hypot(dx, dy)), h = sqrt(max(0, u * u - min(D, 2 * u) ** 2 / 4)), s = (i % 2 ? 1 : -1) * (leg ? -1 : (dy < -30 ? 1 : -1));
      const K = [A[0] + dx / 2 - dy / D * h * s, A[1] + dy / 2 + dx / D * h * s]; if (w.job !== 'climb') K[1] = min(K[1], max(FI.ground(w, K[0]) - 14, (A[1] + E[1]) / 2)); // no knee or elbow through the floor
      return [A, K, E];
    }
    tube(pts, r, c, halo) {
      const g = this.g, go = (lw, s) => { g.beginPath(); g.moveTo(...pts[0]); g.quadraticCurveTo(...pts[1].map((v, k) => v * 1.5 - (pts[0][k] + pts[2][k]) * .25), ...pts[2]); g.lineWidth = lw; g.strokeStyle = s; g.stroke(); };
      if (halo) go(r * 2 + 18, halo); go(r * 2 + 9, INK); go(r * 2, c); g.save(); g.globalAlpha = .22; g.translate(-r * .38, 0); go(r * .5, '#fff'); g.restore();
    }
    body(w, b, o) {
      const g = this.g, mine = i => o.hover === i || o.mine?.includes(i) && o.mine.length < 4, halo = i => mine(i) ? '#ffffff' : null, L = [0, 1, 2, 3].map(i => this.limb(b, i, w)), C = i => FI.LIMBS[i].c;
      const chest = [b[4], b[5]], hip = [b[0], b[1]], ang = Math.atan2(chest[0] - hip[0], hip[1] - chest[1]);
      if (w.job !== 'climb') for (const i of [2, 3]) { const gx = b[(i + 3) * 4], gy = FI.ground(w, gx), up = gy - b[(i + 3) * 4 + 1]; g.globalAlpha = .25; this.oval(gx, gy + 3, 30 - min(16, up * .12), 6, INK); g.globalAlpha = 1; }
      for (const i of [2, 3]) {
        this.tube(L[i], 14, C(i), halo(i)); const [x, y] = L[i][2], s = i % 2 ? 1 : -1, held = w.lim[i].on; g.save(); g.translate(x, y + 2); g.rotate(held || w.limp ? s * .35 : 0); this.swell(w, i);
        this.oval(s * 7, 1, 20, 9, SKIN, INK, 4.5); this.box(s > 0 ? -12 : -28, 5, 40, 6, INK, null, 3); g.beginPath(); g.moveTo(s * 2, -6); g.lineTo(s * 14, 4); g.strokeStyle = PAPER; g.lineWidth = 4; g.stroke(); g.restore();
      }
      // torso: a white vest over a round belly, limbs held on with stitches
      g.save(); g.translate(...hip); g.rotate(ang);
      g.fillStyle = SKIN; g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.roundRect(-10, -114, 20, 40, 6); g.fill(); g.stroke(); // neck
      g.fillStyle = PAPER; g.fill(VEST); g.save(); g.clip(VEST);
      g.fillStyle = SKIN; g.beginPath(); g.ellipse(0, -96, 17, 24, 0, 0, TAU); g.fill(); g.fillStyle = '#5b4bb0'; g.fillRect(-50, -4, 100, 40); g.fillStyle = INK; g.fillRect(-50, -8, 100, 5); g.restore(); g.strokeStyle = INK; g.lineWidth = 5; g.stroke(VEST);
      g.lineWidth = 2.5; for (const s of [-1, 1]) for (let k = 0; k < 3; k++) this.line(s * 25 - 4, -76 + k * 9, s * 25 + 4, -73 + k * 9, INK, 2.5);
      this.oval(3, -28, 2.4, 3, '#cfc6b4'); const lump = w.s.up?.[1]; if (lump) this.oval(6, -34, 9 + lump * 5, 8 + lump * 5, '#f0564a', INK, 4); g.restore();
      if (w.job === 'chai' && !w.limp) this.tray(w, b);
      for (const i of [0, 1]) if (w.job !== 'chai') this.arm(L[i], i, C(i), halo(i), w); 
      this.head(w, b);
      if (w.job === 'chai') for (const i of [0, 1]) this.arm(L[i], i, C(i), halo(i), w);
      // where your finger is pulling
      for (const i of o.pulling || []) { const q = w.lim[i]; if (!q.on || w.limp) continue; const j = L[i][0], x = j[0] + q.x, y = j[1] + q.y - (i > 1 ? 0 : 6), e = L[i][2]; if (hypot(x - e[0], y - e[1]) > 12) { g.setLineDash([3, 9]); this.line(...e, x, y, INK, 4); g.setLineDash([]); } this.oval(x, y, 8, 8, '#fff', INK, 4); }
    }
    // A mosquito bite makes that hand or foot bigger.
    swell(w, i) { const n = w.s.up?.[i + 2]; if (n) { const k = 1 + n * .55 + sin(this.time * 7) * .05; this.g.scale(k, k); } }
    arm(l, i, c, halo, w) {
      this.tube(l, 11, c, halo); const g = this.g, [x, y] = l[2], a = Math.atan2(y - l[1][1], x - l[1][0]), s = i % 2 ? 1 : -1; g.save(); g.translate(x, y); g.rotate(a); this.swell(w, i);
      if (w.lim[i].at || w.job === 'chai') this.oval(3, 0, 12, 12, SKIN, INK, 4.5); else { for (const k of [-.55, -.18, .18, .55]) { g.save(); g.rotate(k); this.box(6, -4, 19, 8, SKIN, INK, 4, 4); g.restore(); } g.save(); g.rotate(-s * 1.3); this.box(4, -4, 15, 8, SKIN, INK, 4, 4); g.restore(); this.oval(4, 0, 11, 11, SKIN); }
      g.restore();
    }
    head(w, b) {
      const g = this.g, x = b[8], y = b[9], tilt = w.ln * 1.2 + (w.limp ? sin(this.time * 9) * .06 : 0), t = this.time, happy = w.ph === 'done' && w.stars > 0, sad = w.ph === 'done' && !w.stars, sneeze = w.q?.k === 'sneeze' ? FI.clamp((w.t - w.q.t) / (w.q.end - w.q.t), 0, 1) : 0, hot = w.job === 'puri' && w.s.hot > 0, worry = !w.limp && (hot || abs(w.ln) > .2 || w.air > 3 || w.one > 70);
      const busy = w.lim.findIndex(l => l.on), e = busy >= 0 ? [b[(busy + 3) * 4] - x, b[(busy + 3) * 4 + 1] - y] : [sin(t * .7) * 60, 20], d = hypot(...e) || 1, lx = e[0] / d * 3.6, ly = e[1] / d * 3.6;
      g.save(); g.translate(x, y); g.rotate(tilt - sneeze * .22); const SKIN = hot ? '#e8604a' : FACE;
      this.oval(-31, 2, 7, 10, SKIN, INK, 4.5); this.oval(31, 2, 7, 10, SKIN, INK, 4.5);
      this.box(-31, -36, 62, 70, SKIN, INK, 28, 5);
      // hair with a very confident parting
      g.beginPath(); g.moveTo(-32, -8); g.bezierCurveTo(-40, -50, 6, -56, 30, -38); g.quadraticCurveTo(38, -26, 32, -8); g.quadraticCurveTo(26, -24, 12, -26); g.quadraticCurveTo(-14, -26, -22, -20); g.quadraticCurveTo(-30, -16, -32, -8); g.closePath(); g.fillStyle = INK; g.fill();
      if (w.limp) for (const s of [-1, 1]) { this.line(s * 13 - 6, -11, s * 13 + 6, 1, INK, 4); this.line(s * 13 + 6, -11, s * 13 - 6, 1, INK, 4); }
      else for (const s of [-1, 1]) {
        const R = worry ? 11 : 9.5; if (happy) { g.beginPath(); g.arc(s * 13, -2, 8, PI, 0); g.strokeStyle = INK; g.lineWidth = 4.5; g.stroke(); } else { this.oval(s * 13, -5, R, R, '#fff', INK, 3.5); if (sneeze > .3 || sin(t * 1.3 + 1) > .985) this.oval(s * 13, -5, R, R, SKIN, INK, 3.5); else this.oval(s * 13 + lx, -5 + ly, worry ? 3 : 4.2, worry ? 3 : 4.2, INK); }
        const lift = worry ? 5 : sad ? 3 : 0; this.line(s * 6, -17 - lift, s * 21, -17 + (worry || sad ? 1 : -1), INK, 4.5);
      }
      const nose = w.s.up?.[0] || 0, big = nose * 6 + sneeze * 5; this.oval(sneeze * sin(t * 40) * 2, 6, 5 + big, 6.5 + big * .9, nose || sneeze ? '#f0564a' : hot ? '#d1402f' : '#c98255', INK, 3);
      const m = w.limp || worry || sneeze > .3 || w.s.chew > 20; if (m) this.oval(0, 25 + big * .5, 7 + sneeze * 4, 6 + sneeze * 5, '#8d2433', INK, 3.5); else { g.beginPath(); g.moveTo(-9, sad ? 27 : 23); g.quadraticCurveTo(0, sad ? 20 : happy ? 34 : 28, 9, sad ? 27 : 23); if (happy) { g.closePath(); g.fillStyle = '#fff'; g.fill(); } g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); }
      g.beginPath(); g.moveTo(0, 12); g.bezierCurveTo(-8, 8, -20, 12, -24, 20 - (worry ? 5 : 0)); g.bezierCurveTo(-16, 21, -6, 21, 0, 17); g.bezierCurveTo(6, 21, 16, 21, 24, 20 - (worry ? 5 : 0)); g.bezierCurveTo(20, 12, 8, 8, 0, 12); g.closePath(); g.fillStyle = INK; g.fill();
      if (w.s.chew > 0 && w.job === 'puri') { const k = 9 + sin(t * 26) * 3; for (const s of [-1, 1]) this.oval(s * 24, 20, k, k, SKIN, INK, 4); }
      if (hot) for (const s of [-1, 1]) for (const k of [0, .5]) { const p = (t * 1.6 + k) % 1; g.globalAlpha = 1 - p; this.oval(s * (42 + p * 34), -4 - p * 16, 5 + p * 11, 5 + p * 11, '#fff', INK, 3); g.globalAlpha = 1; } // steam out of both ears
      if (this.print && t - this.print < 3) { g.globalAlpha = min(1, 3 - (t - this.print)); g.fillStyle = '#d43a2f'; for (let k = 0; k < 4; k++) { g.save(); g.translate(18, 8); g.rotate(-.7 + k * .36); g.beginPath(); g.roundRect(-3, -21, 5.5, 18, 3); g.fill(); g.restore(); } this.oval(18, 9, 8, 7, '#d43a2f'); g.globalAlpha = 1; } // five fingers on his cheek
      if (w.limp && w.down) for (let k = 0; k < 4; k++) { const a = t * 5 + k * PI / 2, q = 1 + sin(a) * .25; g.save(); g.translate(cos(a) * 44, -44 + sin(a) * 11); g.rotate(-tilt); g.scale(q, q); this.path(STAR, true); g.fillStyle = '#ffb81c'; g.fill(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); g.restore(); }
      if (worry) for (const s of [-1, 1]) { const k = (t * 2 + (s > 0 ? .5 : 0)) % 1; this.oval(s * (38 + k * 16), -22 - k * 14, 3.5, 5, '#8fd8ff', INK, 2.5, s * .8); }
      g.restore();
    }
    tray(w, b) {
      const g = this.g, a = [b[12], b[13]], c = [b[16], b[17]], t = FI.tilt(w); g.save(); g.translate((a[0] + c[0]) / 2, (a[1] + c[1]) / 2 - 5); g.rotate(t);
      for (const q of w.s.cups) if (q.on) this.glass(q.x, -4, 0, -t + FI.clamp(q.v * .25, -.4, .4));
      this.box(-86, -4, 172, 10, '#dfe4ee', INK, 5, 4); g.restore();
    }

    glass(x, y, turn, slosh) {
      const g = this.g; g.save(); g.translate(x, y); g.rotate(turn); this.shape([[-9, -30], [9, -30], [6.5, 0], [-6.5, 0]], 'rgba(255,255,255,.75)'); g.save(); g.clip(); g.translate(0, -23); g.rotate(slosh); g.fillStyle = CHAI; g.fillRect(-20, 0, 40, 40); g.fillStyle = '#d98d52'; g.fillRect(-20, 0, 40, 4); g.restore(); this.path([[-9, -30], [9, -30], [6.5, 0], [-6.5, 0]], true); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); g.restore();
    }
    // Things that were carried and now fly: they turn in the air, and a glass breaks where it lands.
    toss(kind, x, y, vx, vy) { this.props.push({ kind, x, y, vx, vy, a: 0, va: (vx || 1) * .035, l: 1.6 }); }
    flying(dt) {
      const g = this.g, f = dt * 60; this.props = this.props.filter(p => {
        p.x += p.vx * f; p.y += p.vy * f; p.vy += .5 * f; p.a += p.va * f; const floor = FI.ground(this.w, p.x) - 4;
        if (p.y > floor && p.vy > 0) { if (p.kind === 'glass') { this.burst(p.x, floor - 6, 5, ['#ffffff', '#dfe4ee'], 4, 5); this.puddles(p.x, floor); this.broke?.(); return false; } p.y = floor; p.vy *= -.45; p.vx *= .6; p.va *= .5; p.l -= .3; if (abs(p.vy) < 2) { p.vy = 0; p.va = 0; p.a *= .6; } }
        p.l -= dt; if (p.l <= 0) return false; g.globalAlpha = min(1, p.l * 4);
        if (p.kind === 'glass') this.glass(p.x, p.y, p.a, -p.a); else if (p.kind === 'puri') this.snack(p.x, p.y - 10, 1); else if (p.kind === 'slipper') this.slipper(p.x, p.y - 12, p.a); else { g.save(); g.translate(p.x, p.y); g.rotate(p.a); this.box(-86, -5, 172, 10, '#dfe4ee', INK, 5, 4); g.restore(); } g.globalAlpha = 1; return true;
      });
    }
    puddles(x, y) { this.bits.push({ puddle: 1, x, y: y + 5, l: 2.4 }); }

    // ---- surprises ----
    ring(x, y, left, c, r = 30) { const g = this.g, k = sin(this.time * 9) * 3; this.oval(x, y, r + k, r + k, 'rgba(255,255,255,.25)', INK, 9); this.oval(x, y, r + k, r + k, null, '#fff', 5); g.beginPath(); g.arc(x, y, r + k, -PI / 2, -PI / 2 + TAU * FI.clamp(left, 0, 1)); g.strokeStyle = c; g.lineWidth = 6; g.stroke(); }
    phone(x, y, turn, k = 1) { const g = this.g; g.save(); g.translate(x, y); g.rotate(turn); g.scale(k, k); this.box(-11, -19, 22, 38, INK, INK, 5, 3); this.box(-7, -14, 14, 25, '#7dffb0', null, 2); g.fillStyle = INK; g.fillRect(-3, -8, 6, 6); g.fillRect(-5, -1, 10, 8); g.restore(); }
    slipper(x, y, turn) { const g = this.g; g.save(); g.translate(x, y); g.rotate(turn); g.beginPath(); g.moveTo(-44, 0); g.bezierCurveTo(-46, -24, -10, -16, 8, -20); g.bezierCurveTo(50, -26, 52, 24, 8, 19); g.bezierCurveTo(-10, 16, -46, 24, -44, 0); g.closePath(); g.fillStyle = '#3467ea'; g.fill(); g.strokeStyle = INK; g.lineWidth = 6; g.stroke(); g.beginPath(); g.moveTo(-6, -17); g.quadraticCurveTo(18, -8, 30, 0); g.quadraticCurveTo(18, 8, -6, 17); g.strokeStyle = INK; g.lineWidth = 13; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 6; g.stroke(); g.restore(); }
    snack(x, y, k, r = 16) { const hot = k === 2; this.oval(x, y, r, r * .92, hot ? '#e23c2c' : '#e8a33a', INK, 4.5); this.oval(x, y - r * .55, r * .5, r * .3, hot ? '#7d1408' : '#4f7a34', INK, 3); this.oval(x - r * .45, y + 1, 3, 4, 'rgba(255,255,255,.65)'); if (hot) for (const s of [-1, 0, 1]) { const q = sin(this.time * 12 + s) * 3; this.shape([[x + s * 9 - 5, y - r - 3], [x + s * 9 + 5, y - r - 3], [x + s * 9 + q, y - r - 17 - (s ? 0 : 6)]], '#ffb81c', INK, 3); } }
    bubble(t, x, y, size, side) { const g = this.g, s = this.see; g.font = `${size}px Modak, sans-serif`; const W = g.measureText(t).width + 34, cx = FI.clamp(x, s.l + W / 2 + 8, s.r - W / 2 - 8); this.shape([[x - side * 4, y + 20], [x + side * 16, y + 20], [x - side * 12, y + 44]], '#fff', INK, 5); this.box(cx - W / 2, y - 26, W, 50, '#fff', INK, 12, 5); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - side * 3, y + 16); g.lineTo(x + side * 13, y + 16); g.lineTo(x + side * 11, y + 25); g.lineTo(x - side * 4, y + 25); g.fill(); g.textAlign = 'center'; g.fillStyle = INK; g.fillText(t, cx, y + size * .34); }
    extras(w, b) {
      const q = w.q, t = this.time, T = this.talk; if (w.job === 'puri' && !w.limp) for (const i of [0, 1]) if (w.s.h[i]) this.snack(b[(i + 3) * 4], b[(i + 3) * 4 + 1] - 9, w.s.h[i]);
      if (T && t - T.t < 2.6) { const k = T.i % 2 ? 1 : -1; if (!w.limp) this.phone(b[8] + k * 42, b[9] + 6, k * .25); this.bubble(MUMMY[T.k] || MUMMY[0], b[8] + k * 74, b[9] - 78, 27, k); }
      if (!q || w.limp) return; const left = (q.end - w.t) / (q.end - q.t);
      if (q.k === 'call') {
        const buzz = sin(t * 60) * .16, p = { x: b[0] + q.s * 22, y: b[1] + 4 };
        if (q.h < 0) { this.ring(p.x, p.y, left, '#ee4433', 34); this.phone(p.x, p.y, buzz, 1.15); this.bubble('Mummy calling', b[0] + q.s * 84, b[1] - 62, 25, q.s); }
        else { const s = q.h % 2 ? 1 : -1, x = b[8] + s * 32, y = b[9] + 2; this.ring(x, y, left, '#ee4433'); this.phone(b[(q.h + 3) * 4] + s * 4, b[(q.h + 3) * 4 + 1] - 14, buzz, 1.15); this.bubble('To his ear!', x + s * 52, y - 74, 25, s); }
      }
      if (q.k === 'chappal') { const k = FI.clamp(1 - left, 0, 1); this.slipper(b[8] - (1 - k) * 560, b[9] - (1 - k) * 210 - sin(k * PI) * 60, t * 17); }
      if (q.k === 'sneeze') { const k = 1 - left; this.text(k < .35 ? 'Aa...' : k < .7 ? 'Aaa...' : 'Aaaaa...', b[8] + 6, b[9] - 66 - k * 8, 30 + k * 26, '#fff', INK, 10); }
    }

    // ---- places ----
    floor(w, c, top) { // follows the steps of the ground
      const { l, r, b } = this.see, pts = [[l - 20, b + 20], [l - 20, FI.ground(w, l)]]; let y = FI.ground(w, l); for (let x = l; x < r + 20; x += 2) { const n = FI.ground(w, x); if (n !== y) { pts.push([x, y], [x, n]); y = n; } } pts.push([r + 20, y], [r + 20, b + 20]);
      this.shape(pts, c, null); this.path(pts.slice(1, -1)); this.g.strokeStyle = top; this.g.lineWidth = 6; this.g.stroke();
    }
    alarm(w, b, man) {
      const [, t, d, f] = PLACES.alarm, s = this.see, g = this.g, live = w.job === 'alarm', T = this.time; this.halftone(t, s.l, -330, s.w, 330);
      // window with the sun coming up
      const wx = live ? 420 : -190; this.box(wx - 74, -372, 148, 150, '#fff3d6', d, 4, 7); g.save(); g.beginPath(); g.rect(wx - 70, -368, 140, 142); g.clip(); this.oval(wx + 10, -236, 44, 44, '#ffd27a'); for (let k = 0; k < 9; k++) { const a = PI + k * PI / 8; this.line(wx + 10 + cos(a) * 54, -236 + sin(a) * 54, wx + 10 + cos(a) * 76, -236 + sin(a) * 76, '#ffd27a', 6); } g.restore(); this.line(wx, -372, wx, -222, d, 6); this.line(wx - 74, -297, wx + 74, -297, d, 6);
      // ceiling fan, calendar
      const fx = live ? 190 : 190, fy = -404; this.line(fx, fy - 300, fx, fy, d, 7); for (const k of [0, 1, 2]) { const a = T * 3 + k * TAU / 3; this.oval(fx + cos(a) * 46, fy + 8 + sin(a) * 5, 8 + abs(cos(a)) * 38, 7, t, d, 4); } this.oval(fx, fy + 6, 15, 11, d);
      if (live) { this.box(20, -330, 66, 88, '#e9e5ff', d, 3, 5); this.box(20, -330, 66, 22, d, null, 3); for (let k = 0; k < 12; k++) this.oval(32 + k % 4 * 14, -296 + floor(k / 4) * 16, 3.5, 3.5, t); }
      this.floor(w, f, d); for (let k = floor(s.l / 90); k < s.r / 90; k++) this.line(k * 90, 8, k * 90 - 60, s.b, t, 4);
      if (live) {
        this.box(-190, -118, 22, 118, d, INK, 6, 4); this.box(-172, -52, 170, 34, '#e9e5ff', INK, 12, 4); this.box(-176, -22, 178, 16, d, INK, 5, 4); this.box(-166, -72, 58, 28, '#fff', INK, 12, 4); // the bed
        this.creature(false, FI.PETS.alarm[0][0], 0, (x, y, up) => this.cat(x, y, d, up)); const k = min(2, w.s.hit), [cx, cy] = FI.CLOCKS[k], dead = w.s.hit > 2;
        FI.CLOCKS.forEach(([x, y]) => { this.box(x - 44, y + 34, 88, 9, d, INK, 3, 4); this.line(x - 26, y + 43, x - 26, y + 58, INK, 4); this.line(x + 26, y + 43, x + 26, y + 58, INK, 4); }); this.clock(cx, cy, dead, T);
      } man(); if (live) this.creature(true, FI.PETS.alarm[0][0], 0, (x, y, up) => this.cat(x, y, d, up));
    }
    // Asleep, until somebody steps on it: then it shoots up, eyes wide, and settles again.
    creature(front, x, y, draw) {
      const t = this.time - this.pet, g = this.g, up = this.pet > 0 && t < 2.2; if (up !== front) return; if (!up) return draw(x, y, false); const away = sin(min(1, t / 2.2) * PI);
      g.save(); g.translate(x + away * 96, y - abs(sin(t * 5.7)) * 84 * max(0, 1 - t / 1.9)); g.rotate(sin(t * 26) * .12 * max(0, 1 - t)); draw(0, 0, true); g.restore();
    }
    cat(x, y, c, up) { const g = this.g, z = sin(this.time * 2) * 2; this.oval(x, y - 13, 32, 14 + z * .6, c, INK, 4); this.oval(x - 26, y - 16, 14, 12, c, INK, 4); this.shape([[x - 37, y - 23], [x - 35, y - 37], [x - 27, y - 27]], c, INK, 4); this.shape([[x - 25, y - 28], [x - 17, y - 36], [x - 15, y - 23]], c, INK, 4); if (up) for (const k of [-31, -20]) { this.oval(x + k, y - 17, 5.5, 6.5, '#fff', INK, 2.5); this.oval(x + k, y - 17, 1.6, 4, INK); } else { this.line(x - 32, y - 15, x - 27, y - 15, INK, 3); this.line(x - 23, y - 15, x - 19, y - 15, INK, 3); } g.beginPath(); g.moveTo(x + 28, y - 8); if (up) g.quadraticCurveTo(x + 40, y - 26, x + 33, y - 58); else g.quadraticCurveTo(x + 46, y - 4, x + 36, y - 22); g.strokeStyle = INK; g.lineWidth = 8; g.stroke(); if (!up) this.text('z', x - 44 - z * 2, y - 46 - z * 3, 20, INK); }
    clock(x, y, dead, t) {
      const g = this.g, r = dead ? 0 : sin(t * 60) * 3; g.save(); g.translate(x + r, y + (dead ? 8 : 0)); if (dead) g.rotate(.5); for (const s of [-1, 1]) { this.line(s * 14, 22, s * 20, 34, INK, 6); this.oval(s * 15, -26, 12, 9, PAPER, INK, 4, s * .6); } this.oval(0, 0, 28, 28, PAPER, INK, 5.5); this.line(0, 0, 0, -16, INK, 4); this.line(0, 0, 11, 5, INK, 4); g.restore();
      if (!dead) for (const s of [-1, 1]) for (const k of [0, 1]) { g.beginPath(); g.arc(x, y - 6, 48 + k * 13 + sin(t * 24) * 3, s > 0 ? -.75 : PI - .1, s > 0 ? .1 : PI + .75); g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); }
    }
    road(w, b, man) {
      const [, t, d, f] = PLACES.road, s = this.see, g = this.g, R = FI.ROAD, H = -270, vx = this.cam.x; const at = (x, z) => { const k = z >= 0 ? 1 / (1 + z * 8) : 1 - z * 3; return [vx + (x - vx) * k, H - H * k, k]; };
      // houses at the far end
      this.halftone(t, s.l, H - 260, s.w, 262); for (let k = floor((s.l + vx * .1) / 120) - 1; k * 120 - vx * .1 < s.r; k++) { const x = k * 120 + vx * .9 - vx * .8 - vx * .2, h = 60 + (k * 37 % 5 + 5) % 5 * 22, X = x + 0; this.box(X, H - h, 112, h + 10, t, null, 2); for (let q = 0; q < 6; q++) this.box(X + 14 + q % 3 * 32, H - h + 14 + floor(q / 3) * 30, 16, 18, PLACES.road[0], null, 1); }
      g.fillStyle = f; g.fillRect(s.l, H, s.w, s.b - H + 20);
      const strip = (x1, x2, c, z1 = 6, z2 = -.6) => this.shape([at(x1, z1), at(x2, z1), at(x2, z2), at(x1, z2)].map(q => q.slice(0, 2)), c); const end = R.from + R.lane * R.lanes;
      strip(-900, R.from, '#ffdccf'); strip(end, end + 900, '#ffdccf'); strip(R.from - 12, R.from, d); strip(end, end + 12, d);
      w.s.cars.forEach((c, i) => { if (c.k && c.z > 0 && c.z < .55 && !(c.stop && c.stop < FI.patience(w) - 60)) { g.globalAlpha = .28; strip(R.from + R.lane * i + 6, R.from + R.lane * (i + 1) - 6, '#fff2c4', c.z); g.globalAlpha = 1; } });
      for (let i = 1; i < R.lanes; i++) for (let z = 5; z > -.5; z -= z > 1 ? .5 : .16) { const x = R.from + R.lane * i; strip(x - 4, x + 4, PAPER, z, z - (z > 1 ? .25 : .08)); }
      for (let k = 0; k < R.lanes * 4; k++) strip(R.from + k * 47.5 + 8, R.from + k * 47.5 + 38, 'rgba(255,250,240,.5)', .045, -.06); // the zebra crossing nobody respects
      const ride = (c, i) => { const [x, y, k] = at(R.from + R.lane * (i + .5), c.z); g.save(); g.translate(x, y); g.scale(k, k); g.globalAlpha = c.z < 0 ? max(0, 1 + c.z * 3) : 1; this.ride(c.k % 10, c); g.restore(); g.globalAlpha = 1; };
      const cars = w.s.cars.map((c, i) => [c, i]).filter(q => q[0].k).sort((p, q) => q[0].z - p[0].z); for (const [c, i] of cars) if (c.z > 0) ride(c, i);
      man(); for (const [c, i] of cars) if (c.z <= 0) ride(c, i);
    }
    ride(k, c) { // seen from the front, wheels on y = 0
      const g = this.g, d = '#6b3560', m = '#f7a79a', l = '#ffe6da', bob = sin(this.time * 22) * (c.stop ? 1 : 2); g.translate(0, bob * .5); const lamp = (x, y, r = 10) => { this.oval(x, y, r + 7, r + 7, 'rgba(255,240,180,.5)'); this.oval(x, y, r, r, '#fff3b8', INK, 4); };
      if (k === 1) { this.box(-9, -34, 18, 34, INK, null, 8); this.shape([[-26, -30], [26, -30], [17, -92], [-17, -92]], m, INK, 5); this.line(-42, -98, 42, -98, INK, 8); lamp(0, -84); this.box(-26, -148, 52, 54, d, INK, 16, 5); this.oval(0, -164, 24, 26, l, INK, 5); this.box(-18, -170, 36, 14, INK, null, 6); }
      if (k === 2) { for (const s of [-1, 1]) this.box(s * 58 - 9, -26, 18, 26, INK, null, 5); this.box(-68, -90, 136, 74, m, INK, 16, 6); this.box(-60, -176, 120, 96, d, INK, 18, 6); this.box(-48, -158, 96, 60, l, INK, 8, 5); this.oval(12, -118, 16, 17, SKIN, INK, 4); this.line(2, -114, 22, -114, INK, 5); this.box(-8, -34, 16, 34, INK, null, 6); lamp(0, -66, 12); this.text('Horn OK', 0, -182, 0, INK); }
      if (k === 3) { for (const s of [-1, 1]) this.box(s * 62 - 12, -26, 24, 26, INK, null, 5); this.shape([[-58, -72], [-42, -124], [42, -124], [58, -72]], l, INK, 6); this.box(-80, -76, 160, 58, d, INK, 14, 6); lamp(-56, -50); lamp(56, -50); this.box(-30, -56, 60, 18, INK, null, 5); }
      if (k === 4) { for (const s of [-1, 1]) this.box(s * 64 - 13, -28, 26, 28, INK, null, 5); this.box(-86, -270, 172, 250, m, INK, 14, 6); this.box(-72, -224, 144, 88, l, INK, 8, 5); this.box(-60, -260, 120, 28, INK, null, 5); this.text('Not stopping', 0, -239, 19, '#fff3b8'); lamp(-60, -60, 12); lamp(60, -60, 12); this.box(-34, -76, 68, 32, d, INK, 5, 5); this.oval(-34, -164, 17, 18, SKIN, INK, 4); }
      if (k === 5) { for (const s of [-1, 1]) this.box(s * 26 - 8, -46, 16, 46, l, INK, 5, 5); this.oval(0, -84, 50, 48, PAPER, INK, 6); this.oval(-22, -106, 18, 14, d); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 18, -150); g.quadraticCurveTo(s * 46, -158, s * 38, -186); g.strokeStyle = INK; g.lineWidth = 10; g.stroke(); this.oval(s * 40, -134, 16, 8, m, INK, 4, s * .3); } this.box(-26, -158, 52, 78, PAPER, INK, 22, 5); this.oval(0, -92, 25, 16, m, INK, 5); for (const s of [-1, 1]) { this.oval(s * 9, -92, 3, 4, INK); this.oval(s * 13, -128, 4.5, 5.5, INK); } this.oval(0, -150, 5, 5, d); }
      if (c.stop && c.stop <= FI.patience(this.w) && c.k < 10) { const z = sin(this.time * 9) * 4; this.text(c.stop > FI.patience(this.w) - 80 ? 'Hurry up!' : 'Okay, okay', 0, [0, -210, -200, -146][k] + z, 27, PAPER, INK, 8); }
    }
    chai(w, b, man) {
      const [, t, d, f] = PLACES.chai, s = this.see, g = this.g, T = this.time; this.halftone(t, s.l, -300, s.w, 300);
      for (let k = floor((s.l - this.cam.x * .4) / 210) - 1; k * 210 + this.cam.x * .4 < s.r; k++) { const x = k * 210 + this.cam.x * .4, h = 210 + (k * 53 % 4 + 4) % 4 * 34; this.box(x, -h, 196, h, t, null, 3); for (let q = 0; q < 6; q++) this.box(x + 22 + q % 3 * 56, -h + 26 + floor(q / 3) * 62, 34, 42, '#d8f3e6', null, 3); }
      this.floor(w, f, d);
      // the stall
      this.box(-190, -236, 14, 236, d, INK, 2, 4); this.box(-30, -236, 14, 236, d, INK, 2, 4); this.box(-196, -96, 186, 96, '#e8f8f0', INK, 4, 5); for (let k = 0; k < 7; k++) { g.beginPath(); g.roundRect(-212 + k * 31, -262, 31, 44, [0, 0, 14, 14]); g.fillStyle = k % 2 ? PAPER : d; g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); } this.text('Chai', -103, -36, 46, d); this.oval(-140, -116, 30, 20, '#dfe4ee', INK, 5); for (const k of [0, 1, 2]) { const p = (T * .5 + k / 3) % 1; g.globalAlpha = .6 * (1 - p); this.oval(-140 + sin(p * 6 + k) * 8, -142 - p * 60, 7 + p * 9, 7 + p * 9, '#fff'); } g.globalAlpha = 1;
      const pet = front => this.creature(front, FI.PETS.chai[0][0], -44, (x, y, up) => this.dog(x, y, '#e9d9b8', up)); pet(false);
      // four uncles who have been waiting
      const E = FI.CHAI_END, won = w.ph === 'done' && w.stars; this.box(E + 14, -58, 220, 14, d, INK, 4, 4); for (const x of [30, 214]) this.box(E + x, -44, 12, 44, d, INK, 2, 4);
      for (let k = 0; k < 4; k++) { const x = E + 46 + k * 52, y = -58 + (won ? -abs(sin(T * 8 + k)) * 14 : sin(T * 2 + k) * 1.5); this.box(x - 21, y - 58, 42, 62, k % 2 ? '#e8f8f0' : t, INK, 14, 4.5); this.box(x - 17, y - 98, 34, 42, SKIN, INK, 15, 4.5); g.beginPath(); g.arc(x, y - 84, 17, PI, 0); g.fillStyle = k % 2 ? '#f1f1f1' : INK; g.fill(); g.stroke(); this.oval(x - 7, y - 78, 2.6, 2.6, INK); this.oval(x + 5, y - 78, 2.6, 2.6, INK); this.line(x - 9, y - 68, x + 7, y - 68, k % 2 ? '#fff' : INK, 6); this.box(x - 15, y + 2, 11, 56 - (y + 58), INK, null, 3); this.box(x + 4, y + 2, 11, 56 - (y + 58), INK, null, 3); }
      if (!won) this.text('Where is our chai?', E + 124, -186 + sin(T * 3) * 4, 25, PAPER, INK, 8); man(); pet(true);
    }
    dog(x, y, c, up) { const z = sin(this.time * 2) * 2; this.oval(x + 6, y - 15, 38, 16 + z * .5, c, INK, 4.5); this.box(x - 46, y - 25, 34, 22, c, INK, 10, 4.5); this.oval(x - 45, y - 14, 5, 4, INK); this.oval(x - 20, y - 20, 8, 13, '#b99a68', INK, 4, .4); if (up) { this.oval(x - 33, y - 23, 6, 7, '#fff', INK, 2.5); this.oval(x - 34, y - 23, 2.2, 2.2, INK); this.shape([[x - 46, y - 9], [x - 26, y - 9], [x - 38, y + 1]], '#8d2433', INK, 3); } else this.line(x - 36, y - 17, x - 29, y - 17, INK, 3); this.line(x + 42, y - 16, x + 56, y - 26 + z * 3, INK, 9); this.line(x + 42, y - 16, x + 55, y - 25 + z * 3, c, 3); if (!up) this.text('z', x - 54 - z * 2, y - 40 - z * 3, 22, INK); }
    climb(w, b, man) {
      const [, t, d, f] = PLACES.climb, s = this.see, g = this.g, T = this.time, top = -FI.CLIMB_TOP - 150, hs = FI.holds(w.seed); const L = -215, R = 215;
      for (let k = 0; k < 4; k++) { const x = ((k * 260 + T * 7) % 1100) - 500, y = -240 - k * 270; for (const [q, r] of [[-26, 18], [0, 26], [28, 17]]) this.oval(x * 1.3 + q, y - r * .5, r, r, '#d9f3fb'); }
      this.box(L, top, R - L, -top + 20, t, d, 0, 6); for (let y = top + 30, k = 0; y < 0; y += 30, k++) if (y > s.t - 40 && y < s.b + 40) for (let x = L + (k % 2 ? 20 : 50); x < R - 40; x += 118) this.line(x + (k * 31 % 40), y, x + 30 + (k * 31 % 40), y, f, 4);
      for (const [x, y] of [[-128, -300], [128, -300], [-128, -700], [128, -700], [0, -560], [0, -150]]) { this.box(x - 42, y - 56, 84, 100, f, d, 40, 5); this.box(x - 32, y - 44, 64, 84, '#fbe3d8', null, 32); this.line(x, y - 46, x, y + 40, d, 4); this.line(x - 34, y, x + 34, y, d, 4); }
      this.box(L - 16, top - 22, R - L + 32, 26, d, INK, 3, 4); g.fillStyle = '#c9b9a0'; g.fillRect(s.l, 2, s.w, s.b + 40); this.line(s.l, 2, s.r, 2, INK, 5);
      const E = -FI.LEDGE; this.box(-118, E + 2, 236, 15, d, INK, 3, 4); for (const x of [-96, 84]) this.shape([[x, E + 17], [x + 16, E + 17], [x + 8, E + 40]], d, INK, 4);
      hs.forEach((h, k) => { if (h.ledge) return; const c = w.s.cr?.[k] || 0, j = h.loose && c > 40 && c <= 190 ? sin(T * 50) * min(4, c / 45) : 0; if (c > 190) return; g.save(); g.translate(h.x + j, h.y); g.rotate((k * 7 % 5 - 2) * .05); this.box(-19, -9, 38, 19, h.loose ? '#fbe3d8' : PAPER, INK, 5, 4); if (h.loose) { this.path([[-6, -8], [0, -1], [-4, 3], [3, 9]]); g.strokeStyle = INK; g.lineWidth = 2.5; g.stroke(); } g.restore(); });
      // the kite
      const kx = 0, ky = -FI.CLIMB_TOP - 60, won = w.ph === 'done' && w.stars, x = won ? b[16] : kx, y = won ? b[17] - 30 : ky; g.save(); g.translate(x, y); g.rotate(sin(T * 2) * .12 + .2); const q = [[0, -42], [36, 0], [0, 46], [-36, 0]]; for (let k = 0; k < 4; k++) this.shape([[0, 0], q[k], q[(k + 1) % 4]], [FI.LIMBS[0].c, FI.LIMBS[1].c, FI.LIMBS[2].c, FI.LIMBS[3].c][k]); this.shape(q, null, INK, 5); g.beginPath(); g.moveTo(0, 46); g.bezierCurveTo(20, 66, -20, 80, 6 + sin(T * 4) * 8, 104); g.strokeStyle = INK; g.lineWidth = 3.5; g.stroke(); g.restore(); man();
    }
    // Two sellers, one on each side, and neither of them waits.
    puri(w, b, man) {
      const [, t, d, f] = PLACES.puri, s = this.see, g = this.g, T = this.time, q = w.s; this.halftone(t, s.l, -320, s.w, 320);
      for (let k = floor(s.l / 150) - 1; k * 150 < s.r; k++) { const h = 190 + (k * 47 % 5 + 5) % 5 * 26; this.box(k * 150, -h, 138, h, t, null, 3); for (let n = 0; n < 4; n++) this.box(k * 150 + 22 + n % 2 * 56, -h + 24 + floor(n / 2) * 56, 36, 36, PLACES.puri[0], null, 3); }
      for (let k = -7; k <= 7; k++) { const x = k * 58, y = -372 + (k % 2 ? 12 : 0); this.shape([[x - 17, y], [x + 17, y], [x, y + 32]], [d, PAPER, '#e58a5a'][(k + 9) % 3], INK, 3); }
      this.floor(w, f, d);
      for (const i of [0, 1]) {
        const o = q.o[i], z = i ? 1 : -1, X = z * 240, bob = sin(T * 3 + i * 2) * 2, C = i ? '#e58a5a' : '#8fb7a0', late = o.k && o.till - w.t < 90, hand = o.k ? [o.x, o.y] : [z * 205, -128 + bob];
        this.box(X - 24, -166 + bob, 48, 90, C, INK, 16, 5); this.box(X - 20, -212 + bob, 40, 48, SKIN, INK, 17, 5); this.box(X - 24, -220 + bob, 48, 16, PAPER, INK, 7, 4); this.oval(X - z * 9 - 5, -190 + bob, 2.8, 3.4, INK); this.oval(X - z * 9 + 6, -190 + bob, 2.8, 3.4, INK); this.line(X - z * 9 - 10, -179 + bob, X - z * 9 + 10, -179 + bob, INK, 7);
        g.beginPath(); g.moveTo(X - z * 14, -146 + bob); g.quadraticCurveTo(X - z * 30, -110, ...hand); g.strokeStyle = INK; g.lineWidth = 23; g.stroke(); g.strokeStyle = C; g.lineWidth = 14; g.stroke(); this.oval(...hand, 11, 11, SKIN, INK, 4.5);
        this.box(X - 62, -92, 124, 14, d, INK, 4, 4); this.box(X - 54, -78, 108, 78, i ? '#f7d9a6' : '#f3e2c0', INK, 3, 5); this.text(i ? 'Tikha' : 'Pani puri', X, -34, i ? 26 : 22, d); for (let k = 0; k < 4; k++) this.oval(X - 36 + k * 24, -101, 11, 10, '#e8a33a', INK, 3.5);
        if (o.k) { const x = o.x, y = o.y - 14 + (late ? sin(T * 40) * 2.5 : 0), left = (o.till - w.t) / (o.till - o.t); this.oval(x, y, 30, 30, null, INK, 7); g.beginPath(); g.arc(x, y, 30, -PI / 2, -PI / 2 + TAU * max(0, left)); g.strokeStyle = late ? '#ee4433' : '#fff'; g.lineWidth = 4; g.stroke(); this.snack(x, y, o.k, 18); }
      }
      this.text(`${min(q.pts, FI.PURIS)} of ${FI.PURIS}`, 0, -306, 44, PAPER, INK, 12);
      if (w.ph === 'play' && !w.limp) { const i = q.h.findIndex(k => k); if (i >= 0 && !q.chew) { const x = b[8], y = b[9] + FI.MOUTH, k = 24 + sin(T * 10) * 4; g.setLineDash([5, 8]); this.oval(x, y, k + 22, k + 22, null, INK, 7); this.oval(x, y, k + 22, k + 22, null, '#fff', 4); g.setLineDash([]); } }
      man();
    }
    // Night. He only wants to sleep.
    bite(w, b, man) {
      const [, t, d, f] = PLACES.bite, s = this.see, g = this.g, T = this.time, q = w.s; this.halftone(t, s.l, -320, s.w, 320);
      this.box(-52, -404, 104, 96, '#131c4a', d, 4, 7); this.oval(10, -360, 22, 22, '#fff3b8'); this.oval(1, -366, 19, 19, '#131c4a'); for (const [x, y] of [[-34, -384], [-22, -340], [34, -392]]) this.oval(x, y, 2.4, 2.4, '#fff');
      this.floor(w, f, d); for (let k = floor(s.l / 90); k < s.r / 90; k++) this.line(k * 90, 8, k * 90 - 60, s.b, t, 4);
      this.box(66, -64, 16, 64, d, INK, 5, 4); this.box(236, -64, 16, 64, d, INK, 5, 4); this.box(60, -46, 196, 16, d, INK, 5, 4); this.box(70, -66, 176, 22, '#c9d3f5', INK, 10, 4); this.box(190, -86, 54, 26, '#fff', INK, 11, 4); // a charpai
      this.oval(-190, -4, 26, 6, d, INK, 4); this.oval(-190, -10, 13, 4, '#12a45c', INK, 3); for (const k of [0, 1, 2]) { const p = (T * .3 + k / 3) % 1; g.globalAlpha = .4 * (1 - p); this.oval(-190 + sin(p * 9 + k) * 12, -18 - p * 90, 5 + p * 9, 5 + p * 9, '#fff'); } g.globalAlpha = 1; // the coil that never works
      for (const z of [-1, 1]) { const p = z < 0 ? 6 : 7, hit = q.order.slice(0, q.i).includes(p); g.save(); g.translate(z * FI.PICTURE, -262); g.rotate(hit ? z * .32 : 0); this.line(-20, -4, 0, -20, INK, 3); this.line(20, -4, 0, -20, INK, 3); this.box(-32, -4, 64, 78, '#c98a3a', INK, 3, 4.5); this.box(-23, 5, 46, 60, '#f3e2c0', INK, 2, 3); this.box(-13, 18, 26, 32, SKIN, INK, 11, 3.5); this.box(-19, 48, 38, 17, z < 0 ? '#5b4bb0' : '#b4622a', INK, 5, 3.5); if (z < 0) { this.box(-16, 13, 32, 10, PAPER, INK, 4, 3); this.line(-9, 39, 9, 39, INK, 6); } else { g.beginPath(); g.arc(0, 31, 14, PI, 0); g.fillStyle = '#e9e9f4'; g.fill(); g.stroke(); } for (const e of [-5, 5]) this.oval(e, 32, 2, 2, INK); if (hit) this.path([[-10, 8], [2, 24], [-6, 36], [8, 58]]), g.strokeStyle = '#fff', g.lineWidth = 2.5, g.stroke(); g.restore(); } // grandpa and grandma
      man(); if (w.ph !== 'play' || !q.from || q.i >= q.order.length) return; const p = q.order[q.i], age = w.t - q.from, spot = FI.bugSpot(w, p); if (age < 0) return;
      const k = FI.clamp(age / FI.BUG_FLY, 0, 1), away = 1 - k, z = q.i % 2 ? 1 : -1, x = spot.x + away * z * 300 + sin(age * .16) * 60 * away, y = spot.y - away * 190 + cos(age * .21) * 50 * away;
      if (k >= 1 && !w.limp) this.ring(x, y, 1 - (age - FI.BUG_FLY) / FI.bugStay(w), '#ee4433', 33); this.bug(x, y, k >= 1, z);
    }
    bug(x, y, sat, z) {
      const g = this.g, T = this.time, flap = abs(sin(T * 70)); g.save(); g.translate(x, y - 5); g.scale(z, 1); for (const s of [-.5, .15]) this.oval(4 + s * 8, -13, 5, sat ? 12 : 6 + flap * 10, 'rgba(255,255,255,.85)', INK, 2.5, s + .5);
      for (const k of [-7, 0, 7]) { this.line(k, 2, k * 1.7, 9, INK, 2.5); this.line(k * 1.7, 9, k * 2, 15, INK, 2.5); } this.oval(6, 0, 13, 6.5, sat ? '#c22' : '#6a6f8f', INK, 3, .15); this.oval(-9, -3, 7.5, 7, '#6a6f8f', INK, 3); this.oval(-11, -5, 3.6, 4, '#fff', INK, 2); this.oval(-12, -5, 1.3, 1.6, INK); this.line(-15, 0, -23, 9, INK, 3); g.restore();
    }
    dance(w, b, man) {
      const [, t, d, f] = PLACES.dance, s = this.see, g = this.g, T = this.time, q = w.s, beat = 1 - (w.t % FI.BEAT) / FI.BEAT, hop = beat * beat;
      for (let k = 0; k < 5; k++) { const a = PI / 2 + (k - 2) * .32 + sin(T * .8 + k) * .14; this.shape([[(k - 2) * 90, s.t - 10], [(k - 2) * 90 + cos(a - .1) * 900, s.t + sin(a - .1) * 900], [(k - 2) * 90 + cos(a + .1) * 900, s.t + sin(a + .1) * 900]], k % 2 ? 'rgba(255,184,28,.10)' : 'rgba(255,120,190,.12)'); }
      this.halftone(t, s.l, -330, s.w, 330); // strings of bulbs that blink on the beat
      for (const [y, sag] of [[-420, 60], [-372, 78]]) { g.beginPath(); for (let k = -6; k <= 6; k++) { const x = k * 60, yy = y + sag * (1 - ((k % 4 + 4) % 4 - 2) ** 2 / 4) * .6; k === -6 ? g.moveTo(x, yy) : g.lineTo(x, yy); } g.strokeStyle = f; g.lineWidth = 3; g.stroke(); for (let k = -6; k <= 6; k++) { const x = k * 60, yy = y + sag * (1 - ((k % 4 + 4) % 4 - 2) ** 2 / 4) * .6; this.oval(x, yy + 9, 8, 10, (k + floor(w.t / FI.BEAT)) % 2 ? '#ffd45e' : '#ff8ac0'); } }
      // aunties and uncles
      for (let k = floor(s.l / 58); k * 58 < s.r; k++) { const x = k * 58 + 20, h = 128 + (k * 41 % 5 + 5) % 5 * 9 + ((k + floor(w.t / FI.BEAT)) % 2 ? hop * 10 : 0); this.oval(x, -h, 19, 22, t); this.box(x - 27, -h + 17, 54, h, t, null, 18); if (k % 3 === 0) this.oval(x + 13, -h - 14, 9, 9, t); if (q.pts > 20 && k % 2) this.line(x + 20, -h + 40, x + 34, -h - 24 - hop * 12, t, 11); }
      g.fillStyle = d; g.fillRect(s.l, 0, s.w, s.b + 20); this.box(-230, 0, 460, 24, f, INK, 4, 4); for (let k = 0; k < 9; k++) this.oval(-200 + k * 50, 12, 6, 6, (k + floor(w.t / FI.BEAT)) % 2 ? '#ffd45e' : d);
      man(); const pose = w.ph === 'play' && FI.POSES[q.order?.[q.i]]; if (!pose || !q.due) return; const left = FI.clamp((q.due - w.t) / (q.due - q.from), 0, 1);
      pose.forEach(([x, y], i) => { const e = hypot(b[(i + 3) * 4] - x, b[(i + 3) * 4 + 1] - y), in_ = e < 30, c = FI.LIMBS[i].c; if (i > 1) y -= 6; g.globalAlpha = in_ ? .95 : .55; this.oval(x, y, 30, i > 1 ? 24 : 30, in_ ? c : 'rgba(255,255,255,.22)'); g.globalAlpha = 1; this.oval(x, y, 30, i > 1 ? 24 : 30, null, INK, 9); this.oval(x, y, 30, i > 1 ? 24 : 30, null, c, 5); const R = 30 + left * 46; this.oval(x, y, R, R * (i > 1 ? .8 : 1), null, c, 3 + (1 - left) * 3); if (in_) { this.path([[x - 11, y + 1], [x - 3, y + 9], [x + 12, y - 9]]); g.strokeStyle = '#fff'; g.lineWidth = 6; g.stroke(); } else this.oval(x, y, 6, 6, c, INK, 3); });
    }

    // ---- showing newcomers what to do ----
    // A finger that shows how to pull limb i. from and to are measured from the hand or foot.
    coach(b, i, dx, dy) {
      const g = this.g, t = (this.time * .62) % 1, k = min(1, max(0, (t - .15) / .5)), e = k * k * (3 - 2 * k), lift = i > 1 ? 46 : 0, x0 = b[(i + 3) * 4], y0 = b[(i + 3) * 4 + 1] - (i > 1 ? 8 : 0), p = q => [x0 + dx * q, y0 + dy * q - sin(q * PI) * lift];
      g.beginPath(); g.moveTo(...p(0)); for (let q = .1; q <= 1.01; q += .1) g.lineTo(...p(q)); g.setLineDash([2, 14]); g.strokeStyle = INK; g.lineWidth = 12; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 6; g.stroke(); g.setLineDash([]);
      this.oval(...p(1), 15, i > 1 ? 9 : 15, 'rgba(255,255,255,.6)', INK, 4); g.globalAlpha = t > .85 ? (1 - t) / .15 : min(1, t * 8); const [x, y] = p(e), down = t > .1 && t < .72; if (down) this.oval(x, y, 21, 21, null, '#fff', 5);
      g.save(); g.translate(x + 2, y + (down ? 0 : -9)); g.rotate(-.3); // a pointing hand
      g.beginPath(); g.roundRect(-7, -4, 14, 38, 7); g.roundRect(-9, 22, 38, 34, 12); g.strokeStyle = INK; g.lineWidth = 9; g.stroke(); g.fillStyle = '#fff'; g.fill(); for (const q of [7, 17]) this.line(q, 24, q, 34, INK, 3); g.restore(); g.globalAlpha = 1;
    }
    // Where to go, while it is still off the screen.
    signpost(w) {
      const goal = { alarm: [FI.CLOCKS[min(2, w.s.hit || 0)][0], 'Alarm'], road: [FI.ROAD.end - 40, 'Other side'], chai: [FI.CHAI_END + 40, 'Thirsty uncles'], climb: [0, 'Kite'] }[w.job], c = this.cam; if (!goal || w.q && w.q.k !== 'call' || !this.o.mine?.length || w.ph !== 'play' && w.ph !== 'intro') return; const g = this.g, up = w.job === 'climb', s = this.see, hole = this.o.hole, k = max(.8, min(1.15, c.s)) / c.s;
      if (up ? -FI.CLIMB_TOP - 90 > s.t + 40 : goal[0] + 20 < s.r) return; g.font = '24px Modak, sans-serif'; const W = g.measureText(goal[1]).width + 58, nod = abs(sin(this.time * 4)) * 7, x = up ? c.x : s.r - (W / 2 + 14) * k - nod, y = up ? s.t + ((hole.y || 0) + 26) / c.s + nod : c.y - 322 + (this.W > this.H ? 40 : 0);
      g.save(); g.translate(x, y); g.scale(k, k); this.box(-W / 2, -20, W, 40, PAPER, INK, 4, 4); g.fillStyle = INK; g.textAlign = 'left'; g.fillText(goal[1], up ? -W / 2 + 40 : -W / 2 + 12, 9); g.translate(up ? -W / 2 + 22 : W / 2 - 22, 0); g.rotate(up ? -PI / 2 : 0); this.shape([[-9, -5], [1, -5], [1, -11], [12, 0], [1, 11], [1, 5], [-9, 5]], '#ee4433', INK, 3); g.restore();
    }

    // ---- names, shouts, bits flying about ----
    labels(w, b, o) {
      const g = this.g, all = ['lobby', 'intro'].includes(w.ph) || w.ph === 'over', spot = i => { const x = b[(i + 3) * 4], y = b[(i + 3) * 4 + 1]; return i > 1 ? [x + (i % 2 ? 34 : -34), y + 36] : [x + (i % 2 ? 26 : -26), y - 34]; };
      if (o.names && all) o.names.forEach((n, i) => { if (!n) return; const [x, y] = spot(i); g.font = '700 21px Mukta, sans-serif'; const W = g.measureText(n).width + 20; this.box(x - W / 2, y - 16, W, 30, FI.LIMBS[i].c, INK, 5, 4); g.fillStyle = i === 1 ? INK : '#fff'; g.textAlign = 'center'; g.fillText(n, x, y + 6.5); });
      if (!w.limp && w.air > 7) this.text(w.job === 'climb' ? 'Grab on!' : 'Foot down!', b[8], b[9] - 58 + sin(this.time * 30) * 3, 40, '#fff', INK, 10); // there is still time to save him
      this.says = this.says.filter(s => this.time - s.t < 1.7); for (const s of this.says) { const [x, y0] = spot(s.i), k = min(1, (this.time - s.t) * 9), y = y0 - (s.i > 1 ? 70 : 26); g.save(); g.translate(x, y); g.scale(k, k); g.font = '30px Modak, sans-serif'; const W = g.measureText(SHOUTS[s.k]).width + 30; this.shape([[-6, 18], [12, 18], [4, 34]], '#fff', INK, 5); this.box(-W / 2, -24, W, 46, '#fff', INK, 10, 5); g.fillStyle = '#fff'; g.fillRect(-4, 14, 12, 9); g.textAlign = 'center'; g.fillStyle = INK; g.fillText(SHOUTS[s.k], 0, 11); g.restore(); }
    }
    word(t, x, y, c = PAPER, size = 54) { if (this.words.some(p => p.t === t && p.l > .6)) return; this.words.push({ t, x, y, c, size, l: 1, r: (random() - .5) * .2 }); if (this.words.length > 6) this.words.shift(); }
    burst(x, y, n, cs, v = 6, size = 6) { for (let k = 0; k < (this.calm ? n / 3 : n); k++) { const a = random() * TAU, s = v * (.4 + random()); this.bits.push({ x, y, vx: cos(a) * s, vy: sin(a) * s - v * .6, c: cs[k % cs.length], r: size * (.5 + random() * .8), l: 1, a: random() * 6 }); } if (this.bits.length > 160) this.bits.splice(0, this.bits.length - 160); }
    effects(dt) {
      const g = this.g, f = dt * 60; this.flying(dt); this.bits = this.bits.filter(p => (p.l -= dt * 1.1) > 0); for (const p of this.bits) { if (p.puddle) { const k = min(1, (2.4 - p.l) * 6); g.globalAlpha = min(1, p.l); this.oval(p.x, p.y, 24 * k, 5 * k, CHAI); g.globalAlpha = 1; continue; } p.x += p.vx * f; p.y += p.vy * f; p.vy += .3 * f; p.a += .1 * f; g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.globalAlpha = min(1, p.l * 2); this.shape([[-p.r, -p.r * .6], [p.r, -p.r], [p.r * .6, p.r]], p.c, INK, 2.5); g.restore(); }
      this.words = this.words.filter(p => (p.l -= dt * .8) > 0); for (const p of this.words) { p.y -= dt * 34; const k = min(1, (1 - p.l) * 8); const v = this.see, room = min(v.w / 2, p.t.length * p.size * .3 + 12); g.save(); g.translate(FI.clamp(p.x, v.l + room, v.r - room), p.y); g.rotate(p.r); g.scale(k, k); g.globalAlpha = min(1, p.l * 3); this.text(p.t, 0, 0, p.size, p.c, INK, 12); g.restore(); }
    }
  };
}
