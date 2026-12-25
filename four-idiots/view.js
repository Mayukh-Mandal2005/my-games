// What you see on top of the 3D picture: rings, words, bubbles, names and the pointing finger, on a clear 2D
// canvas that lies over it. This file also decides where the camera looks. The man and the places: man.js, stage.js.
var FI = globalThis.FI || (globalThis.FI = {});
{
  const { sin, cos, abs, min, max, hypot, PI, floor, random } = Math, TAU = PI * 2;
  const INK = '#1b1842', PAPER = '#fffaf0', HOT = '#ee4433';
  FI.LIMBS = [{ name: 'red arm', c: '#ee4433' }, { name: 'yellow arm', c: '#ffb81c' }, { name: 'green leg', c: '#12a45c' }, { name: 'blue leg', c: '#3467ea' }];
  const MUMMY = ['Khana khaya?', 'Where are you?', 'Sharma ji’s son is a doctor!', 'When will you marry?', 'Wear a sweater!', 'Who are these friends?', 'Bring dhaniya!', 'You sound thin!'];
  const SHOUTS = ['My turn!', 'Wait!', 'Sorry!', 'Push!'];
  FI.SHOUTS = SHOUTS;
  const STAR = Array.from({ length: 10 }, (_, k) => { const a = k * PI / 5 - PI / 2, r = k % 2 ? 4.5 : 10; return [cos(a) * r, sin(a) * r]; });
  // How much of the world to show: width, height, how far ahead of him to look (or a fixed spot), and how low he stands on the screen.
  const FRAME = { climb: [430, 660, 0, 0, .5], dance: [440, 430, 0, 0, .86], bite: [470, 430, 0, 0, .84], puri: [520, 450, 0, 0, .84], lobby: [440, 420, 0, 0, .82], road: [470, 480, 50, 0, .74], goal: [640, 400, 175, 0, .82], ball: [470, 440, 0, 0, .84], bus: [470, 440, 0, 0, .84], pot: [430, 640, 0, 0, .82] }, STILL = ['climb', 'dance', 'bite', 'puri', 'lobby', 'goal', 'ball', 'bus', 'pot'];

  // On an upright screen the width decides how big he can be, so there each job shows only what he can reach. And how much
  // to show beside a form, where only he matters.
  const SLIM = { climb: 370, dance: 345, bite: 452, puri: 432, lobby: 330, road: 425, chai: 400, alarm: 385, goal: 545, ball: 398, bus: 372, pot: 395 }, CLOSE = [330, 330];

  FI.View = class {
    constructor(cv, over) { this.cv = over; this.g = over.getContext('2d'); this.stage = new FI.Stage(cv); this.cam = null; this.bits = []; this.props = []; this.words = []; this.pet = 0; this.punch = 0; this.print = null; this.talk = null; this.says = []; this.shake = 0; this.time = 0; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; this.resize(); }
    resize() { const r = min(devicePixelRatio || 1, 2); this.r = r; this.W = innerWidth; this.H = innerHeight; this.cv.width = this.W * r; this.cv.height = this.H * r; this.stage.size(this.W, this.H); }
    // screen spot to world spot
    spot(x, y) { const c = this.cam || { x: 0, y: 0, s: 1, ox: 0, oy: 0 }; return [(x - c.ox) / c.s + c.x, (y - c.oy) / c.s + c.y]; }
    get scale() { return this.cam?.s || 1; }

    // ---- small drawing helpers ----
    path(pts, close) { const g = this.g; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); if (close) g.closePath(); }
    shape(pts, fill, line, lw = 3) { const g = this.g; this.path(pts, true); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } }
    box(x, y, w, h, fill, line, r = 3, lw = 3) { const g = this.g; g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } }
    oval(x, y, a, b, fill, line, lw = 3, turn = 0) { const g = this.g; g.beginPath(); g.ellipse(x, y, a, b, turn, 0, TAU); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } }
    line(x1, y1, x2, y2, c, lw = 3) { const g = this.g; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.strokeStyle = c; g.lineWidth = lw; g.stroke(); }
    text(t, x, y, size, fill, line, lw = 6, font = 'Modak') { const g = this.g; if (this.see) y = max(y, this.see.t + size + 10 / this.cam.s); g.font = `${size}px ${font}, sans-serif`; g.textAlign = 'center'; if (line) { g.strokeStyle = line; g.lineWidth = lw; g.strokeText(t, x, y); } g.fillStyle = fill; g.fillText(t, x, y); }

    // ---- one frame ----
    draw(w, prev, a, err, o, dt) {
      const g = this.g, b = w.b.map((v, i) => i % 4 < 2 ? (prev ? prev[i] + (v - prev[i]) * a : v) + (err?.[i] || 0) : v), q = w.q; this.time += dt;
      if (!w.limp) { const up = sin(this.time * 2.6) * 1.6; b[5] -= up; b[9] -= up * 1.7; } /* he breathes */ this.react(w, b, dt); this.b = b; this.w = w; this.o = o; this.aim(w, b, o.hole, dt);
      if (q?.k === 'quake') this.shake = max(this.shake, w.t < q.t + 80 ? 3 : 13); if (w.job === 'bus' && !w.limp) this.shake = max(this.shake, 1.2);
      const c = this.cam, j = this.shake > .3 && !this.calm ? this.shake : 0; this.shake *= Math.exp(-7 * dt); if (this.punch > .002) this.punch *= Math.exp(-5 * dt); else this.punch = 0;
      const k = 1 + (this.calm ? 0 : this.punch), s = c.s * k, x = b[0] + (c.x - b[0]) / k, y = b[1] + (c.y - b[1]) / k, ox = c.ox + (random() - .5) * j, oy = c.oy + (random() - .5) * j, l = x - ox / s, t = y - oy / s; this.see = { l, t, r: l + this.W / s, b: t + this.H / s, w: this.W / s, h: this.H / s };
      if (this.pet > 0) { this.stage.petAt = this.pet; this.pet = 0; } this.stage.man.printed = this.print; this.things(w, b, dt); this.stage.draw(w, b, o, dt, this.time, this.see, x, y); this.stage.show();
      g.setTransform(this.r, 0, 0, this.r, 0, 0); g.clearRect(0, 0, this.W, this.H); g.translate(ox, oy); g.scale(s, s); g.translate(-x, -y); g.lineJoin = g.lineCap = 'round';
      this.job(w, b); this.face(w, b); this.pulling(w, b, o); this.extras(w, b); this.signpost(w); if (o.coach) this.coach(b, ...o.coach); this.labels(w, b, o); this.effects(dt, w);
    }
    // A job won: arms in the air. Lost: hands on his head. Only a picture, the game itself does not know.
    react(w, b, dt) {
      const on = w.ph === 'done' && !w.limp && !['climb', 'chai'].includes(w.job); this.mood = on ? min(1, (this.mood || 0) + dt * 3.4) : 0; const m = this.mood; if (!m) return; const k = m * m * (3 - 2 * m), t = this.time;
      if (w.stars) { const hop = abs(sin(t * 7)) * 9 * k * min(1, w.stars / 2); for (const p of [0, 1, 2]) b[p * 4 + 1] -= hop; }
      for (const s of [-1, 1]) { const p = s < 0 ? 12 : 16, x = w.stars ? b[4] + s * (62 + sin(t * 7 + s) * 14) : b[8] + s * 33, y = w.stars ? b[5] - 92 - cos(t * 7 + s) * 8 : b[9] - 12 + sin(t * 3) * 2; b[p] += (x - b[p]) * k; b[p + 1] += (y - b[p + 1]) * k; }
    }
    aim(w, b, hole, dt) {
      let [vw, vh, dx, y0, at] = FRAME[w.job] || [470, 440, 60, 0, .8], y = w.job === 'climb' ? b[1] - 70 : y0; const tall = hole.h > hole.w * 1.15;
      if (this.o.close) { [vw, vh] = CLOSE; if (this.o.names) vh = 372; if (dx) dx = 20; if (w.job === 'goal') dx = b[0] + 30; if (w.job === 'climb') y = b[1] - 30; else { y = min(0, b[1] + 130); at = this.o.names ? .87 : .95; } } else if (tall) { vw = SLIM[w.job] || vw; dx = w.job === 'goal' ? w.s.fly || w.s.ko ? 212 : 178 : w.job === 'road' ? dx : dx * .6; if (w.ph === 'intro') at += .08; if (w.job !== 'climb') vh = min(vh, 440); }
      const s = min(hole.h / vh, hole.w / vw), x = STILL.includes(w.job) ? dx : b[0] + dx, to = { x, y, s, ox: hole.x + hole.w * (w.ph === 'intro' && !tall && !this.o.close ? .4 : .5), oy: hole.y + hole.h * (at - (w.job !== 'climb' && tall && !this.o.close ? .07 : 0)) }, c = this.cam;
      if (!c || this.was !== w.job || this.no !== w.no || abs(c.x - x) > 700 || !dt) { this.cam = to; this.was = w.job; this.no = w.no; this.says = []; this.bits = []; this.props = []; this.words = []; this.pet = 0; this.print = this.talk = null; return; }
      const f = 1 - Math.exp(-6 * dt); c.x += (to.x - c.x) * f; c.y += (to.y - c.y) * f; c.s = to.s; c.ox += (to.ox - c.ox) * f; c.oy += (to.oy - c.oy) * f;
    }

    // ---- small 3D things that he carries or that fly about ----
    things(w, b, dt) {
      const S = this.stage, t = this.time, q = w.q, T = this.talk;
      if (w.job === 'chai' && !w.limp) { const a = FI.tilt(w), x = (b[12] + b[16]) / 2, y = (b[13] + b[17]) / 2 - 2; S.prop('tray', 'tray', x, y, 36, a).scale.set(88, 3, 52); w.s.cups.forEach((c, i) => { if (c.on) S.prop('cup' + i, 'glass', x + cos(a) * c.x + sin(a) * 4, y + sin(a) * c.x - cos(a) * 4, 36 + (i % 2 ? 9 : -9), a + FI.clamp(c.v * .12, -.3, .3)); }); }
      if (T && t - T.t < 2.6 && !w.limp) { const k = T.i % 2 ? 1 : -1; S.prop('phone', 'phone', b[8] + k * 35, b[9] + 2, 14, k * .2, 1.1).rotation.y = -k * 1.1; }
      if (q?.k === 'call' && !w.limp) { const buzz = sin(t * 60) * .16; if (q.h < 0) S.prop('phone', 'phone', b[0] + q.s * 22, b[1] + 2, 40, buzz, 1.25); else S.prop('phone', 'phone', b[(q.h + 3) * 4] + (q.h % 2 ? 3 : -3), b[(q.h + 3) * 4 + 1] - 16, 46, buzz, 1.15); }
      if (q?.k === 'chappal') { const k = FI.clamp((w.t - q.t) / (q.end - q.t), 0, 1), r = 1 - k; S.prop('slip', 'slipper', b[8] - r * 560, b[9] - r * 210 - sin(k * PI) * 60, 20 + r * 200, t * 17, 1.15, 1); }
      const f = dt * 60; this.props = this.props.filter((p, n) => {
        p.x += p.vx * f; p.y += p.vy * f; p.vy += .5 * f; p.a += p.va * f; const floor = FI.ground(w, p.x) - 4;
        if (p.y > floor && p.vy > 0) { if (p.kind === 'glass') { this.burst(p.x, floor - 6, 7, ['#ffffff', '#dfe9f2'], 4, 4); this.puddles(p.x, floor); this.broke?.(); return false; } p.y = floor; p.vy *= -.45; p.vx *= .6; p.va *= .5; p.l -= .3; if (abs(p.vy) < 2) { p.vy = 0; p.va = 0; p.a *= .6; } }
        p.l -= dt; if (p.l <= 0) return false; const o = S.prop('fly' + (n % 12) + p.kind, p.kind, p.x, p.y, 20 + n * 3, p.a, min(1, p.l * 5)); if (p.kind === 'tray') o.scale.set(88, 3, 52); if (p.kind === 'tennis') o.scale.multiplyScalar(13); return true;
      });
    }
    toss(kind, x, y, vx, vy) { this.props.push({ kind, x, y, vx, vy, a: 0, va: (vx || 1) * .035, l: 1.6 }); if (this.props.length > 12) this.props.shift(); }
    puddles(x, y) { this.bits.push({ puddle: 1, x, y: y + 5, l: 2.4 }); }

    // ---- what a job needs you to see ----
    count(t) { if (!this.o.mine?.length) return; const s = this.see, k = 1 / this.cam.s, y = s.t + ((this.o.hole.y || 0) + 40) * k; this.text(t, (s.l + s.r) / 2, y, 34 * k, PAPER, INK, 9 * k); }
    aimed(x, y, r, left, c) { const g = this.g; this.oval(x, y, r, r, 'rgba(255,255,255,.12)', 'rgba(27,24,66,.75)', 7); g.beginPath(); g.arc(x, y, r, -PI / 2, -PI / 2 + TAU * FI.clamp(left, 0, 1)); g.strokeStyle = c; g.lineWidth = 4; g.stroke(); }
    job(w, b) {
      const g = this.g, s = w.s, t = this.time; if (w.ph !== 'play') return;
      if (w.job === 'road') s.cars.forEach((c, i) => { if (c.stop && c.stop <= FI.patience(w) && c.k < 10) this.text(c.stop > FI.patience(w) - 80 ? 'Hurry up!' : 'Okay, okay', FI.ROAD.from + FI.ROAD.lane * (i + .5), -206 + sin(t * 9) * 4, 25, PAPER, INK, 8); });
      if (w.job === 'chai') this.text('Where is our chai?', FI.CHAI_END + 124, -202 + sin(t * 3) * 4, 25, PAPER, INK, 8);
      if (w.job === 'puri') { this.count(`${min(s.pts, FI.PURIS)} of ${FI.PURIS}`); for (const o of s.o) if (o.k) { const late = o.till - w.t < 90; this.aimed(o.x, o.y - 14, 32, (o.till - w.t) / (o.till - o.t), late ? HOT : '#fff'); if (o.k === 2) for (const n of [-1, 0, 1]) { const f = sin(t * 12 + n) * 3; this.shape([[o.x + n * 11 - 6, o.y - 50], [o.x + n * 11 + 6, o.y - 50], [o.x + n * 11 + f, o.y - 66 - (n ? 0 : 7)]], n ? '#ffb81c' : HOT, INK, 2.5); } } if (!w.limp && s.h.some(k => k) && !s.chew) { const k = 24 + sin(t * 10) * 4; g.setLineDash([5, 8]); this.oval(b[8], b[9] + FI.MOUTH, k + 14, k + 14, null, '#fff', 4); g.setLineDash([]); } }
      if (w.job === 'bite') { const a = FI.bugNow(w); if (a?.sat && !w.limp) this.ring(a.x, a.y, a.left, HOT, 34); }
      if (w.job === 'goal') { this.count(`${s.n} of 3 goals`); if (!s.fly && !s.wait && abs(s.x - b[0]) > 100) this.aimed(s.x, s.y, 27 + sin(t * 8) * 3, 1, '#fff'); }
      if (w.job === 'ball') { this.count(s.runs === 1 ? '1 run' : `${s.runs} runs`); const a = FI.ballNow(w); if (a && !w.limp) { const near = [3, 4, 5, 6, 2, 1, 0].some(p => hypot(b[p * 4] - a.tx, b[p * 4 + 1] - a.ty) < 40); this.aimed(a.tx, a.ty, 34, 1 - a.k, a.k * FI.ballFly(w) > FI.ballFly(w) - 18 ? '#ffb81c' : near ? '#5fe08a' : HOT); if (near) this.oval(a.tx, a.ty, 34, 34, 'rgba(95,224,138,.3)'); this.oval(a.tx, a.ty, 34 + (1 - a.k) * 70, 34 + (1 - a.k) * 70, null, 'rgba(255,255,255,.75)', 3); } }
      if (w.job === 'bus') { this.count(`${s.got} of 8 tickets`); if (s.o.k) this.aimed(s.o.x, s.o.y, 36, (s.o.till - w.t) / (s.o.till - s.o.t), s.o.till - w.t < 90 ? HOT : '#fff'); const p = FI.busPush(w); if (p) { const go = p.n >= 0, k = go ? 1 : .8 + sin(t * 18) * .12, x = b[4] + p.d * 118, y = b[5] + 10; this.arrow(x, y, p.d, (go ? 1.5 : 1.15) * k, go ? HOT : '#ffb81c'); if (!go) this.text(p.d > 0 ? 'Brake!' : 'Hold on!', x, y - 34, 26, PAPER, INK, 9); } }
      if (w.job === 'pot') { this.count(`${s.hits} of 5 hits`); if (!w.limp && s.hits < 5) { const q = FI.pot(w); if (q.y > b[5] - 104) this.oval(q.x, q.y, 40 + sin(t * 12) * 4, 40 + sin(t * 12) * 4, null, '#fff', 4); } }
      if (w.job === 'dance') this.poses(w, b);
    }
    arrow(x, y, d, k, c) { const g = this.g; g.save(); g.translate(x, y); g.scale(d * k, k); this.shape([[-26, -9], [4, -9], [4, -22], [30, 0], [4, 22], [4, 9], [-26, 9]], c, INK, 5); g.restore(); }
    poses(w, b) {
      const g = this.g, q = w.s, pose = FI.POSES[q.order?.[q.i]]; if (!pose || !q.due) return; const left = FI.clamp((q.due - w.t) / (q.due - q.from), 0, 1);
      pose.forEach(([x, y], i) => { const e = hypot(b[(i + 3) * 4] - x, b[(i + 3) * 4 + 1] - y), in_ = e < 30, c = FI.LIMBS[i].c; if (i > 1) y -= 6; g.globalAlpha = in_ ? .95 : .55; this.oval(x, y, 30, i > 1 ? 24 : 30, in_ ? c : 'rgba(255,255,255,.22)'); g.globalAlpha = 1; this.oval(x, y, 30, i > 1 ? 24 : 30, null, INK, 9); this.oval(x, y, 30, i > 1 ? 24 : 30, null, c, 5); const R = 30 + left * 46; this.oval(x, y, R, R * (i > 1 ? .8 : 1), null, c, 3 + (1 - left) * 3); if (in_) { this.path([[x - 11, y + 1], [x - 3, y + 9], [x + 12, y - 9]]); g.strokeStyle = '#fff'; g.lineWidth = 6; g.stroke(); } else this.oval(x, y, 6, 6, c, INK, 3); });
    }
    // On and around his head: sweat, steam, stars.
    face(w, b) {
      const g = this.g, t = this.time, hot = w.job === 'puri' && w.s.hot > 0, worry = !w.limp && (hot || abs(w.ln) > .2 || w.air > 3 || w.one > 70 || w.q?.k === 'quake'); g.save(); g.translate(b[8], b[9]); g.rotate(w.ln * 1.2);
      if (hot) for (const s of [-1, 1]) for (const k of [0, .33, .66]) { const p = (t * 1.6 + k) % 1; g.globalAlpha = (1 - p) * .8; this.oval(s * (40 + p * 40), -4 - p * 18, 5 + p * 13, 5 + p * 13, '#fff'); } g.globalAlpha = 1;
      if (w.limp && w.down) for (let k = 0; k < 4; k++) { const a = t * 5 + k * PI / 2, q = 1 + sin(a) * .25; g.save(); g.translate(cos(a) * 46, -42 + sin(a) * 11); g.rotate(-w.ln * 1.2); g.scale(q, q); this.path(STAR, true); g.fillStyle = '#ffb81c'; g.fill(); g.strokeStyle = INK; g.lineWidth = 2.5; g.stroke(); g.restore(); }
      if (worry) for (const s of [-1, 1]) for (const n of [0, .5]) { const k = (t * 1.7 + (s > 0 ? .25 : 0) + n) % 1; g.globalAlpha = 1 - k; this.oval(s * (34 + k * 22), -20 - k * 16 + k * k * 30, 3, 4.6, '#a8e0ff', 'rgba(255,255,255,.9)', 1, s * .8); } g.globalAlpha = 1; g.restore();
    }
    // Where your finger is pulling.
    pulling(w, b, o) { const g = this.g; for (const i of o.pulling || []) { const q = w.lim[i]; if (!q.on || w.limp) continue; const j = FI.joint({ ...w, b }, i), x = j.x + q.x, y = j.y + q.y - (i > 1 ? 8 : 0), e = [b[(i + 3) * 4], b[(i + 3) * 4 + 1] - (i > 1 ? 8 : 0)]; if (hypot(x - e[0], y - e[1]) > 12) { g.setLineDash([2, 9]); this.line(...e, x, y, INK, 7); this.line(...e, x, y, '#fff', 3.5); g.setLineDash([]); } this.oval(x, y, 8, 8, '#fff', FI.LIMBS[i].c, 4); } }

    // ---- surprises ----
    ring(x, y, left, c, r = 30) { this.aimed(x, y, r + sin(this.time * 9) * 3, left, c); }
    bubble(t, x, y, size, side) { const g = this.g, s = this.see; g.font = `${size}px Modak, sans-serif`; const W = g.measureText(t).width + 34, cx = FI.clamp(x, s.l + W / 2 + 8, s.r - W / 2 - 8); this.shape([[x - side * 4, y + 20], [x + side * 16, y + 20], [x - side * 12, y + 44]], '#fff', INK, 5); this.box(cx - W / 2, y - 26, W, 50, '#fff', INK, 12, 5); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - side * 3, y + 16); g.lineTo(x + side * 13, y + 16); g.lineTo(x + side * 11, y + 25); g.lineTo(x - side * 4, y + 25); g.fill(); g.textAlign = 'center'; g.fillStyle = INK; g.fillText(t, cx, y + size * .34); }
    extras(w, b) {
      const g = this.g, q = w.q, t = this.time, T = this.talk, s = this.see; if (T && t - T.t < 2.6) { const k = T.i % 2 ? 1 : -1; this.bubble(MUMMY[T.k] || MUMMY[0], b[8] + k * 74, b[9] - 78, 27, k); }
      if (!q || w.limp) return; const left = (q.end - w.t) / (q.end - q.t);
      if (q.k === 'call') { if (q.h < 0) { this.ring(b[0] + q.s * 22, b[1] + 2, left, HOT, 34); this.bubble('Mummy calling', b[0] + q.s * 84, b[1] - 62, 25, q.s); } else { const k = q.h % 2 ? 1 : -1, x = b[8] + k * 32, y = b[9] + 2; this.ring(x, y, left, HOT); this.bubble('To his ear!', x + k * 52, y - 74, 25, k); } }
      if (q.k === 'sneeze') { const k = 1 - left; this.text(k < .35 ? 'Aa...' : k < .7 ? 'Aaa...' : 'Aaaaa...', FI.clamp(b[8] + 6, s.l + 100, s.r - 100), b[9] - 66 - k * 8, 30 + k * 26, '#fff', INK, 10); }
      if (q.k === 'itch') { const p = FI.itchSpot({ ...w, b }, q), k = 1 - left; for (let n = 0; n < 3; n++) { const a = (t * 1.3 + n / 3) % 1; g.globalAlpha = 1 - a; this.oval(p.x, p.y, 12 + a * 30, 12 + a * 30, null, '#ff5a48', 4); } g.globalAlpha = 1; this.ring(p.x, p.y, left, HOT, 32); const d = p.x < b[0] ? -1 : 1; this.bubble(k > .6 ? 'SCRATCH IT!' : 'It itches!', p.x + d * 76, p.y - 62, 25, d); }
      if (q.k === 'quake') { const on = w.t > q.t + 80; this.text(on ? 'Hold still!' : 'Rumble...', b[8], b[9] - 70, on ? 46 : 32, '#fff', INK, 10); if (on) for (let n = 0; n < 5; n++) { const a = (t * 1.6 + n * .37) % 1, x = s.l + s.w * ((n * .37 + floor(t * 1.6 + n * .37) * .23) % 1); g.globalAlpha = .5 * (1 - a); this.oval(x, s.t + a * s.h * .8, 3 + n % 3 * 2, 4 + n % 3 * 2, '#c9b9a0'); } g.globalAlpha = 1; }
      if (q.k === 'gust') { const on = w.t > q.t + 70, d = q.s; if (!on) this.arrow(b[4] - d * 130, b[5] - 20, d, 1.2 + sin(t * 12) * .12, '#a8d8f0'); g.lineCap = 'round'; for (let n = 0; n < 16; n++) { const v = 1.3 + (n * .37 % 1), a = (t * v * (on ? 1.4 : .5) + n * .31) % 1, y = s.t + s.h * (.08 + (n * .618 % 1) * .8), L = (on ? 90 : 36) * v, x = d > 0 ? s.l - L + a * (s.w + L * 2) : s.r + L - a * (s.w + L * 2); g.globalAlpha = on ? .5 : .25; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - d * L * .5, y + sin(n + t * 3) * 14, x - d * L, y + 4); g.strokeStyle = '#fff'; g.lineWidth = 2 + n % 3; g.stroke(); if (n % 4 === 0) { g.globalAlpha = .95; this.oval(x, y + 20 + sin(t * 9 + n) * 12, 8, 4, n % 8 ? '#7d9a45' : '#c98a3a', null, 0, t * 7 + n); } } g.globalAlpha = 1; }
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
      const goal = { alarm: [w.job === 'alarm' ? FI.clocks(w)[min(2, w.s.hit || 0)][0] : 0, 'Alarm'], road: [FI.ROAD.end - 40, 'Other side'], chai: [FI.CHAI_END + 40, 'Thirsty uncles'], climb: [0, 'Kite'] }[w.job], c = this.cam; if (!goal || w.q && w.q.k !== 'call' || !this.o.mine?.length || w.ph !== 'play') return; const g = this.g, up = w.job === 'climb', s = this.see, hole = this.o.hole, k = max(.8, min(1.15, c.s)) / c.s;
      if (up ? -FI.CLIMB_TOP - 90 > s.t + 40 : goal[0] + 20 < s.r) return; g.font = '24px Modak, sans-serif'; const W = g.measureText(goal[1]).width + 58, nod = abs(sin(this.time * 4)) * 7, x = up ? c.x : s.r - (W / 2 + 14) * k - nod, y = up ? s.t + ((hole.y || 0) + 26) / c.s + nod : c.y - 322 + (this.W > this.H ? 40 : 0);
      g.save(); g.translate(x, y); g.scale(k, k); this.box(-W / 2, -20, W, 40, PAPER, INK, 4, 4); g.fillStyle = INK; g.textAlign = 'left'; g.fillText(goal[1], up ? -W / 2 + 40 : -W / 2 + 12, 9); g.translate(up ? -W / 2 + 22 : W / 2 - 22, 0); g.rotate(up ? -PI / 2 : 0); this.shape([[-9, -5], [1, -5], [1, -11], [12, 0], [1, 11], [1, 5], [-9, 5]], '#ee4433', INK, 3); g.restore();
    }

    // ---- names, shouts, bits flying about ----
    labels(w, b, o) {
      const g = this.g, all = ['lobby', 'intro'].includes(w.ph) || w.ph === 'over', spot = i => { const x = b[(i + 3) * 4], y = b[(i + 3) * 4 + 1]; return i > 1 ? [x + (i % 2 ? 34 : -34), y + 36] : [x + (i % 2 ? 26 : -26), y - 34]; };
      if (o.names && all) o.names.forEach((n, i) => { if (!n) return; let [x, y] = spot(i); g.font = '700 21px Mukta, sans-serif'; const W = g.measureText(n).width + 20; x = FI.clamp(x, this.see.l + W / 2 + 5, this.see.r - W / 2 - 5); this.box(x - W / 2, y - 16, W, 30, FI.LIMBS[i].c, INK, 5, 4); g.fillStyle = i === 1 ? INK : '#fff'; g.textAlign = 'center'; g.fillText(n, x, y + 6.5); });
      if (!w.limp && w.air > 7) this.text(w.job === 'climb' ? 'Grab on!' : 'Foot down!', b[8], b[9] - 58 + sin(this.time * 30) * 3, 40, '#fff', INK, 10); // there is still time to save him
      this.says = this.says.filter(s => this.time - s.t < 1.7); for (const s of this.says) { const [x, y0] = spot(s.i), k = min(1, (this.time - s.t) * 9), y = y0 - (s.i > 1 ? 70 : 26); g.save(); g.translate(x, y); g.scale(k, k); g.font = '30px Modak, sans-serif'; const W = g.measureText(SHOUTS[s.k]).width + 30; this.shape([[-6, 18], [12, 18], [4, 34]], '#fff', INK, 5); this.box(-W / 2, -24, W, 46, '#fff', INK, 10, 5); g.fillStyle = '#fff'; g.fillRect(-4, 14, 12, 9); g.textAlign = 'center'; g.fillStyle = INK; g.fillText(SHOUTS[s.k], 0, 11); g.restore(); }
    }
    wordTop(job, size) { return this.see.t + ((this.o.hole.y || 0) + (/^(goal|bus|pot|puri|ball)$/.test(job) ? 56 : 8)) / this.cam.s + size * .75; }
    word(t, x, y, c = PAPER, size = 54) { if (this.see) y = max(y, this.wordTop(this.w?.job, size)); if (this.words.some(p => p.t === t && p.l > .6)) return; for (const p of this.words) if (p.l > .35 && abs(p.y - y) < (p.size + size) * .5 && abs(p.x - x) < (p.t.length * p.size + t.length * size) * .26) y = p.y + (p.size + size) * .5; /* below the one that is there */ this.words.push({ t, x, y, c, size, l: 1, r: (random() - .5) * .2 }); if (this.words.length > 6) this.words.shift(); }
    burst(x, y, n, cs, v = 6, size = 6) { for (let k = 0; k < (this.calm ? n / 3 : n); k++) { const a = random() * TAU, s = v * (.4 + random()); this.bits.push({ x, y, vx: cos(a) * s, vy: sin(a) * s - v * .6, c: cs[k % cs.length], r: size * (.5 + random() * .8), l: 1, a: random() * 6, q: random() * 6 }); } if (this.bits.length > 160) this.bits.splice(0, this.bits.length - 160); }
    dust(x, y, n = 5, v = 2) { for (let k = 0; k < (this.calm ? 2 : n); k++) this.bits.push({ soft: 1, x: x + (random() - .5) * 24, y, vx: (random() - .5) * v * 2, vy: -random() * v * .5, r: 7 + random() * 9, l: .55 + random() * .3 }); }
    effects(dt, w) {
      const g = this.g, f = dt * 60; this.bits = this.bits.filter(p => (p.l -= dt * 1.1) > 0);
      for (const p of this.bits) {
        if (p.puddle) { const k = min(1, (2.4 - p.l) * 6); g.globalAlpha = min(1, p.l) * .85; this.oval(p.x, p.y, 28 * k, 6 * k, '#8f5424'); this.oval(p.x - 6, p.y - 1, 12 * k, 2 * k, '#c08a55'); g.globalAlpha = 1; continue; } p.x += p.vx * f; p.y += p.vy * f;
        if (p.soft) { p.r += dt * 26; p.vx *= .95; g.globalAlpha = p.l * .42; this.oval(p.x, p.y, p.r, p.r * .7, '#d9cdb8'); g.globalAlpha = 1; continue; }
        p.vy += .3 * f; p.a += .1 * f; g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.scale(1, .35 + abs(cos(p.a * 2 + p.q)) * .65); g.globalAlpha = min(1, p.l * 2); this.shape([[-p.r, -p.r * .6], [p.r, -p.r], [p.r * .6, p.r]], p.c); g.restore();
      }
      this.words = this.words.filter(p => (p.l -= dt * .8) > 0); for (const p of this.words) { p.y -= dt * 34; const k = min(1, (1 - p.l) * 8); const v = this.see, room = min(v.w / 2, p.t.length * p.size * .3 + 12); g.save(); g.translate(FI.clamp(p.x, v.l + room, v.r - room), max(p.y, this.wordTop(w.job, p.size))); g.rotate(p.r); g.scale(k, k); g.globalAlpha = min(1, p.l * 3); this.text(p.t, 0, 0, p.size, p.c, INK, 12); g.restore(); }
    }
  };
}
