// Computer players. Each limb thinks for itself, sees only the world, and answers with what a
// person's finger would send: { on, x, y }, the pull measured from the shoulder or hip.
var FI = globalThis.FI || (globalThis.FI = {});
{
  const { abs, hypot, random } = Math, OFF = { on: 0, x: 0, y: 0 };
  // Glide the finger towards a spot instead of jumping there.
  const pull = (w, i, m, x, y, speed) => {
    const j = FI.joint(w, i), h = FI.at(w, i + 3); if (!m.on) { m.on = 1; m.x = h.x - j.x; m.y = h.y - j.y; }
    const dx = x - j.x - m.x, dy = y - j.y - m.y, d = hypot(dx, dy); if (d > speed) { m.x += dx / d * speed; m.y += dy / d * speed; } else { m.x += dx; m.y += dy; }
    return { on: 1, x: m.x, y: m.y, near: d < 10 };
  };
  const rest = (m, w, wait = 14) => { m.on = 0; m.till = w.t + wait + random() * wait; return OFF; };

  // Legs: the one behind steps past the other, but only when both are down and the body is steady.
  function walk(w, i, m, goal, stop) {
    const me = FI.at(w, i + 3), other = i === 2 ? 3 : 2, he = FI.at(w, other + 3), dir = goal > FI.at(w, 0).x ? 1 : -1;
    if (!m.on) {
      if (w.t < (m.till || 0) || !w.lim[other].at || !w.lim[i].at || abs(w.ln) > .16 || abs(goal - me.x) < 26) return OFF;
      const lead = i === 3 ? 1 : -1, ahead = (me.x - he.x) * dir; // a crab walk: lead foot out, back foot in
      if (lead === dir ? ahead > 70 : ahead > -40) return OFF;
      let to = he.x + dir * (lead === dir ? 84 : -30); if (lead === dir && (goal - to) * dir < 0) to = goal;
      for (let k = 0; k < 12 && (FI.petAt(w, to - 20) || FI.petAt(w, to + 20)); k++) to += dir * 12;
      if (stop?.(to)) return OFF; m.to = to; m.since = w.t; m.pet = FI.petAt(w, (to + me.x) / 2);
    }
    if (w.t - m.since > 75 || w.ln * w.ln > .2) return rest(m, w);
    const high = abs(me.x - m.to) > 24 ? 40 : 16, q = pull(w, i, m, m.to, FI.ground(w, m.to) - high, m.pet ? 4 : 5); return abs(me.x - m.to) < 9 ? rest(m, w, 6) : q;
  }

  // Move one foot sideways to a spot.
  const walk2 = (w, i, m, x) => { const o = w.lim[i === 2 ? 3 : 2], me = FI.at(w, i + 3); if (!m.on && (!o.at || w.t < (m.till || 0) || abs(w.ln) > .16)) return OFF; return abs(me.x - x) < 9 ? rest(m, w, 6) : pull(w, i, m, x, FI.ground(w, x) - 26, 6); };
  // A surprise comes before the job. Returns nothing when this limb can carry on.
  function interrupt(w, i, m) {
    const q = w.q; if (!q || q.k === 'chappal') return; const leg = FI.isLeg(i);
    if (q.k === 'sneeze' && (leg || w.job === 'climb') && w.t > q.t + 40) { if (!m.on) return OFF; if (w.t > q.end - 60) { m.top = 0; return rest(m, w, 4); } return; }
    if (q.k === 'quake' && leg) return m.on ? rest(m, w, 4) : OFF;
    if (q.k === 'itch') { const by = q.p > 3 ? 7 - q.p : q.p === 2 ? 1 : q.p === 3 ? 0 : w.lim[0].at ? 1 : 0; if (w.job === 'climb' || i !== by || w.t < q.t + 60) return; if (leg && !w.lim[q.p - 2].at) return OFF; const s = FI.itchSpot(w, q); return pull(w, i, m, s.x, s.y, 6); }
    if (q.k === 'gust' && !leg && w.job !== 'climb' && w.job !== 'puri') { const j = FI.joint(w, i); return pull(w, i, m, j.x - q.s * 70, j.y - 10, 5); }
    if (q.k !== 'call' || leg || i !== (q.h < 0 ? q.s > 0 ? 1 : 0 : q.h) || w.t < q.t + 40) return w.job === 'climb' && q.k === 'call' && !m.on ? OFF : undefined;
    if (w.job === 'climb' && w.lim.some((l, k) => k !== i && !l.at)) return m.on ? undefined : OFF;
    const p = q.h < 0 ? FI.pocket(w, q) : FI.ear(w, i); return pull(w, i, m, p.x, p.y, 6);
  }

  const brains = {
    alarm(w, i, m) {
      const c = FI.clocks(w)[w.s.hit]; if (!c) return OFF;
      if (FI.isLeg(i)) return walk(w, i, m, c[0] - 46);
      const j = FI.joint(w, i); if (i === 1 && hypot(c[0] - j.x, c[1] - j.y) < 125) return pull(w, i, m, c[0], c[1], 6); return OFF;
    },
    road(w, i, m) {
      const x = FI.at(w, 0).x, R = FI.ROAD, coming = k => { const c = w.s.cars[k]; return !!c && !!c.k && c.z > -.1 && !(c.stop && c.stop < FI.patience(w) - 100); };
      if (FI.isLeg(i)) return walk(w, i, m, R.end, to => { const k = Math.floor((to + 60 - R.from) / R.lane), now = Math.floor((x + 40 - R.from) / R.lane); return k !== now && k >= 0 && coming(k); });
      const k = Math.floor((x + 100 - R.from) / R.lane), c = w.s.cars[k]; // whoever is nearer raises a hand
      if (i === 1 && c && c.k && c.k < 4 && c.z > .1) { const h = FI.at(w, 1); return pull(w, i, m, h.x + 40, h.y - 84, 7); } return m.on ? rest(m, w) : OFF;
    },
    chai(w, i, m) {
      if (FI.isLeg(i)) return walk(w, i, m, FI.CHAI_END, () => abs(FI.tilt(w)) > .14);
      const a = FI.at(w, 3), b = FI.at(w, 4), j = FI.joint(w, i), mid = FI.at(w, 1).y + 44; if (abs(FI.tilt(w)) > .05 || abs((a.y + b.y) / 2 - mid) > 14) return pull(w, i, m, j.x, mid, 2.4); m.on = 0; return OFF;
    },
    puri(w, i, m) {
      const s = w.s, far = [0, 1].map(k => s.o[k].k ? (abs(s.o[k].x) > 118 ? abs(s.o[k].x) - 72 : 0) * FI.side(k) : 0), first = s.o[0].till < s.o[1].till ? 0 : 1;
      if (FI.isLeg(i)) return walk(w, i, m, far[first] || far[1 - first] || 0);
      if (s.h[i]) { const h = FI.at(w, 2); return pull(w, i, m, h.x, h.y + FI.MOUTH, 6); }
      const o = s.o[i], j = FI.joint(w, i); return o.k && w.t > o.t + 20 && hypot(o.x - j.x, o.y - j.y) < 124 ? pull(w, i, m, o.x, o.y, 6) : m.on ? rest(m, w, 5) : OFF;
    },
    bite(w, i, m) {
      const s = w.s, p = s.order[s.i], leg = FI.isLeg(i), stomp = p === 4 || p === 5; if (p === undefined) return OFF;
      if (w.t < s.from + FI.BUG_FLY + 24) return m.on ? rest(m, w, 4) : OFF; const q = FI.bugSpot(w, p);
      if (leg) return stomp ? i === p - 2 || !w.lim[p - 2].at ? OFF : pull(w, i, m, q.x, q.y, 6) : walk(w, i, m, p > 5 ? (p === 6 ? -88 : 88) : 0);
      const hand = p === 2 ? 1 : p === 3 ? 0 : p > 5 ? p - 6 : s.i % 2, j = FI.joint(w, i); return stomp || i !== hand || p > 5 && hypot(q.x - j.x, q.y - j.y) > 122 ? OFF : pull(w, i, m, q.x, q.y, 7);
    },
    goal(w, i, m) {
      const s = w.s, me = FI.at(w, i + 3), j = FI.joint(w, i); if (!FI.isLeg(i)) return OFF; if (s.fly || s.wait || abs(s.vx) > 1.2) { m.kick = 0; return m.on ? rest(m, w, 10) : OFF; } if (i === 2) return s.x - FI.joint(w, 3).x > 96 || m.on ? walk(w, i, m, s.x - 110) : OFF;
      if (!m.kick && (s.x - j.x > 96 || s.x < j.x + 6)) return walk(w, i, m, s.x - 40);
      if (!m.kick) { if (m.on) return rest(m, w, 4); if (!w.lim[2].at || w.t < (m.till || 0)) return OFF; m.kick = w.t; m.aim = -20 - random() * 90; }
      const age = w.t - m.kick; if (age < 26) return pull(w, i, m, s.x - 64, -34, 6); if (age < 50) return pull(w, i, m, s.x + 70, m.aim, 17); m.kick = 0; return rest(m, w, 20);
    },
    ball(w, i, m) {
      const s = w.s, q = s.order[s.i]; if (!q || w.t - s.from < 26) return m.on ? rest(m, w, 2) : OFF; const [x, y] = q, low = y > -100, want = low ? x < 0 ? 2 : 3 : x < 0 ? 0 : 1;
      if (i !== want) return OFF;
      if (m.ball !== s.i) { m.ball = s.i; m.bold = random() < .6; } const left = FI.ballFly(w) - (w.t - s.from), j = FI.joint(w, i), dx = x - j.x, dy = y - j.y, r = hypot(dx, dy) || 1; if (!m.bold) return pull(w, i, m, x, y, 7);
      return left > 22 ? pull(w, i, m, x - dx / r * 78, y - dy / r * 78 + (low ? 0 : 18), 6) : pull(w, i, m, x + dx / r * 40, y + dy / r * 40, 17); // wait near the ring, then swing through it
    },
    bus(w, i, m) {
      const s = w.s, L = w.lim[i], o = s.o, j = FI.joint(w, i), p = FI.busPush(w); if (FI.isLeg(i)) { const me = FI.at(w, i + 3), spot = FI.side(i) * 50; if (p) return m.on ? rest(m, w, 6) : OFF; return abs(me.x - spot) > 22 ? walk2(w, i, m, spot) : m.on ? rest(m, w) : OFF; }
      const mine = o.k && (o.x > 0 ? 1 : 0) === i; if (mine && (w.lim[1 - i].at || !p)) return hypot(o.x - j.x, o.y - j.y) < 126 ? pull(w, i, m, o.x, o.y, 7) : OFF;
      if (L.at) { m.on = 0; return OFF; } const x = FI.HANDLES[i ? 2 : 1] + (s.sw || 0), h = FI.at(w, i + 3); return hypot(h.x - x, h.y - FI.HANDLE_Y) < 22 ? (m.on = 0, OFF) : pull(w, i, m, x, FI.HANDLE_Y, 7);
    },
    pot(w, i, m) {
      if (FI.isLeg(i)) return OFF; const s = w.s, q = FI.pot(w), j = FI.joint(w, i), d = hypot(q.x - j.x, q.y - j.y); if ((q.x > 0 ? 1 : 0) !== i || s.cd) return m.on ? rest(m, w, 4) : OFF; return d < 128 ? pull(w, i, m, q.x, q.y, 15) : pull(w, i, m, j.x + FI.side(i) * 20, j.y - 50, 5);
    },
    climb(w, i, m) {
      const hs = FI.holds(w.seed), L = w.lim[i], me = FI.at(w, i + 3), leg = FI.isLeg(i);
      if (!m.on) {
        if (w.t < (m.till || 0) || w.lim.some((l, k) => k !== i && (!l.at || l.on))) return OFF;
        const stuck = w.t - Math.max(...w.lim.map(l => l.up)) > 100 && random() < .06, top = [0, -FI.CLIMB_TOP - 60], j = FI.joint(w, i); if (!leg && hypot(top[0] - j.x, top[1] - j.y) < 120) { m.top = 1; m.since = w.t; return pull(w, i, m, ...top, 5); }
        const low = [0, 1, 2, 3].filter(k => FI.isLeg(k) === leg).every(k => FI.at(w, k + 3).y <= me.y + 4), feetLag = FI.at(w, 5).y - FI.at(w, 0).y > 90 || FI.at(w, 6).y - FI.at(w, 0).y > 90;
        if (!stuck && !low && !(w.s.cr[L.at - 1] > 60)) return OFF; if (!stuck && !leg && feetLag && w.s.cr[L.at - 1] === undefined && random() < .97) return OFF;
        let best = null, score = -1e9; const px = FI.at(w, 0).x;
        hs.forEach((h, k) => { if (w.s.cr[k] > 100 || w.lim.some(l => l.at === k + 1)) return; const dx = h.x - j.x, dy = h.y - j.y, d = hypot(dx, dy); if (d > (leg ? 114 : 122) || h.y > me.y - (stuck ? -20 : 12) || stuck && abs(h.y - me.y) + abs(h.x - me.x) < 20 || leg && dy < 20) return; const s = -h.y - abs(h.x - px * .5 - FI.side(i) * (leg ? 30 : 46)) * .8 - (h.loose ? 25 : 0) - (FI.side(i) * dx < -30 ? 60 : 0); if (s > score) { score = s; best = h; } });
        if (!best) return OFF; m.to = [best.x, best.y]; m.since = w.t;
      }
      const to = m.top ? [0, -FI.CLIMB_TOP - 60] : m.to; if (w.t - m.since > 70) { m.top = 0; return rest(m, w, 8); }
      const q = pull(w, i, m, ...to, 6); return !m.top && hypot(me.x - to[0], me.y - to[1]) < 16 ? rest(m, w, 8) : q;
    },
    dance(w, i, m) {
      const s = w.s, p = FI.POSES[s.order[s.i]]; if (!p || w.t < s.from + 20 + i * 6) return OFF; const [x, y] = p[i], me = FI.at(w, i + 3);
      if (!FI.isLeg(i)) return pull(w, i, m, x, y, 6);
      if (y < 0) return w.t < s.due - 78 ? OFF : pull(w, i, m, x, y, 6);
      const o = w.lim[i === 2 ? 3 : 2]; if (m.on) return abs(me.x - x) < 9 ? rest(m, w, 4) : pull(w, i, m, x, -24, 6);
      return abs(me.x - x) < 14 || !o.at || abs(w.ln) > .2 || w.t > s.due - 85 && s.due > w.t + 0 && p.some(q => q[1] < 0) ? OFF : pull(w, i, m, x, -24, 6);
    },
  };
  FI.think = (w, i, m) => {
    if (m.seed !== w.seed) { for (const k in m) delete m[k]; m.seed = w.seed; } // a new job: forget what the old one was about
    if (w.limp || w.ph === 'done') { m.on = 0; m.top = 0; return OFF; } if (w.ph !== 'play') { m.on = 0; return OFF; } const first = interrupt(w, i, m); if (first) { m.by = 1; return first; } if (m.by) { m.by = m.on = m.top = m.kick = 0; } return brains[w.job]?.(w, i, m) || OFF; };
}
if (typeof module !== 'undefined') module.exports = FI;
