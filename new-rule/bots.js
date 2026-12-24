// Computer players. They only use the same controls a person has: a direction, an aim, jump and shoot.
var NR = globalThis.NR || (globalThis.NR = {});
{
  const { hypot, atan2, abs, sign, random, min, max } = Math;
  NR.think = (w, c, mind, gentle) => {
    if ((w.t + c.id * 3) % 6) return; // ten decisions a second, like a person's reactions
    c.j = c.s = 0; c.iy = 0;
    if (c.out) return haunt(w, c, mind);
    const foes = NR.alive(w).filter(o => o !== c && !(o.hid && random() < .9)), map = NR.MAPS[w.map], level = NR.floodAt(w);

    // Who to go for: somebody close, and mostly stick with them.
    let foe = foes.find(o => o.id === mind.foe);
    if (!foe || random() < .03) foe = foes.sort((a, b) => hypot(a.x - c.x, a.y - c.y) - hypot(b.x - c.x, b.y - c.y) + (random() - .5) * 260)[0];
    mind.foe = foe?.id;

    // Where to go: up when the water comes, away from a lit cracker, otherwise a good distance from the target.
    const flooding = level < NR.H - 10 && c.y > level - 260, fuse = w.bombs.find(b => abs(b.x - c.x) < 150 && abs(b.y - c.y) < 130), cracker = w.pot?.id === c.id;
    let goal = c.x, up = false;
    if (flooding) { const l = ledge(map, c); if (l) { goal = l; up = abs(l - c.x) < 90; } }
    else if (fuse) goal = c.x + sign(c.x - fuse.x || 1) * 200;
    else if (foe) {
      const dx = foe.x - c.x, far = cracker ? 0 : mind.far ||= 180 + random() * 240;
      if (random() < .05) mind.far = 120 + random() * 320;
      goal = abs(dx) > far ? foe.x : abs(dx) < far * .5 ? c.x - sign(dx || 1) * 120 : c.x + (mind.way ||= 1) * 90;
      if (random() < .06) mind.way = random() < .5 ? -1 : 1;
      if (foe.y < c.y - 110) { const l = ledge(map, c, foe.y - 60); if (l) { goal = l; up = abs(l - c.x) < 90; } }
      if (foe.y > c.y + 90 && random() < .3) c.iy = 1;
    }
    let dir = abs(goal - c.x) > 14 ? sign(goal - c.x) : 0;
    const ahead = c.x + dir * 60, roof = map.roofs.some(([x, y, l]) => ahead > x && ahead < x + l && y >= c.y - 6), drop = c.co > 0 && !roof && !map.lines.some(([x, y, l]) => ahead > x && ahead < x + l && y >= c.y - 6 && y < c.y + 260);
    if (NR.lawOf(w).when.still && !dir) dir = random() < .5 ? -1 : 1; // even computers know that rule
    c.ix = dir; mind.stuck = dir && abs(c.vx) < 30 ? (mind.stuck || 0) + 1 : 0;
    const danger = w.balls.some(b => b.by !== c.id && b.k >= 0 && hypot(b.x - c.x, b.y - c.y) < 190 && (c.x - b.x) * b.vx > 0);
    if (c.co > 0 ? up || drop || mind.stuck > 1 || danger && random() < .4 || random() < .025 : c.vy > 0 && c.jl > 0 && (up || drop || !roof || mind.stuck > 1)) c.j = 1;
    if (c.vy < -100 && !c.co) c.j = 1; // keep holding for a full jump

    // Shoot, with a person's aim: a little late and never quite steady.
    if (!foe) return;
    const d = hypot(foe.x - c.x, foe.y - c.y), lead = min(.5, d / 950) * .7, wobble = gentle ? .4 : .28;
    const tx = foe.x + foe.vx * lead - c.x, ty = NR.middle(foe) + foe.vy * lead * .4 - NR.middle(c) - (w.law.includes('slow') ? 0 : d * d / 3600);
    const aim = atan2(ty, tx) + (random() - .5) * wobble; c.a += NR.turnTo(c.a, aim) * .75;
    const clear = !map.roofs.some(([x, y, l]) => [.25, .5, .75].some(f => { const px = c.x + (foe.x - c.x) * f, py = NR.middle(c) + (NR.middle(foe) - NR.middle(c)) * f; return px > x && px < x + l && py > y; }));
    if (clear && d < 850 && c.am > (mind.save || 0) && random() < (gentle ? .13 : .22)) { c.s = 1; mind.save = random() < .3 ? 2 : 0; }
  };
  // The nearest point to stand under to reach a higher surface.
  function ledge(map, c, no = -999) {
    let best = null, cost = 1e9;
    for (const [x, y, l] of [...map.lines, ...map.roofs]) {
      const rise = c.y - y; if (rise < 40 || rise > 250 || y < no - 80) continue;
      const px = max(x + 30, min(x + l - 30, c.x)), d = abs(px - c.x) + rise * .2; if (d < cost) { cost = d; best = px; }
    }
    return best;
  }
  function haunt(w, c, mind) { // out: float after somebody and blow at them
    const prey = NR.alive(w)[c.id % max(1, NR.alive(w).length)]; if (!prey) return void (c.ix = 0);
    const dx = prey.x + (mind.side ||= random() < .5 ? -220 : 220) - c.x, dy = prey.y - 170 - c.y; c.ix = abs(dx) > 40 ? sign(dx) * .7 : 0; c.iy = abs(dy) > 40 ? sign(dy) * .7 : 0;
    c.a = atan2(NR.middle(prey) - c.y, prey.x - c.x); if (random() < .05) c.s = 1;
  }
}
if (typeof module !== 'undefined') module.exports = NR;
