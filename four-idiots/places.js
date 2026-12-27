// The eleven places. Each one draws what is behind the man, then calls man(), then whatever is in front of him.
var FI = globalThis.FI || (globalThis.FI = {});
{
  const { sin, cos, abs, min, max, hypot, PI, floor, sign } = Math, TAU = PI * 2;
  const { INK, PAPER, SKIN } = FI, ICE = '#bfe8fb', hash = n => { const v = sin(n * 127.1 + 11.7) * 43758.5; return v - floor(v); };
  // sky, tint, deep tint, floor
  const PLACES = { lobby: ['#cfc9f7', '#b4abee', '#8f84d8', '#a79de6'], alarm: ['#cfc9f7', '#b4abee', '#8f84d8', '#a79de6'], road: ['#ffc2b0', '#f29c8f', '#8f4a72', '#b9708a'], chai: ['#c5ead9', '#9fd5c0', '#4f9a8a', '#7fbfab'], climb: ['#a9def2', '#f3c3b2', '#c97f7c', '#e0a396'], dance: ['#3b1a66', '#552a8c', '#2a1150', '#6e37a8'], puri: ['#fbe6b4', '#f1cd86', '#a5622f', '#dba868'], bite: ['#2f4487', '#3d55a0', '#1d2a63', '#5a70bd'], goal: ['#dcefc0', '#bddb95', '#6d9a4c', '#a9cb7c'], ball: ['#ffdcbf', '#f6c199', '#b5683f', '#e2a878'], bus: ['#d3eef2', '#94d0d6', '#3f8590', '#7fb9bf'], pot: ['#ffd0e0', '#f7a8c6', '#a63f74', '#d47aa3'] };
  FI.PLACES = PLACES;

  // Where the mosquito and the cricket ball are, for the picture and for the rings around them. The ball comes from
  // the bowler, who stands where you sit: big at first, then smaller until it reaches him.
  FI.bugNow = w => { const q = w.s; if (w.ph !== 'play' || !q.from || q.i >= q.order.length) return null; const age = w.t - q.from; if (age < 0) return null; const at = FI.bugSpot(w, q.order[q.i]), k = FI.clamp(age / FI.BUG_FLY, 0, 1), away = 1 - k, z = q.i % 2 ? 1 : -1; return { x: at.x + away * z * 300 + sin(age * .16) * 60 * away, y: at.y - away * 190 + cos(age * .21) * 50 * away, d: z, sat: k >= 1, left: 1 - (age - FI.BUG_FLY) / FI.bugStay(w) }; };
  FI.ballNow = w => { const s = w.s; if (w.ph !== 'play' || !s.from || s.i >= s.order.length) return null; const k = (w.t - s.from) / FI.ballFly(w); if (k < 0) return null; const [x, y] = s.order[s.i], r = 1 - k, big = 1 / (1 - r * .76), X = x + r * ((hash(s.i + w.seed) - .5) * 420 - x * .4), Y = y * k - r * 60 - sin(k * PI) * 130; return { x: X * big, y: -210 + (Y + 210) * big, big, k, tx: x, ty: y }; };

  FI.Places = class extends FI.Man {
    // Follows the steps of the ground. Ice is the same floor in another colour, with a shine on it.
    floor(w, c, top) {
      const { l, r, b } = this.see, ice = w.tw === 'ice', pts = [[l - 20, b + 20], [l - 20, FI.ground(w, l)]]; let y = FI.ground(w, l); for (let x = l; x < r + 20; x += 2) { const n = FI.ground(w, x); if (n !== y) { pts.push([x, y], [x, n]); y = n; } } pts.push([r + 20, y], [r + 20, b + 20]);
      this.shape(pts, ice ? ICE : c, null); if (ice) this.shine(); this.path(pts.slice(1, -1)); this.g.strokeStyle = ice ? '#fff' : top; this.g.lineWidth = 6; this.g.stroke();
    }
    shine() { const s = this.see; for (let k = floor(s.l / 130); k < s.r / 130 + 1; k++) { const x = k * 130 + (k % 2 ? 30 : 0); this.line(x, 24, x - 46, 62, 'rgba(255,255,255,.85)', 7); this.line(x + 24, 22, x, 42, 'rgba(255,255,255,.85)', 4); this.line(x + 60, 96, x - 10, 154, 'rgba(255,255,255,.5)', 9); } }
    boards(w, t) { const s = this.see; if (w.tw !== 'ice') for (let k = floor(s.l / 90); k < s.r / 90 + 3; k++) this.line(k * 90, 8, k * 90 - (s.b - 8) * .8, s.b, t, 4); }
    alarm(w, b, man) {
      const [, t, d, f] = PLACES.alarm, s = this.see, g = this.g, live = w.job === 'alarm', T = this.time; this.halftone(t, s.l, -330, s.w, 330);
      // window with the sun coming up
      const wx = live ? 420 : -190; this.box(wx - 74, -372, 148, 150, '#fff3d6', d, 4, 7); g.save(); g.beginPath(); g.rect(wx - 70, -368, 140, 142); g.clip(); this.oval(wx + 10, -236, 44, 44, '#ffd27a'); for (let k = 0; k < 9; k++) { const a = PI + k * PI / 8; this.line(wx + 10 + cos(a) * 54, -236 + sin(a) * 54, wx + 10 + cos(a) * 76, -236 + sin(a) * 76, '#ffd27a', 6); } g.restore(); this.line(wx, -372, wx, -222, d, 6); this.line(wx - 74, -297, wx + 74, -297, d, 6);
      // ceiling fan, calendar
      const fx = live ? 190 : 190, fy = -404; this.line(fx, fy - 300, fx, fy, d, 7); for (const k of [0, 1, 2]) { const a = T * 3 + k * TAU / 3; this.oval(fx + cos(a) * 46, fy + 8 + sin(a) * 5, 8 + abs(cos(a)) * 38, 7, t, d, 4); } this.oval(fx, fy + 6, 15, 11, d);
      if (live) { this.box(20, -330, 66, 88, '#e9e5ff', d, 3, 5); this.box(20, -330, 66, 22, d, null, 3); for (let k = 0; k < 12; k++) this.oval(32 + k % 4 * 14, -296 + floor(k / 4) * 16, 3.5, 3.5, t); }
      this.floor(w, f, d); this.boards(w, t);
      if (live) {
        this.box(-190, -118, 22, 118, d, INK, 6, 4); this.box(-172, -52, 170, 34, '#e9e5ff', INK, 12, 4); this.box(-176, -22, 178, 16, d, INK, 5, 4); this.box(-166, -72, 58, 28, '#fff', INK, 12, 4); // the bed
        this.creature(false, FI.PETS.alarm[0][0], 0, (x, y, up) => this.cat(x, y, d, up)); const C = FI.clocks(w), k = min(2, w.s.hit), [cx, cy] = C[k], dead = w.s.hit > 2;
        C.forEach(([x, y]) => { this.box(x - 44, y + 34, 88, 9, d, INK, 3, 4); this.line(x - 26, y + 43, x - 26, y + 58, INK, 4); this.line(x + 26, y + 43, x + 26, y + 58, INK, 4); }); this.clock(cx, cy, dead, T);
      } man(); if (live) this.creature(true, FI.PETS.alarm[0][0], 0, (x, y, up) => this.cat(x, y, d, up));
    }
    // Asleep, until somebody steps on it: then it shoots up, eyes wide, and settles again.
    creature(front, x, y, draw) {
      const t = this.time - this.pet, g = this.g, up = this.pet > 0 && t < 2.2; if (up !== front) return; if (!up) return draw(x, y, false); const away = sin(min(1, t / 2.2) * PI);
      g.save(); g.translate(x + away * 96, y - abs(sin(t * 5.7)) * 84 * max(0, 1 - t / 1.9)); g.rotate(sin(t * 26) * .12 * max(0, 1 - t)); draw(0, 0, true); g.restore();
    }
    cat(x, y, c, up) { const g = this.g, z = sin(this.time * 2) * 2; this.oval(x, y - 13, 32, 14 + z * .6, c, INK, 4); this.oval(x - 26, y - 16, 14, 12, c, INK, 4); this.shape([[x - 37, y - 23], [x - 35, y - 37], [x - 27, y - 27]], c, INK, 4); this.shape([[x - 25, y - 28], [x - 17, y - 36], [x - 15, y - 23]], c, INK, 4); if (up) for (const k of [-31, -20]) { this.oval(x + k, y - 17, 5.5, 6.5, '#fff', INK, 2.5); this.oval(x + k, y - 17, 1.6, 4, INK); } else { this.line(x - 32, y - 15, x - 27, y - 15, INK, 3); this.line(x - 23, y - 15, x - 19, y - 15, INK, 3); } g.beginPath(); g.moveTo(x + 28, y - 8); if (up) g.quadraticCurveTo(x + 40, y - 26, x + 33, y - 58); else g.quadraticCurveTo(x + 46, y - 4, x + 36, y - 22); g.strokeStyle = INK; g.lineWidth = 8; g.stroke(); if (!up) this.sign('z', x - 44 - z * 2, y - 46 - z * 3, 20, INK); }
    clock(x, y, dead, t) {
      const g = this.g, r = dead ? 0 : sin(t * 60) * 3; g.save(); g.translate(x + r, y + (dead ? 8 : 0)); if (dead) g.rotate(.5); for (const s of [-1, 1]) { this.line(s * 14, 22, s * 20, 34, INK, 6); this.oval(s * 15, -26, 12, 9, PAPER, INK, 4, s * .6); } this.oval(0, 0, 28, 28, PAPER, INK, 5.5); this.line(0, 0, 0, -16, INK, 4); this.line(0, 0, 11, 5, INK, 4); g.restore();
      if (!dead) for (const s of [-1, 1]) for (const k of [0, 1]) { g.beginPath(); g.arc(x, y - 6, 48 + k * 13 + sin(t * 24) * 3, s > 0 ? -.75 : PI - .1, s > 0 ? .1 : PI + .75); g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); }
    }
    road(w, b, man) {
      const ice = w.tw === 'ice', [, t, d, f0] = PLACES.road, f = ice ? ICE : f0, walk = ice ? '#e9f8ff' : '#ffdccf', s = this.see, g = this.g, R = FI.ROAD, H = -270, vx = this.cam.x; const at = (x, z) => { const k = z >= 0 ? 1 / (1 + z * 8) : 1 - z * 3; return [vx + (x - vx) * k, H - H * k, k]; };
      // houses at the far end
      this.halftone(t, s.l, H - 260, s.w, 262); for (let k = floor((s.l + vx * .1) / 120) - 1; k * 120 - vx * .1 < s.r; k++) { const x = k * 120 + vx * .9 - vx * .8 - vx * .2, h = 60 + (k * 37 % 5 + 5) % 5 * 22, X = x + 0; this.box(X, H - h, 112, h + 10, t, null, 2); for (let q = 0; q < 6; q++) this.box(X + 14 + q % 3 * 32, H - h + 14 + floor(q / 3) * 30, 16, 18, PLACES.road[0], null, 1); }
      g.fillStyle = f; g.fillRect(s.l, H, s.w, s.b - H + 20);
      const strip = (x1, x2, c, z1 = 6, z2 = -.6) => this.shape([at(x1, z1), at(x2, z1), at(x2, z2), at(x1, z2)].map(q => q.slice(0, 2)), c); const end = R.from + R.lane * R.lanes;
      strip(-900, R.from, walk); strip(end, end + 900, walk); strip(R.from - 12, R.from, d); strip(end, end + 12, d);
      w.s.cars.forEach((c, i) => { if (c.k && c.z > 0 && c.z < .55 && !(c.stop && c.stop < FI.patience(w) - 60)) { g.globalAlpha = .28; strip(R.from + R.lane * i + 6, R.from + R.lane * (i + 1) - 6, '#fff2c4', c.z); g.globalAlpha = 1; } });
      for (let i = 1; i < R.lanes; i++) for (let z = 5; z > -.5; z -= z > 1 ? .5 : .16) { const x = R.from + R.lane * i; strip(x - 4, x + 4, PAPER, z, z - (z > 1 ? .25 : .08)); }
      if (ice) this.shine();
      for (let k = 0; k < R.lanes * 4; k++) strip(R.from + k * 47.5 + 8, R.from + k * 47.5 + 38, 'rgba(255,250,240,.5)', .045, -.06); // the zebra crossing nobody respects
      const ride = (c, i) => { const [x, y, k] = at(R.from + R.lane * (i + .5), c.z); g.save(); g.translate(x, y); g.scale(k, k); g.globalAlpha = c.z < 0 ? max(0, 1 + c.z * 3) : 1; this.ride(c.k % 10, c); g.restore(); g.globalAlpha = 1; };
      const cars = w.s.cars.map((c, i) => [c, i]).filter(q => q[0].k).sort((p, q) => q[0].z - p[0].z); for (const [c, i] of cars) if (c.z > 0) ride(c, i);
      man(); for (const [c, i] of cars) if (c.z <= 0) ride(c, i);
    }
    ride(k, c) { // seen from the front, wheels on y = 0
      const g = this.g, d = '#6b3560', m = '#f7a79a', l = '#ffe6da', bob = sin(this.time * 22) * (c.stop ? 1 : 2); g.translate(0, bob * .5); const lamp = (x, y, r = 10) => { this.oval(x, y, r + 7, r + 7, 'rgba(255,240,180,.5)'); this.oval(x, y, r, r, '#fff3b8', INK, 4); };
      if (k === 1) { this.box(-9, -34, 18, 34, INK, null, 8); this.shape([[-26, -30], [26, -30], [17, -92], [-17, -92]], m, INK, 5); this.line(-42, -98, 42, -98, INK, 8); lamp(0, -84); this.box(-26, -148, 52, 54, d, INK, 16, 5); this.oval(0, -164, 24, 26, l, INK, 5); this.box(-18, -170, 36, 14, INK, null, 6); }
      if (k === 2) { for (const s of [-1, 1]) this.box(s * 58 - 9, -26, 18, 26, INK, null, 5); this.box(-68, -90, 136, 74, m, INK, 16, 6); this.box(-60, -176, 120, 96, d, INK, 18, 6); this.box(-48, -158, 96, 60, l, INK, 8, 5); this.oval(12, -118, 16, 17, SKIN, INK, 4); this.line(2, -114, 22, -114, INK, 5); this.box(-8, -34, 16, 34, INK, null, 6); lamp(0, -66, 12); }
      if (k === 3) { for (const s of [-1, 1]) this.box(s * 62 - 12, -26, 24, 26, INK, null, 5); this.shape([[-58, -72], [-42, -124], [42, -124], [58, -72]], l, INK, 6); this.box(-80, -76, 160, 58, d, INK, 14, 6); lamp(-56, -50); lamp(56, -50); this.box(-30, -56, 60, 18, INK, null, 5); }
      if (k === 4) { for (const s of [-1, 1]) this.box(s * 64 - 13, -28, 26, 28, INK, null, 5); this.box(-86, -270, 172, 250, m, INK, 14, 6); this.box(-72, -224, 144, 88, l, INK, 8, 5); this.box(-60, -260, 120, 28, INK, null, 5); this.sign('Not stopping', 0, -239, 19, '#fff3b8'); lamp(-60, -60, 12); lamp(60, -60, 12); this.box(-34, -76, 68, 32, d, INK, 5, 5); this.oval(-34, -164, 17, 18, SKIN, INK, 4); }
      if (k === 5) { for (const s of [-1, 1]) this.box(s * 26 - 8, -46, 16, 46, l, INK, 5, 5); this.oval(0, -84, 50, 48, PAPER, INK, 6); this.oval(-22, -106, 18, 14, d); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 18, -150); g.quadraticCurveTo(s * 46, -158, s * 38, -186); g.strokeStyle = INK; g.lineWidth = 10; g.stroke(); this.oval(s * 40, -134, 16, 8, m, INK, 4, s * .3); } this.box(-26, -158, 52, 78, PAPER, INK, 22, 5); this.oval(0, -92, 25, 16, m, INK, 5); for (const s of [-1, 1]) { this.oval(s * 9, -92, 3, 4, INK); this.oval(s * 13, -128, 4.5, 5.5, INK); } this.oval(0, -150, 5, 5, d); }
    }
    chai(w, b, man) {
      const [, t, d, f] = PLACES.chai, s = this.see, g = this.g, T = this.time; this.halftone(t, s.l, -300, s.w, 300);
      for (let k = floor((s.l - this.cam.x * .4) / 210) - 1; k * 210 + this.cam.x * .4 < s.r; k++) { const x = k * 210 + this.cam.x * .4, h = 210 + (k * 53 % 4 + 4) % 4 * 34; this.box(x, -h, 196, h, t, null, 3); for (let q = 0; q < 6; q++) this.box(x + 22 + q % 3 * 56, -h + 26 + floor(q / 3) * 62, 34, 42, '#d8f3e6', null, 3); }
      this.floor(w, f, d);
      // the stall
      this.box(-190, -236, 14, 236, d, INK, 2, 4); this.box(-30, -236, 14, 236, d, INK, 2, 4); this.box(-196, -96, 186, 96, '#e8f8f0', INK, 4, 5); for (let k = 0; k < 7; k++) { g.beginPath(); g.roundRect(-212 + k * 31, -262, 31, 44, [0, 0, 14, 14]); g.fillStyle = k % 2 ? PAPER : d; g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); } this.sign('Chai', -103, -36, 46, d); this.oval(-140, -116, 30, 20, '#dfe4ee', INK, 5); for (const k of [0, 1, 2]) { const p = (T * .5 + k / 3) % 1; g.globalAlpha = .6 * (1 - p); this.oval(-140 + sin(p * 6 + k) * 8, -142 - p * 60, 7 + p * 9, 7 + p * 9, '#fff'); } g.globalAlpha = 1;
      const pet = front => this.creature(front, FI.PETS.chai[0][0], -44, (x, y, up) => this.dog(x, y, '#e9d9b8', up)); pet(false);
      // four uncles who have been waiting
      const E = FI.CHAI_END, won = w.ph === 'done' && w.stars; this.box(E + 14, -58, 220, 14, d, INK, 4, 4); for (const x of [30, 214]) this.box(E + x, -44, 12, 44, d, INK, 2, 4);
      for (let k = 0; k < 4; k++) { const x = E + 46 + k * 52, y = -58 + (won ? -abs(sin(T * 8 + k)) * 14 : sin(T * 2 + k) * 1.5); this.box(x - 21, y - 58, 42, 62, k % 2 ? '#e8f8f0' : t, INK, 14, 4.5); this.box(x - 17, y - 98, 34, 42, SKIN, INK, 15, 4.5); g.beginPath(); g.arc(x, y - 84, 17, PI, 0); g.fillStyle = k % 2 ? '#f1f1f1' : INK; g.fill(); g.stroke(); this.oval(x - 7, y - 78, 2.6, 2.6, INK); this.oval(x + 5, y - 78, 2.6, 2.6, INK); this.line(x - 9, y - 68, x + 7, y - 68, k % 2 ? '#fff' : INK, 6); this.box(x - 15, y + 2, 11, 56 - (y + 58), INK, null, 3); this.box(x + 4, y + 2, 11, 56 - (y + 58), INK, null, 3); }
      man(); pet(true);
    }
    dog(x, y, c, up) { const z = sin(this.time * 2) * 2; this.oval(x + 6, y - 15, 38, 16 + z * .5, c, INK, 4.5); this.box(x - 46, y - 25, 34, 22, c, INK, 10, 4.5); this.oval(x - 45, y - 14, 5, 4, INK); this.oval(x - 20, y - 20, 8, 13, '#b99a68', INK, 4, .4); if (up) { this.oval(x - 33, y - 23, 6, 7, '#fff', INK, 2.5); this.oval(x - 34, y - 23, 2.2, 2.2, INK); this.shape([[x - 46, y - 9], [x - 26, y - 9], [x - 38, y + 1]], '#8d2433', INK, 3); } else this.line(x - 36, y - 17, x - 29, y - 17, INK, 3); this.line(x + 42, y - 16, x + 56, y - 26 + z * 3, INK, 9); this.line(x + 42, y - 16, x + 55, y - 25 + z * 3, c, 3); if (!up) this.sign('z', x - 54 - z * 2, y - 40 - z * 3, 22, INK); }
    climb(w, b, man) {
      const [, t, d, f] = PLACES.climb, s = this.see, g = this.g, T = this.time, top = -FI.CLIMB_TOP - 150, hs = FI.holds(w.seed); const L = -215, R = 215;
      for (let k = 0; k < 4; k++) { const x = ((k * 260 + T * 7) % 1100) - 500, y = -240 - k * 270; for (const [q, r] of [[-26, 18], [0, 26], [28, 17]]) this.oval(x * 1.3 + q, y - r * .5, r, r, '#d9f3fb'); }
      this.box(L, top, R - L, -top + 20, t, d, 0, 6); for (let y = top + 30, k = 0; y < 0; y += 30, k++) if (y > s.t - 40 && y < s.b + 40) for (let x = L + (k % 2 ? 20 : 50); x < R - 40; x += 118) this.line(x + (k * 31 % 40), y, x + 30 + (k * 31 % 40), y, f, 4);
      for (const [x, y] of [[-128, -300], [128, -300], [-128, -700], [128, -700], [0, -560], [0, -150]]) { this.box(x - 42, y - 56, 84, 100, f, d, 40, 5); this.box(x - 32, y - 44, 64, 84, '#fbe3d8', null, 32); this.line(x, y - 46, x, y + 40, d, 4); this.line(x - 34, y, x + 34, y, d, 4); }
      this.box(L - 16, top - 22, R - L + 32, 26, d, INK, 3, 4); g.fillStyle = '#c9b9a0'; g.fillRect(s.l, 2, s.w, s.b + 40); this.line(s.l, 2, s.r, 2, INK, 5);
      const E = -FI.LEDGE; this.box(-118, E + 2, 236, 15, d, INK, 3, 4); for (const x of [-96, 84]) this.shape([[x, E + 17], [x + 16, E + 17], [x + 8, E + 40]], d, INK, 4);
      hs.forEach((h, k) => { if (h.ledge) return; const c = w.s.cr?.[k] || 0, j = h.loose && c > 40 && c <= 190 ? sin(T * 50) * min(4, c / 45) : 0; if (c > 260) return; const gone = max(0, c - 190); g.save(); g.translate(h.x + j, h.y + (gone / 6) ** 2 * 3); g.rotate((k * 7 % 5 - 2) * .05 + gone * .04); this.box(-19, -9, 38, 19, h.loose ? '#fbe3d8' : PAPER, INK, 5, 4); if (h.loose) { this.path([[-6, -8], [0, -1], [-4, 3], [3, 9]]); g.strokeStyle = INK; g.lineWidth = 2.5; g.stroke(); } g.restore(); });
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
        this.box(X - 62, -92, 124, 14, d, INK, 4, 4); this.box(X - 54, -78, 108, 78, i ? '#f7d9a6' : '#f3e2c0', INK, 3, 5); this.sign(i ? 'Tikha' : 'Pani puri', X, -34, i ? 26 : 22, d); for (let k = 0; k < 4; k++) this.oval(X - 36 + k * 24, -101, 11, 10, '#e8a33a', INK, 3.5);
        if (o.k) { const x = o.x, y = o.y - 14 + (late ? sin(T * 40) * 2.5 : 0); this.snack(x, y, o.k, 18); }
      }
      man();
    }
    // Night. He only wants to sleep.
    bite(w, b, man) {
      const [, t, d, f] = PLACES.bite, s = this.see, g = this.g, T = this.time, q = w.s; this.halftone(t, s.l, -320, s.w, 320);
      this.box(-52, -404, 104, 96, '#131c4a', d, 4, 7); this.oval(10, -360, 22, 22, '#fff3b8'); this.oval(1, -366, 19, 19, '#131c4a'); for (const [x, y] of [[-34, -384], [-22, -340], [34, -392]]) this.oval(x, y, 2.4, 2.4, '#fff');
      this.floor(w, f, d); this.boards(w, t);
      this.box(66, -64, 16, 64, d, INK, 5, 4); this.box(236, -64, 16, 64, d, INK, 5, 4); this.box(60, -46, 196, 16, d, INK, 5, 4); this.box(70, -66, 176, 22, '#c9d3f5', INK, 10, 4); this.box(190, -86, 54, 26, '#fff', INK, 11, 4); // a charpai
      this.oval(-190, -4, 26, 6, d, INK, 4); this.oval(-190, -10, 13, 4, '#12a45c', INK, 3); for (const k of [0, 1, 2]) { const p = (T * .3 + k / 3) % 1; g.globalAlpha = .4 * (1 - p); this.oval(-190 + sin(p * 9 + k) * 12, -18 - p * 90, 5 + p * 9, 5 + p * 9, '#fff'); } g.globalAlpha = 1; // the coil that never works
      for (const z of [-1, 1]) { const p = z < 0 ? 6 : 7, hit = q.order.slice(0, q.i).includes(p); g.save(); g.translate(z * FI.PICTURE, -262); g.rotate(hit ? z * .32 : 0); this.line(-20, -4, 0, -20, INK, 3); this.line(20, -4, 0, -20, INK, 3); this.box(-32, -4, 64, 78, '#c98a3a', INK, 3, 4.5); this.box(-23, 5, 46, 60, '#f3e2c0', INK, 2, 3); this.box(-13, 18, 26, 32, SKIN, INK, 11, 3.5); this.box(-19, 48, 38, 17, z < 0 ? '#5b4bb0' : '#b4622a', INK, 5, 3.5); if (z < 0) { this.box(-16, 13, 32, 10, PAPER, INK, 4, 3); this.line(-9, 39, 9, 39, INK, 6); } else { g.beginPath(); g.arc(0, 31, 14, PI, 0); g.fillStyle = '#e9e9f4'; g.fill(); g.stroke(); } for (const e of [-5, 5]) this.oval(e, 32, 2, 2, INK); if (hit) this.path([[-10, 8], [2, 24], [-6, 36], [8, 58]]), g.strokeStyle = '#fff', g.lineWidth = 2.5, g.stroke(); g.restore(); } // grandpa and grandma
      man(); const a = FI.bugNow(w); if (a) this.bug(a.x, a.y, a.sat, a.d);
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
      man();
    }
    // Houses in one tint, moved along by the camera a little less than what is in front of them.
    houses(c, win, y, far, low, high) { const s = this.see, off = this.cam.x * far; for (let k = floor((s.l - off) / 160) - 1; k * 160 + off < s.r; k++) { const x = k * 160 + off, h = low + hash(k) * (high - low); this.box(x, y - h, 150, h + 4, c, null, 3); for (let q = 0; q < 6; q++) this.box(x + 18 + q % 3 * 42, y - h + 20 + floor(q / 3) * 50, 26, 32, win, null, 2); } }
    tree(x, y, k, c, d) { this.box(x - 7 * k, y - 80 * k, 14 * k, 80 * k, d, INK, 4, 4); for (const [q, r, s] of [[-30, -92, 30], [28, -96, 32], [0, -124, 38]]) this.oval(x + q * k, y + r * k, s * k, s * .85 * k, c, INK, 4); for (const [q, r, s] of [[-30, -92, 27], [28, -96, 29], [0, -112, 34]]) this.oval(x + q * k, y + r * k, s * k, s * .8 * k, c); }
    // Sunday football. Somebody's uncle is the keeper.
    goal(w, b, man) {
      const [sky, t, d, f] = PLACES.goal, s = this.see, g = this.g, T = this.time, q = w.s, G = FI.GOAL, won = w.ph === 'done' && w.stars; this.halftone(t, s.l, -330, s.w, 330); this.houses(t, sky, -70, .3, 90, 210);
      this.box(s.l - 10, -74, s.w + 20, 76, '#cfe3a8', d, 0, 5); for (let y = -56, r = 0; y < 0; y += 19, r++) { this.line(s.l, y, s.r, y, t, 3); for (let x = floor(s.l / 46) * 46 + r % 2 * 23; x < s.r; x += 46) this.line(x, y, x, y + 19, t, 3); }
      this.tree(255, -4, 1.25, '#93bf68', d); this.tree(-215, -4, 1.05, '#93bf68', d);
      [[-128, PAPER, 'one'], [-66, t, 'down'], [128, t, 'one'], [182, PAPER, 'down'], [318, t, 'down']].forEach(([x, shirt, arms], k) => this.folk(x, -4 - (won ? abs(sin(T * 8 + k)) * 16 : 0), .8, { shirt, arms: won ? 'up' : arms, legs: d, tache: k % 2, hair: k === 3 ? '#e9e9f4' : INK, up: sin(T * 7 + k) * 5 }));
      this.floor(w, f, d); if (w.tw !== 'ice') for (let k = floor(s.l / 74); k < s.r / 74 + 1; k++) { const x = k * 74 + hash(k) * 40, y = 26 + hash(k + 9) * (s.b - 30); for (const a of [-6, 0, 6]) this.line(x + a * .4, y, x + a, y - 10 - hash(k + a) * 5, d, 3); }
      // the goal, seen from the side
      const N = [[G.x, G.top], [G.x + 42, G.top], [G.x + 116, 0], [G.x, 0]]; g.save(); this.path(N, true); g.fillStyle = 'rgba(255,255,255,.4)'; g.fill(); g.clip(); for (let k = -10; k < 20; k++) { this.line(G.x + k * 19, 0, G.x + k * 19 + 200, G.top, PAPER, 2.5); this.line(G.x + k * 19, G.top, G.x + k * 19 + 200, 0, PAPER, 2.5); } g.restore();
      for (const [p, u] of [[N[1], N[2]], [N[0], N[1]]]) { this.line(...p, ...u, INK, 11); this.line(...p, ...u, PAPER, 5); }
      const y = -FI.keeperY(w), k = q.ko ? min(1, (w.t - q.ko) / 16) : 0, back = q.ko ? FI.clamp((58 - (w.t - q.ko)) / 14, 0, 1) : 0, down = k * back, squat = y < 70 ? .62 + y * .0054 : 1; g.save(); g.translate(G.keeper + down * 66, -(max(0, y - 104) * 1.15 * (1 - down) + down * 14 + sin(min(1, k) * PI) * 50 * back)); g.rotate(sin(T * 3) * .05 + down * 1.45); g.scale(1, squat); this.folk(0, 0, 1.06, { shirt: PAPER, arms: 'up', legs: d, tache: 1, hair: '#e9e9f4', mouth: down > .3 }); g.restore();
      this.line(G.x, 0, G.x, G.top, INK, 14); this.line(G.x, 0, G.x, G.top, PAPER, 7); man(); if (!(q.wait > 0 && !q.fly && q.wait < 8)) { this.oval(q.x, 4, 17, 5, 'rgba(27,24,66,.25)'); this.football(q.x, q.y, FI.BALL, q.a); }
    }
    football(x, y, r, a) { const g = this.g; g.save(); g.translate(x, y); g.rotate(a); this.oval(0, 0, r, r, '#fff'); g.save(); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.clip(); const five = (X, Y, q, u) => this.shape(Array.from({ length: 5 }, (_, k) => [X + cos(k * TAU / 5 + u) * q, Y + sin(k * TAU / 5 + u) * q]), INK); five(0, 0, r * .38, 0); for (let k = 0; k < 5; k++) { const u = k * TAU / 5; five(cos(u) * r * .98, sin(u) * r * .98, r * .34, u + PI); this.line(cos(u) * r * .3, sin(u) * r * .3, cos(u) * r * .7, sin(u) * r * .7, INK, 2); } g.restore(); this.oval(0, 0, r, r, null, INK, 4.5); g.restore(); }
    // Cricket in the lane. He stands in front of the one window that must not break.
    ball(w, b, man) {
      const [sky, t, d, f] = PLACES.ball, s = this.see, g = this.g, T = this.time, q = w.s, broke = q.broke || [], L = -216, U = -414, W = 432, H = 332, lost = w.ph === 'done' && !w.stars; g.fillStyle = t; g.fillRect(s.l - 20, s.t - 20, s.w + 40, 20 - s.t + 20);
      for (let y = -30, r = 0; y > s.t; y -= 34, r++) for (let x = floor(s.l / 120) * 120 + r % 2 * 60; x < s.r; x += 120) if (hash(x + r * 3) > .55) this.line(x, y, x + 34, y, '#eeb286', 4);
      this.halftone('#eeb286', s.l, -80, s.w, 80); // the house, then its window with somebody's aunty behind it
      for (const z of [-1, 1]) { const x = z * 292 - 62; this.box(x, U - 4, 124, H + 8, '#d98b5c', INK, 4, 5); for (let k = 0; k < 9; k++) this.box(x + 13, U + 12 + k * 36, 98, 22, '#c57748', null, 3); }
      this.box(L, U, W, H, '#e9f6fb', INK, 3, 6); g.save(); g.beginPath(); g.rect(L, U, W, H); g.clip(); this.box(L + 30, U, W - 60, H, sky, null, 0); this.folk(96, -58, 1.35, { saree: 1, shirt: '#d98b5c', arms: broke.length || lost ? 'up' : 'down', mouth: broke.length > 0 || lost, up: broke.length ? sin(T * 14) * 6 : 0 }); for (const z of [-1, 1]) for (let k = 0; k < 4; k++) this.box(z * (212 - k * 21) - 14, U - 10, 28, H + 20, k % 2 ? '#f3a56f' : '#fff0e0', d, 12, 3); g.fillStyle = 'rgba(214,238,250,.42)'; g.fillRect(L, U, W, H); for (const x of [-190, -20, 130]) { this.line(x, U + 130, x + 74, U + 30, 'rgba(255,255,255,.75)', 12); this.line(x + 34, U + 130, x + 90, U + 54, 'rgba(255,255,255,.75)', 5); } g.restore();
      for (const x of [-72, 72]) { this.line(x, U, x, U + H, INK, 13); this.line(x, U, x, U + H, PAPER, 6); } this.line(L, -246, L + W, -246, INK, 13); this.line(L, -246, L + W, -246, PAPER, 6); this.path([[L, U], [L + W, U], [L + W, U + H], [L, U + H]], true); g.strokeStyle = INK; g.lineWidth = 16; g.stroke(); g.strokeStyle = PAPER; g.lineWidth = 8; g.stroke();
      for (const i of broke) { const [x0, y0] = q.order[i], x = FI.clamp(x0 * 1.05, -160, 160), y = FI.clamp(y0, -370, -120), n = 11; for (let k = 0; k < n; k++) { const a = k * TAU / n + hash(k + i) * .4, r = 40 + hash(k + i * 5) * 26; this.line(x + cos(a) * 16, y + sin(a) * 16, x + cos(a) * r, y + sin(a) * r, INK, 3); } this.shape(Array.from({ length: n }, (_, k) => { const a = k * TAU / n, r = 17 + hash(k + i * 7) * 12; return [x + cos(a) * r, y + sin(a) * r]; }), INK, '#fff', 3); }
      this.box(-250, -80, 500, 15, PAPER, INK, 4, 5); for (const x of [-196, -118, 186]) { for (const [p, r] of [[-15, -126], [14, -128], [0, -138], [-6, -118], [8, -116]]) this.oval(x + p, r, 14, 11, '#e0a06c', INK, 3.5); this.shape([[x - 17, -108], [x + 17, -108], [x + 12, -80], [x - 12, -80]], '#c57748', INK, 4.5); if (x < 0) this.oval(x + 3, -139, 7, 7, PAPER, INK, 3); }
      this.floor(w, f, d); if (w.tw !== 'ice') { this.box(-150, 34, 300, 9, PAPER, null, 3); for (let k = floor(s.l / 90); k < s.r / 90; k++) this.oval(k * 90 + hash(k) * 60, 70 + hash(k + 4) * 90, 7, 3, d); }
      man(); const a = FI.ballNow(w); if (a) this.tennis(a.x, a.y, 13 * a.big, T * 9);
    }
    // The city goes by outside. The conductor always wants his money on the other side.
    bus(w, b, man) {
      const [sky, t, d, f] = PLACES.bus, s = this.see, g = this.g, T = this.time, q = w.s, p = FI.busPush(w), sway = q.sw || 0, slow = p && p.n < 0 && p.d > 0 ? 1 + p.n / 90 : 1; this.far += slow * 7 * this.step; const top = -326, low = -136;
      for (let k = floor((s.l + this.far * .5) / 150) - 1; k * 150 - this.far * .5 < s.r; k++) { const x = k * 150 - this.far * .5, h = 60 + hash(k) * 110; this.box(x, low - h, 138, h + 6, '#b5dfe4', null, 3); for (let n = 0; n < 6; n++) this.box(x + 16 + n % 3 * 38, low - h + 16 + floor(n / 3) * 40, 24, 26, sky, null, 2); }
      for (let k = floor((s.l + this.far) / 430) - 1; k * 430 - this.far < s.r; k++) { const x = k * 430 - this.far; this.box(x - 5, top, 10, 200, d, null); this.oval(x + 190, low - 18, 60, 44, '#76bdc4'); this.oval(x + 235, low - 8, 46, 36, '#76bdc4'); }
      g.fillStyle = t; g.fillRect(s.l - 20, s.t - 30, s.w + 40, top - s.t + 30); g.fillRect(s.l - 20, low, s.w + 40, -low); this.halftone('#7fc0c7', s.l, low, s.w, -low); for (const y of [top, low]) this.line(s.l - 20, y, s.r + 20, y, INK, 5); for (const x of [-450, -270, -90, 90, 270, 450]) { this.box(x - 11, top, 22, low - top, t, INK, 0, 5); } this.line(s.l, low + 12, s.r, low + 12, PAPER, 7);
      for (const [x, m] of [[-195, 'No spitting'], [195, 'No standing']]) { this.box(x - 62, -316, 124, 28, PAPER, INK, 4, 4); this.sign(m, x, -295, 19, d); }
      const lean = FI.clamp(sway * .008, -.2, .2); for (const [x, shirt, n] of [[-262, PAPER, 0], [-186, '#b5dfe4', 1], [186, PAPER, 2], [262, '#b5dfe4', 3]]) { this.box(x - 34, -118, 68, 82, d, INK, 13, 5); this.folk(x, 0, 1, { sit: 1, shirt, legs: '#2f6b75', hair: n % 3 ? INK : '#e9e9f4', tache: n % 2, turn: lean + sin(T * 5 + n) * .012 }); this.box(x - 36, -58, 72, 14, d, INK, 6, 4.5); }
      this.floor(w, f, d); this.boards({}, t); this.line(s.l, -356, s.r, -356, INK, 13); this.line(s.l, -356, s.r, -356, PAPER, 6);
      // the conductor
      const o = q.o || {}; if (o.k) this.side = sign(o.x); const z = this.side ||= 1, c = this.man ||= { x: 214, hx: 170, hy: -120 }, e = 1 - .86 ** this.step; c.x += (z * 214 - c.x) * e; const to = o.k ? [o.x, o.y] : [c.x - z * 34, -112]; c.hx += (to[0] - c.hx) * e * 1.2; c.hy += (to[1] - c.hy) * e * 1.2;
      this.folk(c.x, 0, 1.24, { shirt: '#e8dcae', legs: '#8b7d4f', arms: 'none', tache: 1, cap: '#8b7d4f', turn: lean }); const S = [c.x - z * 18, -142]; g.beginPath(); g.moveTo(...S); g.quadraticCurveTo((S[0] + c.hx) / 2, max(S[1], c.hy) + 22, c.hx, c.hy); g.strokeStyle = INK; g.lineWidth = 24; g.stroke(); g.strokeStyle = '#e8dcae'; g.lineWidth = 15; g.stroke(); this.oval(c.hx, c.hy, 11, 11, SKIN, INK, 4.5); if (o.k) this.ticket(c.hx - z * 9, c.hy - 9, sin(T * 7) * .12);
      FI.HANDLES.forEach((x, n) => { const held = [0, 1].some(i => w.lim[i].at === n + 1 && !w.limp), h = x + sway + (held ? 0 : sin(T * 3.1 + n) * 4), a = Math.atan2(x - h, 74); this.line(x, -356, h, -306, INK, 12); this.line(x, -356, h, -306, d, 5); g.save(); g.translate(h, FI.HANDLE_Y); g.rotate(a); const R = [[0, -24], [19, 4], [-19, 4]]; this.path(R, true); g.strokeStyle = INK; g.lineWidth = 13; g.stroke(); g.strokeStyle = PAPER; g.lineWidth = 6; g.stroke(); g.restore(); }); man();
    }
    // Dahi handi: the pot hangs between the houses, and he stands on his friends to reach it.
    pot(w, b, man) {
      const [sky, t, d, f] = PLACES.pot, s = this.see, g = this.g, T = this.time, q = w.s, P = FI.pot(w), done = q.hits > 4, F = 262, cross = -FI.POT.y + 44; this.halftone(t, s.l, -420, s.w, 420 + F);
      for (const z of [-1, 1]) for (const [x, c, h] of [[330, t, 1000], [420, '#ef93b6', 1000]]) { this.box(z > 0 ? x - 150 : -x - 450, -h, 600, h + F, c, d, 3, 5); for (let k = 0; k < 7; k++) { const X = z * (x - 104 + 62) - 27, Y = -640 + k * 128; if (x < 400) { this.box(X, Y, 54, 70, sky, d, 27, 4.5); this.box(X - 10, Y + 68, 74, 12, '#ef93b6', d, 3, 4); } } }
      for (const [y, sag] of [[-600, 70], [-470, 90]]) for (let k = -9; k <= 9; k++) { const x = k * 42, Y = y + sag * (1 - (k / 9) ** 2); if (abs(x) < 190) this.shape([[x - 14, Y], [x + 14, Y], [x, Y + 28]], [d, PAPER, '#ffd45e'][(k + 9) % 3], INK, 3); }
      g.fillStyle = f; g.fillRect(s.l - 20, F, s.w + 40, s.b - F + 40); this.line(s.l, F, s.r, F, d, 6);
      for (let r = 2; r >= 0; r--) for (let k = floor(s.l / 66) - 1; k * 66 < s.r + 66; k++) { const x = k * 66 + r * 22, y = 70 - r * 34 - abs(sin(T * 4 + k * 1.7 + r)) * (done ? 34 : 9), c = ['#d47aa3', '#e08fb3', '#ef9fc0'][r]; this.oval(x, y, 21, 24, c); this.box(x - 30, y + 20, 60, 300, c, null, 20); if ((k + r) % 2 === 0 || done) this.line(x + 22, y + 44, x + 34, y - 36 - sin(T * 6 + k) * 8, c, 13); } // everybody came
      // his friends, up to their shoulders in this
      const pet = [['#ffe3a3', 'none', 0], [PAPER, 'none', 1], ['#ffb3a0', 'none', 0]]; for (const n of [0, 2, 1]) { const [shirt, arms, tache] = pet[n], x = (n - 1) * 64; this.folk(x, F + sin(T * 2.2 + n) * 1.5, 2.05, { shirt, arms, tache, legs: d, turn: sin(T * 1.6 + n) * .012, mouth: abs(b[0] - x) < 30 }); }
      const y = -cross; g.beginPath(); g.moveTo(s.l - 20, y - 26); g.quadraticCurveTo(0, y + 26, s.r + 20, y - 26); g.strokeStyle = INK; g.lineWidth = 7; g.stroke(); g.strokeStyle = '#ffe3a3'; g.lineWidth = 3; g.stroke(); if (!done) { this.line(0, y, P.x, P.y - 34, INK, 7); this.line(0, y, P.x, P.y - 34, '#ffe3a3', 3); this.jug(P.x, P.y, q.th * .7 + (q.cd > 30 ? sin(T * 50) * .1 : 0), q.hits); } man();
    }
    jug(x, y, a, hits) {
      const g = this.g; g.save(); g.translate(x, y); g.rotate(a); this.box(-19, -38, 38, 20, '#c96a3c', INK, 5, 4.5); this.oval(0, 0, 33, 28, '#c96a3c', INK, 5); this.oval(-12, -9, 8, 5, 'rgba(255,255,255,.4)', null, 0, -.5); this.oval(0, -38, 21, 6, '#fff', INK, 4); for (let k = -3; k <= 3; k++) this.oval(k * 9, 5 - k * k * .7, 3.6, 3.6, k % 2 ? '#ffd45e' : '#fff');
      for (let n = 0; n < hits; n++) { const X = (n - 1.5) * 13; this.path([[X, -20], [X + 6, -8], [X - 4, 2], [X + 5, 13], [X, 22]]); g.strokeStyle = INK; g.lineWidth = 3.5; g.stroke(); } g.restore();
    }

  };
}
