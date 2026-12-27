// All the drawing, on one 2D canvas. The tower is chalk white, everything that kills is ink
// black, and the only colour in it comes from the people who died there.
var PU = globalThis.PU || (globalThis.PU = {});
{
  const { level, sim } = PU, { W, H } = level;
  const INK = '#1b1230';
  const LOOKS = ['#ff4b3e', '#ff9417', '#ffcf1a', '#5cc531', '#00b48f', '#12a5ee', '#4260ff', '#9a4dff', '#ff4fa8', '#96603c'];
  // Sky through the day: [hour, top, bottom, room wall]
  const SKY = [[0, '#1d2466', '#4a3f9c', '#b9bcf0'], [5, '#2f3a8c', '#c77bb0', '#cfc8f0'], [7, '#6fb1f0', '#ffc6a8', '#e3e6fb'], [11, '#4fb4f5', '#b8e8fb', '#dcebfa'], [16, '#54a8ef', '#ffe1a6', '#e2e8f8'], [18.5, '#6a4fc0', '#ff8f7a', '#e2d3f0'], [20, '#2b2a7a', '#8a4fae', '#c6bff0'], [24, '#1d2466', '#4a3f9c', '#b9bcf0']];
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join()})`; };
  const skyAt = h => { let i = 1; while (SKY[i][0] < h) i++; const a = SKY[i - 1], b = SKY[i], t = (h - a[0]) / (b[0] - a[0]); return [1, 2, 3].map(k => mix(a[k], b[k], t)); };

  // ---- the climber and the bodies, drawn in tiles with y going down ----
  function eyes(g, x, y, s, dead) {
    if (dead) {
      g.strokeStyle = INK; g.lineWidth = .05; g.lineCap = 'round'; g.beginPath();
      for (const e of [x - s, x + s]) { g.moveTo(e - .055, y - .055); g.lineTo(e + .055, y + .055); g.moveTo(e + .055, y - .055); g.lineTo(e - .055, y + .055); }
      g.stroke(); return;
    }
    for (const e of [x - s, x + s]) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(e, y, .095, .12, 0, 0, 7); g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(e + .03, y + .01, .05, 0, 7); g.fill(); }
  }
  // feet at 0,0
  function climber(g, look, o = {}) {
    const run = o.run ?? 0, air = o.air ?? 0, sq = o.squash ?? 0;
    g.save(); g.scale((o.face ?? 1) * (1 + sq * .25), 1 - sq * .25);
    g.fillStyle = LOOKS[look]; g.strokeStyle = LOOKS[look]; g.lineCap = 'round'; g.lineWidth = .16;
    const a = Math.sin(run) * .17, b = -a, up = air ? .08 : 0;
    g.beginPath(); g.moveTo(-.12, -.22); g.lineTo(-.12 + a, -.08 - up - Math.max(0, Math.cos(run)) * (run ? .07 : 0)); g.moveTo(.12, -.22); g.lineTo(.12 + b, -.08 - Math.max(0, -Math.cos(run)) * (run ? .07 : 0)); g.stroke();
    g.lineWidth = .12; g.beginPath(); g.moveTo(-.26, -.42); g.lineTo(-.37, air > 0 ? -.68 : -.3 + a * .4); g.moveTo(.26, -.42); g.lineTo(.37, air > 0 ? -.68 : -.3 - a * .4); g.stroke();
    g.beginPath(); g.roundRect(-.3, -.86, .6, .7, [.3, .3, .2, .2]); g.fill();
    g.fillStyle = '#fff5'; g.beginPath(); g.ellipse(-.14, -.7, .07, .1, .5, 0, 7); g.fill();
    eyes(g, .09, -.58, .1);
    g.restore();
  }
  // lying down, underside at 0,0, 1.24 wide and .5 high
  function body(g, look, pose) {
    g.save(); if (pose & 1) g.scale(-1, 1);
    g.fillStyle = g.strokeStyle = LOOKS[look]; g.lineCap = 'round'; g.lineWidth = .14;
    g.beginPath(); g.moveTo(.2, -.2); g.lineTo(.53, -.08); g.moveTo(.2, -.3); g.lineTo(.54, pose & 2 ? -.42 : -.28); g.stroke();
    g.lineWidth = .11; g.beginPath(); g.moveTo(-.1, -.12); g.lineTo(pose & 2 ? .06 : -.3, -.055); g.stroke();
    g.beginPath(); g.roundRect(-.6, -.5, .95, .46, [.23, .16, .16, .23]); g.fill();
    g.fillStyle = '#0000001c'; g.beginPath(); g.roundRect(-.55, -.16, .85, .12, .06); g.fill();
    g.fillStyle = '#ffffff70'; g.beginPath(); g.roundRect(-.36, -.47, .6, .06, .03); g.fill();
    eyes(g, -.37, -.3, .1, true);
    g.fillStyle = '#ff8fa3'; g.beginPath(); g.ellipse(-.42, -.14, .045, .07, .3, 0, 7); g.fill();
    g.restore();
  }

  const sprites = new Map();
  function sprite(look, pose, s) {
    const key = look * 4 + pose + s * 64; let c = sprites.get(key);
    if (!c) { if (sprites.size > 90) sprites.clear(); c = document.createElement('canvas'); c.width = Math.ceil(s * 1.4); c.height = Math.ceil(s * .7); const g = c.getContext('2d'); g.scale(s, s); g.translate(.7, .6); body(g, look, pose); sprites.set(key, c); }
    return c;
  }

  function face(look, size) {
    const c = document.createElement('canvas'), d = Math.min(3, devicePixelRatio || 1); c.width = c.height = size * d; c.style.width = c.style.height = size + 'px';
    const g = c.getContext('2d'); g.scale(size * d, size * d); g.translate(.5, .97); climber(g, look); return c;
  }

  // ---- walls, ledges and spikes never change, so each room is painted once ----
  const painted = new Map();
  function paint(tower, room, s) {
    const key = `${tower.day}/${tower.rooms.length}/${room.index}/${s}`; let c = painted.get(key); if (c) return c;
    if (painted.size > 8) painted.clear();
    c = document.createElement('canvas'); c.width = W * s; c.height = (H + 1) * s; const g = c.getContext('2d'); g.scale(s, s);
    const at = (x, y) => (x < 0 || x >= W ? '#' : y < 0 ? (room.index ? ' ' : '#') : y >= H ? level.tile(tower, x, room.base + y) : room.grid[y][x]);
    const wall = new Path2D();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (room.grid[y][x] === '#') wall.rect(x - .005, H - y - .005, 1.01, 1.01);
    g.fillStyle = '#fbfbff'; g.fill(wall);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const cx = room.grid[y][x], top = H - y;
      if (cx === '#') {
        g.fillStyle = '#c9cbe6'; if (at(x, y - 1) !== '#') g.fillRect(x, top + .8, 1, .2);
        g.fillStyle = '#e3e4f4'; if ((x * 7 + y * 13 + room.index) % 6 === 0) g.fillRect(x + .15, top + .3, .5, .1);
      } else if (cx === '=') {
        if (at(x - 1, y) === '=') continue; let n = 1; while (at(x + n, y) === '=') n++;
        g.fillStyle = '#c9cbe6'; g.beginPath(); g.roundRect(x, top, n, .34, .1); g.fill(); g.fillStyle = '#fbfbff'; g.beginPath(); g.roundRect(x, top, n, .24, .1); g.fill();
      } else if (cx !== ' ') {
        g.save(); g.translate(x + .5, top + .5); g.rotate(cx === '^' ? 0 : cx === '>' ? Math.PI / 2 : -Math.PI / 2); g.fillStyle = INK; g.beginPath();
        for (const [a, h] of [[-.33, .5], [0, .62], [.33, .5]]) { g.moveTo(a - .18, .5); g.lineTo(a, .5 - h); g.lineTo(a + .18, .5); }
        g.fill(); g.restore();
      }
    }
    painted.set(key, c); return c;
  }

  class View {
    constructor(canvas) { this.canvas = canvas; this.g = canvas.getContext('2d'); this.bits = []; this.camera = 4; this.shift = 0; this.shake = 0; this.resize(); }
    resize() {
      const d = Math.min(2, devicePixelRatio || 1); this.w = innerWidth; this.h = innerHeight; this.d = d;
      this.canvas.width = this.w * d; this.canvas.height = this.h * d;
      const short = this.h < 480 && this.w > this.h; // a phone on its side: closer, with a thumb's width free on both sides
      this.scale = Math.max(12, Math.floor((short ? Math.min((this.w - 230) / (W - 1), this.h / 10.5) : Math.min(this.w / (W - .6), this.h / 13.5)) * d)); painted.clear(); sprites.clear();
    }
    burst(x, y, look, n = 14) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, v = 2 + Math.random() * 6; this.bits.push({ x, y: y + .4, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 3, t: .5 + Math.random() * .4, r: .05 + Math.random() * .09, look }); } }

    // s: { tower, piles, camps, tops, open, me, others, time, focus, home, touch, ghost }
    draw(s, dt) {
      const { g, d } = this, { tower } = s, k = this.scale, vw = this.w * d, vh = this.h * d, tall = vh / k;
      // where to look
      const pads = s.touch && !s.home && this.h > this.w * .8, low = pads ? -(this.w > 700 ? 170 : 122) * d / k : -1.2; // room for the thumbs
      const anchor = pads ? .5 : .44, goal = Math.max(low + tall * anchor, s.focus + .6);
      this.camera += (goal - this.camera) * (1 - Math.exp(-dt * (s.home ? 2 : 7)));
      const right = s.home && this.w > 860 ? .17 : 0; this.shift += (right - this.shift) * (1 - Math.exp(-dt * 6));
      this.shake = Math.max(0, this.shake - dt * 2.4); const sh = s.calm ? 0 : this.shake * this.shake * 14 * d;
      const ox = Math.round((vw - W * k) / 2 + this.shift * vw + (Math.random() - .5) * sh), oy = Math.round(vh * (1 - anchor) + this.camera * k + (Math.random() - .5) * sh);
      const X = x => ox + x * k, Y = y => oy - y * k, bottom = (oy - vh) / k, topY = oy / k;

      const date = new Date(), [skyTop, skyLow, inside] = skyAt(date.getHours() + date.getMinutes() / 60);
      const sky = g.createLinearGradient(0, 0, 0, vh); sky.addColorStop(0, skyTop); sky.addColorStop(1, skyLow); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = sky; g.fillRect(0, 0, vw, vh);
      this.clouds(vw, vh, s.time);
      if (bottom < 0) { g.fillStyle = skyLow; g.fillRect(0, Y(0), vw, vh); g.fillStyle = '#1b123066'; g.fillRect(0, Y(0), vw, vh); g.fillStyle = '#ffffff30'; g.fillRect(0, Y(0), vw, k * .22); }

      const r0 = level.roomAt(tower, bottom), r1 = level.roomAt(tower, topY);
      g.fillStyle = inside; g.fillRect(X(.5), Y(Math.min(tower.height, topY + 1)), (W - 1) * k, (Math.min(tower.height, topY + 1) - Math.max(0, bottom - 1)) * k);
      for (let r = r0; r <= r1; r++) {
        const room = tower.rooms[r], pile = s.piles[r], open = r <= s.open;
        g.fillStyle = '#ffffff66'; g.font = `400 ${k * 3}px "Bagel Fat One", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(r + 1, X(8), Y(room.base + 3.4));
        this.hazards(room, pile, s.time, X, Y, k);
        g.drawImage(paint(tower, room, k), X(0), Y(room.base + H + 1));
        for (const b of pile) if (b.y < topY + 1 && b.y > bottom - 1) g.drawImage(sprite(b.look, b.id & 3, k), Math.round(X(b.x - .7)), Math.round(Y(b.y + .6)));
        const camp = s.camps[r]; if (r && camp) this.flag(X(room.flip ? 13.4 : 1.15), Y(room.base + 1), k, LOOKS[camp.look], camp.name, s.time);
        if (!s.home && !open && r === s.open + 1) this.tag('Nobody has been here yet', X(8), Y(room.base + 2.6), k * .42);
      }
      if (topY > tower.height) {
        const roof = tower.height; g.fillStyle = '#fbfbff';
        for (let x = 0; x < W; x++) { const c = level.tile(tower, x, roof); if (c === '#') { g.fillRect(X(x), Y(roof + 1), k + 1, k); if (x % 3 === 0) g.fillRect(X(x), Y(roof + 1.5), k, k * .6); } else { g.beginPath(); g.roundRect(X(x), Y(roof + 1), k, k * .3, k * .1); g.fill(); } }
        const first = s.tops[0]; this.flag(X(8), Y(roof + 1), k * 1.9, first ? LOOKS[first.look] : '#ffffff', first ? first.name : 'Nobody yet', s.time);
      }

      for (const o of s.others) { g.save(); g.globalAlpha = .55; g.translate(X(o.x), Y(o.y)); g.scale(k, k); climber(g, o.look, { face: o.f, run: o.moving ? s.time * 16 : 0 }); g.restore(); this.tag(o.name, X(o.x), Y(o.y + 1.15), k * .34, .7); }
      const me = s.me;
      if (me && !me.dead) {
        me.squash = Math.max(0, (me.squash ?? 0) - dt * 6);
        g.save(); g.translate(X(me.x), Y(me.y)); g.scale(k, k); climber(g, s.look, { face: me.face, run: me.ground && Math.abs(me.vx) > .5 ? s.time * 17 : 0, air: me.ground ? 0 : me.vy, squash: me.squash }); g.restore();
        if (me.on) this.tag(me.on.mine ? 'You' : me.on.name, X(me.on.x), Y(me.on.y - .22), k * .36);
      }
      if (s.fresh) this.tag('Your body', X(s.fresh.x), Y(s.fresh.y + 1), k * .42);

      for (const b of this.bits) { b.t -= dt; b.vy -= 22 * dt; b.x += b.vx * dt; b.y += b.vy * dt; g.fillStyle = LOOKS[b.look]; g.beginPath(); g.arc(X(b.x), Y(b.y), b.r * k * Math.max(0, Math.min(1, b.t * 3 + .2)), 0, 7); g.fill(); }
      this.bits = this.bits.filter(b => b.t > 0);
      this.map(s, vw, vh, d);
    }

    clouds(vw, vh, time) {
      const { g } = this; g.fillStyle = '#ffffff38';
      for (let i = 0; i < 7; i++) {
        const u = vw / 9 + (i % 3) * vw / 26, x = ((i * .37 + time * .0016 * (1 + i % 3)) % 1.3 - .15) * vw, y = ((i * .291 + this.camera * .004) % 1) * vh * 1.1 - vh * .05;
        g.beginPath(); g.roundRect(x - u, y, u * 2, u * .34, u * .17); g.roundRect(x - u * .5, y - u * .2, u * 1.1, u * .4, u * .2); g.fill();
      }
    }

    hazards(room, pile, time, X, Y, k) {
      const { g } = this;
      room.saws.forEach((_, i) => {
        const s = sim.sawAt(room, i, pile, time), e = room.saws[i];
        g.fillStyle = '#ffffff80'; g.fillRect(X(e.a), Y(s.y - .2), (e.b - e.a) * k, k * .1);
        g.save(); g.translate(X(s.x), Y(s.y)); g.scale(k, k); if (s.jammed) g.globalAlpha = .35; else g.rotate(time * 11);
        g.fillStyle = INK; g.beginPath(); for (let t = 0; t < 24; t++) { const a = t * Math.PI / 12, r = t % 2 ? s.r * .8 : s.r * 1.06; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill();
        g.rotate(s.jammed ? 0 : -time * 11);
        for (let n = 0; n < s.eats; n++) { const a = -Math.PI / 2 + n * 2 * Math.PI / s.eats, b = pile.filter(q => q.cause === 'saw' + i)[n]; g.fillStyle = b ? LOOKS[b.look] : '#ffffff30'; g.beginPath(); g.arc(Math.cos(a) * .4, Math.sin(a) * .4, .13, 0, 7); g.fill(); }
        g.restore();
      });
      room.beams.forEach((_, i) => {
        const m = sim.beamAt(room, i, pile), src = m.dir > 0 ? 1 : W - 1;
        g.strokeStyle = INK; g.lineJoin = 'round'; g.lineWidth = k * .17; g.beginPath(); g.moveTo(X(m.x0), Y(m.y));
        const n = Math.round((m.x1 - m.x0) * 2.5); for (let j = 1; j < n; j++) g.lineTo(X(m.x0 + (m.x1 - m.x0) * j / n), Y(m.y + (Math.random() - .5) * .28)); g.lineTo(X(m.x1), Y(m.y)); g.stroke();
        g.strokeStyle = '#fff'; g.lineWidth = k * .045; g.stroke();
        g.fillStyle = INK; g.beginPath(); g.roundRect(X(src) - (m.dir > 0 ? .1 : .55) * k, Y(m.y + .42), k * .65, k * .84, k * .16); g.fill();
      });
      room.stomps.forEach((_, i) => {
        const s = sim.stompAt(room, i, pile, time), w = s.warn ? Math.sin(time * 70) * .05 : 0, x = X(s.x + w), y = Y(s.y);
        g.fillStyle = '#ffffff55'; g.fillRect(X(s.x), Y(s.high + .4), s.w * k, (s.high - s.low + .4) * k);
        g.fillStyle = INK; g.fillRect(x + s.w * k * .32, Y(room.base + H), s.w * k * .36, Math.max(0, y - Y(room.base + H) - k));
        g.beginPath(); g.roundRect(x, y - k * 1.5, s.w * k, k * 1.3, k * .15); g.fill();
        g.beginPath(); const n = s.w * 2; for (let j = 0; j < n; j++) { g.moveTo(x + j / n * s.w * k, y - k * .25); g.lineTo(x + (j + .5) / n * s.w * k, y); g.lineTo(x + (j + 1) / n * s.w * k, y - k * .25); } g.fill();
        g.fillStyle = '#fff'; for (const e of [.32, .68]) { g.beginPath(); g.ellipse(x + s.w * k * e, y - k * .9, k * .17, k * (s.warn ? .1 : .2), 0, 0, 7); g.fill(); }
      });
    }

    flag(x, y, k, color, name, time) {
      const { g } = this, wave = Math.sin(time * 3) * k * .06;
      g.fillStyle = '#fbfbff'; g.fillRect(x, y - k * 2, k * .11, k * 2);
      g.fillStyle = color; g.beginPath(); g.moveTo(x + k * .11, y - k * 2); g.quadraticCurveTo(x + k * .7, y - k * 2 + wave * 3, x + k * 1.4, y - k * 1.95 + wave); g.lineTo(x + k * 1.4, y - k * 1.25 + wave); g.quadraticCurveTo(x + k * .7, y - k * 1.3 + wave * 3, x + k * .11, y - k * 1.3); g.fill();
      this.tag(name, x + k * .75, y - k * 2.3, Math.min(k * .4, 30 * this.d));
    }
    tag(text, x, y, size, alpha = 1) {
      const { g } = this; size = Math.max(11 * this.d, size); g.save(); g.globalAlpha = alpha; g.font = `700 ${size}px Gabarito, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const w = g.measureText(text).width + size * .8; g.fillStyle = INK; g.beginPath(); g.roundRect(x - w / 2, y - size * .7, w, size * 1.4, size * .5); g.fill(); g.fillStyle = '#fff'; g.fillText(text, x, y + size * .05); g.restore();
    }

    // The whole tower at the edge of the screen: every body is one coloured line.
    map(s, vw, vh, d) {
      const { g } = this, small = this.w < 700 || this.h < 480, wide = (small ? 10 : 34) * d, tall = Math.min(vh * (small ? .42 : .62), s.tower.height * 5 * d);
      const x = vw - wide - (small ? 5 : 26) * d, y1 = small ? 74 * d + tall : (vh + tall) / 2, unit = tall / s.tower.height;
      if (s.home && small) return;
      g.fillStyle = '#1b123038'; g.beginPath(); g.roundRect(x - 3 * d, y1 - tall - 3 * d, wide + 6 * d, tall + 6 * d, 6 * d); g.fill();
      s.piles.forEach((pile, r) => {
        const base = y1 - r * H * unit; g.fillStyle = r <= s.open ? '#ffffffb0' : '#ffffff40'; g.fillRect(x, base - H * unit + d, wide, H * unit - d);
        for (const b of pile) { g.fillStyle = LOOKS[b.look]; g.fillRect(x + (b.x - .8) / W * wide, y1 - b.y * unit - 2 * d, Math.max(wide * .12, 2 * d), 2 * d); }
      });
      g.fillStyle = INK; const mark = (y, r) => { g.beginPath(); g.moveTo(x - 4 * d, y1 - y * unit); g.lineTo(x - 4 * d - r, y1 - y * unit - r * .7); g.lineTo(x - 4 * d - r, y1 - y * unit + r * .7); g.fill(); };
      if (s.me) mark(s.me.y + .5, (small ? 6 : 9) * d);
      const f = s.tops[0]; g.fillStyle = f ? LOOKS[f.look] : '#fff'; g.fillRect(x + wide / 2, y1 - tall - 17 * d, 2 * d, 14 * d); g.fillRect(x + wide / 2, y1 - tall - 17 * d, 10 * d, 7 * d);
    }
  }
  PU.View = View; PU.LOOKS = LOOKS; PU.face = face;
}
