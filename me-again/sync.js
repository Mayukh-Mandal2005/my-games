// What makes it feel instant over the internet. A guest's browser runs the same world slightly
// ahead of the host, using the guest's own controls. When news arrives from the host, it rewinds
// to that moment, replays the controls since then, and eases any small difference away.
var MA = globalThis.MA || (globalThis.MA = {});
MA.Guest = class {
  constructor(me) { this.me = me; this.w = null; this.newest = -1; this.off = null; this.rtt = 80; this.sent = new Map(); this.err = new Map(); this.input = { x: 0, y: 0, a: 0, f: 0, d: 0 }; this.part = 0; this.tapes = { mid: 0, list: [] }; }
  pong(ms) { this.rtt += (Math.min(ms, 600) - this.rtt) * .3; }
  // Recordings of past selves arrive once, after each round, and are kept for the whole match.
  addTapes(m) { if (m.mid !== this.tapes.mid) this.tapes = { mid: m.mid, list: [] }; m.list.forEach((s, i) => { this.tapes.list[m.at + i] = MA.unpackTape(s); }); }
  target(now) { return this.off + now * .06 + MA.clamp(this.rtt * .06 + 2, 2, 20); }
  steer(w, i) { const p = w.people.find(p => p.id === this.me); if (p && i) { p.ix = i.x / 100; p.iy = i.y / 100; p.a = i.a / 1000; p.fire = i.f; p.dash = i.d; } }
  news(s, now) {
    if (!Array.isArray(s) || s[0] <= this.newest) return; // older than what we have
    const w = MA.unpack(s, this.tapes), base = w.t - now * .06; this.newest = w.t;
    this.off = this.off === null || Math.abs(base - this.off) > 20 ? base : this.off + (base - this.off) * (base > this.off ? .25 : .04);
    const old = this.w, till = old ? Math.min(old.t, w.t + 24) : w.t, seen = new Map((old?.people || []).map(p => [p.id, p]));
    while (w.t < till) { this.steer(w, this.sent.get(w.t + 1)); MA.step(w, false); }
    for (const p of w.people) {
      const o = seen.get(p.id), e = this.err.get(p.id) || [0, 0]; if (!o || old.round !== w.round || old.ph !== w.ph && w.ph !== 'play') { this.err.delete(p.id); p.px = p.x; p.py = p.y; continue; }
      let n = [o.x + e[0] - p.x, o.y + e[1] - p.y]; if (Math.hypot(...n) > 150) n = [0, 0];
      this.err.set(p.id, n); p.px = p.x + (o.px ?? o.x) - o.x; p.py = p.y + (o.py ?? o.y) - o.y;
    }
    for (const t of this.sent.keys()) if (t < this.newest - 5) this.sent.delete(t);
    this.w = w;
  }
  advance(now, on) {
    const w = this.w; if (!w) return; const goal = this.target(now);
    for (let i = 0; i < 12 && w.t + 1 <= goal && w.t < this.newest + 45; i++) {
      const inp = { ...this.input }; this.sent.set(w.t + 1, inp); this.steer(w, inp);
      for (const p of w.people) { p.px = p.x; p.py = p.y; }
      MA.step(w, false, on);
    }
    this.part = MA.clamp(goal - w.t, 0, 1);
  }
  ease(dt) { const f = Math.exp(-9 * dt); for (const e of this.err.values()) { e[0] *= f; e[1] *= f; } }
};
if (typeof module !== 'undefined') module.exports = MA;
