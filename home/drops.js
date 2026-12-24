// Draws the crew's cousins on an ordinary canvas: glossy drops with two eyes, for today's challenge.
export const INK = '#131b33';
export const COLOURS = ['#ff4d3d', '#ffb800', '#8ed14b', '#19b89a', '#2f6bff', '#7a4dff', '#ff7eb6'];
const { PI, max } = Math;
const TAU = PI * 2;

// mood: 'awake', 'glad', 'sleepy' or 'out' (crosses for eyes). lookX, lookY: -1 to 1.
export function face(ctx, x, y, r, { mood = 'awake', lookX = 0, lookY = 0, colour = INK } = {}) {
  const gap = r * 0.3;
  ctx.fillStyle = ctx.strokeStyle = colour;
  ctx.lineWidth = max(1.5, r * 0.11);
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const ex = x + side * gap + lookX * r * 0.2;
    const ey = y - r * 0.06 + lookY * r * 0.18;
    ctx.beginPath();
    if (mood === 'awake') ctx.ellipse(ex, ey, r * 0.11, r * 0.185, 0, 0, TAU);
    else if (mood === 'glad') ctx.arc(ex, ey + r * 0.08, r * 0.15, PI * 1.1, PI * 1.9);
    else if (mood === 'sleepy') ctx.arc(ex, ey - r * 0.05, r * 0.14, PI * 0.12, PI * 0.88);
    else {
      const s = r * 0.12;
      ctx.moveTo(ex - s, ey - s); ctx.lineTo(ex + s, ey + s);
      ctx.moveTo(ex + s, ey - s); ctx.lineTo(ex - s, ey + s);
    }
    if (mood === 'awake') ctx.fill(); else ctx.stroke();
  }
}

export function shine(ctx, x, y, r) {
  const light = ctx.createRadialGradient(x - r * 0.35, y - r * 0.5, 0, x - r * 0.35, y - r * 0.5, r * 0.8);
  light.addColorStop(0, '#ffffff66');
  light.addColorStop(1, '#ffffff00');
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

// squash: 1 is round, above 1 is wide and flat, below 1 is tall and thin.
export function drop(ctx, x, y, r, colour, { squash = 1, turn = 0, alpha = 1, ...look } = {}) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.scale(squash, 1 / squash);
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  shine(ctx, 0, 0, r);
  face(ctx, 0, 0, r, look);
  ctx.restore();
}
