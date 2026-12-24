// Movement, what kills you, and where your body ends up. No drawing and no network in here,
// so the browser, the server and the tests all use the same rules.
var PU = globalThis.PU || (globalThis.PU = {});
{
  const { W, H, tile, roomAt } = PU.level;
  const STEP = 1 / 60, RUN = 7, GRAVITY = 40, JUMP = 14, FALL = 17;
  const HALF = .3, TALL = .8;          // the climber
  const BODY = .62, THICK = .5;        // a body: half its width, and its height
  const NEAR = .001;

  const spawn = (tower, room) => ({ x: tower.rooms[room].start.x, y: tower.rooms[room].start.y, vx: 0, vy: 0, face: tower.rooms[room].flip ? -1 : 1, ground: true, on: null, late: 0, early: 0, held: false });

  // piles[room] is a list of bodies { id, x, y, cause }; x is the middle, y the underside.
  const near = (tower, piles, y) => { const r = roomAt(tower, y); return [piles[r - 1], piles[r], piles[r + 1]]; };

  function step(p, input, world) {
    const { tower, piles, time } = world;
    const want = input.dir * RUN, grip = p.ground ? 90 : 55;
    p.vx += Math.max(-grip * STEP, Math.min(grip * STEP, want - p.vx));
    if (input.dir) p.face = input.dir;
    if (input.jump && !p.held) p.early = .12;
    p.held = input.jump; p.early -= STEP; p.late -= STEP;
    p.jumped = false;
    if (p.early > 0 && p.late > 0) { p.vy = JUMP; p.early = p.late = 0; p.ground = false; p.jumped = true; }
    if (!input.jump && p.vy > 5) p.vy = 5;                       // let go early for a small hop
    p.vy = Math.max(-FALL, p.vy - GRAVITY * STEP);

    // sideways, against walls
    p.x += p.vx * STEP;
    const side = p.vx > 0 ? 1 : -1, edge = Math.floor(p.x + side * HALF);
    for (let y = Math.floor(p.y + NEAR); y <= Math.floor(p.y + TALL - NEAR); y++) {
      if (p.vx && tile(tower, edge, y) === '#') { p.x = side > 0 ? edge - HALF - NEAR : edge + 1 + HALF + NEAR; p.vx = 0; break; }
    }

    // up and down, against walls, ledges and bodies
    const was = p.y, wasGround = p.ground;
    p.y += p.vy * STEP; p.ground = false; p.on = null;
    const x0 = Math.floor(p.x - HALF), x1 = Math.floor(p.x + HALF);
    if (p.vy > 0) {
      const y = Math.floor(p.y + TALL);
      for (let x = x0; x <= x1; x++) if (tile(tower, x, y) === '#') { p.y = y - TALL - NEAR; p.vy = 0; break; }
    } else {
      let floor = -1;
      for (let y = Math.floor(was + NEAR) - 1; y >= Math.floor(p.y); y--) for (let x = x0; x <= x1; x++) {
        const c = tile(tower, x, y);
        if ((c === '#' || c === '=') && was >= y + 1 - .01 && p.y <= y + 1) floor = Math.max(floor, y + 1);
      }
      for (const pile of near(tower, piles, p.y)) if (pile) for (const b of pile) {
        const top = b.y + THICK;
        if (Math.abs(b.x - p.x) < BODY + HALF - .1 && was >= top - .01 && p.y <= top && top > floor) { floor = top; p.on = b; }
      }
      if (floor >= 0) { p.landed = !wasGround && p.vy < -6; p.y = floor; p.vy = 0; p.ground = true; p.late = .09; }
    }
    return deadly(p, tower, piles, time);
  }

  function spiked(p, tower) {
    const l = p.x - HALF, r = p.x + HALF, b = p.y, t = p.y + TALL;
    for (let y = Math.floor(b); y <= Math.floor(t); y++) for (let x = Math.floor(l); x <= Math.floor(r); x++) {
      const c = tile(tower, x, y);
      if ((c === '^' && b < y + .4 && r > x + .1 && l < x + .9) || (c === '>' && l < x + .35 && t > y + .08 && b < y + .92) || (c === '<' && r > x + .65 && t > y + .08 && b < y + .92)) return true;
    }
    return false;
  }

  function beamed(p, tower, piles) {
    const l = p.x - HALF, r = p.x + HALF, b = p.y, t = p.y + TALL, room = tower.rooms[roomAt(tower, p.y)], pile = piles[room.index] || [];
    for (let i = 0; i < room.beams.length; i++) {
      const m = beamAt(room, i, pile);
      if (b < m.y + .06 && t > m.y - .06 && r > m.x0 && l < m.x1) return 'beam' + i;
    }
    return null;
  }

  // Returns what killed the climber, or null.
  function deadly(p, tower, piles, time) {
    if (spiked(p, tower)) return 'spike';
    const l = p.x - HALF, r = p.x + HALF, b = p.y, t = p.y + TALL;
    const room = tower.rooms[roomAt(tower, p.y)], pile = piles[room.index] || [];
    for (let i = 0; i < room.saws.length; i++) {
      const s = sawAt(room, i, pile, time);
      if (s.jammed) continue;
      const dx = Math.max(l - s.x, 0, s.x - r), dy = Math.max(b - s.y, 0, s.y - t);
      if (dx * dx + dy * dy < (s.r * .88) ** 2) return 'saw' + i;
    }
    const beam = beamed(p, tower, piles); if (beam) return beam;
    for (let i = 0; i < room.stomps.length; i++) {
      const s = stompAt(room, i, pile, time);
      if (r > s.x + .08 && l < s.x + s.w - .08 && t > s.y) return 'stomp' + i;
    }
    return null;
  }

  const count = (pile, cause) => { let n = 0; for (const b of pile) if (b.cause === cause) n++; return n; };

  function sawAt(room, i, pile, time) {
    const s = room.saws[i], ate = count(pile, 'saw' + i), jammed = ate >= s.eats, span = s.b - s.a;
    const t = ((time + s.phase) * s.speed) % (2 * span);
    return { x: jammed ? s.a : s.a + (t < span ? t : 2 * span - t), y: s.y, r: s.r, ate, eats: s.eats, jammed };
  }

  function beamAt(room, i, pile) {
    const m = room.beams[i]; let x0 = 1, x1 = W - 1, stop = null;
    for (const b of pile) if (Math.abs(b.y + THICK / 2 - m.y) < .3) {
      if (m.dir > 0 && b.x < x1) { x1 = b.x; stop = b; } else if (m.dir < 0 && b.x > x0) { x0 = b.x; stop = b; }
    }
    return { y: m.y, dir: m.dir, x0, x1, stop };
  }

  // Waits up high, slams down onto its pile, rests, and climbs back.
  function stompAt(room, i, pile, time) {
    const s = room.stomps[i]; let low = s.low;
    for (const b of pile) if (b.cause === 'stomp' + i) low = Math.max(low, b.y + THICK);
    low = Math.min(low, s.high - 2);
    const t = (time + s.phase) % 3.1, d = s.high - low;
    const y = t < 1.5 ? s.high : t < 1.7 ? s.high - d * ((t - 1.5) / .2) ** 2 : t < 2.1 ? low : low + d * ((t - 2.1) / 1);
    return { x: s.x, w: s.w, y, low, high: s.high, warn: t > 1.1 && t < 1.5 };
  }

  // Where a body comes to rest, given where the climber was and what killed them.
  function lay(tower, piles, at, cause) {
    const room = tower.rooms[roomAt(tower, at.y)], pile = piles[room.index] || [];
    let { x, y } = at;
    const drop = () => {
      let best = room.base + 1;
      for (let ty = Math.floor(y + .3); ty >= room.base; ty--) if ([x - .3, x + .3].some(e => '#='.includes(tile(tower, Math.floor(e), ty))) && ty + 1 <= y + .3) { best = ty + 1; break; }
      for (const b of pile) { const top = b.y + THICK; if (Math.abs(b.x - x) < .85 && top > best && b.y <= y + .3) best = top; }
      return best;
    };
    if (cause === 'spike') {
      let hit = null;
      for (let ty = Math.floor(y); ty <= Math.floor(y + TALL); ty++) for (let tx = Math.floor(x - HALF); tx <= Math.floor(x + HALF); tx++) {
        const c = tile(tower, tx, ty);
        if (c === '^' && (!hit || hit.c !== '^')) hit = { c, tx, ty }; else if ((c === '<' || c === '>') && !hit) hit = { c, tx, ty };
      }
      if (!hit) return null;
      if (hit.c === '^') y = hit.ty; else { x = hit.c === '>' ? hit.tx + BODY + .02 : hit.tx + 1 - BODY - .02; y -= .2; }
    } else if (cause.startsWith('saw')) {
      const s = room.saws[+cause.slice(3)]; if (!s || x < s.a - 1.6 || x > s.b + 1.6 || Math.abs(y - s.y) > 2) return null;
      y = drop();
    } else if (cause.startsWith('beam')) {
      const m = room.beams[+cause.slice(4)]; if (!m || y > m.y + .3 || y + TALL < m.y - .3) return null;
      y = m.y - THICK / 2;
    } else if (cause.startsWith('stomp')) {
      const s = room.stomps[+cause.slice(5)]; if (!s || x < s.x - .5 || x > s.x + s.w + .5) return null;
      x = Math.max(s.x + .5, Math.min(s.x + s.w - .5, x)); y = drop();
      if (y > s.high - 2) return null;
    } else return null;
    const round = v => Math.round(v * 100) / 100;
    return { room: room.index, x: round(Math.max(1 + BODY, Math.min(W - 1 - BODY, x))), y: round(y), cause };
  }

  PU.sim = { STEP, HALF, TALL, BODY, THICK, spawn, step, deadly, spiked, beamed, sawAt, beamAt, stompAt, lay };
}
