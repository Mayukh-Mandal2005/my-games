// Everything that moves: people under umbrellas, their past selves, shots, rain, ripples and the clock.
var MA = globalThis.MA || (globalThis.MA = {});
{
  const { PI, max, min, hypot, sin, cos, random, floor, round, ceil, abs } = Math, { RED, AMBER, MINT } = MA.INKS, INK = '#0b1419', Q = MA.Q;
  MA.View = class {
    constructor(cv) {
      this.cv = cv; this.c = cv.getContext('2d'); this.sharp = 2; this.slow = 0; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.bits = []; this.rings = []; this.words = []; this.fallen = []; this.echo = []; this.walk = new Map(); this.rain = Array.from({ length: 110 }, () => [random(), random(), .6 + random() * .8]);
      this.key = ''; this.shake = 0; this.time = 0; this.camera = null; this.resize();
    }
    resize() { this.W = innerWidth; this.H = innerHeight; this.d = min(this.sharp, window.devicePixelRatio || 1); this.cv.width = round(this.W * this.d); this.cv.height = round(this.H * this.d); this.key = ''; }
    // Too slow for this device? Draw fewer pixels.
    pace(ms) { this.slow = ms > 24 ? this.slow + 1 : max(0, this.slow - .5); if (this.slow > 45 && this.sharp > .8) { this.sharp = this.sharp > 1.5 ? 1.4 : this.sharp > 1 ? 1 : .75; this.slow = 0; this.resize(); } }

    // ---- where things go on the screen ----
    layout(w, o, dt) {
      const r = o.hole, wide = 2 * MA.HALF_W * w.f + 50, high = 2 * MA.HALF_H * w.f * Q + MA.WALL + 26, fit = min(r.w / wide, r.h / high), tall = r.h / high, follow = o.follow && (fit < .52 || tall > fit * 1.5);
      let s = !follow ? fit : fit < .52 ? MA.clamp(tall, .58, .74) : min(tall, fit * 1.6); // a tall tablet: closer, instead of a thin strip in the dark
      s = max(s, .1); const midY = (MA.HALF_H * w.f * Q * 0 - MA.WALL / 2 + 6) * s;
      let ox = r.x + r.w / 2, oy = r.y + r.h / 2 - midY;
      if (follow) { // a small screen: stay close, and move the picture along with you
        const me = w.people.find(p => p.id === o.me), [x, y] = me ? this.where(me, o) : [0, 0], half = (MA.HALF_W * w.f + 24) * s, top = (MA.HALF_H * w.f * Q + MA.WALL) * s, bottom = (MA.HALF_H * w.f * Q + 24) * s;
        ox = 2 * half < r.w ? ox : MA.clamp(ox - x * s, r.x + r.w - half, r.x + half); oy = top + bottom < r.h ? r.y + r.h / 2 + (top - bottom) / 2 : MA.clamp(r.y + r.h / 2 - y * Q * s, r.y + r.h - bottom, r.y + top);
        const f = this.camera && this.camera.round === w.round && this.camera.s === s ? 1 - Math.exp(-7 * dt) : 1; ox = f === 1 ? ox : this.camera.ox + (ox - this.camera.ox) * f; oy = f === 1 ? oy : this.camera.oy + (oy - this.camera.oy) * f; this.camera = { ox, oy, s, round: w.round };
      } else this.camera = null;
      this.s = s; this.ox = ox; this.oy = oy;
      const key = [w.map, w.f, s.toFixed(4), this.d, MA.fontReady, follow ? 'follow' : `${ox | 0},${oy | 0}`, this.W, this.H].join();
      if (key !== this.key) {
        this.key = key; const k = this.k = s * this.d; // k: how many real pixels one step of the world takes
        const a = follow ? { x: -(MA.HALF_W * w.f + 420) * k, y: -(MA.HALF_H * w.f * Q + MA.WALL + 420) * k, w: 2 * (MA.HALF_W * w.f + 420) * k, h: (2 * MA.HALF_H * w.f * Q + MA.WALL + 840) * k } : { x: -ox * this.d, y: -oy * this.d, w: this.W * this.d, h: this.H * this.d };
        this.area = a; this.street = MA.street(w, k, a); this.things = w.boxes.map(b => MA.thing(b, k)); this.sprites = {};
      }
    }
    spot(px, py) { return [(px - this.ox) / this.s, (py - this.oy) / this.s / Q]; }
    where(p, o) { const e = o.err?.get(p.id) || [0, 0], f = o.part; return [(p.px ?? p.x) + (p.x - (p.px ?? p.x)) * f + e[0], (p.py ?? p.y) + (p.y - (p.py ?? p.y)) * f + e[1]]; }
    sprite(k, ghost) { return this.sprites[k + ',' + ghost] ||= (() => { const c = MA.canvas(84 * this.k, 84 * this.k), g = c.getContext('2d'); g.scale(this.k, this.k); g.translate(42, 50); MA.umbrella(g, k, ghost); return c; })(); }

    // ---- things that happen ----
    burst(x, y, n, colors, speed, size, z = 20) { if (this.calm) n = ceil(n / 3); for (let i = 0; i < n; i++) { const a = random() * 2 * PI, v = speed * (.3 + random()); this.bits.push({ x, y, z, vx: cos(a) * v, vy: sin(a) * v, vz: 60 + random() * 150, l: 1, c: colors[floor(random() * colors.length)], r: size * (.5 + random() * .7) }); } if (this.bits.length > 320) this.bits.splice(0, this.bits.length - 320); }
    word(x, y, text, color = '#fff', size = 22, late = 0) { this.words.push({ x, y, text, color, size, l: 1 + late }); }
    down(x, y, k, ghost) { const u = MA.UMBRELLAS[k]; this.fallen.push({ x, y, k, ghost, a: random() * 6, l: 0, d: random() < .5 ? -1 : 1 }); this.burst(x, y, ghost ? 10 : 20, [u.main, u.dark, '#bfe6f2'], 150, 4); this.rings.push({ x, y, l: 1, c: u.main }); if (!ghost && !this.calm) this.shake = 7; }
    clean() { this.fallen = []; this.echo = []; this.words = []; }

    // o: { part, err, me, hole, follow, names, gains, rounds, final, sound }
    draw(w, o, dt) {
      const c = this.c; this.layout(w, o, dt); this.time += dt; const T = this.time, k = this.k, back = w.ph === 'back';
      this.shake *= Math.exp(-9 * dt); const sx = this.shake > .3 ? (random() - .5) * this.shake * this.d : 0, X = this.ox * this.d + sx, Y = this.oy * this.d;
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.fillStyle = '#060d11'; if (this.camera) c.fillRect(0, 0, this.cv.width, this.cv.height); c.drawImage(this.street.c, round(X + this.area.x), round(Y + this.area.y));
      c.setTransform(k, 0, 0, k, X, Y); const HW = MA.HALF_W * w.f, HH = MA.HALF_H * w.f, y0 = -HH * Q;

      // the signs shimmering in the wet road, one thin slice at a time
      { const { shine, deep } = this.street, n = this.calm || this.sharp < 1.2 ? 1 : 34, sh = shine.height / n, dh = deep / n; c.globalCompositeOperation = 'lighter'; c.globalAlpha = .62; for (let i = 0; i < n; i++) { const off = n > 1 ? sin(i * .9 + T * 2.6) * (1 + i * .16) : 0; c.drawImage(shine, 0, i * sh, shine.width, sh, -HW + off, y0 + i * dh, 2 * HW, dh); } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
      this.clock(c, w, y0, o);

      // ripples where the rain lands
      if (!this.calm && this.rings.length < 60) for (let i = 0; i < 2; i++) if (random() < .8) this.rings.push({ x: (random() * 2 - 1) * HW, y: (random() * 2 - 1) * HH, l: .6, c: '#a9d3e0', s: 1 });
      this.rings = this.rings.filter(r => { r.l -= dt * (r.s ? 1.5 : 1.7); if (r.l <= 0) return false; c.globalAlpha = r.l * (r.s ? .5 : .9); c.strokeStyle = r.c; c.lineWidth = r.s ? 1.1 : 4 * r.l; const q = r.s ? 11 * (.6 - r.l) + 1 : 70 * (1 - r.l) + 12; c.beginPath(); c.ellipse(r.x, r.y * Q, q, q * Q * .8, 0, 0, 7); c.stroke(); return true; }); c.globalAlpha = 1;

      // who is where
      const list = [], put = (id, r, umb, x, y, a, more) => { const key = id + ':' + r, m = this.walk.get(key) || { x, y, s: 0, p: random() * 6 }; const v = min(9, hypot(x - m.x, y - m.y) / max(dt * 60, .2)); m.s += (v - m.s) * .3; m.p += m.s * dt * 3.4; m.vx = (m.vx || 0) * .7 + (x - m.x) / max(dt * 60, .2) * .3; m.x = x; m.y = y; this.walk.set(key, m); list.push({ id, r, k: umb, x, y, a, m, ...more }); };
      const end = w.past.reduce((m, g) => max(m, g.tape.len), 0), left = back ? MA.clamp((w.end - w.t - (o.part || 0)) / (w.solo ? 70 : MA.BACK), 0, 1) : 0, age = back ? end * (left < .5 ? 2 * left * left : 1 - 2 * (1 - left) ** 2) : max(0, w.age + (w.ph === 'play' ? (o.part || 0) - 1 : 0));
      for (const g of w.past) {
        const t = g.tape; if (!back && t.r === w.round && w.ph !== 'over') continue; if (g.out && (!back || age >= g.out) || age > t.len + 25) continue;
        const q = MA.at(t, age); put(t.id, t.r, t.k, q.x, q.y, q.a, { ghost: t.r, dash: MA.dashing(t, age), fade: age > t.len ? 1 - (age - t.len) / 25 : 1 });
      }
      if (!back) for (const p of w.people) { const [x, y] = this.where(p, o); put(p.id, w.round, p.k, x, y, p.a, { live: 1, out: p.out, dash: p.dashT > 0, ammo: p.ammo, wait: p.dashWait }); }
      if (this.walk.size > 120) this.walk.clear();

      for (const l of w.solo ? w.lamps : []) if (l.on && !back) { c.globalCompositeOperation = 'lighter'; MA.glow(c, l.x, l.y * Q, 74, 48, AMBER, .5 + .06 * sin(T * 5 + l.x)); c.globalCompositeOperation = 'source-over'; }
      // broken umbrellas on the ground
      for (const f of this.fallen) { f.l = back ? f.l - dt * 2.2 : f.l + dt; const h = f.l < .8 ? sin(max(0, f.l) / .8 * PI) * 90 : 0; if (h) continue; c.save(); c.translate(f.x + 14 * f.d, f.y * Q); c.rotate(PI * .86 * f.d); c.scale(.8, .55); c.globalAlpha = f.ghost ? .28 : .5; c.drawImage(this.sprite(f.k, f.ghost || 0), -42, -50, 84, 84); c.restore(); } this.fallen = this.fallen.filter(f => f.l > 0);
      // reflections and shadows under everyone
      for (const p of list) { c.globalAlpha = (p.ghost || p.out ? .14 : .3) * (p.fade ?? 1); c.save(); c.translate(p.x, p.y * Q + 4); c.scale(1, -.75); c.drawImage(this.sprite(p.k, p.ghost || 0), -42, -98, 84, 84); c.restore(); c.globalAlpha = p.ghost || p.out ? .25 : .5; c.fillStyle = '#02080c'; c.beginPath(); c.ellipse(p.x, p.y * Q + 1, 15, 7, 0, 0, 7); c.fill(); } c.globalAlpha = 1;
      const me = list.find(p => p.live && p.id === o.me);
      if (me && !me.out) { c.strokeStyle = '#fff'; c.lineWidth = 2.6; c.globalAlpha = .9; c.beginPath(); c.ellipse(me.x, me.y * Q + 1, 25, 25 * Q, 0, 0, 7); c.stroke(); c.globalAlpha = .8; if (o.aim && !back) { c.lineWidth = 2; c.setLineDash([5, 8]); c.beginPath(); c.moveTo(me.x + cos(me.a) * 32, (me.y + sin(me.a) * 32) * Q); c.lineTo(me.x + cos(me.a) * 105, (me.y + sin(me.a) * 105) * Q); c.stroke(); c.setLineDash([]); } c.globalAlpha = 1; }

      // people, stalls and lamps, from back to front
      const all = [...list.map(p => [p.y, () => this.person(c, p, w, T)]), ...this.things.map(t => [t.foot, () => c.drawImage(t.c, t.x, t.y, t.c.width / k, t.c.height / k)]), ...(w.solo && !back ? w.lamps.filter(l => l.on).map(l => [l.y, () => this.lamp(c, l, T)]) : [])].sort((a, b) => a[0] - b[0]);
      for (const [, paint] of all) paint();

      this.shots(c, w, o);
      for (const f of this.fallen) if (f.l < .8) { const h = sin(max(0, f.l) / .8 * PI) * 90; c.save(); c.translate(f.x + f.l * 17 * f.d, f.y * Q - 26 - h); c.rotate(f.l * 7 * f.d); c.drawImage(this.sprite(f.k, f.ghost || 0), -42, -50, 84, 84); c.restore(); }
      this.bits = this.bits.filter(b => { b.l -= dt * 1.7; if (b.l <= 0) return false; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vz -= 480 * dt; if (b.z < 0) { b.z = 0; b.vx *= .6; b.vy *= .6; } c.globalAlpha = min(1, b.l * 1.6); c.fillStyle = b.c; c.fillRect(b.x - b.r / 2, b.y * Q - b.z - b.r / 2, b.r, b.r); return true; }); c.globalAlpha = 1;

      // names above the living, and points at the end of the round
      c.textAlign = 'center'; c.textBaseline = 'middle'; const px = size => max(size, size * .62 / this.s);
      const label = (text, x, y, size, color) => { c.font = `700 ${size}px ${MA.SIGN}`; c.lineWidth = size * .28; c.lineJoin = 'round'; c.strokeStyle = INK; c.strokeText(text, x, y); c.fillStyle = color; c.fillText(text, x, y); };
      if (o.names) for (const p of list) if (p.live && !p.out && o.names[p.id] && p.id !== o.me) label(o.names[p.id], p.x, p.y * Q - 78, px(16), '#fff');
      if (w.ph === 'ready' && me && !w.solo && w.round > 1 || w.ph === 'ready' && me) label('You', me.x, me.y * Q - 80 - abs(sin(T * 5)) * 7, px(24), '#fff');
      if (w.ph === 'done' && !w.solo && o.names) { const since = 130 - (w.end - w.t); let i = 0; for (const p of list) if (!p.out && since > 14 + i++ * 4) label('+1', p.x, p.y * Q - 84 - min(12, since * .2), px(26), p.id === o.me ? AMBER : '#fff'); }
      this.words = this.words.filter(q => { q.l -= dt * .8; if (q.l <= 0) return false; if (q.l > 1) return true; c.globalAlpha = min(1, q.l * 3); label(q.text, q.x, q.y * Q - 66 - (1 - q.l) * 34, px(q.size), q.color); return true; }); c.globalAlpha = 1;

      // The past self who shot you last time wears a red mark, and the you they shot asks for help.
      if (o.marks) for (const [tapes, color, text] of [[o.marks.stop, RED, 'Shot you'], [o.marks.save, AMBER, 'Save me']]) for (const t of new Set(tapes)) {
        const p = list.find(p => p.id === t.id && p.r === t.r); if (!p) continue; const y = p.y * Q, hot = color === RED;
        c.strokeStyle = color; c.lineWidth = hot ? 4 : 2.6; c.beginPath(); c.ellipse(p.x, y + 1, 28 + 2 * sin(T * 8), (28 + 2 * sin(T * 8)) * Q, 0, 0, 7); c.stroke();
        if (hot) { const top = y - 88 - abs(sin(T * 6)) * 6; c.fillStyle = color; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(p.x, top + 13); c.lineTo(p.x - 11, top - 3); c.lineTo(p.x + 11, top - 3); c.closePath(); c.stroke(); c.fill(); label(text, p.x, top - 6 - px(18) * .55, px(18), '#ff8d94'); }
        else label(text, p.x, y - 78, px(16), color);
      }
      // Whoever is out of sight on a small screen gets an arrow at the edge.
      if (this.camera && (w.ph === 'play' || w.ph === 'ready')) {
        const r = o.hole, red = new Set((o.marks?.stop || []).map(t => t.id + ':' + t.r)), pad = 15, x0 = (r.x + pad - this.ox) / this.s, x1 = (r.x + r.w - pad - this.ox) / this.s, y1 = (r.y + r.h - pad - this.oy) / this.s, y2 = (r.y + pad - this.oy) / this.s;
        for (const p of list) {
          const y = p.y * Q - 24; if (p.id === o.me || p.out || p.x > x0 - 20 && p.x < x1 + 20 && y > y2 - 20 && y < y1 + 20) continue; const hot = red.has(p.id + ':' + p.r), x = MA.clamp(p.x, x0, x1), yy = MA.clamp(y, y2, y1), q = (hot ? 12 : p.ghost ? 7 : 10) / this.s;
          c.save(); c.translate(x, yy); c.rotate(Math.atan2(y - yy, p.x - x)); c.globalAlpha = p.ghost && !hot ? .6 : 1; c.fillStyle = hot ? RED : MA.UMBRELLAS[p.k].main; c.strokeStyle = hot ? '#fff' : INK; c.lineWidth = (hot ? 5 : 2.5) / this.s; c.lineJoin = 'round'; c.beginPath(); c.moveTo(q, 0); c.lineTo(-q * .7, -q); c.lineTo(-q * .7, q); c.closePath(); c.stroke(); c.fill(); c.restore();
        } c.globalAlpha = 1;
      }

      // rain, falling upwards while time runs backwards
      c.setTransform(1, 0, 0, 1, 0, 0); if (!this.calm) {
        const cw = this.cv.width, ch = this.cv.height, n = this.sharp < 1.2 ? 60 : 110; c.strokeStyle = '#bfe3ee'; c.globalAlpha = .2; c.lineWidth = 1.3 * this.d; c.beginPath();
        for (let i = 0; i < n; i++) { const r = this.rain[i], len = 46 * r[2] * this.d; r[1] += dt * 1.9 * r[2] * (back ? -1.6 : 1); if (r[1] > 1.1) { r[1] = -.1; r[0] = random() * 1.1; } if (r[1] < -.1) { r[1] = 1.1; r[0] = random() * 1.1; } const x = r[0] * cw - r[1] * ch * .12, y = r[1] * ch; c.moveTo(x, y); c.lineTo(x - len * .12, y + len); } c.stroke(); c.globalAlpha = 1;
      }
      if (back) { // like an old tape being wound back
        c.fillStyle = 'rgba(120,190,215,.1)'; c.fillRect(0, 0, this.cv.width, this.cv.height); c.fillStyle = '#e8f7fa';
        if (!this.calm) for (let i = 0; i < 3; i++) { const y = ((i * .37 + 1 - (T * .9 % 1)) % 1) * this.cv.height; c.globalAlpha = .12; c.fillRect(0, y, this.cv.width, 26 * this.d); c.globalAlpha = .5; for (let j = 0; j < 16; j++) c.fillRect(random() * this.cv.width, y + random() * 26 * this.d, random() * 90 * this.d, 2 * this.d); } c.globalAlpha = 1;
      }
    }

    // The clock hangs on the wall with the other signs, and shows in the road below.
    clock(c, w, y0, o) {
      const on = !MA.free(w), sec = w.ph === 'play' ? (MA.ROUND - w.age) / 60 : w.ph === 'done' && !w.solo ? 0 : w.ph === 'done' ? (MA.ROUND - w.age) / 60 : 10, late = w.ph === 'play' && sec < 3;
      const text = !on ? 'Me Again' : w.ph === 'back' ? 'Rewind' : late || w.ph === 'done' ? sec.toFixed(1) : String(ceil(sec)), color = late ? RED : w.ph === 'back' ? MINT : on ? AMBER : RED, size = text.length > 4 ? 44 : 74, y = y0 - 104;
      c.fillStyle = '#080f14'; c.strokeStyle = color; c.lineWidth = 3; c.beginPath(); c.roundRect(-104, y - 44, 208, 86, 12); c.fill(); c.stroke();
      c.font = `${size}px ${MA.NEON}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = color;
      c.save(); c.translate(0, y0 + 74); c.scale(1.05, -1.7); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .2; c.fillText(text, 0, 0); c.globalAlpha = .1; c.fillText(text, 3, 2); c.fillText(text, -3, -2); c.restore();
      c.save(); c.globalCompositeOperation = 'lighter'; MA.glow(c, 0, y, 150, 74, color, .4); c.restore(); c.fillText(text, 0, y + 2); c.globalAlpha = .55; c.fillStyle = '#fff'; c.fillText(text, 0, y + 2); c.globalAlpha = 1;
    }

    person(c, p, w, T) {
      const u = MA.UMBRELLAS[p.k], x = p.x, y = p.y * Q, step = sin(p.m.p) * min(1, p.m.s / 2), bob = abs(cos(p.m.p)) * min(1, p.m.s / 2) * 3, ca = cos(p.a), sa = sin(p.a), faint = p.ghost ? .8 : p.out ? .38 : 1; c.globalAlpha = faint * (p.fade ?? 1);
      if (w.ph === 'play' && w.age < MA.SAFE && !p.out && floor(T * 12) % 2) c.globalAlpha *= .45; // cannot be hit yet
      const lean = MA.clamp((p.m.vx || 0) * .045, -.4, .4);
      if (p.dash && !this.calm) for (let i = 1; i < 4; i++) { const a = c.globalAlpha; c.globalAlpha = a * .22; c.drawImage(this.sprite(p.k, p.ghost || 0), x - (p.m.vx || 0) * i * 1.7 - 42, y - (p.m.vy || 0) * Q * i * 1.7 - 96, 84, 84); c.globalAlpha = a; }
      const gun = () => { c.strokeStyle = p.ghost ? u.dark : u.coat; c.lineWidth = 6.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y - 21); c.lineTo(x + ca * 16, y - 21 + sa * 13); c.stroke(); c.strokeStyle = '#e8f7fa'; c.lineWidth = 4.4; c.beginPath(); c.moveTo(x + ca * 17, y - 21 + sa * 14); c.lineTo(x + ca * 26, y - 21 + sa * 21); c.stroke(); };
      if (sa < 0) gun();
      c.strokeStyle = p.ghost ? u.dark : '#0a1217'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 5, y - 12); c.lineTo(x - 5 + step * 6, y - max(0, step) * 4); c.moveTo(x + 5, y - 12); c.lineTo(x + 5 - step * 6, y - max(0, -step) * 4); c.stroke();
      c.fillStyle = p.ghost ? u.dark : u.coat; c.beginPath(); c.moveTo(x - 8, y - 34 - bob); c.lineTo(x + 8, y - 34 - bob); c.lineTo(x + 12, y - 9); c.lineTo(x - 12, y - 9); c.closePath(); c.fill();
      if (sa >= 0) gun();
      c.save(); c.translate(x - ca * 5, y - 40 - bob - sa * 2); c.rotate(lean); c.drawImage(this.sprite(p.k, p.ghost || 0), -42, -50, 84, 84); c.restore(); c.globalAlpha = 1;
      if (p.live && this.meId === p.id && !p.out && w.ph !== 'done') for (let i = 0; i < MA.SHOTS; i++) { c.fillStyle = i < p.ammo ? '#fff' : 'rgba(255,255,255,.22)'; c.beginPath(); c.ellipse(x - 20 + i * 10, y + 32, 3.4, 4.6, 0, 0, 7); c.fill(); }
    }
    lamp(c, l, T) {
      const y = l.y * Q, z = 26 + sin(T * 2.4 + l.x) * 3; c.strokeStyle = '#39281a'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(l.x, y); c.lineTo(l.x, y - z + 10); c.moveTo(l.x - 10, y); c.lineTo(l.x + 10, y); c.stroke();
      c.fillStyle = '#ff8a1f'; c.beginPath(); c.ellipse(l.x, y - z, 15, 17, 0, 0, 7); c.fill(); c.fillStyle = '#ffe08a'; c.beginPath(); c.ellipse(l.x, y - z + 1, 9, 13, 0, 0, 7); c.fill(); c.fillStyle = '#5a2410'; c.fillRect(l.x - 7, y - z - 19, 14, 4); c.fillRect(l.x - 7, y - z + 15, 14, 4);
    }
    shots(c, w, o) {
      if (w.ph === 'ready' || w.ph === 'back') return; c.lineCap = 'round'; const f = w.ph === 'done' ? 0 : (o.part ?? 1) - 1;
      const each = (from, to, lift, width, color, a) => { c.lineWidth = width; for (const s of w.shots) { const x = s.x + cos(s.a) * MA.SHOT * f, y = s.y + sin(s.a) * MA.SHOT * f; c.strokeStyle = color || MA.UMBRELLAS[o.kinds?.[s.id] ?? 0]?.main; c.globalAlpha = a * (s.dud ? .3 : 1) * min(1, s.life / 10); c.beginPath(); c.moveTo(x - cos(s.a) * from, (y - sin(s.a) * from) * Q - lift); c.lineTo(x + cos(s.a) * to, (y + sin(s.a) * to) * Q - lift); c.stroke(); } };
      c.globalCompositeOperation = 'lighter'; each(26, 4, -3, 7, null, .3); each(34, 5, 20, 13, null, .3); c.globalCompositeOperation = 'source-over'; each(22, 4, 20, 6, null, 1); each(9, 4, 20, 3.4, '#fff', 1); c.globalAlpha = 1;
    }
  };
}
