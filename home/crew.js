// The crew: seven liquid drops that act out each game.
//
// Every frame does three things:
//   1. A "scene" says where each drop wants to be right now.
//   2. A spring pulls each drop towards that spot, which is why they overshoot and wobble.
//   3. The graphics card draws all seven as one liquid. Where drops touch, they melt together.
//
// Scenes use stage units: (0, 0) is the middle of the stage, y points up, and 1 is near the edge.
// Everything else is in screen pixels, because the crew can swim anywhere: when the page scrolls
// down to the games, each drop leaves the stage and finds a card to hide behind.

import { createRipples } from './ripples.js';

const DROPS = 7;
const TAU = Math.PI * 2;
const { sin, cos, abs, max, min, floor } = Math;
const MELT = 0.052;          // in stage units. Higher melts drops together from further away

const COLOURS = ['#ff4d3d', '#ffb800', '#2f6bff', '#ff7fb5', '#12b59a', '#8ad14b', '#7a4dff'];

const wrap = (x) => x - floor(x);              // 0 to 1, over and over
const hop = (x) => abs(sin(x * Math.PI));      // a bouncing ball
const ease = (x) => x * x * (3 - 2 * x);
const clamp = (x, lo, hi) => max(lo, min(hi, x));

// Each scene answers: at time t (seconds), where is drop i, and how big is it? [x, y, radius]
export const SCENES = {
  rest: (i, t) => {
    if (i === 0) return [0.03 * sin(t), 0.04 * sin(t * 1.3), 0.46 + 0.02 * sin(t * 1.7)];
    const a = (i / 6) * TAU + t * 0.22;
    const out = 0.66 + 0.09 * sin(t * 0.9 + i * 2.1);
    return [cos(a) * out, sin(a) * out, 0.31 + 0.05 * sin(t * 1.1 + i * 1.7)];
  },
  // A stack of bodies, and one climber bouncing on top.
  'pile-up': (i, t) => {
    if (i === 0) return [0.07 * sin(t * 2), 0.44 + 0.38 * hop(t * 0.9), 0.17];
    const spots = [[-0.42, -0.72], [0, -0.74], [0.42, -0.72], [-0.2, -0.36], [0.22, -0.36], [0, 0]];
    const [x, y] = spots[i - 1];
    return [x, y + 0.012 * sin(t * 3 + i), 0.24];
  },
  // Rooftop fighters jumping between ledges.
  'new-rule': (i, t) => {
    const ledge = [[-0.75, -0.5], [-0.1, -0.62], [0.65, -0.5], [-0.5, 0.05], [0.4, 0.1], [-0.1, 0.42], [0.8, 0.5]][i];
    return [ledge[0] + 0.16 * sin(t * 1.4 + i * 2), ledge[1] + 0.32 * hop(t * 0.8 + i * 0.37), 0.17 + 0.03 * (i % 3)];
  },
  // One runner, followed by its own past.
  'me-again': (i, t) => {
    const a = (t - i * 0.27) * 1.5;
    return [0.85 * sin(a), 0.5 * sin(a * 2), 0.27 - i * 0.024];
  },
  // A head, a body, two arms, two legs, and no agreement between them.
  'four-idiots': (i, t) => [
    [0.07 * sin(t * 2), 0.6 + 0.03 * sin(t * 4), 0.25],
    [0, 0.1, 0.31],
    [-0.56 - 0.08 * cos(t * 3), 0.16 + 0.32 * sin(t * 3), 0.15],
    [0.56 + 0.08 * cos(t * 2.3), 0.16 + 0.32 * sin(t * 2.3 + 2), 0.15],
    [-0.27 + 0.14 * sin(t * 2.6), -0.66 + 0.16 * hop(t * 0.8), 0.17],
    [0.27 + 0.14 * sin(t * 3.4), -0.66 + 0.16 * hop(t * 1.1 + 0.4), 0.17],
    [0, -0.24, 0.24],
  ][i],
  // A brush stroke being drawn across the page.
  doodlejack: (i, t) => {
    const p = i / 6;
    const x = -0.9 + 1.8 * p;
    return [x, 0.32 * sin(x * 4 - t * 2.2), 0.17 + 0.11 * p];
  },
  // Two teams, one punch.
  'paper-knuckles': (i, t) => {
    const beat = wrap(t * 0.6);
    const gap = beat < 0.35 ? 0.68 - 0.43 * ease(beat / 0.35) : 0.25 + 0.43 * ease((beat - 0.35) / 0.65);
    if (i === 6) return [0, 0.15 + (beat > 0.3 && beat < 0.6 ? 0.62 : 0), beat > 0.3 && beat < 0.6 ? 0.13 : 0.02];
    const side = i % 2 ? 1 : -1;
    const [x, y, r] = [[0, 0.08, 0.25], [0.2, -0.42, 0.23], [0.34, 0.42, 0.17]][floor(i / 2)];
    return [side * (gap + x), y + 0.04 * sin(t * 5 + i), r];
  },
  // A polite row. One of them is lying, and it is getting harder to hide.
  humbug: (i, t) => {
    const liar = floor(t / 2.2) * 3 % DROPS;
    const swell = i === liar ? sin(wrap(t / 2.2) * Math.PI) : 0;
    return [-0.93 + i * 0.31, 0.06 * sin(t * 2 + i * 0.8) + 0.42 * swell, 0.15 + 0.11 * swell];
  },
  // Guests turning around the couple, and one who keeps slipping away.
  'who-invited-you': (i, t) => {
    if (i === 0) return [0, 0, 0.27 + 0.02 * sin(t * 3)];
    const a = (i / 6) * TAU - t * 0.6;
    const out = 0.62 + (i === 4 ? 0.26 * max(0, sin(t * 1.3)) : 0);
    return [cos(a) * out, sin(a) * out, 0.19];
  },
  // Eggs on a shelf. One falls off.
  'rotten-egg': (i, t) => {
    const falling = floor(t / 2.4) * 2 % 6;
    const p = wrap(t / 2.4);
    const x = -0.75 + (i % 3) * 0.5 + (i > 2 ? 0.25 : 0);
    const y = i > 2 ? -0.32 : 0.38;
    if (i === 6) return [0.88, 0.38 + 0.05 * sin(t * 4), 0.15];
    if (i === falling && p > 0.35 && p < 0.8) return [x + 0.08, y - 0.75 * ease((p - 0.35) / 0.45), 0.13];
    return [x + (i === falling && p < 0.35 ? 0.05 * sin(t * 30) : 0), y + 0.03 * sin(t * 3 + i * 2), 0.22];
  },
  // Bumper cars circling, until somebody gets knocked out.
  dunkem: (i, t) => {
    const a = (i / DROPS) * TAU + t * 0.9;
    const knocked = floor(t / 1.8) % DROPS === i ? max(0, sin(wrap(t / 1.8) * Math.PI)) : 0;
    const out = 0.5 + 0.12 * sin(t * 1.7 + i * 2.4) + 0.38 * knocked;
    return [cos(a) * out, sin(a) * out * 0.9, 0.19];
  },
  // The tide coming in.
  'drowned-bells': (i, t) => [-0.87 + i * 0.29, -0.3 + 0.24 * sin(t * 1.2) + 0.2 * sin(i * 1.1 - t * 2), 0.27],
  // A bell on a rope.
  'ring-and-run': (i, t) => {
    const swing = 0.58 * sin(t * 2.4 - i * 0.07);
    const down = i < 6 ? i * 0.21 : 1.42;
    return [sin(swing) * down, 0.86 - cos(swing) * down, i < 5 ? 0.09 : i === 5 ? 0.24 : 0.36];
  },
};

const VERTEX = 'attribute vec2 at; void main() { gl_Position = vec4(at, 0.0, 1.0); }';

// Runs once for every pixel. `field` is how far the pixel is from the liquid: below 0 is inside.
const FRAGMENT = `
precision highp float;
uniform float tall;         // height of the canvas, in pixels
uniform float melt;         // how far apart drops start to melt together, in pixels
uniform vec3 drops[${DROPS}];     // x, y, radius
uniform vec3 eyes[${DROPS}];      // where it looks (x, y), and how open the eyes are
uniform vec3 colours[${DROPS}];

void main() {
  vec2 p = vec2(gl_FragCoord.x, tall - gl_FragCoord.y);
  float total = 0.0;
  vec3 colour = vec3(0.0);
  vec2 slope = vec2(0.0);
  float ink = 0.0;
  float blur = 1.2;

  for (int i = 0; i < ${DROPS}; i++) {
    vec2 away = p - drops[i].xy;
    float r = drops[i].z;
    float d = length(away);
    float w = exp(clamp((r - d) / melt, -60.0, 60.0));
    total += w;
    colour += w * colours[i];
    slope += w * away / max(r, 1.0);

    vec2 e = away - eyes[i].xy * r * 0.26;
    e.x = abs(e.x) - r * 0.27;
    vec2 size = vec2(0.095, 0.15 * eyes[i].z + 0.012) * r;
    float eye = (length(e / size) - 1.0) * min(size.x, size.y);
    ink = max(ink, (1.0 - smoothstep(-blur, blur, eye)) * step(6.0, r));
  }

  float field = -melt * log(total);
  float cover = 1.0 - smoothstep(-blur, blur, field);
  if (cover <= 0.0) { gl_FragColor = vec4(0.0); return; }

  colour = sqrt(colour / total);
  slope /= total;
  float light = dot(slope, normalize(vec2(-0.5, -0.85)));
  colour *= 1.0 + 0.1 * light;
  colour += 0.16 * smoothstep(0.35, 0.95, light) * smoothstep(0.0, -1.7 * melt, field);
  colour = mix(colour, vec3(0.075, 0.106, 0.2), ink);
  gl_FragColor = vec4(min(colour, 1.0) * cover, cover);
}`;

function makeProgram(gl) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

// stage: the element the scenes play in.
// ripples: optional, the canvas behind for the coloured rings around the crew.
// cards: optional, a function giving the boxes of the game cards on screen right now
//        ({ x, y, w, h, open }, in screen pixels, `open` from 0 to 1).
// Returns null when the browser can't draw it, so the page can show a still picture instead.
export function createCrew(canvas, { stage, ripples = null, cards = () => [], still = false }) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) return null;

  // Colours are squared here and square-rooted in the shaders: mixing them that way stays bright.
  const colours = COLOURS.flatMap((hex) => [1, 3, 5].map((n) => (parseInt(hex.slice(n, n + 2), 16) / 255) ** 2));
  const rings = createRipples(ripples, colours);
  const where = {};
  function setUp() {
    const program = makeProgram(gl);
    if (!program) return false;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, 'at');
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    for (const name of ['tall', 'melt', 'drops', 'eyes', 'colours']) where[name] = gl.getUniformLocation(program, name);
    gl.uniform3fv(where.colours, colours);
    return true;
  }
  if (!setUp()) return null;

  const drops = Array.from({ length: DROPS }, (_, i) => ({
    x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0, lookX: 0, lookY: 0, blinkAt: 1.5 + i * 0.9, card: -1,
  }));
  const dropData = new Float32Array(DROPS * 3);
  const eyeData = new Float32Array(DROPS * 3);
  let scene = SCENES.rest;
  let gather = -1;               // the card everyone crowds around, or -1
  let clock = 0;
  let last = 0;
  let frame = 0;
  let lost = false;
  let sharp = 1;                 // canvas pixels per screen pixel
  let sharpest = 2;
  let slow = 0;
  let pointer = null;
  let home = { x: 0, y: 0, unit: 1, end: 1 };   // where the stage is on the page

  function measure() {
    const box = stage.getBoundingClientRect();
    home = {
      x: box.left + box.width / 2,
      y: box.top + box.height / 2 + scrollY,
      unit: min(box.width, box.height) / 2.3,
      end: stage.parentElement.offsetHeight,     // scrolled this far, the first screen is gone
    };
    sharp = min(window.devicePixelRatio || 1, sharpest);
    const w = Math.round(canvas.clientWidth * sharp);
    const h = Math.round(canvas.clientHeight * sharp);
    if (w && h && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; }
    if (still) pose(); else if (!frame) draw();
  }

  // Where drop i belongs on the stage, in screen pixels.
  function onStage(i, scroll) {
    const [x, y, r] = scene(i, clock);
    return [home.x + x * home.unit, home.y - scroll - y * home.unit, r * home.unit];
  }

  // Where drop i belongs among the cards: peeking over the top of one, ducking now and then.
  function behindCard(i, boxes) {
    if (gather >= 0 && boxes[gather]) {
      // All together: a row that slides along the sides and top of the card.
      const { x, y, w, h } = boxes[gather];
      const r = clamp(w * 0.12, 18, 42) * (1 + 0.16 * sin(clock * 2 + i * 1.9));
      const side = h * 0.62;
      const along = ((i + 0.5) / DROPS + 0.05 * sin(clock * 0.9)) * (w + 2 * side);
      if (along < side) return [x - r * 0.45, y + side - along, r];
      if (along < side + w) return [x + along - side, y - r * 0.3, r];
      return [x + w + r * 0.45, y + along - side - w, r];
    }
    const d = drops[i];
    const showing = (b) => b && b.y > 40 && b.y < innerHeight * 0.94;
    if (!showing(boxes[d.card])) {
      // Its card has scrolled away. Move to the visible card with the fewest drops.
      let best = 99;
      d.card = -1;
      boxes.forEach((b, n) => {
        if (!showing(b)) return;
        const crowd = drops.reduce((sum, o) => sum + (o !== d && o.card === n), 0) + abs((n % DROPS) - i) * 0.05;
        if (crowd < best) { best = crowd; d.card = n; }
      });
      if (d.card < 0) return null;
    }
    const { x, y, w } = boxes[d.card];
    const r = clamp(w * 0.115, 16, 38);
    const duck = ease(clamp(sin(clock * 0.8 + i * 2.3) * 3 - 1.7, 0, 1));
    return [x + w * (0.5 + 0.32 * sin(i * 2.4 + clock * 0.13)), y - r * 0.4 + duck * r * 1.7, r];
  }

  function target(i, scroll, boxes) {
    // One after another they let go of each other and swim down.
    const gone = scroll > home.end * (0.16 + 0.055 * ((i * 3) % DROPS));
    if (gone && !still) {
      const spot = behindCard(i, boxes);
      if (spot) return spot;
    } else drops[i].card = -1;
    return onStage(i, scroll);
  }

  function move(dt, scroll, boxes) {
    clock += dt;
    drops.forEach((d, i) => {
      const [x, y, r] = target(i, scroll, boxes);
      const pull = 70 - i * 3;
      const drag = 11;
      d.vx += ((x - d.x) * pull - d.vx * drag) * dt;
      d.vy += ((y - d.y) * pull - d.vy * drag) * dt;
      d.vr += ((r - d.r) * 90 - d.vr * 13) * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.r = max(0, d.r + d.vr * dt);

      // Look at the pointer if there is one, otherwise where it is going.
      let lx = d.vx * 0.5;
      let ly = d.vy * 0.5;
      if (pointer) { lx = pointer.x - d.x; ly = pointer.y - d.y; }
      const far = max(home.unit, Math.hypot(lx, ly));
      d.lookX += (lx / far - d.lookX) * min(1, dt * 9);
      d.lookY += (ly / far - d.lookY) * min(1, dt * 9);
      if (clock > d.blinkAt + 0.16) d.blinkAt = clock + 1.8 + Math.random() * 4;
    });
  }

  function draw() {
    if (lost || !canvas.width) return;
    rings?.draw(drops, clock, sharpest > 1 ? 0.5 : 0.34);
    const biggest = drops.reduce((m, d) => max(m, d.r), 0);
    const melt = min(MELT * home.unit, biggest * 0.17) * sharp || 1;
    drops.forEach((d, i) => {
      const shut = clamp(1 - abs(clock - d.blinkAt - 0.08) / 0.08, 0, 1);
      dropData.set([d.x * sharp, d.y * sharp, d.r * sharp], i * 3);
      eyeData.set([d.lookX, d.lookY, 1 - shut], i * 3);
    });
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.SCISSOR_TEST);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(where.tall, canvas.height);
    gl.uniform1f(where.melt, melt);
    gl.uniform3fv(where.drops, dropData);
    gl.uniform3fv(where.eyes, eyeData);
    // Only the pixels around the drops are worked out, never the whole screen. That is what keeps
    // phones cool. Drawing one box around everybody, or one box each, whichever is less work.
    const boxes = drops.map((d, i) => {
      const r = dropData[i * 3 + 2] + melt * 2.6;
      const x = dropData[i * 3];
      const y = canvas.height - dropData[i * 3 + 1];
      return [x - r, y - r, x + r, y + r];
    });
    const all = boxes.reduce((a, b) => [min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3])]);
    const area = (b) => (b[2] - b[0]) * (b[3] - b[1]);
    gl.enable(gl.SCISSOR_TEST);
    for (const b of area(all) < boxes.reduce((sum, one) => sum + area(one), 0) ? [all] : boxes) {
      const x = max(0, floor(b[0]));
      const y = max(0, floor(b[1]));
      const w = min(canvas.width, Math.ceil(b[2])) - x;
      const h = min(canvas.height, Math.ceil(b[3])) - y;
      if (w > 0 && h > 0) { gl.scissor(x, y, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    }
  }

  function tick(now) {
    frame = requestAnimationFrame(tick);
    const gap = (now - last) / 1000;
    let dt = min(0.05, gap);
    last = now;
    // A device that can't keep up gets a slightly softer picture instead of a jerky one.
    slow = gap > 0.024 ? slow + 1 : max(0, slow - 0.5);
    if (slow > 45 && sharp > 1) { sharpest = max(1, sharp - 0.5); slow = 0; measure(); }
    const scroll = scrollY;
    const boxes = cards();
    while (dt > 0) { move(min(dt, 1 / 90), scroll, boxes); dt -= 1 / 90; }   // small steps keep the springs stable
    draw();
  }

  // Runs only while someone can see it, so a hidden tab costs no battery.
  function wake() {
    const run = !still && !lost && !document.hidden;
    if (run && !frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
    if (!run && frame) { cancelAnimationFrame(frame); frame = 0; }
  }

  // With motion off, the crew holds one good moment of the scene and scrolls away with the page.
  function pose() {
    clock = 1.1;
    drops.forEach((d, i) => {
      [d.x, d.y, d.r] = onStage(i, 0);
      d.vx = d.vy = d.vr = d.lookX = d.lookY = 0;
      d.blinkAt = 9;
    });
    draw();
  }

  const watch = new ResizeObserver(measure);
  watch.observe(stage);
  watch.observe(canvas);
  window.addEventListener('resize', measure);
  document.addEventListener('visibilitychange', wake);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; wake(); });
  canvas.addEventListener('webglcontextrestored', () => { lost = !setUp(); if (still) pose(); wake(); });
  window.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') pointer = { x: e.clientX, y: e.clientY }; }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { pointer = null; });

  // Poke them and they scatter.
  stage.addEventListener('pointerdown', (e) => {
    for (const d of drops) {
      const dx = d.x - e.clientX;
      const dy = d.y - e.clientY;
      const far = Math.hypot(dx, dy) || 1;
      const push = (5.5 * home.unit) / (0.6 + (far / home.unit) * 1.6);
      d.vx += (dx / far) * push;
      d.vy += (dy / far) * push;
    }
  });

  drops.forEach((d) => { d.x = innerWidth / 2; d.y = innerHeight / 2; });
  measure();
  wake();

  return {
    play(name) {
      const next = SCENES[name] || SCENES.rest;
      if (next === scene) return;
      scene = next;
      if (still) pose();
    },
    // Crowd around card number n, or go back to hiding with -1.
    gather(n) { gather = n; },
    // A burst of energy, used when picking a game.
    toss() {
      if (!still) for (const d of drops) { d.vx += (Math.random() - 0.5) * 11 * home.unit; d.vy -= (Math.random() - 0.3) * 11 * home.unit; }
    },
    setStill(on) {
      if (on === still) return;
      still = on;
      measure();
      wake();
    },
  };
}
