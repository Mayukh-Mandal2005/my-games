// The physics. No browser code and no networking: step(world) moves everything by 1/60 of a second.
// The host runs it for real. Every other player runs the same code to guess ahead, so their own
// person answers at once instead of waiting for the network (see sync.js).
// `boss` is true only on the host: it alone decides who gets hurt, who is out and who is moved.
var NR = globalThis.NR || (globalThis.NR = {});
{
  const DT = 1 / 60, { hypot, atan2, cos, sin, min, max, abs, floor, round, PI } = Math;
  const HP = 6, SHOTS = 5, RUN = 370, GRAVITY = 2200, JUMP = 820, SHOT_SPEED = 950, MAX_BALLS = 90, NEVER = -999;
  const clamp = (v, a, b) => max(a, min(b, v)), turnTo = (a, b) => atan2(sin(b - a), cos(b - a));
  // A dice roll that comes out the same in every browser for the same number.
  const dice = n => { const v = sin(n * 127.1 + 311.7) * 43758.5453; return v - floor(v); };

  const newOne = (id, k) => ({
    id, k, x: 800, y: 300, vx: 0, vy: 0, f: 1, a: 0,          // place, speed, facing, aim
    ix: 0, iy: 0, j: 0, s: 0,                                 // what the player is pressing: direction, jump, shoot
    jh: 0, jb: 0, co: 0, jl: 1, ju: 0, dr: 0,                 // jumping: held, asked for, just left the ground, spare jumps, rising, dropping
    cd: 0, am: SHOTS, rl: 0, hp: HP, iv: 0, out: 0,           // shooting and health
    sz: 1, fz: 0, hid: 0, rv: 0, st: 0,                       // size, frozen, hidden, reversed, standing still
    by: 0, byT: NEVER, rc: [],                                // who hit them last, and when each rule last caught them
  });
  const newWorld = () => ({ t: 1, ph: 'lobby', end: 0, age: 0, fast: 0, map: 0, law: [], lit: [], folk: [], balls: [], bombs: [], pot: null, ev: [], n: 1 });
  const free = w => w.ph === 'lobby' || w.ph === 'over';
  const event = (w, kind, a, b = 0) => { w.ev.push([w.n++, kind, a, b]); if (w.ev.length > 14) w.ev.shift(); };
  const halfWide = c => 19 * c.sz, tall = c => 56 * c.sz, middle = c => c.y - 30 * c.sz;
  const alive = w => w.folk.filter(c => !c.out);

  // The rules in force, sorted for quick use: law.place.ice is true, law.when.jump is a list of [slot, effect].
  let lawKey = null, lawNow = null;
  const lawOf = w => {
    const key = w.law.join('|'); if (key === lawKey) return lawNow;
    const law = { place: {}, when: {} };
    w.law.forEach((r, slot) => { if (r.includes('>')) { const [a, b] = r.split('>'); (law.when[a] ||= []).push([slot, b]); } else law.place[r] = true; });
    lawKey = key; return lawNow = law;
  };

  // After a while the water tank bursts and the street floods, so no round can last for ever.
  const floodAt = w => w.ph === 'lobby' || w.ph === 'over' ? 9999 : NR.H + 20 - max(0, w.age - (w.law.includes('leak') ? 700 : 2400)) * .5;
  const windAt = w => { const v = sin(w.age * .011); return abs(v) < .25 ? 0 : v; };

  // ---------------- one step ----------------
  function step(w, boss, on) {
    w.t++;
    if (w.ph === 'ready' && w.t >= w.end) { w.ph = 'play'; w.age = 0; }
    if (w.ph === 'ready') return;
    const pace = w.ph === 'play' && w.fast ? 2 : 1; w.age += pace;
    const law = lawOf(w), map = NR.MAPS[w.map];
    for (const c of w.folk) c.out ? kite(w, c, on) : person(w, c, law, map, boss, on);
    touching(w, law, boss);
    moveBalls(w, law, map, boss, on);
    crackers(w, map, boss, on);
    if (!free(w)) weather(w, law, boss, pace);
  }

  function person(w, c, law, map, boss, on) {
    const P = law.place, wet = c.y > floodAt(w) + 10;
    for (const k of ['cd', 'iv', 'fz', 'hid', 'rv', 'dr', 'jb', 'co']) if (c[k] > 0) c[k]--;
    const ice = P.ice && !wet, grounded = c.co > 5, dir = c.fz ? 0 : c.rv ? -c.ix : c.ix;

    // left and right
    if (abs(dir) > .15) {
      const want = dir * RUN * (P.fast ? 1.5 : 1) * (c.sz < .85 ? 1.15 : c.sz > 1.5 ? .85 : 1), carried = abs(c.vx) > abs(want) && c.vx * want > 0;
      const grip = carried ? 700 : grounded ? (ice ? 560 : 4200) : 2700;
      c.vx += clamp(want - c.vx, -grip * DT, grip * DT); c.f = dir < 0 ? -1 : 1;
    } else { const grip = grounded ? (ice ? 60 : 3400) : 420; c.vx -= clamp(c.vx, -grip * DT, grip * DT); }
    if (P.wind && !free(w)) c.vx += windAt(w) * (grounded ? 520 : 950) * DT;

    // jumping: a press counts for a moment before landing, and for a moment after walking off an edge
    if (c.j && !c.jh) c.jb = 7;
    c.jh = c.j;
    if (c.jb && !c.fz) {
      const first = c.co > 0 || wet;
      if (first || c.jl > 0) {
        c.vy = first ? -JUMP : -JUMP * .9; if (!first) c.jl--;
        c.jb = c.co = 0; c.ju = 1; on?.jump?.(c); fire(w, c, 'jump', law, boss);
      }
    }
    if (c.ju && !c.j && c.vy < -260) c.vy *= .86; // let go early for a smaller jump
    if (c.vy >= 0) c.ju = 0;
    if (c.iy > .6 && c.co > 0 && map.lines.some(l => abs(l[1] - c.y) < 2)) { c.dr = 12; c.co = 0; } // press down to drop through a washing line

    c.vy = min(1150, c.vy + GRAVITY * (P.moon ? .4 : 1) * (wet ? .35 : 1) * DT);
    if (wet) { c.vy *= .95; c.vx *= .96; }
    const speed = hypot(c.vx, c.vy); if (speed > 1500) { c.vx *= 1500 / speed; c.vy *= 1500 / speed; }

    const hw = halfWide(c), was = c.y, wasX = c.x; c.x += c.vx * DT;
    for (const [sx, sy, sw] of map.roofs) {
      if (c.y <= sy + 1 || c.x + hw <= sx || c.x - hw >= sx + sw) continue;
      if (c.y < sy + 9) { c.y = sy; continue; } // a small step up
      c.x = wasX < sx + sw / 2 ? sx - hw : sx + sw + hw; c.vx = 0; c.jl = max(c.jl, 1); // walls give the spare jump back
    }
    if (P.wrap) c.x = (c.x + NR.W) % NR.W;
    else if (c.x < hw || c.x > NR.W - hw) { c.x = clamp(c.x, hw, NR.W - hw); c.vx = 0; }

    c.y += c.vy * DT;
    if (c.vy >= 0) {
      const lands = ([sx, sy, sw]) => c.x + hw * .8 > sx && c.x - hw * .8 < sx + sw && was <= sy + .5 && c.y >= sy;
      const floor = map.roofs.find(lands) || !c.dr && map.lines.find(lands);
      if (floor) {
        const hard = c.vy; c.y = floor[1]; c.vy = 0; c.jl = 1;
        if (hard > 260) { on?.land?.(c, hard); fire(w, c, 'land', law, boss); }
        if (P.pogo && !c.fz && c.vy >= 0) { c.vy = c.j ? -960 : -640; c.co = 0; } else if (c.vy >= 0) c.co = 7;
      }
    }
    if (c.y < -220) { c.y = -220; c.vy = max(0, c.vy); }

    // standing still
    c.st = c.co > 5 && abs(c.vx) < 25 && !c.fz && !free(w) ? c.st + 1 : 0;
    if (c.st >= 45) { c.st = 0; fire(w, c, 'still', law, boss); }

    // shooting
    if (c.rl > 0) c.rl--; else if (c.am < SHOTS) { c.am++; c.rl = 15; }
    if (c.s && !c.cd && c.am > 0 && !c.fz) {
      c.cd = 13; c.am--; c.rl = 38;
      const r = 10 * clamp(c.sz, .8, 1.6) * (P.huge ? 2.5 : 1), v = P.slow ? 330 : SHOT_SPEED, back = P.kick ? 560 : 50;
      for (const spread of P.three ? [-.17, 0, .17] : [0]) shot(w, c, c.a + spread, v, r, law);
      c.vx -= cos(c.a) * back; c.vy -= sin(c.a) * back * .9; if (P.kick) c.ju = 0;
      c.hid = 0; on?.shoot?.(c); fire(w, c, 'shoot', law, boss);
    }

    if (!boss) return;
    if (c.y > NR.H + 90) { // fell into the street: climb back up, a little worse off
      hurt(w, c, 1, 0); if (!c.out) { place(w, c); event(w, 'fell', c.id); }
    } else if (wet && !c.iv) { c.iv = 40; hurt(w, c, 1, 0); }
  }
  function shot(w, c, a, v, r, law) {
    const reach = 34 * c.sz;
    w.balls.push({ x: c.x + cos(a) * reach, y: middle(c) + sin(a) * reach, vx: cos(a) * v, vy: sin(a) * v, by: c.id, k: c.k, r, n: law.place.bounce ? 5 : 0, l: law.place.slow ? 330 : 150, own: 1 });
    if (w.balls.length > MAX_BALLS) w.balls.shift();
  }

  // Players who are out fly over the terrace as kites, and can blow the others about.
  function kite(w, c, on) {
    const gone = w.t - c.out; if (c.cd > 0) c.cd--;
    if (gone < 40) { c.vy += 1500 * DT; c.x += c.vx * DT; c.y += c.vy * DT; return; }
    c.vx += (c.ix * 420 - c.vx) * .08; c.vy += (c.iy * 420 - c.vy) * .08;
    c.x = clamp(c.x + c.vx * DT, 30, NR.W - 30); c.y = clamp(c.y + c.vy * DT, 40, min(NR.H - 60, floodAt(w) - 30));
    if (c.s && !c.cd && w.ph === 'play') {
      c.cd = 75; w.balls.push({ x: c.x, y: c.y, vx: cos(c.a) * 620, vy: sin(c.a) * 620, by: c.id, k: -1, r: 24, n: 0, l: 55, own: 1 }); on?.puff?.(c);
    }
  }

  // ---------------- MOVE rules ----------------
  // How long before the same rule can catch the same person again, in steps.
  const REST = { swap: 55, warp: 55, ring: 45, heal: 90, ouch: 40, freeze: 95, bomb: 40 };
  function fire(w, c, what, law, boss) {
    if (free(w) || c.out) return;
    for (const [slot, effect] of law.when[what] || []) {
      if (w.t - (c.rc[slot] || NEVER) < (REST[effect] || 20)) continue;
      c.rc[slot] = w.lit[slot] = w.t; EFFECT[effect](w, c, law, boss);
    }
  }
  const EFFECT = {
    grow: (w, c) => { c.sz = min(2.1, c.sz * 1.22); },
    shrink: (w, c) => { c.sz = max(.5, c.sz * .82); },
    fly: (w, c) => { c.vy = -1080; c.ju = c.co = 0; },
    freeze: (w, c) => { c.fz = 42; },
    hide: (w, c) => { c.hid = 200; },
    mix: (w, c) => { c.rv = 150; },
    ring: (w, c, law) => { for (let i = 0; i < 8; i++) shot(w, c, i / 8 * 2 * PI + .39, 620, 9, law); },
    bomb: (w, c) => { if (w.bombs.length < 14) w.bombs.push({ x: c.x, y: c.y - 14, vx: c.vx * .3, vy: -260, at: w.t + 80, by: c.id }); },
    heal: (w, c, law, boss) => { if (boss && c.hp < HP + 2) { c.hp++; event(w, 'heal', c.id); } },
    ouch: (w, c, law, boss) => { if (boss) hurt(w, c, 1, 0, true); },
    warp: (w, c, law, boss) => { if (boss) { place(w, c); event(w, 'warp', c.id); } },
    swap: (w, c, law, boss) => {
      if (!boss) return; const others = alive(w).filter(o => o !== c); if (!others.length) return;
      const o = NR.pick(others); trade([c, o]); event(w, 'warp', c.id); event(w, 'warp', o.id);
    },
  };
  // Everyone in the list moves to the next one's place.
  function trade(list) {
    const at = list.map(c => [c.x, c.y, c.vx, c.vy]);
    list.forEach((c, i) => { [c.x, c.y, c.vx, c.vy] = at[(i + 1) % list.length]; c.iv = max(c.iv, 15); });
  }
  function place(w, c) { // somewhere dry, away from the others if possible
    const dry = NR.MAPS[w.map].spots.filter(s => s[1] < floodAt(w) - 40), away = s => min(...w.folk.map(o => o === c || o.out ? 999 : hypot(o.x - s[0], o.y - s[1])));
    const [x, y] = [NR.pick(dry), NR.pick(dry), NR.pick(dry)].filter(Boolean).sort((a, b) => away(b) - away(a))[0] || [800, 200];
    Object.assign(c, { x, y: y - 6, vx: 0, vy: 0, iv: 45, co: 0, ju: 0 });
  }

  // ---------------- getting hurt ----------------
  // A rule you set off yourself never takes your last drop: somebody else has to finish you.
  function hurt(w, c, n, by, self) {
    if (c.out || w.ph === 'done') return;
    if (by && by !== c.id) { c.by = by; c.byT = w.t; }
    event(w, 'hit', c.id, by);
    if (free(w)) return; // nobody is out while people warm up
    c.hp -= n; if (self && c.hp < 1) c.hp = 1;
    if (c.hp > 0) return;
    const from = c.by && w.t - c.byT < 300 && w.folk.some(o => o.id === c.by) ? c.by : 0;
    c.hp = 0; c.out = w.t; c.vy = -620; c.vx = clamp(c.vx, -300, 300); c.sz = 1; c.hid = c.fz = 0; event(w, 'out', c.id, from);
  }

  function touching(w, law, boss) {
    const list = alive(w);
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], gap = halfWide(a) + halfWide(b) - abs(a.x - b.x);
      if (gap <= 0 || a.y - tall(a) > b.y || b.y - tall(b) > a.y) continue;
      const top = a.y < b.y ? a : b, low = top === a ? b : a, overlap = top.y - (low.y - tall(low));
      if (top.vy > 120 && overlap < 26) { // landed on a head
        top.vy = -640; top.jl = 1; top.ju = 0;
        if (law.place.stomp && !low.iv) { low.iv = 26; if (boss) hurt(w, low, 1, top.id); }
      } else { const side = a.x < b.x ? -1 : 1, push = min(gap, 6) / 2; a.x += side * push; b.x -= side * push; }
      if (!boss || free(w)) continue;
      fire(w, a, 'bump', law, boss); fire(w, b, 'bump', law, boss);
      if (w.pot && w.t > w.pot.hold) for (const [p, q] of [[a, b], [b, a]]) if (w.pot.id === p.id) { w.pot.id = q.id; w.pot.hold = w.t + 40; event(w, 'pass', q.id); break; }
    }
  }

  // ---------------- colour in the air ----------------
  function moveBalls(w, law, map, boss, on) {
    const P = law.place, level = floodAt(w), list = alive(w);
    w.balls = w.balls.filter(b => {
      if (--b.l <= 0) { if (b.k >= 0) on?.splat?.(b); return false; }
      if (b.k >= 0) {
        if (!P.slow) b.vy += 520 * (P.moon ? .3 : 1) * DT;
        if (P.wind && !free(w)) b.vx += windAt(w) * 700 * DT;
        if (P.homing) {
          let near = null, best = 460; for (const c of list) if (c.id !== b.by && !c.hid) { const d = hypot(c.x - b.x, middle(c) - b.y); if (d < best) { best = d; near = c; } }
          if (near) { const v = hypot(b.vx, b.vy), a = atan2(b.vy, b.vx), t = a + clamp(turnTo(a, atan2(middle(near) - b.y, near.x - b.x)), -.065, .065); b.vx = cos(t) * v; b.vy = sin(t) * v; }
        }
      }
      b.x += b.vx * DT; b.y += b.vy * DT;

      if (b.k >= 0) {
        const wall = map.roofs.find(([sx, sy, sw]) => b.y > sy && b.x > sx && b.x < sx + sw);
        if (wall) {
          if (b.n <= 0) { on?.splat?.(b); return false; }
          b.n--; b.own = 0; on?.splat?.(b, true);
          if (b.y - b.vy * DT <= wall[1] + 2) { b.vy = -abs(b.vy) * .92; b.y = wall[1] - 1; } else { b.vx = -b.vx; b.x += 2 * b.vx * DT; }
        }
        if (b.x < 0 || b.x > NR.W) {
          if (P.wrap) { b.x = (b.x + NR.W) % NR.W; b.own = 0; } else if (b.n > 0) { b.n--; b.own = 0; b.vx = -b.vx; b.x = clamp(b.x, 1, NR.W - 1); } else { on?.splat?.(b); return false; }
        }
        if (b.y > min(NR.H + 60, level + 12)) return false;
      }

      for (const c of list) {
        if (c.id === b.by && b.own || c.out) continue;
        const dx = b.x - clamp(b.x, c.x - halfWide(c), c.x + halfWide(c)), dy = b.y - clamp(b.y, c.y - tall(c), c.y);
        if (dx * dx + dy * dy > b.r * b.r) continue;
        const v = hypot(b.vx, b.vy) || 1;
        if (b.k < 0) { c.vx += b.vx / v * 520; c.vy = min(c.vy, 0) - 260; c.co = 0; return false; }
        on?.splash?.(b, c); if (c.iv) return false;
        const power = 300 / max(.7, c.sz); c.vx += b.vx / v * power; c.vy = c.vy * .5 + b.vy / v * power * .5 - 170; c.ju = 0; c.iv = 32;
        if (boss) {
          const by = w.folk.find(o => o.id === b.by); hurt(w, c, 1, b.by);
          fire(w, c, 'hurt', law, boss); if (by && by !== c) fire(w, by, 'hit', law, boss);
        }
        return false;
      }
      return true;
    });
  }

  // ---------------- crackers ----------------
  function bang(w, x, y, by, boss, on) {
    on?.bang?.(x, y);
    for (const c of alive(w)) {
      const dx = c.x - x, dy = middle(c) - y, d = hypot(dx, dy) || 1; if (d > 150 + 20 * c.sz) continue;
      c.vx += dx / d * 620; c.vy += dy / d * 500 - 260; c.ju = c.co = 0;
      if (!c.iv) { c.iv = 26; if (boss) hurt(w, c, 1, by); }
    }
  }
  function crackers(w, map, boss, on) {
    w.bombs = w.bombs.filter(b => {
      if (w.t >= b.at) { bang(w, b.x, b.y, b.by, boss, on); return false; }
      const was = b.y; b.vy += 1700 * DT; b.x = clamp(b.x + b.vx * DT, 10, NR.W - 10); b.y += b.vy * DT;
      const floor = [...map.roofs, ...map.lines].find(([sx, sy, sw]) => b.x > sx && b.x < sx + sw && was <= sy - 9 && b.y >= sy - 10);
      if (floor) { b.y = floor[1] - 10; b.vy *= -.35; b.vx *= .7; }
      return b.y < NR.H + 60;
    });
  }

  // ---------------- PLACE rules that act by themselves ----------------
  function weather(w, law, boss, pace) {
    const P = law.place, list = alive(w), every = n => w.age % n < pace;
    if (P.rain && w.ph === 'play' && every(13)) {
      w.balls.push({ x: round(dice(w.t) * NR.W), y: -20, vx: 0, vy: 260, by: 0, k: floor(dice(w.t + .5) * 8), r: P.huge ? 24 : 11, n: P.bounce ? 3 : 0, l: 200, own: 0 });
      if (w.balls.length > MAX_BALLS) w.balls.shift();
    }
    if (P.magnet) for (const c of list) {
      let near = null, best = 9999; for (const o of list) if (o !== c) { const d = hypot(o.x - c.x, o.y - c.y); if (d < best) { best = d; near = o; } }
      if (near && best > 30) { c.vx += (near.x - c.x) / best * 1500 * DT; c.vy += (near.y - c.y) / best * 600 * DT; }
    }
    if (!boss || w.ph !== 'play') return;
    if (P.shuffle && every(360) && w.age > 100 && list.length > 1) { trade(list); for (const c of list) event(w, 'warp', c.id); w.lit[w.law.indexOf('shuffle')] = w.t; }
    if (P.potato) {
      const holder = w.pot && list.find(c => c.id === w.pot.id);
      if (w.pot && !holder) { w.pot = null; w.potNext = w.t + 120; }
      else if (holder && w.t >= w.pot.at) { w.pot = null; w.potNext = w.t + 200; event(w, 'bang', round(holder.x), round(middle(holder))); holder.iv = 0; hurt(w, holder, 1, 0); bang(w, holder.x, middle(holder), 0, boss); }
      else if (!w.pot && w.t > (w.potNext || 0) && w.age > 90 && list.length > 1) { const c = NR.pick(list); w.pot = { id: c.id, at: w.t + 440, hold: w.t + 30 }; event(w, 'pass', c.id); }
    } else w.pot = null;
  }

  // ---------------- the world as a short list of whole numbers, for the network ----------------
  const KEYS = ['id', 'k', 'x', 'y', 'vx', 'vy', 'f', 'a', 'ix', 'iy', 'j', 's', 'jh', 'jb', 'co', 'jl', 'ju', 'dr', 'cd', 'am', 'rl', 'hp', 'iv', 'out', 'sz', 'fz', 'hid', 'rv', 'st', 'by'];
  const FINE = { x: 10, y: 10, a: 1000, ix: 100, iy: 100, sz: 1000 };
  const pack = w => [w.t, w.ph, w.end, w.age, w.fast, w.map, w.law, w.lit.map(n => n || 0), w.pot && [w.pot.id, w.pot.at, w.pot.hold], w.ev,
    w.folk.map(c => [...KEYS.map(k => round((k === 'a' ? turnTo(0, c.a) : c[k]) * (FINE[k] || 1))), c.rc.map(n => n || 0)]),
    w.balls.map(b => [round(b.x), round(b.y), round(b.vx), round(b.vy), b.by, b.k, round(b.r), b.n, b.l, b.own]),
    w.bombs.map(b => [round(b.x), round(b.y), round(b.vx), round(b.vy), b.at, b.by])];
  const unpack = s => ({
    t: s[0], ph: s[1], end: s[2], age: s[3], fast: s[4], map: s[5] in NR.MAPS ? s[5] : 0, law: s[6].filter(NR.isRule), lit: s[7], pot: s[8] && { id: s[8][0], at: s[8][1], hold: s[8][2] }, ev: s[9], n: 0,
    folk: s[10].map(v => { const c = { byT: NEVER, rc: v[KEYS.length] }; KEYS.forEach((k, i) => { c[k] = v[i] / (FINE[k] || 1); }); return c; }),
    balls: s[11].map(([x, y, vx, vy, by, k, r, n, l, own]) => ({ x, y, vx, vy, by, k, r, n, l, own })),
    bombs: s[12].map(([x, y, vx, vy, at, by]) => ({ x, y, vx, vy, at, by })),
  });

  Object.assign(NR, { HP, SHOTS, newOne, newWorld, step, free, event, place, floodAt, windAt, halfWide, tall, middle, alive, lawOf, pack, unpack, turnTo, clamp, dice });
}
if (typeof module !== 'undefined') module.exports = NR;
