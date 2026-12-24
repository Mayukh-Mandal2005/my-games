// What makes it feel instant over the internet. A guest's browser runs the same physics slightly
// ahead of the host, using the guest's own controls. When news arrives from the host, it rewinds
// to that moment, replays the controls since then, and eases any small difference away.
var NR = globalThis.NR || (globalThis.NR = {});
NR.Guest = class {
  constructor(me) {
    this.me = me; this.w = null; this.newest = -1;          // the world as we guess it, and the step of the latest news
    this.offset = null; this.rtt = 80;                      // how the host's clock relates to ours, and the round trip in ms
    this.past = new Map(); this.err = new Map();            // our controls at each step, and the difference still being eased away
    this.input = { x: 0, y: 0, a: 0, j: 0, s: 0 }; this.a = 0;
  }
  pong(ms) { this.rtt += (Math.min(ms, 600) - this.rtt) * .3; }
  // The step we should be showing now: far enough ahead that our controls reach the host in time.
  target(now) { return this.offset + now * .06 + NR.clamp(this.rtt * .06 + 2, 2, 20); }
  press(w, i) { const c = i && w.folk.find(c => c.id === this.me); if (c) NR.press(c, i); }

  news(s, now) {
    if (!Array.isArray(s) || s[0] <= this.newest) return; // older than what we have
    const w = NR.unpack(s), base = w.t - now * .06, old = this.w; this.newest = w.t;
    if (this.offset === null || Math.abs(base - this.offset) > 20) this.offset = base;
    else this.offset += (base - this.offset) * (base > this.offset ? .25 : .04);

    const until = old ? Math.min(old.t, w.t + 24) : w.t, seen = new Map((old?.folk || []).map(c => [c.id, c]));
    while (w.t < until) { this.press(w, this.past.get(w.t + 1)); NR.step(w, false); }

    for (const c of w.folk) {
      const o = seen.get(c.id), e = this.err.get(c.id) || [0, 0];
      if (!o || !!o.out !== !!c.out) { this.err.delete(c.id); c.px = c.x; c.py = c.y; continue; }
      let gap = [o.x + e[0] - c.x, o.y + e[1] - c.y]; if (Math.hypot(...gap) > 150) gap = [0, 0]; // too far to slide: jump there
      this.err.set(c.id, gap); c.px = c.x + (o.px ?? o.x) - o.x; c.py = c.y + (o.py ?? o.y) - o.y;
    }
    for (const t of this.past.keys()) if (t < this.newest - 5) this.past.delete(t);
    this.w = w;
  }
  advance(now, on) {
    const w = this.w; if (!w) return; const goal = this.target(now);
    for (let i = 0; i < 12 && w.t + 1 <= goal && w.t < this.newest + 45; i++) {
      const input = { ...this.input }; this.past.set(w.t + 1, input); this.press(w, input);
      for (const c of w.folk) { c.px = c.x; c.py = c.y; }
      NR.step(w, false, on);
    }
    this.a = NR.clamp(goal - w.t, 0, 1);
  }
  ease(dt) { const f = Math.exp(-11 * dt); for (const e of this.err.values()) { e[0] *= f; e[1] *= f; } }
};
// Put a set of controls into a person's hands. They come from the network, so nothing is trusted.
NR.press = (c, i) => {
  const n = v => NR.clamp(Number(v) || 0, -100, 100) / 100;
  c.ix = n(i.x); c.iy = n(i.y); c.a = NR.clamp(Number(i.a) || 0, -3200, 3200) / 1000; c.j = i.j ? 1 : 0; c.s = i.s ? 1 : 0;
};
if (typeof module !== 'undefined') module.exports = NR;
