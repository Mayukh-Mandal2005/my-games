// How a computer player "sees": it looks at the lines on the canvas and says what they resemble.
// eye.bin holds a small neural network trained on Google's Quick, Draw! drawings (see README.md).
// It is given the drawing and nothing else, so it can be wrong, like anyone.
var DJ = globalThis.DJ || (globalThis.DJ = {});
{
  const N = 32;
  // Shrinks a drawing, a list of [x, y, x, y, ...] lines, to a 32 x 32 picture that fills the frame.
  DJ.shrink = lines => {
    const px = new Float32Array(N * N); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const p of lines) for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); }
    if (x1 < x0) return px;
    const k = (N - 4) / Math.max(x1 - x0, y1 - y0, 1), ox = N / 2 - .5 - (x0 + x1) / 2 * k, oy = N / 2 - .5 - (y0 + y1) / 2 * k;
    const dab = (x, y) => {
      const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b;
      for (const [i, j, w] of [[a, b, (1 - u) * (1 - v)], [a + 1, b, u * (1 - v)], [a, b + 1, (1 - u) * v], [a + 1, b + 1, u * v]])
        if (i >= 0 && j >= 0 && i < N && j < N) px[j * N + i] = Math.min(1, px[j * N + i] + w * .6);
    };
    for (const p of lines) for (let i = 0; i < p.length; i += 2) {
      const x = p[i] * k + ox, y = p[i + 1] * k + oy;
      if (!i) { dab(x, y); continue; }
      const X = p[i - 2] * k + ox, Y = p[i - 1] * k + oy, n = Math.ceil(Math.hypot(x - X, y - Y) / .5);
      for (let j = 1; j <= n; j++) dab(X + (x - X) * j / n, Y + (y - Y) * j / n);
    }
    return px;
  };

  let net = null;
  // Reads eye.bin: a short description, then the weights as single bytes.
  DJ.openEye = buf => {
    const size = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, size)));
    let at = 4 + size; const part = {};
    for (const [name, n, scale] of head.parts) { part[name] = Float32Array.from(new Int8Array(buf, at, n), v => v * scale); at += n; }
    net = { words: head.words, part };
  };
  // The words it can tell apart.
  DJ.eyeWords = () => net ? net.words : [];
  // A layer that slides small patterns over the picture, two steps at a time.
  const slide = (x, n, depth, w, bias, k) => {
    const out = bias.length, m = n / 2, pad = k >> 1, y = new Float32Array(m * m * out);
    for (let r = 0; r < m; r++) for (let c = 0; c < m; c++) {
      const o = (r * m + c) * out; for (let j = 0; j < out; j++) y[o + j] = bias[j];
      for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) {
        const R = r * 2 + a - pad, C = c * 2 + b - pad; if (R < 0 || C < 0 || R >= n || C >= n) continue;
        for (let d = 0; d < depth; d++) { const v = x[(R * n + C) * depth + d]; if (v) { const q = ((a * k + b) * depth + d) * out; for (let j = 0; j < out; j++) y[o + j] += v * w[q + j]; } }
      }
      for (let j = 0; j < out; j++) if (y[o + j] < 0) y[o + j] = 0;
    }
    return y;
  };
  // What a drawing resembles: a chance from 0 to 1 for each word the eye knows. Null if it can't tell.
  DJ.look = lines => {
    if (!net || !lines.length) return null;
    const p = net.part; let x = slide(DJ.shrink(lines), 32, 1, p.a, p.ab, 5); x = slide(x, 16, 24, p.b, p.bb, 3); x = slide(x, 8, 48, p.c, p.cb, 3);
    const mid = new Float32Array(384), out = Float32Array.from(p.db), n = out.length;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) for (let j = 0; j < 96; j++) mid[((r >> 1) * 2 + (c >> 1)) * 96 + j] += x[(r * 4 + c) * 96 + j] / 4;
    for (let i = 0; i < 384; i++) if (mid[i]) for (let j = 0; j < n; j++) out[j] += mid[i] * p.d[i * n + j];
    const top = Math.max(...out), e = out.map(v => Math.exp(v - top)), sum = e.reduce((a, b) => a + b, 0);
    return new Map(net.words.map((w, i) => [w, e[i] / sum]));
  };
}
if (typeof module !== 'undefined') module.exports = DJ;
