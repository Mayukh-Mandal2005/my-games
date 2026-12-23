// What makes it feel instant over the internet. A guest's browser runs the same physics slightly
// ahead of the host, using the guest's own controls. When news arrives from the host, it rewinds
// to that moment, replays the controls since then, and eases any small difference away.
var DK = globalThis.DK || (globalThis.DK = {});
DK.Guest = class {
  constructor(me) { this.me = me; this.w = null; this.k = -1; this.off = null; this.rtt = 80; this.ins = new Map(); this.err = new Map(); this.input = { x: 0, y: 0, r: 0 }; this.a = 0; }
  pong(ms) { this.rtt += (Math.min(ms, 600) - this.rtt) * .3; }
  target(now) { return this.off + now * .06 + DK.clamp(this.rtt * .06 + 2, 2, 20); }
  mine(w, i) { const c = w.cars.find(c => c.id === this.me); if (c && i) { c.ix = i.x / 100; c.iy = i.y / 100; c.rm = i.r; } }
  news(s, now) {
    if (!Array.isArray(s) || s[0] <= this.k) return; // older than what we have
    const w = DK.unpack(s), base = w.t - now * .06; this.k = w.t;
    this.off = this.off === null || Math.abs(base - this.off) > 20 ? base : this.off + (base - this.off) * (base > this.off ? .25 : .04);
    const old = this.w, till = old ? Math.min(old.t, w.t + 24) : w.t, seen = new Map((old?.cars || []).map(c => [c.id, c]));
    while (w.t < till) { this.mine(w, this.ins.get(w.t + 1)); DK.step(w, false); }
    for (const c of w.cars) {
      const o = seen.get(c.id), e = this.err.get(c.id) || [0, 0, 0]; if (!o || !!o.out !== !!c.out) { this.err.delete(c.id); c.px = c.x; c.py = c.y; c.pa = c.a; continue; }
      let n = [o.x + e[0] - c.x, o.y + e[1] - c.y, DK.turnTo(c.a, o.a + e[2])]; if (Math.hypot(n[0], n[1]) > 160) n = [0, 0, 0];
      this.err.set(c.id, n); c.px = c.x + (o.px ?? o.x) - o.x; c.py = c.y + (o.py ?? o.y) - o.y; c.pa = c.a + DK.turnTo(o.a, o.pa ?? o.a);
    }
    for (const t of this.ins.keys()) if (t < this.k - 5) this.ins.delete(t);
    this.w = w;
  }
  advance(now, on) {
    const w = this.w; if (!w) return; const goal = this.target(now);
    for (let i = 0; i < 12 && w.t + 1 <= goal && w.t < this.k + 45; i++) {
      const inp = { ...this.input }; this.ins.set(w.t + 1, inp); this.mine(w, inp);
      for (const c of w.cars) { c.px = c.x; c.py = c.y; c.pa = c.a; }
      DK.step(w, false, on);
    }
    this.a = DK.clamp(goal - w.t, 0, 1);
  }
  ease(dt) { const f = Math.exp(-9 * dt); for (const e of this.err.values()) { e[0] *= f; e[1] *= f; e[2] *= f; } }
};
if (typeof module !== 'undefined') module.exports = DK;
