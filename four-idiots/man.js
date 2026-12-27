// The man, and the small things he carries, drops or gets thrown at him. The simulation only knows seven points
// (hip, chest, head, two hands, two feet). Elbows, knees and the wobble of his belly are worked out here for the eye alone.
var FI = globalThis.FI || (globalThis.FI = {});
{
  const { sin, cos, abs, min, max, hypot, PI, sqrt, floor } = Math, TAU = PI * 2;
  const { INK, PAPER, SKIN } = FI, FACE = SKIN, CHAI = '#b4622a';
  const VEST = new Path2D('M-24 10C-42 -18 -34 -52 -31 -86Q0 -98 31 -86C34 -52 42 -18 24 10Q0 20 -24 10Z');

  FI.Man = class extends FI.Pen {
    constructor() { super(); this.joints = []; this.belly = [0, 0]; this.props = []; this.print = null; this.step = 1; this.time = 0; }
    // ---- the man ----
    limb(b, i, w) { // joint, elbow or knee, end
      const leg = i > 1, p = leg ? 0 : 1, l = leg ? w.ln * .4 : w.ln, d = (leg ? 15 : 27) * (i % 2 ? 1 : -1); const A = [b[p * 4] + cos(l) * d, b[p * 4 + 1] + sin(l) * d + (leg ? -2 : 6)], E = [b[(i + 3) * 4], b[(i + 3) * 4 + 1] - (leg ? 8 : 0)];
      const u = leg ? 62 : 50, dx = E[0] - A[0], dy = E[1] - A[1], D = max(8, hypot(dx, dy)), h = sqrt(max(0, u * u - min(D, 2 * u) ** 2 / 4)), s = (i % 2 ? 1 : -1) * (leg ? -1 : (dy < -30 ? 1 : -1));
      const K = [A[0] + dx / 2 - dy / D * h * s, A[1] + dy / 2 + dx / D * h * s]; if (w.job !== 'climb') K[1] = min(K[1], max(FI.ground(w, K[0]) - 14, (A[1] + E[1]) / 2)); // no knee or elbow through the floor
      // The joint lags a little behind and swings past: that is what weight looks like.
      const J = this.joints[i] ||= [0, 0, 0, 0]; if (this.step && hypot(J[0] - K[0], J[1] - K[1]) < 90) for (let n = max(1, Math.round(this.step)); n > 0; n--) for (const k of [0, 1]) { J[k + 2] = (J[k + 2] + (K[k] - J[k]) * .3) * .68; J[k] += J[k + 2]; } else { J[0] = K[0]; J[1] = K[1]; J[2] = J[3] = 0; }
      return [A, [J[0], J[1]], E];
    }
    tube(pts, r, c, halo) {
      const g = this.g, go = (lw, s) => { g.beginPath(); g.moveTo(...pts[0]); g.quadraticCurveTo(...pts[1].map((v, k) => v * 1.5 - (pts[0][k] + pts[2][k]) * .25), ...pts[2]); g.lineWidth = lw; g.strokeStyle = s; g.stroke(); };
      if (halo) go(r * 2 + 18, halo); go(r * 2 + 9, INK); go(r * 2, c); g.save(); g.globalAlpha = .22; g.translate(-r * .38, 0); go(r * .5, '#fff'); g.restore();
    }
    body(w, b, o) {
      const g = this.g, mine = i => o.hover === i || o.mine?.includes(i) && o.mine.length < 4, halo = i => mine(i) ? '#ffffff' : null, L = [0, 1, 2, 3].map(i => this.limb(b, i, w)), C = i => FI.LIMBS[i].c;
      const chest = [b[4], b[5]], hip = [b[0], b[1]], ang = Math.atan2(chest[0] - hip[0], hip[1] - chest[1]);
      if (w.job !== 'climb' && w.job !== 'pot') for (const i of [2, 3]) { const gx = b[(i + 3) * 4], gy = FI.ground(w, gx), up = gy - b[(i + 3) * 4 + 1]; g.globalAlpha = .25; this.oval(gx, gy + 3, 30 - min(16, up * .12), 6, INK); g.globalAlpha = 1; }
      for (const i of [2, 3]) {
        this.tube(L[i], 14, C(i), halo(i)); const [x, y] = L[i][2], s = i % 2 ? 1 : -1, held = w.lim[i].on; g.save(); g.translate(x, y + 2); g.rotate(held || w.limp ? s * .35 : 0); this.swell(w, i);
        this.oval(s * 7, 1, 20, 9, SKIN, INK, 4.5); this.box(s > 0 ? -12 : -28, 5, 40, 6, INK, null, 3); g.beginPath(); g.moveTo(s * 2, -6); g.lineTo(s * 14, 4); g.strokeStyle = PAPER; g.lineWidth = 4; g.stroke(); g.restore();
      }
      // torso: a white vest over a round belly, limbs held on with stitches. The belly is a weight on a spring.
      const B = this.belly, jump = b[1] - B[0]; if (abs(jump) > 90) B[0] = b[1], B[1] = 0; else for (let n = Math.round(this.step); n > 0; n--) { B[1] = (B[1] + (b[1] - B[0]) * .16) * .84; B[0] += B[1]; } const wob = FI.clamp((B[0] - b[1]) * .012, -.09, .09);
      g.save(); g.translate(...hip); g.rotate(ang); g.scale(1 + wob, 1 - wob * .5);
      g.fillStyle = SKIN; g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.roundRect(-10, -114, 20, 40, 6); g.fill(); g.stroke(); // neck
      g.fillStyle = PAPER; g.fill(VEST); g.save(); g.clip(VEST);
      g.fillStyle = SKIN; g.beginPath(); g.ellipse(0, -96, 17, 24, 0, 0, TAU); g.fill(); g.fillStyle = '#5b4bb0'; g.fillRect(-50, -4, 100, 40); g.fillStyle = INK; g.fillRect(-50, -8, 100, 5); g.restore(); g.strokeStyle = INK; g.lineWidth = 5; g.stroke(VEST);
      g.lineWidth = 2.5; for (const s of [-1, 1]) for (let k = 0; k < 3; k++) this.line(s * 25 - 4, -76 + k * 9, s * 25 + 4, -73 + k * 9, INK, 2.5);
      this.oval(3, -28, 2.4, 3, '#cfc6b4'); const fit = this.fit;
      if (fit === 'sherwani') { g.fillStyle = '#8f1f45'; g.fill(VEST); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(VEST); this.line(0, -88, 0, 8, '#ffd45e', 5); for (let y = -72; y < 0; y += 17) this.oval(8, y, 3.4, 3.4, '#ffd45e', INK, 2); this.box(-18, -94, 36, 12, '#ffd45e', INK, 6, 4); }
      if (fit === 'garland') for (let k = 0; k <= 12; k++) { const a = k / 12 * PI; this.oval(-cos(a) * 27, -82 + sin(a) * 56, 8, 8, k % 2 ? '#ffb81c' : '#f3701c', INK, 2.5); }
      const lump = w.s.up?.[1]; if (lump) this.oval(6, -34, 9 + lump * 5, 8 + lump * 5, '#f0564a', INK, 4); g.restore();
      if (w.job === 'chai' && !w.limp) this.tray(w, b);
      for (const i of [0, 1]) if (w.job !== 'chai') this.arm(L[i], i, C(i), halo(i), w);
      this.head(w, b);
      if (w.job === 'chai') for (const i of [0, 1]) this.arm(L[i], i, C(i), halo(i), w);
    }
    // A mosquito bite makes that hand or foot bigger, and on some days his hands are huge anyway.
    swell(w, i) { const n = w.s.up?.[i + 2], paw = i < 2 && w.tw === 'paws' ? 1.6 : 1; if (n || paw > 1) { const k = paw * (1 + (n ? n * .55 + sin(this.time * 7) * .05 : 0)); this.g.scale(k, k); } }
    arm(l, i, c, halo, w) {
      this.tube(l, 11, c, halo); const g = this.g, [x, y] = l[2], a = Math.atan2(y - l[1][1], x - l[1][0]), s = i % 2 ? 1 : -1; g.save(); g.translate(x, y); g.rotate(a); this.swell(w, i);
      if (w.lim[i].at || w.job === 'chai' || w.q?.k === 'call' && w.q.h === i) this.oval(3, 0, 12, 12, SKIN, INK, 4.5); else { for (const k of [-.55, -.18, .18, .55]) { g.save(); g.rotate(k); this.box(6, -4, 19, 8, SKIN, INK, 4, 4); g.restore(); } g.save(); g.rotate(-s * 1.3); this.box(4, -4, 15, 8, SKIN, INK, 4, 4); g.restore(); this.oval(4, 0, 11, 11, SKIN); }
      g.restore();
    }
    head(w, b) {
      const g = this.g, x = b[8], y = b[9], tilt = w.ln * 1.2 + (w.limp ? sin(this.time * 9) * .06 : 0), t = this.time, happy = w.ph === 'done' && w.stars > 0, sad = w.ph === 'done' && !w.stars, sneeze = w.q?.k === 'sneeze' ? FI.clamp((w.t - w.q.t) / (w.q.end - w.q.t), 0, 1) : 0, hot = w.job === 'puri' && w.s.hot > 0, scared = w.q && ['quake', 'gust', 'dark'].includes(w.q.k), worry = !w.limp && (hot || scared || abs(w.ln) > .2 || w.air > 3 || w.one > 70);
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
      if (this.print && t - this.print < 3) { g.globalAlpha = min(1, 3 - (t - this.print)); g.fillStyle = '#d43a2f'; for (let k = 0; k < 4; k++) { g.save(); g.translate(18, 8); g.rotate(-.7 + k * .36); g.beginPath(); g.roundRect(-3, -21, 5.5, 18, 3); g.fill(); g.restore(); } this.oval(18, 9, 8, 7, '#d43a2f'); g.globalAlpha = 1; } // five fingers on his cheek
      this.wear(w);
      if (w.job === 'pot' && w.s.hits > 4) { for (const [x, y, a, h] of [[-24, -30, 13, 11], [-9, -40, 16, 12], [10, -41, 17, 13], [26, -31, 13, 11], [-30, -10, 6, 17], [-13, -20, 7, 15], [12, -17, 7, 19], [31, -8, 6, 15]]) this.oval(x, y, a, h, '#fff', INK, 4); this.box(-31, -40, 62, 16, '#fff', null, 8); } // what was in the pot
      g.restore();
    }

    // On his head, drawn over the hair. The head is 62 wide, its top at -36, the eyes at 13 either side.
    wear(w) {
      const g = this.g, fit = this.fit;
      if (fit === 'shades') { for (const s of [-1, 1]) { this.box(s * 13 - 12, -14, 24, 17, INK, '#fff', 6, 2); this.line(s * 13 - 6, -10, s * 13 - 1, -10, '#fff', 3); this.line(s * 24, -9, s * 31, -12, INK, 4); } this.line(-2, -10, 2, -10, INK, 4); }
      if (fit === 'cap') { g.beginPath(); g.ellipse(0, -30, 32, 22, 0, PI, TAU); g.closePath(); g.fillStyle = '#17a2b8'; g.fill(); g.strokeStyle = INK; g.lineWidth = 4.5; g.stroke(); this.box(2, -34, 46, 10, '#17a2b8', INK, 5, 4); this.oval(0, -52, 5, 4, PAPER, INK, 3); }
      if (fit === 'pagdi') { for (const [y, r] of [[-33, 36], [-45, 31], [-56, 22]]) this.oval(0, y, r, 11, '#e0559a', INK, 4.5); this.line(-24, -30, 10, -50, '#ffb3d4', 5); this.oval(0, -40, 7, 8, '#ffd45e', INK, 3.5); this.path([[0, -48], [8, -76], [14, -62]]); g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); }
      if (fit === 'crown') this.shape([[-28, -34], [-32, -68], [-15, -52], [0, -76], [15, -52], [32, -68], [28, -34]], '#ffd45e', INK, 4.5), this.oval(0, -46, 5, 6, '#e8304a', INK, 2.5);
    }

    // ---- things ----
    tray(w, b) {
      const g = this.g, a = [b[12], b[13]], c = [b[16], b[17]], t = FI.tilt(w); g.save(); g.translate((a[0] + c[0]) / 2, (a[1] + c[1]) / 2 - 5); g.rotate(t);
      for (const q of w.s.cups) if (q.on) this.glass(q.x, -4, 0, -t + FI.clamp(q.v * .25, -.4, .4));
      this.box(-86, -4, 172, 10, '#dfe4ee', INK, 5, 4); g.restore();
    }
    glass(x, y, turn, slosh) {
      const g = this.g; g.save(); g.translate(x, y); g.rotate(turn); this.shape([[-9, -30], [9, -30], [6.5, 0], [-6.5, 0]], 'rgba(255,255,255,.75)'); g.save(); g.clip(); g.translate(0, -23); g.rotate(slosh); g.fillStyle = CHAI; g.fillRect(-20, 0, 40, 40); g.fillStyle = '#d98d52'; g.fillRect(-20, 0, 40, 4); g.restore(); this.path([[-9, -30], [9, -30], [6.5, 0], [-6.5, 0]], true); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); g.restore();
    }
    phone(x, y, turn, k = 1) { const g = this.g; g.save(); g.translate(x, y); g.rotate(turn); g.scale(k, k); this.box(-11, -19, 22, 38, INK, INK, 5, 3); this.box(-7, -14, 14, 25, '#7dffb0', null, 2); g.fillStyle = INK; g.fillRect(-3, -8, 6, 6); g.fillRect(-5, -1, 10, 8); g.restore(); }
    slipper(x, y, turn) { const g = this.g; g.save(); g.translate(x, y); g.rotate(turn); g.beginPath(); g.moveTo(-44, 0); g.bezierCurveTo(-46, -24, -10, -16, 8, -20); g.bezierCurveTo(50, -26, 52, 24, 8, 19); g.bezierCurveTo(-10, 16, -46, 24, -44, 0); g.closePath(); g.fillStyle = '#3467ea'; g.fill(); g.strokeStyle = INK; g.lineWidth = 6; g.stroke(); g.beginPath(); g.moveTo(-6, -17); g.quadraticCurveTo(18, -8, 30, 0); g.quadraticCurveTo(18, 8, -6, 17); g.strokeStyle = INK; g.lineWidth = 13; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 6; g.stroke(); g.restore(); }
    snack(x, y, k, r = 16) { const hot = k === 2; this.oval(x, y, r, r * .92, hot ? '#e23c2c' : '#e8a33a', INK, 4.5); this.oval(x, y - r * .55, r * .5, r * .3, hot ? '#7d1408' : '#4f7a34', INK, 3); this.oval(x - r * .45, y + 1, 3, 4, 'rgba(255,255,255,.65)'); if (hot) for (const s of [-1, 0, 1]) { const q = sin(this.time * 12 + s) * 3; this.shape([[x + s * 9 - 5, y - r - 3], [x + s * 9 + 5, y - r - 3], [x + s * 9 + q, y - r - 17 - (s ? 0 : 6)]], '#ffb81c', INK, 3); } }
    tennis(x, y, r, a) { const g = this.g; g.save(); g.translate(x, y); g.rotate(a); this.oval(0, 0, r, r, '#d6e24a', INK, max(3, r * .28)); for (const s of [-1, 1]) { g.beginPath(); g.arc(s * r * 1.25, 0, r * .85, s > 0 ? PI - .82 : -.82, s > 0 ? PI + .82 : .82); g.strokeStyle = '#fff'; g.lineWidth = r * .18; g.stroke(); } g.restore(); }
    ticket(x, y, a) { const g = this.g; g.save(); g.translate(x, y); g.rotate(a); this.box(-17, -11, 34, 22, PAPER, INK, 3, 4); for (const q of [-4, 2]) this.line(-10, q, 5, q, INK, 2.5); this.line(10, -10, 10, 10, INK, 2); g.restore(); }
    toss(kind, x, y, vx, vy) { this.props.push({ kind, x, y, vx, vy, a: 0, va: (vx || 1) * .035, l: 1.6 }); if (this.props.length > 12) this.props.shift(); }
    flying(dt) {
      const g = this.g, f = dt * 60; this.props = this.props.filter(p => {
        p.x += p.vx * f; p.y += p.vy * f; p.vy += .5 * f; p.a += p.va * f; const floor = FI.ground(this.w, p.x) - 4;
        if (p.y > floor && p.vy > 0) { if (p.kind === 'glass') { this.burst(p.x, floor - 6, 7, ['#ffffff', '#dfe4ee'], 4, 5); this.puddles(p.x, floor); this.broke?.(); return false; } p.y = floor; p.vy *= -.45; p.vx *= .6; p.va *= .5; p.l -= .3; if (abs(p.vy) < 2) { p.vy = 0; p.va = 0; p.a *= .6; } }
        p.l -= dt; if (p.l <= 0) return false; g.globalAlpha = min(1, p.l * 4);
        if (p.kind === 'glass') this.glass(p.x, p.y, p.a, -p.a); else if (p.kind === 'puri') this.snack(p.x, p.y - 10, 1); else if (p.kind === 'tennis') this.tennis(p.x, p.y, 13, p.a); else if (p.kind === 'slipper') this.slipper(p.x, p.y - 12, p.a); else { g.save(); g.translate(p.x, p.y); g.rotate(p.a); this.box(-86, -5, 172, 10, '#dfe4ee', INK, 5, 4); g.restore(); } g.globalAlpha = 1; return true;
      });
    }
    // What is in his hands, at his ear or on its way to his head.
    things(w, b, dt) {
      const q = w.q, t = this.time, T = this.talk; if (!w.limp) {
        if (w.job === 'puri') for (const i of [0, 1]) if (w.s.h[i]) this.snack(b[(i + 3) * 4], b[(i + 3) * 4 + 1] - 9, w.s.h[i]);
        if (T && t - T.t < 2.6) { const k = T.i % 2 ? 1 : -1; this.phone(b[8] + k * 42, b[9] + 6, k * .25); }
        if (q?.k === 'call') { const buzz = sin(t * 60) * .16; if (q.h < 0) this.phone(b[0] + q.s * 22, b[1] + 4, buzz, 1.15); else this.phone(b[(q.h + 3) * 4] + (q.h % 2 ? 4 : -4), b[(q.h + 3) * 4 + 1] - 14, buzz, 1.15); }
        if (q?.k === 'chappal') { const k = FI.clamp((w.t - q.t) / (q.end - q.t), 0, 1); this.slipper(b[8] - (1 - k) * 560, b[9] - (1 - k) * 210 - sin(k * PI) * 60, t * 17); }
      }
      this.flying(dt);
    }
  };
}
