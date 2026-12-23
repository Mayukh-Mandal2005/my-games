/* Ring and Run: the rules. No drawing in here, so test.js can play the game without a screen.

   The runner moves forward by itself. `s` is how far along the beach something is, `x` is left/right,
   `y` is height. The sea is always `gap` metres behind the runner: when gap reaches 0 the run is over.

   The beach repeats in stages of 400 m:
     0 to 330    open sand, with bells and obstacles
     330 to 400  an island (high ground), with the Great Bell at 366                                      */
const Game = (() => {
  const STAGE = 400, SAND = 330, GREAT = 366, LAST = 4;      // LAST: ring this stage's Great Bell to win
  const EDGE = 4.6;                                          // how far left or right the runner can go
  const GRAVITY = 20, JUMP = 7.6, RAMP_JUMP = 9.8, BOUNCE = 8.2;
  const MAX_GAP = 24, PONY_TIME = 5;

  // ---- Difficulty. One row per stage; after the last row it keeps getting a little faster. ----
  const LEVELS = [
    { speed: 9.5,  drift: .35, hit: 3.6 },     // speed: metres a second.  drift: how fast the sea gains.
    { speed: 10.4, drift: .75, hit: 5 },   // hit: metres lost when you trip.
    { speed: 11.2, drift: 1.0, hit: 5.8 },
    { speed: 12.0, drift: 1.2, hit: 6.4 },
    { speed: 12.8, drift: 1.4, hit: 7 },
  ];
  const BELL_GAIN = .5;                                     // each bell pushes the sea back this far
  function level(k) {
    if (k < LEVELS.length) return LEVELS[k];
    const extra = k - LEVELS.length + 1, last = LEVELS[LEVELS.length - 1];
    return { speed: Math.min(18, last.speed + extra * .6), drift: last.drift + extra * .1, hit: Math.min(10, last.hit + extra * .3) };
  }

  // ---- Small helpers ----
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  function randomFrom(seed) {                                // same seed, same course: friends all play the same beach
    let a = seed * 7919 + 13;
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const stageOf = s => Math.max(0, Math.floor(s / STAGE));

  // ---- The ground ----
  function hill(s) { const u = s - stageOf(s) * STAGE; return s < 0 ? 0 : 4.5 * smooth(332, 350, u) * (1 - smooth(384, 400, u)); }
  function groundY(x, s) {                                   // height under a point on the running line
    let y = .5 + hill(s);
    for (const c of stage(stageOf(s)).channels) {
      const d = Math.abs(s - c.s) - c.half;
      if (d < .8) y = Math.min(y, .5 - 1.0 * (1 - smooth(-.6, .8, d)));
    }
    return y;
  }
  function seaLevel(s) {                                     // the tide swells round each island, then drains off the next beach
    const u = s - stageOf(s) * STAGE;
    return s < 0 ? 0 : 1.7 * smooth(338, 353, u) * (1 - smooth(363, 388, u));
  }

  // ---- Building a stage out of short patterns ----
  const cache = new Map();
  function stage(k) { if (!cache.has(k)) { cache.set(k, { items: [], channels: [] }); cache.set(k, build(k)); } return cache.get(k); }

  function build(k) {
    const rnd = randomFrom(k + 1), v = level(k).speed, q = v / 10, base = k * STAGE;
    const items = [], channels = [];
    const add = (type, s, x, more) => items.push({ id: k * 1000 + items.length, type, s: base + s, x, ...more });
    const bell = (s, x, y = 1.1) => add('bell', s, x, { y: y + .5 });
    // Bells drawn along the exact path of a jump, so following them is the lesson.
    const arc = (s0, x, vy, y0, n) => {
      const air = (vy + Math.sqrt(vy * vy + 2 * GRAVITY * y0)) / GRAVITY;
      for (let i = 0; i < n; i++) { const t = air * (i + .5) / n; bell(s0 + v * t, x, y0 + vy * t - GRAVITY * t * t / 2 + 1); }
    };
    const rock = (s, x, r = .9) => add('rock', s, x, { hw: r, hd: r * .8, h: r * 1.05 });
    const log = (s, x, hw) => add('log', s, x, { hw, hd: .4, h: .7 });
    const crab = (s, x, sway) => add('crab', s, x, { x0: x, sway, hw: .65, hd: .5, h: .7 });
    const hull = (s, x) => add('hull', s, x, { hw: 1.7, hd: 1.2, h: 3 });
    const post = (s, x) => add('post', s, x, { hw: .35, hd: .35, h: 3 });
    const ramp = (s, x) => { add('ramp', s, x, { hw: 1.5, hd: 2.2, h: 1.5 }); arc(s + 2.2, x, RAMP_JUMP, 1.5, 7); };
    const channel = (s, half = 1.4) => { channels.push({ s: base + s, half }); };
    const hop = (s, x, n = 4) => arc(s - v * JUMP / GRAVITY, x, JUMP, 0, n);     // jump whose top is right above s
    const line = (s, x, n, step = 2.2) => { for (let i = 0; i < n; i++) bell(s + i * step, x); };

    // Each pattern gets a start `s` and a side `m` (1 or -1), and returns how long it is.
    const P = {
      weave: (s, m) => { for (let i = 0; i < 9; i++) bell(s + i * 2.8 * q, Math.sin(i * .72) * 3 * m); return 26 * q; },
      side: (s, m) => { rock(s + 9 * q, m * 2.6, 1.1); rock(s + 10 * q, m * .3); line(s + 5 * q, m * -3, 5); return 19 * q; },
      log: (s, m) => { log(s + 10 * q, 0, 5.6); hop(s + 10 * q, m * 1.2); return 20 * q; },
      channel: (s, m) => { channel(s + 10 * q); hop(s + 10 * q, m * 1.5); return 20 * q; },
      ramp: (s, m) => { ramp(s + 8 * q, m * 2); rock(s + 15 * q, m * 1.6); rock(s + 16 * q, m * 3.4); return 27 * q; },
      slalom: (s, m) => { for (let i = 0; i < 3; i++) { const e = i % 2 ? -m : m, a = s + (7 + i * 11) * q; rock(a, e * 3, 1.2); rock(a + .6, e * .9); line(a - 2.2, -e * 2.9, 3); } return 36 * q; },
      crabs: (s, m) => { crab(s + 8 * q, m * 2, 1.6); crab(s + 15 * q, -m * 2, 1.6); line(s + 5 * q, -m * 3, 3); line(s + 12 * q, m * 3, 3); return 23 * q; },
      gate: (s, m) => { hull(s + 10 * q, m * 3); post(s + 10 * q, -m * 2.9); line(s + 6 * q, -m * .8, 5); return 20 * q; },
      halfLog: (s, m) => { log(s + 9 * q, m * 2.4, 2.4); rock(s + 9 * q, -m * 1.5); line(s + 6 * q, -m * 3.6, 4); return 19 * q; },
      twoLogs: (s, m) => { log(s + 9 * q, 0, 5.6); hop(s + 9 * q, 0); log(s + 21 * q, 0, 5.6); hop(s + 21 * q, m * 2); return 31 * q; },
      wide: (s, m) => { ramp(s + 8 * q, m * 1.5); channel(s + 8 * q + 7, 3.4); return 26 * q; },
      wetLog: (s, m) => { channel(s + 9 * q); hop(s + 9 * q, m * 2); log(s + 21 * q, 0, 5.6); hop(s + 21 * q, m * 2); return 31 * q; },
      posts: (s, m) => { for (let i = 0; i < 4; i++) { const a = s + (7 + i * 6) * q; post(a, m * (i % 2 ? 1.6 : -.2)); post(a, m * (i % 2 ? -3.4 : 4)); post(a, i % 2 ? m * 4.4 : -m * 3.8); } for (let i = 0; i < 4; i++) bell(s + (7 + i * 6) * q, m * (i % 2 ? -.9 : 1.9)); return 33 * q; },
    };
    const POOL = [
      ['side', 'weave', 'log', 'channel', 'ramp'],
      ['side', 'log', 'channel', 'ramp', 'slalom', 'crabs', 'weave'],
      ['gate', 'crabs', 'slalom', 'halfLog', 'ramp', 'channel', 'twoLogs', 'weave'],
      ['gate', 'wide', 'halfLog', 'twoLogs', 'crabs', 'slalom', 'wetLog', 'weave'],
      ['posts', 'wide', 'gate', 'wetLog', 'twoLogs', 'slalom', 'crabs', 'ramp'],
    ][Math.min(k, 4)];

    let s = 16, bag = [], ponyDone = k === 0;
    if (k === 0) {                                           // the first stretch is the lesson: left, right, jump
      line(16, -2.6, 5); line(33, 2.6, 5); log(58, 0, 5.6); hop(58, 0); s = 72;
      for (const [name, m] of [['weave', 1], ['side', 1], ['log', -1], ['side', -1], ['channel', 1], ['ramp', 1]]) s += P[name](s, m) + 4;
    }
    while (true) {
      if (!ponyDone && s > 130) { add('pony', s + 6, 0, { hw: 1.4, hd: 1, h: 3 }); line(s - 1, 0, 2); s += 12; ponyDone = true; }
      if (!bag.length) { bag = POOL.slice(); for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; } }
      const name = bag.pop(), before = items.length, chan = channels.length, len = P[name](s, rnd() < .5 ? 1 : -1);
      if (s + len > SAND - 8) { items.length = before; channels.length = chan; break; }
      s += len + (k < 2 ? 4 : 2) * q;
    }
    // The island: a guard of honour up to the Great Bell.
    for (let i = 0; i < 5; i++) for (const e of [-1, 1]) add('bell', 350 + i * 2.6, e * 1.6, { y: 1.6 });
    add('great', GREAT, 0, { hw: 99, hd: .5, h: 99 });
    items.sort((a, b) => a.s - b.s);
    return { items, channels };
  }

  // ---- A run ----
  function create(opts = {}) {
    const k = opts.stage || 0;                               // stage > 0 means carrying on from an island
    return {
      mode: 'run', time: 0, s: k ? k * STAGE - STAGE + GREAT + 2 : 0, x: 0, y: 0, vx: 0, vy: 0, grounded: true, speed: 0,
      gap: 22, bells: opts.bells || 0, best: 0, combo: 0, comboTime: 0, stage: k, cleared: k,
      taken: new Set(), stumble: 0, safe: 0, pony: 0, wading: false, onRamp: null,
      jumpAsk: 0, coyote: 0, teach: !!opts.teach, jumped: false, steered: false, slow: 1,
      mercy: Math.max(.6, 1 - (opts.fails || 0) * .13),      // each time the sea wins, the next try is a little kinder
      events: [],                                            // what just happened, for the picture and the sound
    };
  }
  const crabX = (it, t) => clamp(it.x0 + Math.sin(t * 1.7 + it.id) * it.sway, -4.2, 4.2);

  /* input: { steer: -1..1 } from keys, or { target: x } from a finger or mouse; jump() is asked for separately. */
  function askJump(g) { g.jumpAsk = .16; }

  function step(g, dt, input) {
    if (g.mode !== 'run') return;
    const k = stageOf(g.s), L = level(k), say = (type, it) => g.events.push({ type, it, x: g.x, y: g.y, s: g.s });

    // First-ever log: time stops until the player finds the jump.
    let want = 1;
    if (g.teach && !g.jumped) { const d = 58 - g.s; if (d < 5.2 && d > 0) want = d > 3.4 ? .05 : 0; }
    g.slow += (want - g.slow) * Math.min(1, dt * 14);
    if (want === 1 && g.slow > .98) g.slow = 1;
    const real = dt; dt *= g.slow; g.time += dt;

    // Forward
    g.pony = Math.max(0, g.pony - dt); g.stumble = Math.max(0, g.stumble - dt); g.safe = Math.max(0, g.safe - dt);
    let goal = L.speed;
    if (k > 0) goal = level(k - 1).speed + (L.speed - level(k - 1).speed) * smooth(0, 60, g.s - k * STAGE);
    if (g.pony > 0) goal *= 1.4; else if (g.stumble > 0) goal *= .5; else if (g.wading) goal *= .72;
    g.speed += (goal - g.speed) * Math.min(1, dt * (g.speed > goal ? 9 : 3.5));
    g.s += g.speed * dt;

    // Sideways
    let vx = 0;
    if (input.target != null) vx = clamp((clamp(input.target, -EDGE, EDGE) - g.x) * 14, -13, 13);
    else if (input.steer) vx = input.steer * 8.5;
    g.vx += (vx - g.vx) * Math.min(1, dt * 16); g.x = clamp(g.x + g.vx * dt, -EDGE, EDGE);
    if (Math.abs(g.vx) > 2) g.steered = true;

    // Up and down
    const floor = groundY(g.x, g.s), wet = seaLevel(g.s);
    g.jumpAsk = Math.max(0, g.jumpAsk - real); g.coyote = g.grounded ? .1 : Math.max(0, g.coyote - dt);
    if (g.jumpAsk > 0 && g.coyote > 0 && !g.onRamp) {
      g.vy = JUMP; g.grounded = false; g.coyote = 0; g.jumpAsk = 0; g.jumped = true; g.y = Math.max(g.y, .45); say('jump');
    }
    if (g.onRamp) {
      const r = g.onRamp, t = (g.s - (r.s - r.hd)) / (2 * r.hd);
      if (t >= 1 || Math.abs(g.x - r.x) > r.hw + .5) { g.vy = t >= 1 ? RAMP_JUMP : 0; g.grounded = false; g.coyote = 0; if (t >= 1) say('launch'); g.onRamp = null; }
      else g.y = .5 + r.h * t;
    }
    if (!g.onRamp) {
      if (g.grounded) { if (floor < g.y - .5) g.grounded = false; else g.y = floor; }
      if (!g.grounded) { g.vy -= GRAVITY * dt; g.y += g.vy * dt; if (g.y <= floor && g.vy <= 0) { g.y = floor; g.vy = 0; g.grounded = true; say('land'); } }
    }
    const wading = g.grounded && g.y < wet - .1;
    if (wading && !g.wading) { say('splash'); if (!g.pony) g.gap -= L.hit * .5 * g.mercy; }
    g.wading = wading;

    // Bumping into things
    for (const kk of [k, k + 1]) for (const it of stage(kk).items) {
      if (it.s > g.s + 4) break;
      if (it.s < g.s - 4 || g.taken.has(it.id)) continue;
      const up = g.y - .5 - hill(it.s);
      if (it.type === 'bell') {
        if (Math.abs(it.s - g.s) < 1 && Math.abs(it.x - g.x) < 1.25 && Math.abs(up + .9 - (it.y - .5)) < 1.35) {
          g.taken.add(it.id); g.bells++; g.combo = g.comboTime > 0 ? g.combo + 1 : 0; g.comboTime = 1.6; g.gap += BELL_GAIN; say('bell', it);
        }
        continue;
      }
      const ix = it.type === 'crab' ? crabX(it, g.time) : it.x;
      if (Math.abs(it.s - g.s) > it.hd + .3 || Math.abs(ix - g.x) > it.hw + .3) continue;
      if (it.type === 'great') { g.taken.add(it.id); ringGreat(g, kk, say); continue; }
      if (it.type === 'pony') { g.taken.add(it.id); g.pony = PONY_TIME; g.stumble = 0; say('pony', it); continue; }
      if (it.type === 'ramp') { if (!g.onRamp && up < 1 && g.vy <= 0 && g.s < it.s) { g.onRamp = it; g.grounded = true; } continue; }
      if (up > it.h - .12) continue;                         // cleared it
      if (it.type === 'crab' && g.vy < 0 && !g.grounded) { g.taken.add(it.id); g.vy = BOUNCE; say('bounce', it); continue; }
      if (g.pony > 0) { g.taken.add(it.id); say('smash', it); continue; }
      if (g.safe > 0) continue;
      g.taken.add(it.id); g.stumble = .55; g.safe = 1.3; g.gap -= L.hit * g.mercy; g.combo = 0; say('hit', it);
    }
    g.comboTime -= dt;

    // The sea
    const u = g.s - k * STAGE, island = u > SAND, calm = g.teach && k === 0 && g.s < 95;
    if (island) g.gap += 14 * dt;
    else if (g.pony > 0) g.gap += 3 * dt;
    else if (!calm && u > 14) g.gap -= L.drift * g.mercy * dt;
    if (calm) g.gap = Math.max(g.gap, 12);
    g.gap = Math.min(MAX_GAP, g.gap);
    if (g.gap <= 0) { g.gap = 0; g.mode = 'caught'; say('caught'); }
  }

  function ringGreat(g, k, say) {
    g.cleared = k + 1; g.stage = k + 1; g.bells += 5; g.gap = MAX_GAP; g.mercy = 1; g.teach = false; say('great');
    if (k === LAST) g.mode = 'won';
  }

  return { STAGE, SAND, GREAT, LAST, EDGE, MAX_GAP, PONY_TIME, create, step, askJump, stage, stageOf, groundY, hill, seaLevel, crabX, level, smooth, clamp, randomFrom };
})();
if (typeof module !== 'undefined') module.exports = Game;
