// Draws the wedding: smooths the positions that arrive a few times a second, and paints one frame.
var WY = globalThis.WY || (globalThis.WY = {});
{
  const { W, H, SPOTS, GATE, art } = WY, TAU = Math.PI * 2, FONT = '"Mukta", system-ui, sans-serif';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  WY.Scene = class {
    constructor(cv) { this.cv = cv; this.c = cv.getContext('2d', { alpha: false }); this.cam = { x: 900, y: 560 }; this.quality = 1; this.slow = 0; this.shift = [0, 0]; this.reset(); this.petals = Array.from({ length: 26 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 7, v: .5 + Math.random() })); this.size(); }
    reset() { Object.assign(this, { snaps: [], off: null, anim: [], cs: [], looks: [], sp: {}, vip: [], names: {}, me: -1, own: null, mess: {}, says: [], gone: [], pts: [], ev: null, dim: 0, marks: [], tags: [], ring: 0, aim: -1, reach: 0, shake: 0 }); }
    size() {
      const w = this.cv.clientWidth || innerWidth, h = this.cv.clientHeight || innerHeight, dpr = Math.min(devicePixelRatio || 1, 2) * this.quality;
      this.w = w; this.h = h; this.zoom = Math.max(Math.sqrt(w * h / 640000), w / W, .5); this.k = this.zoom * dpr; this.dpr = dpr;
      this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr); art.setScale(this.k);
    }
    snap(m) {
      const t = performance.now(), off = t - m.n; if (this.off == null || Math.abs(off - this.off) > 1500) { this.off = off; this.snaps = []; } else this.off = Math.min(off, this.off + 1.5); // how far behind the quickest message we are
      if (typeof m.d !== 'string') return; this.snaps.push({ t: m.n, cs: WY.unpack(m.d) }); if (this.snaps.length > 12) this.snaps.shift();
    }
    get late() { return this.snaps[this.snaps.length - 1]?.cs; }
    blend(now, delay) {
      const s = this.snaps; if (!s.length) return []; const t = now - this.off - delay; let i = s.length - 1; while (i > 0 && s[i - 1].t > t) i--;
      const b = s[i], a = s[i - 1]; if (!a) return b.cs; const k = Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t || 1)));
      return b.cs.map((q, j) => { const p = a.cs[j]; if (!p || p.gone !== q.gone || Math.hypot(p.x - q.x, p.y - q.y) > 120) return q; return { ...(k < .5 ? p : q), x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k, moving: q.moving }; });
    }
    at(px, py) { return [(px - this.w / 2) / this.zoom + this.cam.x, (py - this.h / 2) / this.zoom + this.cam.y]; }
    hit(px, py, ok) { // which guest is under the pointer
      const [x, y] = this.at(px, py); let best = -1, bd = 1e9; this.cs.forEach((c, i) => { if (c.gone || !ok(i)) return; const d = Math.hypot((c.x - x) * 1.25, (c.y - 32 - y) * .72); if (d < 30 && d < bd) { bd = d; best = i; } }); return best;
    }
    say(c, text, ms = 2600, hot = false) { this.says = this.says.filter(s => s.c !== c); this.says.push({ c, text, till: performance.now() + ms, hot }); }
    burst(x, y, n = 26) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 60 + Math.random() * 190; this.pts.push({ x, y: y - 35, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, life: 1, f: ['#ffb21a', '#ff3d7f', '#fff1d6', '#22b8c4'][i % 4] }); } }

    draw(now, dt) {
      const { c, k, cam } = this, S = v => v * k; this.cs = this.blend(now, this.delay || 170);
      if (this.own && this.cs[this.me]) this.cs[this.me] = { ...this.cs[this.me], ...this.own };
      const vw = this.w / this.zoom, vh = this.h / this.zoom, sh = calm.matches ? 0 : this.shake; this.shake = Math.max(0, this.shake - dt * 22);
      const ox = this.cv.width / 2 - S(cam.x) + (Math.random() - .5) * S(sh), oy = this.cv.height / 2 - S(cam.y) + (Math.random() - .5) * S(sh);
      c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = cam.y < H / 2 ? '#4a0d35' : '#7a0f46'; c.fillRect(0, 0, this.cv.width, this.cv.height); c.drawImage(art.floor, ox, oy, S(W), S(H));
      const put = (s, x, y) => c.drawImage(s, Math.round(ox + S(x)), Math.round(oy + S(y)));
      const big = Math.max(1, .95 / this.zoom); // words stay readable on a small screen
      const text = (t, x, y, size, col, edge = '#3d0a2b', align = 'center') => { size *= big; c.font = `700 ${S(size)}px ${FONT}`; c.textAlign = align; c.lineJoin = 'round'; c.lineWidth = S(size * .28); c.strokeStyle = edge; c.strokeText(t, ox + S(x), oy + S(y)); c.fillStyle = col; c.fillText(t, ox + S(x), oy + S(y)); };
      const seen = (x, y, m = 60) => Math.abs(x - cam.x) < vw / 2 + m && y > cam.y - vh / 2 - 10 && y < cam.y + vh / 2 + m + 20;

      // shadows and floor marks first
      c.fillStyle = '#052b3066'; this.cs.forEach((q, i) => { if (q.gone || !seen(q.x, q.y)) return; c.beginPath(); c.ellipse(ox + S(q.x), oy + S(q.y), S(17), S(6.5), 0, 0, TAU); c.fill(); });
      const me = this.cs[this.me];
      if (me && !me.gone) { c.strokeStyle = '#fff1d6'; c.lineWidth = S(2.6); c.beginPath(); c.ellipse(ox + S(me.x), oy + S(me.y), S(22), S(9), 0, 0, TAU); c.stroke(); if (this.reach) { c.strokeStyle = '#ffd35c66'; c.setLineDash([S(8), S(8)]); c.beginPath(); c.ellipse(ox + S(me.x), oy + S(me.y), S(this.reach), S(this.reach * .8), 0, 0, TAU); c.stroke(); c.setLineDash([]); } }
      if (this.goal) { c.strokeStyle = '#fff1d6cc'; c.lineWidth = S(2.4); const r = 6 + (now / 60 % 8); c.beginPath(); c.ellipse(ox + S(this.goal[0]), oy + S(this.goal[1]), S(r), S(r * .5), 0, 0, TAU); c.stroke(); }
      const aim = this.cs[this.aim]; if (aim && !aim.gone) { c.fillStyle = '#ff3d7f77'; c.strokeStyle = '#fff1d6'; c.lineWidth = S(3); c.beginPath(); c.ellipse(ox + S(aim.x), oy + S(aim.y), S(25), S(11), 0, 0, TAU); c.fill(); c.stroke(); }

      // people and furniture, back to front
      const list = []; for (const [id, p] of Object.entries(art.PROPS)) if (Math.abs(p.x - cam.x) < vw / 2 + p.w / 2 && p.y > cam.y - vh / 2 - 20 && p.y - p.h < cam.y + vh / 2) list.push({ y: p.y, id, p });
      this.cs.forEach((q, i) => { const a = this.anim[i] ??= { d: 0, x: q.x, y: q.y }; a.d += Math.min(12, Math.hypot(q.x - a.x, q.y - a.y)); a.x = q.x; a.y = q.y; if (!q.gone && seen(q.x, q.y)) list.push({ y: q.y, i, q }); });
      list.sort((a, b) => a.y - b.y);
      const { PW, PH } = art, beat = Math.floor(now / 230);
      for (const o of list) {
        if (o.p) { const i = SPOTS.findIndex(s => s.k === o.id); put(art.prop(o.id, i >= 0 && this.mess[i] > now), o.p.x - o.p.w / 2, o.p.y - o.p.h); continue; }
        const { q, i } = o, kind = this.sp[i]?.k || '', f = q.dance ? 5 + (beat + i) % 4 : q.moving ? 1 + Math.floor(this.anim[i].d / 13) % 4 : 0, s = art.sprite(this.looks[i] ?? 0, f, kind), x = ox + S(q.x), y = oy + S(q.y - PH + 5);
        if (q.left) { c.setTransform(-1, 0, 0, 1, Math.round(x + S(PW / 2)), Math.round(y)); c.drawImage(s, 0, 0); c.setTransform(1, 0, 0, 1, 0, 0); } else c.drawImage(s, Math.round(x - S(PW / 2)), Math.round(y));
        if (q.stun) for (let n = 0; n < 3; n++) { const a = now / 260 + n * 2.1; art.blob(c, x + S(Math.cos(a) * 17), y + S(8 + Math.sin(a) * 5), S(3.4), S(3.4), '#ffd35c'); }
        if (this.vip.includes(i)) { art.blob(c, x + S(q.left ? -6 : 6), y + S(47), S(5.5), S(5.5), '#fff1d6'); art.blob(c, x + S(q.left ? -6 : 6), y + S(47), S(3.4), S(3.4), '#2563c9'); }
      }
      for (const g of this.gone) { const a = (now - g.at) / 2600; if (a > 1) continue; const s = art.sprite(g.look, 6); c.globalAlpha = Math.min(1, 3 - a * 3); put(s, g.x - PW / 2, g.y - PH + 5 - Math.max(0, a - .6) * 260); c.globalAlpha = 1; }
      this.gone = this.gone.filter(g => now - g.at < 2600);

      // lights
      this.bulbs(now, ox, oy, S);
      const want = this.ev === 'dark' ? 1 : 0; this.dim += Math.max(-dt * 3, Math.min(dt * 6, want - this.dim));
      if (this.dim > .01) { const x = me ? ox + S(me.x) : this.cv.width / 2, y = me ? oy + S(me.y - 30) : this.cv.height / 2, g = c.createRadialGradient(x, y, S(30), x, y, S(me ? 190 : 420)); g.addColorStop(0, `rgba(14,4,44,${.25 * this.dim})`); g.addColorStop(1, `rgba(14,4,44,${.93 * this.dim})`); c.fillStyle = g; c.fillRect(0, 0, this.cv.width, this.cv.height); }
      if (!calm.matches) for (const p of this.petals) { p.y += dt * .035 * p.v; p.x += Math.sin(now / 900 + p.r) * dt * .012; if (p.y > 1.03) { p.y = -.03; p.x = Math.random(); } const px = (((p.x - cam.x * .0006) % 1) + 1) % 1; c.fillStyle = p.r > 3.5 ? '#ff8a1fcc' : '#ff6fa3cc'; c.beginPath(); c.ellipse(px * this.cv.width, p.y * this.cv.height, S(4.2), S(2.2), now / 700 * p.v + p.r, 0, TAU); c.fill(); }
      for (const p of this.pts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt; p.life -= dt * 1.1; if (p.life > 0) { c.fillStyle = p.f; c.globalAlpha = Math.min(1, p.life * 2); c.fillRect(ox + S(p.x), oy + S(p.y), S(6), S(6)); } } c.globalAlpha = 1; this.pts = this.pts.filter(p => p.life > 0);

      // names, places to go, speech
      for (const [i, s] of Object.entries(this.sp)) { const q = this.cs[i]; if (q && !q.gone && seen(q.x, q.y)) text(this.names[s.p] || '', q.x, q.y - (s.k === 'aunty' ? 88 : 66), 14, s.k === 'aunty' ? '#ffd35c' : '#8ff3f0'); }
      for (const t of this.tags) { const q = this.cs[t.c]; if (q) text(t.text, q.x, q.y - 78, 16, '#ffd35c'); }
      if (me && this.meTag > now && !this.sp[this.me]) text('You', me.x, me.y - 78 - Math.abs(Math.sin(now / 240)) * 6, 18, '#fff1d6');
      const inset = 34 / this.zoom, L = cam.x - vw / 2 + inset, R = cam.x + vw / 2 - inset, T = cam.y - vh / 2 + (this.padTop || 110) / this.zoom, B = cam.y + vh / 2 - (this.padBottom || 120) / this.zoom;
      this.pins = [];
      for (const m of this.marks) {
        const y0 = m.y - (m.lift || 0), x = Math.max(L, Math.min(R, m.x)), yy = Math.max(T, Math.min(B, y0)), [bw, bh] = this.block || [0, 0], y = (x - cam.x + vw / 2) * this.zoom < bw + 30 && (yy - cam.y + vh / 2) * this.zoom < bh + 52 ? cam.y - vh / 2 + (bh + 52) / this.zoom : yy, far = Math.hypot(x - m.x, y - y0) > 6, up = far ? 0 : Math.abs(Math.sin(now / 300)) * 7;
        const z = big * (m.hot ? 1.3 : 1); this.pins.push({ x: (x - cam.x) * this.zoom + this.w / 2, y: (y - cam.y) * this.zoom + this.h / 2, s: m.s });
        c.save(); c.translate(ox + S(x), oy + S(y - up)); c.scale(z, z); c.fillStyle = m.hot ? '#ffb21a' : m.f; c.strokeStyle = '#fff1d6'; c.lineWidth = S(3); c.rotate(far ? Math.atan2(y0 - y, m.x - x) - Math.PI / 2 : 0); c.beginPath(); c.moveTo(0, S(17)); c.bezierCurveTo(S(4), S(8), S(14), S(4), S(14), S(-6)); c.arc(0, S(-6), S(14), 0, Math.PI, true); c.bezierCurveTo(S(-14), S(4), S(-4), S(8), 0, S(17)); c.stroke(); c.fill(); c.restore();
        text('!', x, y - up + 1, 17 * z / big, m.hot ? '#3d0a2b' : '#ffb21a', m.hot ? '#ffb21a' : m.f); const a = x < L + 40 ? 'left' : x > R - 40 ? 'right' : 'center'; text(m.text, a === 'left' ? x - 12 : a === 'right' ? x + 12 : x, y - up - 27 * z < T - 40 ? y + 36 * z : y - up - 27 * z, m.hot ? 16 : 14, '#fff1d6', '#3d0a2b', a);
      }
      if (this.ring > 0 && me) { const x = ox + S(me.x), y = oy + S(me.y - 88); art.blob(c, x, y, S(15), S(15), '#3d0a2b'); c.strokeStyle = '#ffb21a'; c.lineWidth = S(6); c.beginPath(); c.arc(x, y, S(11), -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, this.ring)); c.stroke(); }
      this.says = this.says.filter(s => s.till > now);
      for (const s of this.says) {
        const q = s.at || this.cs[s.c]; if (!q || !seen(q.x, q.y, 120)) continue; c.font = `700 ${S(15 * big)}px ${FONT}`; const w = c.measureText(s.text).width + S(22 * big), h = S(30 * big); let x = ox + S(q.x), y = oy + S(q.y - (s.hot ? 100 : 82)); const bx = Math.max(S(6), Math.min(this.cv.width - w - S(6), x - w / 2)); y = Math.max(y, h + S(60));
        c.fillStyle = s.hot ? '#ffb21a' : '#fffaf0'; c.beginPath(); c.roundRect(bx, y - h, w, h, S(11)); c.fill(); c.beginPath(); c.moveTo(x - S(7), y - 1); c.lineTo(x + S(7), y - 1); c.lineTo(x, y + S(9)); c.fill(); c.fillStyle = '#3d0a2b'; c.textAlign = 'center'; c.fillText(s.text, bx + w / 2, y - S(9.5 * big));
      }
      this.pace(dt);
    }
    bulbs(now, ox, oy, S) {
      const { c } = this; if (!this.glow || this.glowK !== this.k) { this.glowK = this.k; const r = Math.ceil(S(15)), g = this.glow = Object.assign(document.createElement('canvas'), { width: r * 2, height: r * 2 }), x = g.getContext('2d'), f = x.createRadialGradient(r, r, 0, r, r, r); f.addColorStop(0, '#fffbe8'); f.addColorStop(.18, '#ffe08a'); f.addColorStop(.3, '#ffb21a66'); f.addColorStop(1, '#ffb21a00'); x.fillStyle = f; x.fillRect(0, 0, r * 2, r * 2); }
      const P = art.LAMPS.map(([x, y]) => [x, y - 200]), ropes = [[P[0], P[1], 60], [P[2], P[3], 60], [P[0], P[2], 0], [P[1], P[3], 0], [P[0], [120, 60], 50], [P[1], [1680, 60], 50], [P[2], [60, 560], 50], [P[3], [1740, 560], 50]], r = this.glow.width / 2;
      c.strokeStyle = '#3d0a2b99'; c.lineWidth = S(1.4);
      for (const [a, b, sag] of ropes) { c.beginPath(); c.moveTo(ox + S(a[0]), oy + S(a[1])); c.quadraticCurveTo(ox + S((a[0] + b[0]) / 2), oy + S((a[1] + b[1]) / 2 + sag * 2), ox + S(b[0]), oy + S(b[1])); c.stroke(); }
      if (this.dim > .5) return;
      ropes.forEach(([a, b, sag], j) => { const n = Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) / 52); for (let i = 1; i < n; i++) { const t = i / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t + 4 * t * (1 - t) * sag; if (Math.sin(now / 500 + i * 1.7 + j) > -.8) c.drawImage(this.glow, ox + S(x) - r, oy + S(y) - r + S(4)); } });
    }
    pace(dt) { // on a slow computer, draw fewer pixels
      if (dt > .2 || document.hidden) return; this.slow = this.slow * .97 + (dt > .026 ? .03 : 0); this.age = (this.age || 0) + dt;
      if (this.age > 3 && this.slow > .5 && this.quality > .5) { this.quality *= .75; this.slow = 0; this.age = 0; this.size(); }
    }
    follow(x, y, dt, hard) {
      const vw = this.w / this.zoom / 2, vh = this.h / this.zoom / 2, lim = (v, lo, hi) => lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)), pad = 90 / this.zoom;
      x = lim(x - this.shift[0] / this.zoom, vw - this.shift[0] * 0, W - vw); y = lim(y - 25 - this.shift[1] / this.zoom, vh - 8, H - vh + pad); const f = hard ? 1 : 1 - Math.exp(-dt * 7); this.cam.x += (x - this.cam.x) * f; this.cam.y += (y - this.cam.y) * f;
    }
  };
}
