// Fighters from outside the room: the computer bosses, and a friend's drawing that arrives in a link.
var PK = globalThis.PK || (globalThis.PK = {});
{
  const K = 0, R = 1, B = 2, G = 3, l = (c, ...p) => ({ c, p });
  const ring = (c, x, y, rx, ry = rx, n = 28) => { const p = []; for (let i = 0; i <= n; i++) p.push(Math.round(x + Math.cos(i / n * 6.283) * rx), Math.round(y + Math.sin(i / n * 6.283) * ry)); return { c, p }; };
  // Each boss is one trick to learn. skill and the fighter's extras (life, hit, big) were set by computer play.
  PK.BOSSES = [
    { name: 'The Big Eraser', trick: 'Huge and slow. Keep hitting and step back.', skill: -2, life: 1.1, hit: 1, big: 1.25, w: 0,
      e: [260, 250, 350, 250], s: [l(K, 150, 190, 455, 190, 455, 400, 150, 400, 150, 190), l(K, 160, 320, 445, 320), l(B, 230, 400, 225, 500, 255, 500), l(B, 375, 400, 380, 500, 410, 500), l(R, 455, 280, 540, 250, 560, 180), l(R, 150, 280, 70, 320, 60, 380)] },
    { name: 'Compass Sir', trick: 'Long legs and a knife, on the moon.', skill: -0.8, life: 1.4, hit: 1.1, big: 1.1, w: 3, twist: 'moon',
      e: [275, 170, 335, 170], s: [ring(K, 305, 180, 75), l(B, 270, 245, 215, 400, 170, 530), l(B, 340, 245, 395, 400, 440, 530), l(R, 375, 185, 450, 210, 540, 160), l(R, 232, 190, 140, 240)] },
    { name: 'Inkpot Rani', trick: 'Shoots from far away. Get close.', skill: 0, life: 1.5, hit: 1.15, big: 1.1, w: 2,
      e: [270, 240, 345, 240], s: [ring(K, 305, 270, 125, 110), l(K, 220, 175, 215, 90, 260, 140, 305, 70, 350, 140, 395, 90, 390, 175), l(B, 265, 375, 250, 500), l(B, 345, 375, 360, 500), l(R, 430, 270, 545, 240), l(R, 180, 290, 100, 360)] },
    { name: 'Thunder Ma’am', trick: 'Lightning again and again. Don’t stand still.', skill: -0.8, life: 1.1, hit: 1, big: 1.15, w: 1, twist: 'charged',
      e: [270, 190, 345, 190], s: [l(K, 305, 100, 420, 400, 190, 400, 305, 100), ring(K, 305, 110, 42), l(B, 265, 400, 260, 520, 225, 520), l(B, 345, 400, 350, 520, 385, 520), l(R, 370, 270, 470, 250, 505, 150), l(R, 240, 270, 140, 300, 110, 230)] },
    { name: 'The Shredder', trick: 'Fast, fierce, and every hit counts double.', skill: -0.4, life: 1.3, hit: 1, big: 1.25, w: 3, twist: 'glass',
      e: [265, 215, 350, 215], s: [l(K, 150, 160, 200, 225, 245, 150, 305, 215, 365, 150, 410, 225, 460, 160, 440, 380, 170, 380, 150, 160), l(B, 230, 380, 220, 505, 260, 505), l(B, 380, 380, 390, 505, 430, 505), l(R, 450, 270, 520, 320, 585, 250), l(R, 160, 270, 90, 210, 40, 260)] },
  ];
  const ROOMY = [110, 90, 70, 40]; // ink limits for a fighter that was not drawn in this room
  PK.bossRival = i => { const b = PK.BOSSES[i]; return { name: b.name, boss: i, skill: b.skill, twist: b.twist || null, design: { ...PK.cleanDesign({ s: JSON.parse(JSON.stringify(b.s)), e: b.e, w: b.w }, ROOMY), life: b.life, hit: b.hit, big: b.big } }; };

  // ---- a fighter as a short text, to send in a link ----
  // One byte each: weapon, the two eyes, then every line as ink, number of points (two bytes), points.
  const STEP = 600 / 255, byte = v => Math.max(0, Math.min(255, Math.round(v / STEP)));
  // Drops points that add nothing, so that links stay short.
  const thin = p => { const out = [p[0], p[1]]; let x = p[0], y = p[1]; for (let i = 2; i < p.length - 2; i += 2) if (Math.hypot(p[i] - x, p[i + 1] - y) >= 14) { x = p[i]; y = p[i + 1]; out.push(x, y); } if (p.length > 2) out.push(p.at(-2), p.at(-1)); return out; };
  PK.packFighter = d => {
    const out = [1, d.w || 0, ...d.e.map(byte)];
    for (const s of d.s) { const p = thin(s.p), n = Math.min(1500, p.length / 2); out.push(s.c, n >> 8, n & 255, ...p.slice(0, n * 2).map(byte)); }
    return btoa(String.fromCharCode(...out)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  PK.unpackFighter = text => {
    let b; try { if (text.length > 16000) return null; b = Array.from(atob(String(text).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); } catch { return null; }
    if (b[0] !== 1 || b.length < 9) return null; const s = [], at = v => v * STEP;
    for (let i = 6; i + 3 <= b.length;) { const c = b[i], n = b[i + 1] * 256 + b[i + 2]; i += 3; if (i + n * 2 > b.length) return null; s.push({ c, p: b.slice(i, i + n * 2).map(at) }); i += n * 2; }
    const d = PK.cleanDesign({ s, e: b.slice(2, 6).map(at), w: b[1] }, ROOMY); return d?.s.length ? d : null;
  };
}
if (typeof module !== 'undefined') module.exports = PK;
