// The streak, as a pet. It is an egg until the first challenge is done, then it grows a drop for every day in a row.
// Ahead of it wait the days until its next prize.
import { drop, face, shine, COLOURS, INK } from './drops.js';

const { PI, sin, abs, min, max, floor, hypot, random } = Math;
const TAU = PI * 2;
const clamp = (v, lo = 0, hi = 1) => min(hi, max(lo, v));

export const PRIZES = [{ day: 3, name: 'sunglasses' }, { day: 7, name: 'a crown' }, { day: 30, name: 'wings' }];

// ---- prizes, each drawn around the middle of a head of size r ----
function glasses(ctx, x, y, r) {
  ctx.fillStyle = ctx.strokeStyle = '#0a0f22';
  ctx.lineWidth = r * 0.13;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.95, y - r * 0.22);
  ctx.lineTo(x + r * 0.95, y - r * 0.22);
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.roundRect(x + side * r * 0.41 - r * 0.34, y - r * 0.28, r * 0.68, r * 0.5, [r * 0.08, r * 0.08, r * 0.26, r * 0.26]);
    ctx.fill();
  }
  ctx.strokeStyle = '#ffffffb0';
  ctx.lineWidth = r * 0.07;
  ctx.beginPath();
  for (const side of [-1, 1]) { ctx.moveTo(x + side * r * 0.41 - r * 0.16, y + r * 0.04); ctx.lineTo(x + side * r * 0.41 - r * 0.02, y - r * 0.14); }
  ctx.stroke();
}
function crown(ctx, x, y, r) {
  ctx.fillStyle = '#ffc91f';
  ctx.strokeStyle = '#b86a00';
  ctx.lineWidth = r * 0.07;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.6, y - r * 0.68);
  ctx.lineTo(x - r * 0.74, y - r * 1.5);
  ctx.lineTo(x - r * 0.32, y - r * 1.12);
  ctx.lineTo(x, y - r * 1.68);
  ctx.lineTo(x + r * 0.32, y - r * 1.12);
  ctx.lineTo(x + r * 0.74, y - r * 1.5);
  ctx.lineTo(x + r * 0.6, y - r * 0.68);
  ctx.quadraticCurveTo(x, y - r * 0.92, x - r * 0.6, y - r * 0.68);
  ctx.fill();
  ctx.stroke();
}
function wings(ctx, x, y, r, flap) {
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(x, y - r * 0.6);
    ctx.scale(side * (0.75 + 0.25 * flap), 1);
    ctx.rotate(0.12);
    ctx.fillStyle = '#ff7eb6';
    ctx.beginPath(); ctx.ellipse(r * 0.95, -r * 0.8, r * 1.05, r * 0.72, -0.6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffb800';
    ctx.beginPath(); ctx.ellipse(r * 1, -r * 0.85, r * 0.5, r * 0.34, -0.6, 0, TAU); ctx.fill();
    ctx.restore();
  }
}
const DRAW = { sunglasses: glasses, 'a crown': (c, x, y, r) => crown(c, x, y + r * 1.15, r), wings: (c, x, y, r) => wings(c, x, y + r * 1.1, r * 0.62, 1) };

export function createCaterpillar(canvas) {
  const ctx = canvas.getContext('2d');
  let days = 0;      // how long it is
  let fed = false;   // today's drop is in
  let grown = 0;     // what is drawn: runs after `days`, so growing can be watched
  let start = 0;     // how much of the body to begin with at the next moment: all of it, or one drop less
  let gulp = -9;     // when it last ate
  let gaze = null;   // where it looks, in canvas pixels
  let last = 0;
  let crumbs = [];

  function draw(w, h, time, ink) {
    const dt = clamp(time - last, 0, 0.05);
    last = time;
    const r = min(h / 4.1, w * 0.056);
    const step = r * 1.5;
    const ground = h - 1;
    const next = PRIZES.find((p) => p.day > days);

    // Every slot is a day. A long streak shows its newest days, and a far prize waits in the last slot.
    const slots = max(6, min(14, floor((w - r * 1.6) / step)));
    const ahead = next ? min(next.day - days, 4) : 0;
    const body = min(max(1, days), slots - ahead);
    const xOf = (slot) => r * 1.25 + slot * step;   // slot 0 is the tail
    if (start !== null) { grown = max(0.3, body + start); start = null; }
    grown += (body - grown) * min(1, dt * 5);
    if (abs(body - grown) < 0.01) grown = body;

    // The days ahead
    for (let i = 0; i < ahead; i++) {
      const x = xOf(body + i) + r * 0.5;
      const prize = i === ahead - 1;
      ctx.globalAlpha = prize ? 1 : 0.55;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.setLineDash(prize ? [] : [r * 0.22, r * 0.2]);
      ctx.beginPath();
      if (!prize) { ctx.arc(x, ground - r * 0.62, r * 0.5, 0, TAU); ctx.stroke(); }
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      if (prize) {
        const float = sin(time * 2.2) * r * 0.12;
        const glow = ctx.createRadialGradient(x + r * 0.35, ground - r * 1.55, 0, x + r * 0.35, ground - r * 1.55, r * 1.7);
        glow.addColorStop(0, '#ffc91f88');
        glow.addColorStop(1, '#ffc91f00');
        ctx.fillStyle = glow;
        ctx.fillRect(x - r * 1.4, ground - r * 3.3, r * 3.5, r * 3.3);
        DRAW[next.name](ctx, x + r * 0.35, ground - r * 1.55 + float, r * 0.82);
        ctx.fillStyle = ink;
        ctx.font = `600 ${max(13, r * 0.42)}px Parkinsans, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`Day ${next.day}`, x + r * 0.35, ground - r * 0.22);
      }
    }

    const chew = clamp(1 - (time - gulp) / 1.6);
    if (!days) { // an egg that can't sit still
      const kick = (time % 3.4) < 0.7 ? sin(time * 34) * 0.13 * (1 - (time % 3.4) / 0.7) : 0;
      const x = xOf(0);
      const y = ground - r * 1.22;
      ctx.save();
      ctx.translate(x, ground);
      ctx.rotate(kick);
      ctx.translate(-x, -ground);
      ctx.fillStyle = '#fff6df';
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.02, r * 1.22, 0, 0, TAU);
      ctx.fill();
      ctx.save();
      ctx.clip();
      [[-0.6, 0.5, 0.3, 0], [0.55, 0.75, 0.34, 4], [0.62, -0.5, 0.24, 6], [-0.35, -0.82, 0.26, 1]].forEach(([dx, dy, size, c]) => {
        ctx.fillStyle = COLOURS[c];
        ctx.beginPath(); ctx.arc(x + dx * r, y + dy * r, size * r, 0, TAU); ctx.fill();
      });
      ctx.restore();
      face(ctx, x, y, r, look(x, y, time));
      ctx.restore();
      return { x, r };
    }

    // The body: circles and the bridges between them make one shape, filled with colours that run into each other.
    const whole = max(1, Math.ceil(grown));
    const parts = [];
    for (let i = 0; i < whole; i++) {
      const born = i === whole - 1 && whole > 1 ? clamp(grown - (whole - 1), 0.25) : 1;
      const lively = fed ? 1 : 0.45;
      const wave = max(0, sin(time * (fed ? 4.2 : 2.2) - (whole - i) * 0.85)) * r * 0.42 * lively;
      const head = i === whole - 1;
      const size = r * (head ? 1.16 : 0.92) * (0.55 + 0.45 * born) * (1 + chew * 0.12 * sin(time * 16 + i));
      parts.push({ x: xOf(i) - (1 - born) * step, y: ground - size - wave, size, colour: COLOURS[(days - (whole - i)) % 7] });
    }
    const head = parts.at(-1);
    if (days >= 30) wings(ctx, parts[floor((whole - 1) / 2)].x, parts[floor((whole - 1) / 2)].y, r * 1.15, sin(time * 9));
    const paint = ctx.createLinearGradient(parts[0].x, 0, max(head.x, parts[0].x + 1), 0);
    parts.forEach((p, i) => {
      const at = whole > 1 ? i / (whole - 1) : 0;
      const pad = whole > 1 ? 0.18 / (whole - 1) : 0;
      paint.addColorStop(clamp(at - pad), p.colour);
      paint.addColorStop(clamp(at + pad), p.colour);
    });
    ctx.fillStyle = paint;
    ctx.beginPath();
    parts.forEach((p, i) => {
      ctx.moveTo(p.x + p.size, p.y);
      ctx.arc(p.x, p.y, p.size, 0, TAU);
      const q = parts[i + 1];
      if (!q) return;
      const waist = 0.62;
      ctx.moveTo(p.x, p.y - p.size * 0.9);
      ctx.quadraticCurveTo((p.x + q.x) / 2, (p.y + q.y) / 2 - min(p.size, q.size) * waist, q.x, q.y - q.size * 0.9);
      ctx.lineTo(q.x, q.y + q.size * 0.9);
      ctx.quadraticCurveTo((p.x + q.x) / 2, (p.y + q.y) / 2 + min(p.size, q.size) * waist, p.x, p.y + p.size * 0.9);
      ctx.closePath();
    });
    ctx.fill('nonzero');
    for (const p of parts) shine(ctx, p.x, p.y, p.size);

    // Feelers, face, and whatever it has earned
    ctx.strokeStyle = head.colour;
    ctx.lineCap = 'round';
    ctx.lineWidth = r * 0.13;
    if (days < 7) for (const side of [-1, 1]) {
      const tip = [head.x + side * r * 0.62 + sin(time * 3 + side) * r * 0.08, head.y - head.size - r * 0.52];
      ctx.beginPath();
      ctx.moveTo(head.x + side * r * 0.3, head.y - head.size * 0.85);
      ctx.quadraticCurveTo(head.x + side * r * 0.3, tip[1] + r * 0.1, ...tip);
      ctx.stroke();
      ctx.fillStyle = head.colour;
      ctx.beginPath(); ctx.arc(...tip, r * 0.14, 0, TAU); ctx.fill();
    }
    const seen = look(head.x, head.y, time);
    face(ctx, head.x, head.y, head.size, seen);
    if (days >= 3) glasses(ctx, head.x + (seen.lookX || 0) * r * 0.12, head.y + r * 0.02, head.size);
    if (days >= 7) crown(ctx, head.x, head.y, head.size);
    // An open mouth asks for food, a full one smiles
    ctx.fillStyle = ctx.strokeStyle = INK;
    ctx.lineWidth = r * 0.1;
    ctx.beginPath();
    const mouthY = head.y + head.size * 0.42;
    if (chew) ctx.ellipse(head.x, mouthY, r * 0.2, r * 0.06 + r * 0.16 * abs(sin(time * 12)), 0, 0, TAU);
    else if (fed) ctx.arc(head.x, mouthY - r * 0.1, r * 0.22, PI * 0.15, PI * 0.85);
    else ctx.ellipse(head.x, mouthY + r * 0.02, r * 0.17, r * (0.16 + 0.05 * sin(time * 3)), 0, 0, TAU);
    if (fed && !chew) ctx.stroke(); else ctx.fill();

    crumbs = crumbs.filter((c) => (c.age += dt) < 1.3);
    for (const c of crumbs) {
      c.vy += r * 34 * dt; c.x += c.vx * dt; c.y += c.vy * dt;
      drop(ctx, head.x + c.x, min(ground - c.size, head.y + c.y), c.size, c.colour, { alpha: clamp((1.3 - c.age) * 3), mood: 'glad' });
    }
    return { x: head.x, r };
  }

  function look(x, y, time) {
    const blink = time % 4.3 < 0.13;
    if (blink) return { mood: 'sleepy' };
    if (fed && !gaze) return { mood: 'glad' };
    const [dx, dy] = gaze ? [gaze[0] - x, gaze[1] - y] : [1, sin(time * 0.7)];
    const far = hypot(dx, dy) || 1;
    return { mood: 'awake', lookX: dx / far, lookY: dy / far };
  }

  return {
    draw,
    set(state) { if (days !== state.days) start = 0; days = state.days; fed = state.fed; },
    lookAt(point) { gaze = point; },
    eat(time) {
      gulp = time;
      start = -1;
      crumbs = Array.from({ length: 12 }, (_, i) => ({ x: 0, y: 0, vx: (random() - 0.5) * 460, vy: -160 - random() * 260, age: 0, size: 4 + random() * 6, colour: COLOURS[i % 7] }));
    },
  };
}
