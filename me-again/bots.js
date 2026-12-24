// Computer players. They only set the same controls a person has: a direction, an aim, shoot and dash.
var MA = globalThis.MA || (globalThis.MA = {});
{
  const { hypot, atan2, cos, sin, random, abs, PI } = Math;
  // Everyone who can be shot at right now, with where they are and where they are heading.
  MA.targets = (w, p) => [
    ...w.people.filter(q => !w.solo && q.id !== p.id && !q.out),
    ...w.past.filter(g => MA.here(w, g) && (w.solo || g.tape.id !== p.id)).map(g => MA.at(g.tape, w.age)),
  ];
  // The angle that hits somebody who keeps walking the way they are walking.
  MA.leadTo = (p, q) => { const t = hypot(q.x - p.x, q.y - p.y) / MA.SHOT; return atan2(q.y + q.vy * t * .85 - p.y, q.x + q.vx * t * .85 - p.x); };

  MA.think = (w, p, mind, skill = .5) => {
    if ((w.t + p.id * 2) % 6) return; // ten decisions a second, like a person's reactions
    p.fire = p.dash = 0;
    const go = (x, y) => { const d = hypot(x, y) || 1; p.ix = x / d; p.iy = y / d; };

    // Is a shot about to land? Step aside, or dash if it is close.
    for (const s of w.shots) {
      if (w.solo ? s.from === w.round : s.id === p.id) continue;
      const dx = p.x - s.x, dy = p.y - s.y, along = dx * cos(s.a) + dy * sin(s.a), off = dy * cos(s.a) - dx * sin(s.a);
      if (along < 0 || along > 230 || abs(off) > 36 || random() > .35 + skill * .6) continue;
      const side = off < 0 ? -1 : 1; go(-sin(s.a) * side, cos(s.a) * side); if (along < 120 && !p.dashWait && random() < skill) p.dash = 1; return;
    }

    const list = MA.targets(w, p).map(q => ({ q, d: hypot(q.x - p.x, q.y - p.y) })).sort((a, b) => a.d - b.d), seen = list.find(o => o.d < 560 && MA.clear(w, p.x, p.y, o.q.x, o.q.y));
    const lamp = w.solo && w.lamps.filter(l => l.on).sort((a, b) => hypot(a.x - p.x, a.y - p.y) - hypot(b.x - p.x, b.y - p.y))[0];
    // Walk somewhere that can be reached in a straight line: to a lamp, or around the nearest enemy.
    mind.left = (mind.left || 0) - 1;
    if (!mind.to || mind.left < 0 || hypot(mind.to[0] - p.x, mind.to[1] - p.y) < 30) {
      mind.left = 6 + random() * 8; mind.to = null; const goal = lamp || list[0]?.q || { x: 0, y: 0 }; let best = 1e9;
      if (lamp && MA.clear(w, p.x, p.y, lamp.x, lamp.y, MA.BODY)) mind.to = [lamp.x, lamp.y];
      else for (let i = 0; i < 10; i++) {
        const a = random() * 2 * PI, r = 70 + random() * 220, x = p.x + cos(a) * r, y = p.y + sin(a) * r; if (!MA.open(w, x, y, 26) || !MA.clear(w, p.x, p.y, x, y, MA.BODY)) continue;
        const far = hypot(goal.x - x, goal.y - y), score = (lamp ? far : abs(far - 230)) + random() * 90; if (score < best) { best = score; mind.to = [x, y]; }
      }
    }
    if (mind.to) go(mind.to[0] - p.x, mind.to[1] - p.y); else p.ix = p.iy = 0;

    if (seen) {
      p.a = MA.leadTo(p, seen.q) + (random() - .5) * (.6 - skill * .5);
      if (w.ph === 'play' && w.age > MA.SAFE - 20 && random() < (.05 + skill * .14) * (seen.d < 260 ? 1.8 : 1)) p.fire = 1;
    } else if (p.ix || p.iy) p.a = atan2(p.iy, p.ix);
  };
}
if (typeof module !== 'undefined') module.exports = MA;
