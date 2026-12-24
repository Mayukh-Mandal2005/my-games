// The crew: seven liquid drops that act out each game.
//
// Every frame does three things:
//   1. A "scene" says where each drop wants to be right now.
//   2. A spring pulls each drop towards that spot, which is why they overshoot and wobble.
//   3. The graphics card draws all seven as one liquid. Where drops touch, they melt together.
//
// Positions are in stage units: (0, 0) is the middle, y points up, and 1 is near the edge.

const DROPS = 7;
const TAU = Math.PI * 2;
const { sin, cos, abs, max, min, floor } = Math;
// The canvas is this much taller than its place on the page, above and below, so a drop
// that flies off is not cut in half. Must match #crew in style.css.
const SPARE = 48;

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
uniform vec2 middle;        // centre of the canvas, in pixels
uniform float unit;         // pixels in one stage unit
uniform vec3 drops[${DROPS}];     // x, y, radius
uniform vec3 eyes[${DROPS}];      // where it looks (x, y), and how open the eyes are
uniform vec3 colours[${DROPS}];
const float MELT = 0.052;   // higher melts the drops together from further away

void main() {
  vec2 p = (gl_FragCoord.xy - middle) / unit;
  float total = 0.0;
  vec3 colour = vec3(0.0);
  vec2 slope = vec2(0.0);
  float ink = 0.0;
  float blur = 1.2 / unit;

  for (int i = 0; i < ${DROPS}; i++) {
    vec2 away = p - drops[i].xy;
    float r = drops[i].z;
    float d = length(away);
    float w = exp(clamp((r - d) / MELT, -60.0, 60.0));
    total += w;
    colour += w * colours[i];
    slope += w * away / max(r, 0.01);

    vec2 e = away - eyes[i].xy * r * 0.26;
    e.x = abs(e.x) - r * 0.27;
    vec2 size = vec2(0.095, 0.15 * eyes[i].z + 0.012) * r;
    float eye = (length(e / size) - 1.0) * min(size.x, size.y);
    ink = max(ink, (1.0 - smoothstep(-blur, blur, eye)) * step(0.06, r));
  }

  float field = -MELT * log(total);
  float cover = 1.0 - smoothstep(-blur, blur, field);
  if (cover <= 0.0) { gl_FragColor = vec4(0.0); return; }

  colour = sqrt(colour / total);
  slope /= total;
  float light = dot(slope, normalize(vec2(-0.5, 0.85)));
  colour *= 1.0 + 0.1 * light;
  colour += 0.16 * smoothstep(0.35, 0.95, light) * smoothstep(0.0, -0.09, field);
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

// Returns null when the browser can't draw it, so the page can show a still picture instead.
export function createCrew(canvas, { still = false } = {}) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) return null;

  let where = {};
  function setUp() {
    const program = makeProgram(gl);
    if (!program) return false;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, 'at');
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    for (const name of ['middle', 'unit', 'drops', 'eyes', 'colours']) where[name] = gl.getUniformLocation(program, name);
    // Colours are squared here and square-rooted in the shader: mixing them that way stays bright.
    gl.uniform3fv(where.colours, COLOURS.flatMap((hex) => [1, 3, 5].map((n) => (parseInt(hex.slice(n, n + 2), 16) / 255) ** 2)));
    return true;
  }
  if (!setUp()) return null;

  const drops = Array.from({ length: DROPS }, (_, i) => ({
    x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0, lookX: 0, lookY: 0, blinkAt: 1.5 + i * 0.9,
  }));
  const dropData = new Float32Array(DROPS * 3);
  const eyeData = new Float32Array(DROPS * 3);
  let scene = SCENES.rest;
  let clock = 0;
  let last = 0;
  let frame = 0;
  let onScreen = true;
  let lost = false;
  let unit = 1;
  let pointer = null;

  function resize() {
    const sharp = min(window.devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * sharp);
    const h = Math.round(canvas.clientHeight * sharp);
    if (!w || !h || (canvas.width === w && canvas.height === h)) return;
    canvas.width = w;
    canvas.height = h;
    unit = min(w, h - 2 * SPARE * sharp) / 2.36;
    if (!frame) draw();
  }

  function move(dt) {
    clock += dt;
    drops.forEach((d, i) => {
      const [x, y, r] = scene(i, clock);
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
      const far = max(1, Math.hypot(lx, ly));
      d.lookX += (lx / far - d.lookX) * min(1, dt * 9);
      d.lookY += (ly / far - d.lookY) * min(1, dt * 9);
      if (clock > d.blinkAt + 0.16) d.blinkAt = clock + 1.8 + Math.random() * 4;
    });
  }

  function draw() {
    if (lost) return;
    drops.forEach((d, i) => {
      const shut = clamp(1 - abs(clock - d.blinkAt - 0.08) / 0.08, 0, 1);
      dropData.set([d.x, d.y, d.r], i * 3);
      eyeData.set([d.lookX, d.lookY, 1 - shut], i * 3);
    });
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(where.middle, canvas.width / 2, canvas.height / 2);
    gl.uniform1f(where.unit, unit);
    gl.uniform3fv(where.drops, dropData);
    gl.uniform3fv(where.eyes, eyeData);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function tick(now) {
    frame = requestAnimationFrame(tick);
    let dt = min(0.05, (now - last) / 1000);
    last = now;
    while (dt > 0) { move(min(dt, 1 / 90)); dt -= 1 / 90; }   // small steps keep the springs stable
    draw();
  }

  // Runs only while someone can see it, so a hidden tab costs no battery.
  function wake() {
    const run = onScreen && !still && !lost && !document.hidden;
    if (run && !frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
    if (!run && frame) { cancelAnimationFrame(frame); frame = 0; }
  }

  // With motion off, jump straight to a good moment of the scene and draw it once.
  function pose() {
    clock = 1.1;
    drops.forEach((d, i) => {
      [d.x, d.y, d.r] = scene(i, clock);
      d.vx = d.vy = d.vr = d.lookX = d.lookY = 0;
      d.blinkAt = 9;
    });
    draw();
  }

  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; wake(); }).observe(canvas);
  document.addEventListener('visibilitychange', wake);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; wake(); });
  canvas.addEventListener('webglcontextrestored', () => { lost = !setUp(); if (still) pose(); wake(); });

  const toStage = (e) => {
    const box = canvas.getBoundingClientRect();
    const size = min(box.width, box.height - 2 * SPARE) / 2.36;
    return { x: (e.clientX - box.left - box.width / 2) / size, y: (box.top + box.height / 2 - e.clientY) / size };
  };
  window.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') pointer = toStage(e); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { pointer = null; });

  // Poke them and they scatter.
  canvas.parentElement.addEventListener('pointerdown', (e) => {
    const from = toStage(e);
    for (const d of drops) {
      const dx = d.x - from.x;
      const dy = d.y - from.y;
      const far = Math.hypot(dx, dy) || 0.01;
      const push = 5.5 / (0.6 + far * 1.6);
      d.vx += (dx / far) * push;
      d.vy += (dy / far) * push;
    }
  });

  resize();
  if (still) pose();
  wake();

  return {
    play(name) {
      const next = SCENES[name] || SCENES.rest;
      if (next === scene) return;
      scene = next;
      if (still) pose();
    },
    // A burst of energy, used when picking a game.
    toss() {
      if (!still) for (const d of drops) { d.vx += (Math.random() - 0.5) * 11; d.vy += (Math.random() - 0.3) * 11; }
    },
    setStill(on) {
      if (on === still) return;
      still = on;
      if (still) pose();
      wake();
    },
  };
}
