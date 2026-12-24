// The two little films in "Today's challenge". Each one plays the challenge itself, over and over.
// A scene is a function (ctx, width, height, time in seconds) that draws one moment of it.
import { drop, COLOURS } from './drops.js';

const { PI, sin, cos, min, max, floor, hypot } = Math;
const clamp = (v, lo = 0, hi = 1) => min(hi, max(lo, v));
const ease = (t) => t * t * (3 - 2 * t);
const noise = (n) => { const v = sin(n * 127.1) * 43758.5453; return v - floor(v); };

// ---- Me Again: a street in the neon rain. Every round, the you of the last round comes back as a ghost. ----
const ROUND = 2.7;
const ROUTES = [
  (t) => [-0.62 + 1.1 * t, 0.42 * sin(t * 7)],
  (t) => [0.66 * cos(t * 5.2 + 0.4), 0.5 * sin(t * 5.2 + 0.4)],
  (t) => [0.6 - 1.2 * t, -0.45 * cos(t * 8)],
  (t) => [0.5 * sin(t * 8.4), 0.1 - 0.5 * cos(t * 6)],
];

export function street(ctx, w, h, time) {
  ctx.fillStyle = '#07141a';
  ctx.fillRect(0, 0, w, h);
  // Neon signs mirrored in the wet road
  ctx.globalCompositeOperation = 'screen';
  [['#ff1f7a', 0.9, 0.12], ['#00d5b5', 0.2, 0.88], ['#2f6bff', 0.62, 1.02], ['#8a3dff', 0.04, 0.06]].forEach(([colour, x, y], i) => {
    const r = max(w, h) * 0.42;
    const glow = ctx.createRadialGradient(x * w, y * h, 0, x * w, y * h, r);
    const flicker = noise(floor(time * 9) + i * 31) > 0.95 ? 0.4 : 1;
    ctx.globalAlpha = flicker * (0.72 + 0.16 * sin(time * 1.3 + i));
    glow.addColorStop(0, colour);
    glow.addColorStop(1, `${colour}00`);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
  });
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  const r = clamp(min(w * 0.075, h * 0.095), 15, 40);
  const cx = w * (w > h * 1.2 ? 0.66 : 0.5);
  const cy = h * (w > h * 1.2 ? 0.55 : 0.7);
  const wide = min(w * 0.4, h * 0.62);
  const tall = h * (w > h * 1.2 ? 0.42 : 0.26);

  const total = ROUND * 3 + 1.3;
  const now = time % total;
  const round = min(2, floor(now / ROUND));
  const t = clamp((now - round * ROUND) / ROUND);
  const won = now > ROUND * 3;
  const at = (route, when) => { const [x, y] = ROUTES[route](clamp(when)); return [cx + x * wide, cy + y * tall]; };

  // The round, huge on the road
  ctx.font = `700 ${min(h * 0.85, w * 0.62)}px Parkinsans, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = won ? 0.16 : 0.05 + 0.13 * (1 - clamp(t * 4));
  ctx.fillText(round + 1, cx, cy);
  ctx.globalAlpha = 1;

  for (let i = 0; i < 9; i++) { // rings where the rain lands
    const life = (time * 0.9 + noise(i)) % 1;
    const n = floor(time * 0.9 + noise(i)) * 9 + i;
    ctx.strokeStyle = `rgba(190, 235, 255, ${0.32 * (1 - life)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(noise(n) * w, noise(n + 0.5) * h, life * r, life * r * 0.6, 0, 0, PI * 2);
    ctx.stroke();
  }

  const you = at(round, t);
  for (let g = 0; g < round + (won ? 1 : 0); g++) {
    const [x, y] = at(g, won ? 1 : t);
    const fade = won ? 1 - clamp((now - ROUND * 3) * 2.5) : 1;
    // Each ghost shoots at where you are. You have moved on by the time it lands.
    for (const start of [0.12 + g * 0.13, 0.55 + g * 0.11]) {
      const fly = (t - start) / 0.3;
      if (won || fly < 0 || fly > 1) continue;
      const from = at(g, start);
      const aim = at(round, start);
      const far = hypot(aim[0] - from[0], aim[1] - from[1]) || 1;
      const reach = fly * max(far, wide) * 1.3;
      const [dx, dy] = [(aim[0] - from[0]) / far, (aim[1] - from[1]) / far];
      ctx.strokeStyle = '#ff5b7f';
      ctx.lineWidth = r * 0.32;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 1 - fly * fly;
      ctx.beginPath();
      ctx.moveTo(from[0] + dx * reach, from[1] + dy * reach);
      ctx.lineTo(from[0] + dx * (reach + r * 0.8), from[1] + dy * (reach + r * 0.8));
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    const near = hypot(you[0] - x, you[1] - y) || 1;
    ctx.strokeStyle = '#8ffff0';
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.75 * fade;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.12, 0, PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    drop(ctx, x, y, r, '#19b89a', { alpha: 0.42 * fade, lookX: (you[0] - x) / near, lookY: (you[1] - y) / near });
  }
  const before = at(round, t - 0.02);
  const speed = [you[0] - before[0], you[1] - before[1]];
  const pace = hypot(...speed) || 1;
  const hop = won ? Math.abs(sin((now - ROUND * 3) * 9)) * r * 0.9 : 0;
  const halo = ctx.createRadialGradient(you[0], you[1], r * 0.6, you[0], you[1], r * 3);
  halo.addColorStop(0, '#35ffdf55');
  halo.addColorStop(1, '#35ffdf00');
  ctx.fillStyle = halo;
  ctx.fillRect(you[0] - r * 3, you[1] - r * 3, r * 6, r * 6);
  drop(ctx, you[0], you[1] - hop, r * 1.12, '#21d6b4', { mood: won ? 'glad' : 'awake', lookX: speed[0] / pace, lookY: speed[1] / pace });

  ctx.strokeStyle = 'rgba(200, 240, 255, .2)'; // rain
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 46; i++) {
    const fall = (time * (1.5 + noise(i) * 0.8) + noise(i + 7)) % 1;
    const x = noise(i + 3) * w * 1.2 - fall * h * 0.14;
    const y = fall * (h + 40) - 30;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 3.5, y + 24);
  }
  ctx.stroke();
}

// ---- Pile Up: everything black kills. Those who fall become the bridge for the next one. ----
const JUMP = 1.05;
const FALLEN = 5;

export function tower(ctx, w, h, time) {
  const sky = ctx.createLinearGradient(0, 0, w * 0.4, h);
  sky.addColorStop(0, '#5a2fd6');
  sky.addColorStop(1, '#a07bff');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const wide = w > h * 1.2;

  // Rooms above and behind, sliding slowly, so it feels like a tower
  ctx.fillStyle = '#ffffff14';
  for (let i = 0; i < 7; i++) {
    const y = ((i / 7 + time * 0.012) % 1) * h * 1.2 - h * 0.1;
    ctx.beginPath();
    ctx.roundRect(noise(i + 2) * w * 0.8, y, w * (0.16 + noise(i) * 0.2), h * 0.045, 99);
    ctx.fill();
  }

  const r = clamp(min(w * 0.07, h * 0.085), 13, 36);
  const floorY = h * 0.985;                         // where the spikes stand
  const ledgeY = h - r * (wide ? 3.1 : 3.5);        // where you start and where you want to go
  const left = wide ? w * 0.36 : w * 0.17;
  const right = wide ? w * 0.84 : w * 0.8;
  const gap = right - left;

  // The black spikes
  const count = max(4, floor(gap / (r * 1.05)));
  ctx.fillStyle = '#140b2e';
  ctx.beginPath();
  ctx.rect(left, floorY, gap, h);
  for (let i = 0; i < count; i++) {
    const x = left + (gap * i) / count;
    ctx.moveTo(x, h);
    ctx.lineTo(x + gap / count / 2, floorY - r * 1.25);
    ctx.lineTo(x + gap / count, h);
  }
  ctx.fill();

  // Ledges, and the flag that opens the next room
  ctx.fillStyle = '#efe8ff';
  ctx.beginPath();
  ctx.roundRect(-40, ledgeY, left + 40, h, r * 0.5);
  ctx.roundRect(right, ledgeY, w, h, r * 0.5);
  ctx.fill();
  const total = JUMP * (FALLEN + 1) + 2;
  const now = time % total;
  const through = clamp((now - JUMP * (FALLEN + 1) - 0.15) * 3);
  const pole = right + (w - right) * 0.62;
  const flagY = ledgeY - r * (1.5 + 2.3 * ease(through));
  ctx.fillStyle = '#efe8ff';
  ctx.fillRect(pole - r * 0.09, ledgeY - r * 4.1, r * 0.18, r * 4.1);
  ctx.fillStyle = through ? '#ffb800' : '#ff7eb6';
  ctx.beginPath();
  ctx.moveTo(pole, flagY - r * 0.3);
  ctx.quadraticCurveTo(pole - r * 0.9, flagY + r * (0.1 + 0.25 * sin(time * 6)), pole - r * 1.9, flagY + r * 0.35);
  ctx.lineTo(pole, flagY + r);
  ctx.fill();

  // Bodies: spread across the pit, so together they make steps
  const start = [left * 0.5, ledgeY - r];
  const rest = (i) => [left + gap * (0.12 + 0.76 * (i / (FALLEN - 1))), floorY - r * 1.28];
  const fadeOut = 1 - clamp((now - total + 0.4) / 0.4);
  const jumper = min(FALLEN, floor(now / JUMP));
  const pop = [];
  for (let i = 0; i < jumper; i++) {
    const [x, y] = rest(i);
    // They give way a little when the last one lands on them
    const stepped = jumper === FALLEN ? clamp(1 - Math.abs((now - JUMP * FALLEN) / JUMP - (i + 1) / (FALLEN + 1)) * 9) : 0;
    pop.push(() => drop(ctx, x, y + stepped * r * 0.3, r, COLOURS[(i * 3) % 7], { squash: 1.22 + stepped * 0.18, mood: 'out', alpha: fadeOut }));
  }
  pop.forEach((paint) => paint());

  if (now < JUMP * FALLEN) {
    const i = jumper;
    const t = (now - i * JUMP) / JUMP;
    const colour = COLOURS[(i * 3) % 7];
    if (t < 0.22) { // gets ready
      const s = ease(t / 0.22);
      drop(ctx, start[0] - (1 - s) * r * 3, start[1] + r * 0.15 * s, r, colour, { squash: 1 + 0.2 * s, lookX: 1 });
    } else { // jumps, and misses
      const s = clamp((t - 0.22) / 0.62);
      const [x, y] = rest(i);
      const high = r * (wide ? 4.2 : 3.4);
      const land = clamp((t - 0.84) * 12);
      drop(ctx, start[0] + (x - start[0]) * s, start[1] + (y - start[1]) * s * s - high * 4 * s * (1 - s) * 0.62, r, colour,
        { squash: s < 1 ? 0.88 : 1.22 + 0.25 * (1 - land), mood: s < 1 ? 'awake' : 'out', lookX: 0.6, lookY: s > 0.5 ? 1 : -1 });
    }
  } else { // the last one runs over everybody
    const s = clamp((now - JUMP * FALLEN) / JUMP);
    const hops = FALLEN + 1;
    const k = min(hops - 1, floor(s * hops));
    const f = s * hops - k;
    const stops = [start, ...Array.from({ length: FALLEN }, (_, i) => [rest(i)[0], rest(i)[1] - r * 1.65]), [right + (pole - right) * 0.35, ledgeY - r]];
    const [a, b] = [stops[k], stops[k + 1]];
    const cheer = s >= 1 ? Math.abs(sin((now - total) * 8)) * r * 1.1 : 0;
    const x = s >= 1 ? b[0] : a[0] + (b[0] - a[0]) * f;
    const y = s >= 1 ? b[1] : a[1] + (b[1] - a[1]) * f - r * 1.9 * 4 * f * (1 - f) * 0.5;
    drop(ctx, x, y - cheer, r, COLOURS[4], { mood: s >= 1 ? 'glad' : 'awake', lookX: 1, alpha: fadeOut, squash: s >= 1 && cheer < r * 0.15 ? 1.12 : 1 });
  }
}
