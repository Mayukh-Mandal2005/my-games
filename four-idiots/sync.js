// What makes it feel instant over the internet. A guest's browser runs the same body slightly ahead
// of the host, using the guest's own finger. When news arrives from the host, it goes back to that
// moment, replays the finger since then, and eases any small difference away.
var FI = globalThis.FI || (globalThis.FI = {});
FI.Guest = class {
  constructor() { this.w = null; this.k = -1; this.off = null; this.rtt = 80; this.past = new Map(); this.pulls = {}; this.err = Array(28).fill(0); this.prev = null; this.ev = []; this.a = 0; }
  pong(ms) { this.rtt += (Math.min(ms, 600) - this.rtt) * .3; }
  target(now) { return this.off + now * .06 + FI.clamp(this.rtt * .06 + 2, 2, 20); }
  use(w, pulls) { for (const l in pulls || {}) { const [on, x, y] = pulls[l], L = w.lim[l]; if (on) { L.on = 1; L.x = x; L.y = y; } else if (!this.shared?.[l]) L.on = 0; } }
  news(s, now) {
    const w = FI.unpack(s); if (!w || !(w.t > this.k)) return; // older than what we have
    const base = w.t - now * .06; this.k = w.t; this.ev = w.ev.slice();
    this.off = this.off === null || Math.abs(base - this.off) > 20 ? base : this.off + (base - this.off) * (base > this.off ? .25 : .04);
    const old = this.w, till = old ? Math.min(old.t, w.t + 24) : w.t; let prev = w.b.slice();
    while (w.t < till) { this.use(w, this.past.get(w.t + 1)); prev = w.b.slice(); FI.step(w, false); }
    if (old && old.no === w.no && old.job === w.job) for (let i = 0; i < 28; i += 4) {
      const ex = old.b[i] + this.err[i] - w.b[i], ey = old.b[i + 1] + this.err[i + 1] - w.b[i + 1], big = Math.hypot(ex, ey) > 220; this.err[i] = big ? 0 : ex; this.err[i + 1] = big ? 0 : ey;
      if (this.prev) { prev[i] = w.b[i] + this.prev[i] - old.b[i]; prev[i + 1] = w.b[i + 1] + this.prev[i + 1] - old.b[i + 1]; }
    } else this.err.fill(0);
    for (const t of this.past.keys()) if (t < this.k - 5) this.past.delete(t);
    this.w = w; this.prev = prev;
  }
  advance(now) {
    const w = this.w; if (!w) return; const goal = this.target(now);
    for (let i = 0; i < 12 && w.t + 1 <= goal && w.t < this.k + 45; i++) { const q = JSON.parse(JSON.stringify(this.pulls)); this.past.set(w.t + 1, q); this.use(w, q); this.prev = w.b.slice(); FI.step(w, false); }
    this.a = FI.clamp(goal - w.t, 0, 1);
  }
  ease(dt) { const f = Math.exp(-10 * dt); for (let i = 0; i < 28; i++) this.err[i] *= f; }
};
if (typeof module !== 'undefined') module.exports = FI;
