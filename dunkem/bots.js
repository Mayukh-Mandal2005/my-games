// Computer players. They only set the same three controls a person has: a direction and the ram button.
var DK = globalThis.DK || (globalThis.DK = {});
{
  const { hypot, atan2, cos, sin, random, abs } = Math;
  // `spare`: people the computers leave alone for now, so a new player can find the controls.
  DK.think = (w, c, mind, gentle, spare = []) => {
    if ((w.t + c.id * 3) % 7) return; // about nine decisions a second, like a person's reactions
    const go = (x, y, f = 1) => { const d = hypot(x, y) || 1; c.ix = x / d * f; c.iy = y / d * f; };
    c.rm = 0;
    if (c.out) {
      if (random() < .05) mind.way = random() < .5 ? -1 : 1;
      const a = atan2(c.y, c.x), prey = w.cars.find(q => !q.out && abs(DK.turnTo(a, atan2(q.y, q.x))) < .3);
      go(-sin(a) * (mind.way || 1), cos(a) * (mind.way || 1), .6); if (prey && random() < .12) c.rm = 1; return;
    }
    const pad = Math.min(62, w.R * .3), look = [c.x + c.vx * .42, c.y + c.vy * .42];
    if (!DK.onBiscuit(w, look[0], look[1], pad, true) || !DK.onBiscuit(w, c.x, c.y, pad * .7, true)) {
      let x = -c.x, y = -c.y; for (const b of w.bites) { const d = hypot(c.x - b.x, c.y - b.y); if (d < b.r + 130) { x += (c.x - b.x) / d * 260; y += (c.y - b.y) / d * 260; } }
      return go(x, y);
    }
    const near = w.items.map(q => [hypot(q.x - c.x, q.y - c.y), q]).filter(q => q[0] < 260 && DK.onBiscuit(w, q[1].x, q[1].y, 30, true)).sort((a, b) => a[0] - b[0])[0];
    if (near) return go(near[1].x - c.x, near[1].y - c.y);
    const shy = spare.length && w.cars.find(q => spare.includes(q.id) && !q.out && hypot(q.x - c.x, q.y - c.y) < 190);
    if (shy) { const s = shy.x * c.y - shy.y * c.x > 0 ? 1 : -1; return go((c.x - shy.x) * .6 - c.y * s, (c.y - shy.y) * .6 + c.x * s, .7); } // around them, not through them
    // Go for whoever is close, and rather someone who is near an edge.
    let prey = w.cars.find(q => q.id === mind.prey && !q.out && !q.jm && !spare.includes(q.id));
    if (!prey || random() < .06) prey = w.cars.filter(q => q !== c && !q.out && !spare.includes(q.id)).sort((a, b) => score(a) - score(b))[0];
    function score(q) { return hypot(q.x - c.x, q.y - c.y) - hypot(q.x, q.y) * .5 + (q.big && !c.big ? 400 : 0) + random() * 160; }
    if (!prey) return go(-c.x, -c.y, .4);
    mind.prey = prey.id;
    const dx = prey.x + prey.vx * .2 - c.x, dy = prey.y + prey.vy * .2 - c.y, d = hypot(dx, dy), aim = atan2(dy, dx) + (random() - .5) * .35;
    go(cos(aim), sin(aim), .85);
    if (!c.cd && d < 190 && abs(DK.turnTo(c.a, aim)) < .3 && DK.onBiscuit(w, c.x + cos(c.a) * 170, c.y + sin(c.a) * 170, 12, true) && random() < (gentle ? .07 : .16)) c.rm = 1;
  };
}
if (typeof module !== 'undefined') module.exports = DK;
