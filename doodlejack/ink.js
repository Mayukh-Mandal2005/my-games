// The canvas: turns drawing steps into pixels, replays them, and saves them as a GIF.
var DJ = globalThis.DJ || (globalThis.DJ = {});
{
  // 0-13 are the paint box. 20 onwards are the players' own pens in a faker round.
  DJ.COLORS = ['#17181f', '#ffffff', '#9aa0ad', '#e8352b', '#ff8a1f', '#ffd02e', '#1f9d49', '#8fdc5a', '#1f4be0', '#63c8ff', '#8a3fd1', '#ff86b8', '#8a5230', '#f6c79b'];
  ['#e8352b', '#1f4be0', '#1f9d49', '#ff8a1f', '#8a3fd1', '#0fa3a3', '#d6267f', '#8a5230', '#5d6b1a', '#52606d', '#b8860b', '#17181f'].forEach((c, i) => { DJ.COLORS[20 + i] = c; });
  const SCALE = 0.75, W = 1200, H = 900;

  // The steps that still count: undone ones are gone, and nothing before the last wipe.
  DJ.compile = log => {
    const out = [];
    for (const o of log) {
      if (o.k === 'u') out.pop();
      else if (o.k === 'a') { const s = out[out.length - 1]; if (s?.k === 'b') s.p.push(...o.p); }
      else out.push(o.k === 'x' ? o : { ...o, p: [...o.p] });
    }
    return out;
  };

  // A computer player may be cut off just after starting its drawing again. Keeps the last one that was nearly whole.
  DJ.whole = log => {
    const parts = [[]]; for (const o of log) if (o.k === 'x') parts.push([]); else parts.at(-1).push(o);
    const most = Math.max(...parts.map(p => p.length)); return parts.filter(p => p.length >= most * 0.7).at(-1);
  };

  DJ.Ink = class {
    constructor(canvas) {
      canvas.width = W; canvas.height = H;
      this.el = canvas; this.g = canvas.getContext('2d', { willReadFrequently: true });
      this.g.lineCap = this.g.lineJoin = 'round'; this.log = []; this.wipe();
    }
    wipe() { this.g.fillStyle = '#fff'; this.g.fillRect(0, 0, W, H); this.pen = null; }
    set(log) { this.log = log; this.redraw(); }
    push(o) { this.log.push(o); if (o.k === 'u') this.redraw(); else this.step(o); }
    redraw() { this.wipe(); for (const o of DJ.compile(this.log)) this.step(o); this.rest(); }
    step(o) {
      if (o.k !== 'a') this.rest();
      if (o.k === 'x') this.wipe();
      else if (o.k === 'f') { this.fill(Math.round(o.p[0] * SCALE), Math.round(o.p[1] * SCALE), DJ.COLORS[o.c] || '#000'); this.pen = null; }
      else if (o.k === 'b') { this.pen = { c: DJ.COLORS[o.c] || '#000', w: o.w * SCALE, x: o.p[0] * SCALE, y: o.p[1] * SCALE }; this.pen.mx = this.pen.x; this.pen.my = this.pen.y; this.trace(o.p); }
      else if (o.k === 'a' && this.pen) this.trace(o.p);
    }
    // Curves from the middle of one step to the middle of the next, so quick strokes come out round, not in corners.
    trace(p) {
      const g = this.g, n = this.pen;
      g.strokeStyle = n.c; g.lineWidth = n.w; g.beginPath(); g.moveTo(n.mx, n.my);
      for (let i = 0; i < p.length; i += 2) {
        const x = p[i] * SCALE, y = p[i + 1] * SCALE; n.mx = (n.x + x) / 2; n.my = (n.y + y) / 2;
        g.quadraticCurveTo(n.x, n.y, n.mx, n.my); n.x = x; n.y = y;
      }
      g.stroke(); clearTimeout(this.idle); this.idle = setTimeout(() => this.rest(), 90);
    }
    // The pen has stopped or lifted: ink the last half step, up to where it really is.
    rest() {
      const g = this.g, n = this.pen; clearTimeout(this.idle); if (!n || (n.mx === n.x && n.my === n.y)) return;
      g.strokeStyle = n.c; g.lineWidth = n.w; g.beginPath(); g.moveTo(n.mx, n.my); g.lineTo(n.x, n.y); g.stroke(); n.mx = n.x; n.my = n.y;
    }
    fill(x, y, hex) {
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      const img = this.g.getImageData(0, 0, W, H), d = img.data, seen = new Uint8Array(W * H);
      const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), at = (y * W + x) * 4, base = [d[at], d[at + 1], d[at + 2]];
      const same = i => Math.abs(d[i * 4] - base[0]) + Math.abs(d[i * 4 + 1] - base[1]) + Math.abs(d[i * 4 + 2] - base[2]) < 110;
      const stack = [y * W + x];
      while (stack.length) {
        let i = stack.pop(); if (seen[i]) continue;
        const row = Math.floor(i / W) * W; let a = i, b = i;
        while (a > row && !seen[a - 1] && same(a - 1)) a--;
        while (b < row + W - 1 && !seen[b + 1] && same(b + 1)) b++;
        for (let j = a, up = false, down = false; j <= b; j++) {
          seen[j] = 1;
          if (j >= W) { const ok = !seen[j - W] && same(j - W); if (ok && !up) stack.push(j - W); up = ok; }
          if (j < W * (H - 1)) { const ok = !seen[j + W] && same(j + W); if (ok && !down) stack.push(j + W); down = ok; }
        }
      }
      // Grow the area by a pixel so no pale rim is left against the outline.
      for (let i = 0; i < seen.length; i++) if (seen[i] === 1 || (i % W && seen[i - 1] === 1) || (i % W < W - 1 && seen[i + 1] === 1) || seen[i - W] === 1 || seen[i + W] === 1) {
        d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2];
      }
      this.g.putImageData(img, 0, 0);
    }
  };

  // Breaks a finished drawing into equal little moments, for playback.
  DJ.moments = log => {
    let list = DJ.compile(log); const x = list.map(o => o.k).lastIndexOf('x'); list = list.slice(x + 1);
    const out = [];
    for (const o of list) {
      if (o.k === 'f') { out.push(o, null, null, null); continue; }
      out.push({ ...o, p: o.p.slice(0, 2) });
      for (let i = 2; i < o.p.length; i += 4) out.push({ k: 'a', p: o.p.slice(i, i + 4) });
    }
    return out;
  };
  // Plays a drawing on a canvas. Returns a function that stops it.
  DJ.replay = (ink, log, ms = 3500, loop = false) => {
    const m = DJ.moments(log); let i = 0, t0 = null, id;
    ink.wipe();
    const frame = t => {
      t0 ??= t; const to = Math.min(m.length, Math.ceil((t - t0) / ms * m.length));
      for (; i < to; i++) if (m[i]) ink.step(m[i]);
      if (i < m.length) id = requestAnimationFrame(frame);
      else if (loop) id = setTimeout(() => { ink.wipe(); i = 0; t0 = null; id = requestAnimationFrame(frame); }, 2200);
    };
    id = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(id); clearTimeout(id); };
  };

  // ---- GIF ----
  function lzw(px, min) {
    const out = []; let bits = 0, n = 0;
    const clear = 1 << min, end = clear + 1; let size = min + 1, next = end + 1, dict = new Map();
    const emit = c => { bits |= c << n; n += size; while (n >= 8) { out.push(bits & 255); bits >>>= 8; n -= 8; } };
    emit(clear); let cur = px[0];
    for (let i = 1; i < px.length; i++) {
      const k = px[i], key = cur << 8 | k, hit = dict.get(key);
      if (hit !== undefined) { cur = hit; continue; }
      emit(cur);
      if (next < 4096) { dict.set(key, next); if (next === 1 << size) size++; next++; }
      else { emit(clear); size = min + 1; next = end + 1; dict = new Map(); }
      cur = k;
    }
    emit(cur); emit(end); if (n) out.push(bits & 255);
    return out;
  }
  DJ.encodeGif = (frames, w, h, delays) => {
    // One palette for the whole film, built from the most used colours.
    const count = new Map(), bin = (d, i) => (d[i] >> 3) << 10 | (d[i + 1] >> 3) << 5 | d[i + 2] >> 3;
    const last = frames[frames.length - 1];
    for (const f of [frames[0], last]) for (let i = 0; i < f.length; i += 4) { const b = bin(f, i); const e = count.get(b); if (e) e[3]++; else count.set(b, [f[i], f[i + 1], f[i + 2], 1]); }
    const pal = [...count.values()].sort((a, b) => b[3] - a[3]).slice(0, 256), near = new Map();
    const index = (d, i) => {
      const b = bin(d, i); let v = near.get(b);
      if (v === undefined) {
        let best = 1e9; v = 0;
        pal.forEach((c, j) => { const e = (c[0] - d[i]) ** 2 + (c[1] - d[i + 1]) ** 2 + (c[2] - d[i + 2]) ** 2; if (e < best) { best = e; v = j; } });
        near.set(b, v);
      }
      return v;
    };
    const out = [], u16 = n => out.push(n & 255, n >> 8), str = s => { for (const c of s) out.push(c.charCodeAt(0)); };
    str('GIF89a'); u16(w); u16(h); out.push(0xf7, 0, 0);
    for (let i = 0; i < 256; i++) out.push(...(pal[i] || [0, 0, 0]).slice(0, 3));
    out.push(0x21, 0xff, 11); str('NETSCAPE2.0'); out.push(3, 1, 0, 0, 0);
    let prev = null;
    frames.forEach((f, n) => {
      const px = new Uint8Array(w * h); for (let i = 0; i < px.length; i++) px[i] = index(f, i * 4);
      // Store only the rows that changed.
      let top = 0, bot = h - 1;
      if (prev) {
        const same = y => { for (let i = y * w; i < (y + 1) * w; i++) if (px[i] !== prev[i]) return false; return true; };
        while (top < h - 1 && same(top)) top++; while (bot > top && same(bot)) bot--;
      }
      prev = px;
      out.push(0x21, 0xf9, 4, 4); u16(delays[n]); out.push(0, 0, 0x2c); u16(0); u16(top); u16(w); u16(bot - top + 1); out.push(0, 8);
      const data = lzw(px.subarray(top * w, (bot + 1) * w), 8);
      for (let i = 0; i < data.length; i += 255) { const part = data.slice(i, i + 255); out.push(part.length, ...part); }
      out.push(0);
    });
    out.push(0x3b);
    return new Uint8Array(out);
  };
  DJ.gif = async (log, title, by) => {
    const m = DJ.moments(log), n = 36, w = 480, h = 420, ink = new DJ.Ink(document.createElement('canvas'));
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true });
    const frames = [], delays = [];
    for (let f = 0, i = 0; f <= n; f++) {
      for (const to = Math.ceil(m.length * f / n); i < to; i++) if (m[i]) ink.step(m[i]);
      g.drawImage(ink.el, 0, 0, w, 360);
      g.fillStyle = '#ffc91f'; g.fillRect(0, 360, w, 60); g.fillStyle = '#17206b'; g.textBaseline = 'middle';
      g.font = '26px "Darumadrop One", sans-serif'; g.textAlign = 'left'; g.fillText(title, 16, 382, 330);
      g.font = '600 15px Figtree, sans-serif'; g.fillText(by, 16, 406, 330);
      g.font = '20px "Darumadrop One", sans-serif'; g.textAlign = 'right'; g.fillText('Doodlejack', w - 16, 392);
      frames.push(g.getImageData(0, 0, w, h).data); delays.push(f === n ? 250 : 9);
      if (f % 6 === 0) await new Promise(r => setTimeout(r));
    }
    return new Blob([DJ.encodeGif(frames, w, h, delays)], { type: 'image/gif' });
  };
}
if (typeof module !== 'undefined') module.exports = DJ;
