// Everything that gets drawn: paper fighters cut out of the players' sketches, and the places they fight in.
var PK = globalThis.PK || (globalThis.PK = {});
{
  const TAU = Math.PI * 2, W = PK.W, H = PK.H, R = PK.R, PAD = PK.PAD, INK = '#1d1b26';
  const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const dot = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  const line = (g, p) => {
    g.beginPath(); g.moveTo(p[0], p[1]); if (p.length < 4) g.lineTo(p[0] + .1, p[1]);
    for (let i = 2; i < p.length - 2; i += 2) g.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2);
    if (p.length >= 4) g.lineTo(p[p.length - 2], p[p.length - 1]); g.stroke();
  };
  // The lines that are still there. A line that lost beads is drawn through the ones left.
  const lines = (d, beads, on) => {
    if (!on) return d.s; const out = [];
    d.s.forEach((s, i) => {
      const mine = []; beads.forEach((b, j) => { if (b.s === i) mine.push(j); });
      if (mine.every(j => on[j])) return out.push(s); let run = null;
      for (const j of mine) if (on[j]) { if (!run) out.push({ c: s.c, p: run = [] }); run.push(beads[j].x, beads[j].y); } else run = null;
    });
    return out;
  };

  // Shapes with a closed outline get filled with the player's colour.
  const N = 120, M = 10, maskC = {};
  const inside = (list, tint) => {
    const c = maskC.c ||= sheet(N, N), g = maskC.g ||= c.getContext('2d', { willReadFrequently: true }), k = (N - 2 * M) / PAD;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, N, N); g.setTransform(k, 0, 0, k, M, M); g.lineCap = g.lineJoin = 'round'; g.lineWidth = 30; g.strokeStyle = '#000'; for (const s of list) line(g, s.p);
    const img = g.getImageData(0, 0, N, N), d = img.data, seen = new Uint8Array(N * N), stack = [0]; seen[0] = 1;
    while (stack.length) { const i = stack.pop(), x = i % N; for (const [j, ok] of [[i - 1, x > 0], [i + 1, x < N - 1], [i - N, i >= N], [i + N, i < N * (N - 1)]]) if (ok && !seen[j] && d[j * 4 + 3] < 110) { seen[j] = 1; stack.push(j); } }
    const rgb = [1, 3, 5].map(i => parseInt(tint.slice(i, i + 2), 16));
    for (let i = 0; i < N * N; i++) { const o = i * 4; d[o] = rgb[0]; d[o + 1] = rgb[1]; d[o + 2] = rgb[2]; d[o + 3] = seen[i] ? 0 : 255; }
    const out = sheet(N, N); out.getContext('2d').putImageData(img, 0, 0); return out;
  };
  // Paints a fighter without eyes, in pad units.
  PK.paint = (g, d, tint, { on = null, beads = null, cut = false } = {}) => {
    const list = lines(d, beads, on); g.lineCap = g.lineJoin = 'round';
    const fill = list.length ? inside(on ? d.s : list, tint) : null, k = (N - 2 * M) / PAD, body = c => g.drawImage(c, -M / k, -M / k, N / k, N / k);
    if (fill && on) { // every lost bead of ink takes a bite out of the paper next to it
      const f = fill.getContext('2d'); f.setTransform(k, 0, 0, k, M, M); f.globalCompositeOperation = 'destination-out'; let gone = 0, ink = 0; beads.forEach((b, j) => { if (b.c === 4) return; ink++; if (!on[j]) { gone++; dot(f, b.x, b.y, 44, '#000'); } }); if (gone > ink * .7) f.fillRect(0, 0, PAD, PAD);
    }
    if (cut) { g.strokeStyle = '#fff'; g.lineWidth = 30 + 22; for (const s of list) line(g, s.p); }
    if (fill) body(fill);
    for (const s of list) { g.strokeStyle = PK.INKS[s.c].hex; g.lineWidth = 30; line(g, s.p); }
    for (const s of list) { // a little mark of what each ink does
      g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,.55)';
      if (s.c === 2) { g.setLineDash([1, 15]); g.lineWidth = 9; line(g, s.p); g.setLineDash([]); } else if (s.c === 1) { g.setLineDash([3, 19]); g.lineWidth = 15; g.lineCap = 'butt'; g.strokeStyle = 'rgba(120,0,20,.38)'; line(g, s.p); g.setLineDash([]); g.lineCap = 'round'; }
    }
  };
  PK.eye = (g, x, y, r, lx, ly, shut) => {
    dot(g, x, y, r, INK); if (shut) { g.strokeStyle = '#fff'; g.lineWidth = r * .2; g.beginPath(); g.moveTo(x - r * .5, y); g.lineTo(x + r * .5, y); g.stroke(); return; }
    dot(g, x, y, r * .84, '#fff'); const d = Math.hypot(lx, ly) || 1, m = Math.min(1, d) * r * .4; dot(g, x + lx / d * m, y + ly / d * m, r * .43, INK);
  };
  // A still picture of a fighter, cropped to fit.
  PK.portrait = (d, tint, size) => {
    const c = sheet(size, size), g = c.getContext('2d'); let x0 = 600, x1 = 0, y0 = 600, y1 = 0;
    for (const b of PK.beads(d)) { x0 = Math.min(x0, b.x); x1 = Math.max(x1, b.x); y0 = Math.min(y0, b.y); y1 = Math.max(y1, b.y); }
    const s = Math.max(x1 - x0, y1 - y0, 160) + 70, k = size / s; g.setTransform(k, 0, 0, k, size / 2 - (x0 + x1) / 2 * k, size / 2 - (y0 + y1) / 2 * k);
    PK.paint(g, d, tint, { cut: true }); for (const i of [0, 2]) PK.eye(g, d.e[i], d.e[i + 1], PK.EYE, 1, .1); return c;
  };
  PK.rays = (g, x, y, r, n, color, turn = 0) => { g.fillStyle = color; for (let i = 0; i < n; i++) { const a = turn + i / n * TAU; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.lineTo(x + Math.cos(a + Math.PI / n) * r, y + Math.sin(a + Math.PI / n) * r); g.fill(); } };

  // ---- the scenery, painted once per fight ----
  const box = (g, s, c, shade) => { g.fillStyle = 'rgba(20,10,40,.22)'; g.beginPath(); g.roundRect(s.x + 10, s.y + 14, s.w, s.h, 6); g.fill(); g.fillStyle = c; g.beginPath(); g.roundRect(s.x, s.y, s.w, s.h, 6); g.fill(); if (shade) { g.fillStyle = shade; g.fillRect(s.x, s.y + s.h * .7, s.w, s.h * .3); } };
  const pencil = (g, x, y, a, len, c) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.fillRect(0, -26, len, 52); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, 8, len, 18); g.fillStyle = '#ffe2b8'; g.beginPath(); g.moveTo(len, -26); g.lineTo(len + 74, 0); g.lineTo(len, 26); g.fill(); g.fillStyle = INK; g.beginPath(); g.moveTo(len + 50, -8.5); g.lineTo(len + 74, 0); g.lineTo(len + 50, 8.5); g.fill(); g.restore(); };
  const X0 = -400, Y0 = -500, BW = 2400, BH = 1800, BK = .8;
  const scenery = n => {
    const a = PK.ARENAS[n], c = sheet(BW * BK, BH * BK), g = c.getContext('2d'); g.scale(BK, BK); g.translate(-X0, -Y0);
    g.fillStyle = a.sky; g.fillRect(X0, Y0, BW, BH); PK.rays(g, W / 2, 640, 2000, 18, a.far, .1);
    // a pot of pencils and a pile of paper on the back of the desk, in the colour of the place
    g.save(); g.globalAlpha = .9; g.fillStyle = a.far; for (const [x, w, h] of [[40, 250, 250], [1290, 210, 330], [900, 160, 160]]) { g.beginPath(); g.roundRect(x, 800 - h, w, h, 14); g.fill(); }
    g.restore(); g.save(); g.globalAlpha = .32; pencil(g, 1345, 560, -1.75, 250, '#fff'); pencil(g, 1400, 560, -1.5, 330, '#fff'); pencil(g, 1450, 560, -1.25, 220, '#fff'); pencil(g, 330, 770, -.07, 420, '#fff'); g.restore();
    g.fillStyle = '#ffe3ac'; g.fillRect(X0, PK.FLOOR, BW, 500); g.fillStyle = '#fff3d2'; g.fillRect(X0, PK.FLOOR, BW, 12); g.fillStyle = '#eec583'; g.fillRect(X0, PK.FLOOR + 74, BW, 500);
    g.strokeStyle = 'rgba(190,130,60,.28)'; g.lineWidth = 4; for (const [x, y, w] of [[60, 834, 420], [620, 846, 260], [980, 830, 500]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.stroke(); }
    for (const s of a.solid) {
      if (s.k === 'ruler') { box(g, s, '#ffd23f', '#e9b41f'); g.fillStyle = INK; for (let x = s.x + 14, i = 0; x < s.x + s.w - 8; x += 13, i++) g.fillRect(x, s.y, 2.5, i % 5 ? 7 : 14); }
      else if (s.k === 'book') { box(g, s, '#e8433f'); g.fillStyle = '#fff7e6'; g.fillRect(s.x + 16, s.y + 7, s.w - 16, s.h - 14); g.strokeStyle = '#dccfae'; g.lineWidth = 2; for (let y = s.y + 13; y < s.y + s.h - 8; y += 6) { g.beginPath(); g.moveTo(s.x + 20, y); g.lineTo(s.x + s.w, y); g.stroke(); } }
      else if (s.k === 'tin') { box(g, s, '#dfe6ee'); g.fillStyle = '#2f6fe4'; g.fillRect(s.x, s.y + 30, s.w, s.h - 60); dot(g, s.x + s.w / 2, s.y + s.h / 2, 38, '#fff'); g.fillStyle = INK; g.font = '26px "Gasoek One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PEAS', s.x + s.w / 2, s.y + s.h / 2 + 2); g.fillStyle = '#b9c4d0'; g.fillRect(s.x, s.y + 8, s.w, 5); g.fillRect(s.x, s.y + s.h - 14, s.w, 5); }
    }
    for (const x of [X0, W]) { g.fillStyle = '#2b2740'; g.fillRect(x, Y0, 400, BH); g.fillStyle = '#3a3555'; g.fillRect(x ? x : -14, Y0, 14, BH); if (x === X0) g.fillRect(-14, Y0, 14, BH); }
    return c;
  };

  PK.Stage = class {
    constructor(canvas) { this.el = canvas; this.g = canvas.getContext('2d', { alpha: false }); this.f = []; this.bits = []; this.pops = []; this.snaps = []; this.quality = 1; this.slow = 0; this.shake = 0; this.queue = []; this.camX = W / 2; }
    // fighters: [{ id, name, tint, design }] in fighting order
    load(fighters, arena, me) {
      this.arena = arena; this.bg = scenery(arena); this.me = me; this.snaps = []; this.queue = []; this.bits = []; this.pops = []; this.offset = null; this.live = null; this.balls = []; this.wall = -80; this.k = PK.scaleFor(fighters.length);
      this.f = fighters.map((q, i) => { const beads = PK.beads(q.design); return { ...q, i, beads, mid: PK.middle(beads), on: beads.map(() => true), art: sheet(360, 360), dirty: true, x: 0, y: -400, a: 0, flip: 1, vx: 0, vy: 0, sq: 0, blink: 1000 * i, look: [1, 0], out: false, seen: false, cd: 0, ouch: 0 }; });
      this.camX = W / 2;
    }
    paint(f, now) {
      f.dirty = false; f.painted = now; const g = f.art.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 360, 360); g.setTransform(.5, 0, 0, .5, 30, 30); PK.paint(g, f.design, f.tint, { on: f.on, beads: f.beads, cut: true });
    }
    // A snapshot from the room's host. `direct` = this browser runs the fight, so positions come from `live`.
    feed(m, direct) {
      const now = performance.now(), s = m.s;
      if (s.m) s.m.forEach((t, i) => { const f = this.f[i]; if (f && !m.e && t) { const on = PK.unpack(t, f.beads.length); if (on.some((v, j) => v !== f.on[j])) { f.on = on; f.dirty = true; } } });
      if (direct) { for (const e of m.e || []) this.event(e); return; }
      const est = s.T - now; this.offset = this.offset == null || est > this.offset || est < this.offset - 700 ? est : this.offset + (est - this.offset) * .02;
      if (!this.snaps.length || s.T > this.snaps.at(-1).T) this.snaps.push(s); if (this.snaps.length > 30) this.snaps.shift();
      if (m.e) this.queue.push([s.T, m.e]);
    }
    world(f, j) { const b = f.beads[j], c = Math.cos(f.a), s = Math.sin(f.a), x = (b.x - f.mid[0]) * this.k * f.flip, y = (b.y - f.mid[1]) * this.k; return [f.x + x * c - y * s, f.y + x * s + y * c]; }
    event(e) {
      const f = this.f[e[1]], S = PK.sound;
      switch (e[0]) {
        case 'd': case 'g': { if (!f) return; const on = e[0] === 'g'; if (f.on[e[2]] === on) return; f.on[e[2]] = on; f.dirty = true; const b = f.beads[e[2]], [x, y] = this.world(f, e[2]);
          if (!on) { if (b.c === 4) { this.bits.push({ x, y, vx: Math.random() * 500 - 250, vy: -650, r: PK.EYE * this.k, eye: 1, t: 2.2 }); this.pops.push({ x, y, s: 6, t: 0, text: 'pop!' }); S?.play('eye'); } else this.scrap(x, y, PK.INKS[b.c].hex); }
          else this.pops.push({ x, y, s: 1.6, t: 0, c: '#5be08a' }); break; }
        case 'h': this.pops.push({ x: e[1], y: e[2], s: e[3], t: 0, c: e[4] ? '#ffe14d' : '#fff' }); this.shake = Math.max(this.shake, e[3]); S?.play(e[4] ? 'hit' : 'thud', e[3]); break;
        case 'l': if (f) f.sq = Math.min(.3, e[2] / 3500); if (e[3]) S?.play('boing'); else if (e[2] > 500) S?.play('land'); break;
        case 'j': if (f) { f.sq = -.24; if (f.id === this.me) S?.play('leap'); } break;
        case 'o': if (f) f.ouch = performance.now() + 260; break;
        case 'w': this.scrap(e[1], e[2], '#ff9fb8'); break;
        case 'k': if (f && !f.out) { f.out = true; f.on.forEach((v, j) => { if (v && f.beads[j].c < 4) { const [x, y] = this.world(f, j); this.scrap(x, y, j % 2 ? f.tint : PK.INKS[f.beads[j].c].hex, 2); } }); this.pops.push({ x: f.x, y: f.y, s: 13, t: 0, c: '#fff', text: 'out!' }); this.shake = 14; S?.play('out'); this.onout?.(f, this.f[e[2]]); } break;
      }
    }
    scrap(x, y, c, k = 1) { if (this.bits.length < 260) this.bits.push({ x, y, vx: (Math.random() - .5) * 620 * k, vy: -Math.random() * 520 * k, r: 4 + Math.random() * 6, c, a: Math.random() * 6, w: Math.random() * 14 - 7, t: 1 + Math.random() }); }

    place(now) { // where everyone is at this moment
      if (this.live) { const s = this.live(); if (s) this.set(s, s, 0); return; }
      if (this.offset == null || !this.snaps.length) return; const T = now + this.offset - (this.delay || 125); let i = this.snaps.length - 1;
      while (i > 0 && this.snaps[i].T > T) i--; const a = this.snaps[i], b = this.snaps[i + 1] || a, k = b === a ? 0 : Math.max(0, Math.min(1, (T - a.T) / (b.T - a.T))); this.set(a, b, k);
      while (this.queue.length && this.queue[0][0] <= T + 25) for (const e of this.queue.shift()[1]) this.event(e);
    }
    set(a, b, k) {
      const to = new Map(b.f.map(q => [q[0], q]));
      for (const q of a.f) {
        const f = this.f[q[0]], r = to.get(q[0]) || q; if (!f) continue; const x = q[1] + (r[1] - q[1]) * k, y = q[2] + (r[2] - q[2]) * k; let d = r[3] - q[3];
        if (r[4] !== q[4]) { d = 0; } else if (d > 314) d -= 628; else if (d < -314) d += 628;
        f.vx = x - f.x; f.vy = y - f.y; f.x = x; f.y = y; f.a = (q[3] + d * k) / 100; f.flip = q[4]; f.seen = true; f.cd = q[5];
      }
      this.balls = (a.b || []).map(q => { const r = (b.b || []).find(r => r[0] === q[0]) || q; return [q[1] + (r[1] - q[1]) * k, q[2] + (r[2] - q[2]) * k, q[0]]; });
      this.wall = (a.w ?? -80) + ((b.w ?? -80) - (a.w ?? -80)) * k;
    }

    size() {
      const r = this.el.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 2) * this.quality, w = Math.min(1920, Math.round(r.width * k)), cw = Math.max(2, w), ch = Math.max(2, Math.round(w * r.height / Math.max(1, r.width)));
      if (this.el.width !== cw || this.el.height !== ch) { this.el.width = cw; this.el.height = ch; } this.css = r;
    }
    toWorld(px, py) { const r = this.css; return [this.left + (px - r.left) / r.width * this.el.width / this.z, this.top + (py - r.top) / r.height * this.el.height / this.z]; }

    draw(now, aim) {
      const dt = Math.min(.05, (now - (this.was || now)) / 1000); this.was = now; const g = this.g; if (!this.bg) return;
      if (dt > .024) this.slow++; else if (this.slow > 0) this.slow -= .5; if (this.slow > 50 && this.quality > .55) { this.quality -= .2; this.slow = 0; } // weak machine: draw fewer pixels
      if (!this.css || now - (this.sized || 0) > 400) { this.size(); this.sized = now; }
      this.place(now); const cw = this.el.width, ch = this.el.height, mine = this.f.find(f => f.id === this.me);
      // Big screens show the whole arena. Phones, held either way, move in closer and follow your fighter.
      const z = this.z = Math.max(Math.min(cw / W, ch / H), Math.min(ch / (this.css.height < 480 ? 640 : H), cw / 720)), vw = cw / z, vh = ch / z;
      const alive = this.f.filter(f => !f.out && f.seen), want = vw >= W ? W / 2 : Math.max(vw / 2, Math.min(W - vw / 2, mine && !mine.out ? mine.x : alive.length ? alive.reduce((n, f) => n + f.x, 0) / alive.length : W / 2));
      this.camX += (want - this.camX) * Math.min(1, dt * 6); if (vw >= W) this.camX = W / 2; const wantY = Math.max(0, Math.min(H - vh, (mine && !mine.out ? mine.y : 600) - vh * .55)); this.camY = (this.camY ?? wantY) + (wantY - (this.camY ?? wantY)) * Math.min(1, dt * 6); this.shake *= .86; const sh = PK.calm ? 0 : this.shake;
      this.left = this.camX - vw / 2; this.top = vh > H ? Math.max(-480, H - vh + Math.min(110, (vh - H) * .5)) : this.camY;
      g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#2b2740'; g.fillRect(0, 0, cw, ch);
      g.setTransform(z, 0, 0, z, (-this.left + (Math.random() - .5) * sh) * z, (-this.top + (Math.random() - .5) * sh) * z);
      g.drawImage(this.bg, X0, Y0, BW, BH);
      for (const s of PK.ARENAS[this.arena].solid) if (s.k === 'jelly') { const q = Math.sin(now / 260) * 4; g.fillStyle = 'rgba(255,60,130,.86)'; g.beginPath(); g.roundRect(s.x - q / 2, s.y + q * .4, s.w + q, s.h - q * .4, 18); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.roundRect(s.x + 16, s.y + 7 + q * .4, s.w * .4, 6, 3); g.fill(); }

      for (const f of this.f) { if (f.out || !f.seen) continue; if (f.dirty && (!f.painted || now - f.painted > 60)) this.paint(f, now); this.fighter(g, f, now, alive); }
      for (const [x, y, id] of this.balls) { g.save(); g.translate(x, y); g.rotate(now / 200 + id); g.fillStyle = '#fff'; g.strokeStyle = '#b9b4c9'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 9; i++) { const r = i % 2 ? 25 : 32, a = i / 9 * TAU; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-14, -8); g.lineTo(4, 2); g.lineTo(-4, 14); g.moveTo(4, 2); g.lineTo(16, -10); g.stroke(); g.restore(); }
      if (this.wall > -80) for (const s of [1, -1]) { g.save(); g.translate(s > 0 ? this.wall : W - this.wall, 0); g.scale(s, 1); g.fillStyle = '#ff86a6'; g.beginPath(); g.roundRect(-900, 120, 900, PK.FLOOR - 120, [0, 46, 14, 0]); g.fill(); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(-34, 170, 10, PK.FLOOR - 230); g.fillStyle = '#2f6fe4'; g.fillRect(-900, 120, 780, PK.FLOOR - 120); g.fillStyle = '#fff'; g.fillRect(-150, 120, 14, PK.FLOOR - 120); g.restore(); }
      this.effects(g, dt, now);
      for (const f of alive) if (!f.out) this.label(g, f);
      if (aim && mine) this.aimLine(g, mine, aim);
      if (vw < W) this.pointers(g, alive, vw, now);
    }
    fighter(g, f, now, alive) {
      f.sq *= .86; const k = this.k, breathe = Math.sin(now / 210 + f.i * 2) * .022, sq = f.sq + breathe, foe = alive.filter(q => q !== f).sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))[0];
      g.save(); g.translate(f.x, f.y); g.scale(1 + sq, 1 - sq); g.rotate(f.a); g.scale(f.flip * k, k); g.translate(-f.mid[0], -f.mid[1]);
      g.globalAlpha = .2; g.drawImage(SH(f), -60 + 16 * f.flip, -60 + 26, 720, 720); g.globalAlpha = 1; g.drawImage(f.art, -60, -60, 720, 720);
      if (foe) { const dx = foe.x - f.x, dy = foe.y - f.y, d = Math.hypot(dx, dy) || 1, c = Math.cos(-f.a), s = Math.sin(-f.a), lx = (dx * c - dy * s) / d * f.flip, ly = (dx * s + dy * c) / d; f.look[0] += (lx - f.look[0]) * .14; f.look[1] += (ly - f.look[1]) * .14; }
      const ouch = f.ouch > now, shut = ouch || (now + f.blink) % 3700 < 110;
      f.beads.forEach((b, j) => { if (b.c === 4 && f.on[j]) PK.eye(g, b.x, b.y, PK.EYE * (ouch ? 1.2 : 1), f.look[0], f.look[1], shut); }); g.restore();
    }
    label(g, f) {
      const me = f.id === this.me, y = f.y - 250 * this.k - 22; g.font = `${me ? 25 : 21}px Gabarito, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 6; g.strokeStyle = INK; const t = me ? 'You' : f.name; g.strokeText(t, f.x, y); g.fillStyle = me ? '#ffe14d' : '#fff'; g.fillText(t, f.x, y);
      if (me) { g.fillStyle = '#ffe14d'; g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.moveTo(f.x - 11, y + 17); g.lineTo(f.x + 11, y + 17); g.lineTo(f.x, y + 30); g.closePath(); g.stroke(); g.fill(); if (f.cd > 60) { g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.moveTo(f.x - 30, y - 20); g.lineTo(f.x - 30 + 60 * (1 - f.cd / 850), y - 20); g.stroke(); } }
    }
    aimLine(g, f, [x, y]) {
      if (f.out) { g.setLineDash([14, 14]); g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, 40); g.lineTo(x, 760); g.stroke(); g.setLineDash([]); return; }
      const ink = f.on.filter((v, j) => v && f.beads[j].c < 4).length, blue = ink ? f.on.filter((v, j) => v && f.beads[j].c === 2).length / ink : 0, [vx, vy] = PK.aim(x - f.x, y - f.y, PK.maxLeap(blue));
      for (let i = 1; i < 15; i++) { const t = i * .05, px = f.x + vx * t, py = f.y + vy * t + PK.G * t * t / 2; if (py > PK.FLOOR || px < 0 || px > W) break; dot(g, px, py, 10 - i * .35, INK); dot(g, px, py, 7 - i * .35, '#ffe14d'); }
    }
    pointers(g, alive, vw, now) { // arrows at the edge for fighters you can't see
      for (const f of alive) { if (f.id === this.me) continue; const l = f.x < this.left - 20, r = f.x > this.left + vw + 20; if (!l && !r) continue; const x = l ? this.left + 34 : this.left + vw - 34, y = Math.max(this.top + 90, Math.min(760, f.y)), s = l ? -1 : 1; g.fillStyle = f.tint; g.strokeStyle = INK; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x + 18 * s, y); g.lineTo(x - 12 * s, y - 20); g.lineTo(x - 12 * s, y + 20); g.closePath(); g.stroke(); g.fill(); }
    }
    effects(g, dt, now) {
      this.bits = this.bits.filter(b => (b.t -= dt) > 0);
      for (const b of this.bits) {
        b.vy += 1500 * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.y > PK.FLOOR - b.r) { b.y = PK.FLOOR - b.r; b.vy *= -.55; b.vx *= .8; } g.globalAlpha = Math.min(1, b.t * 3);
        if (b.eye) PK.eye(g, b.x, b.y, b.r, Math.sin(now / 60), Math.cos(now / 60)); else { b.a += b.w * dt; g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.fillStyle = b.c; g.fillRect(-b.r, -b.r * .6, b.r * 2, b.r * 1.2); g.restore(); }
      }
      g.globalAlpha = 1; this.pops = this.pops.filter(p => (p.t += dt) < (p.text ? .7 : .2));
      for (const p of this.pops) {
        const k = Math.min(1, p.t / .07), r = (14 + p.s * 8) * k, seed = p.x * 7 % 6;
        if (!p.text || p.t < .25) { g.fillStyle = p.c || '#fff'; g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); for (let i = 0; i < 16; i++) { const a = seed + i / 16 * TAU, q = i % 2 ? r * .55 : r; g.lineTo(p.x + Math.cos(a) * q, p.y + Math.sin(a) * q); } g.closePath(); g.fill(); if (r > 14) g.stroke(); }
        if (p.text) { g.font = `${26 + p.s * 3}px "Gasoek One", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 9; g.strokeStyle = INK; const y = p.y - 40 - p.t * 60; g.strokeText(p.text, p.x, y); g.fillStyle = '#fff'; g.fillText(p.text, p.x, y); }
      }
    }
  };
  // A flat dark copy of the fighter, for its shadow.
  const SH = f => { if (!f.sh || f.shAt !== f.painted) { f.shAt = f.painted; f.sh ||= sheet(180, 180); const g = f.sh.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, 180, 180); g.drawImage(f.art, 0, 0, 180, 180); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#1a0f33'; g.fillRect(0, 0, 180, 180); } return f.sh; };

  // The souvenir: a fight poster with everyone on it. list = best first: { name, by, tint, design, score }
  PK.poster = list => {
    const c = sheet(1080, 1350), g = c.getContext('2d'); g.fillStyle = '#19b5ad'; g.fillRect(0, 0, 1080, 1350); PK.rays(g, 540, 640, 1400, 20, '#ffd23f'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK;
    g.fillRect(0, 0, 1080, 170); g.fillStyle = '#fff'; g.font = '92px "Gasoek One", sans-serif'; g.fillText('Paper Knuckles', 540, 92, 1000);
    const w = list[0]; g.drawImage(PK.portrait(w.design, w.tint, 620), 230, 215); g.save(); g.translate(540, 905); g.rotate(-.03); g.fillStyle = '#ee2a35'; g.fillRect(-470, -72, 940, 144); g.fillStyle = '#fff'; g.font = '76px "Gasoek One", sans-serif'; g.fillText(w.fighter, 0, -8, 880); g.font = '700 32px Gabarito, sans-serif'; g.fillText(`Champion, drawn by ${w.by}`, 0, 48, 880); g.restore();
    g.fillStyle = INK; g.fillRect(0, 1035, 1080, 315); const rest = list.slice(1), n = rest.length, s = Math.min(210, 1000 / Math.max(1, n)); rest.forEach((q, i) => { const x = 540 + (i - (n - 1) / 2) * s; g.drawImage(PK.portrait(q.design, q.tint, 300), x - s * .45, 1055, s * .9, s * .9); g.fillStyle = '#fff'; g.font = '700 24px Gabarito, sans-serif'; g.fillText(q.by, x, 1295, s * .92); }); return c;
  };
}
