// The twenty mini-games. Each one runs on the player's own device and measures its own
// time, so a slow connection never costs anybody the round. Results are one number, lower is better.
//   secs: time limit   show(v): the result in words   bot(r, s): [result, ms until sent] for a computer player
//   make(S): starts a game and returns { draw(t, dt), down(x, y, t), move(x, y), up(t), late() }
// The playing field is 900 wide and 1000 high on every screen. S.rnd gives everyone the same luck.
var EGG = globalThis.EGG || (globalThis.EGG = {});
{
  const INK = '#3b1230', SHELL = '#fffaf2', YOLK = '#ffb300', RED = '#e2402f';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2;
  const secs = v => (v / 1000).toFixed(2) + ' s';
  // Unfinished runs still rank by how far they got.
  const partial = n => 2e6 - n * 1000, got = v => Math.round((2e6 - v) / 1000);
  const timed = of => v => v < 1e6 ? secs(v) : of === '%' ? `${got(v)}% there` : `${got(v)} of ${of}`;
  // A bell-shaped random number around `mid`, better (lower) for skilled players.
  const around = (r, s, best, worst) => { const m = worst + (best - worst) * s; return Math.max(best * .85, m + (r() + r() + r() - 1.5) * (worst - best) * .45); };

  // ---- drawing helpers ----
  const egg = (c, x, y, s, fill = SHELL, rot = 0) => {
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s); c.fillStyle = fill;
    c.beginPath(); c.moveTo(0, -58); c.bezierCurveTo(26, -58, 44, -14, 44, 14); c.bezierCurveTo(44, 41, 25, 56, 0, 56); c.bezierCurveTo(-25, 56, -44, 41, -44, 14); c.bezierCurveTo(-44, -14, -26, -58, 0, -58); c.fill(); c.restore();
  };
  const dot = (c, x, y, r, fill) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  const oval = (c, x, y, a, b, fill) => { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, a, b, 0, 0, TAU); c.fill(); };
  const box = (c, x, y, w, h, r, fill) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  const line = (c, pts, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); };
  const text = (c, s, x, y, size, fill = INK) => { c.fillStyle = fill; c.font = `${size}px Chango, "Arial Black", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y); };
  const chick = (c, x, y, s, dir = 1, step = 0) => {
    c.save(); c.translate(x, y); c.scale(s * dir, s);
    line(c, [[-8, 28], [-8 + Math.sin(step) * 9, 44]], 5, RED); line(c, [[9, 28], [9 - Math.sin(step) * 9, 44]], 5, RED);
    dot(c, 0, 6, 28, '#ffd21f'); dot(c, 14, -20, 20, '#ffd21f'); oval(c, -8, 8, 14, 9, YOLK);
    c.fillStyle = RED; c.beginPath(); c.moveTo(32, -24); c.lineTo(48, -17); c.lineTo(32, -11); c.fill(); dot(c, 19, -24, 4, INK); c.restore();
  };
  const near = (x, y, a, b, r) => Math.hypot(x - a, y - b) < r;

  const G = EGG.GAMES = {
    mash: {
      name: 'Crack it open', how: 'Tap 30 times, fast', bg: '#ffb300', fg: INK, secs: 12, tap: true, show: timed(30),
      bot: (r, s) => { const v = around(r, s, 3700, 6200); return [v, v]; },
      make(S) {
        let n = 0, kick = 0, last = -99;
        return {
          draw(t, dt) {
            const c = S.c, f = n / 30; kick *= Math.exp(-dt / 70);
            oval(c, 450, 900, 270, 34, 'rgba(59,18,48,.18)');
            if (n >= 30) { // hatched
              c.save(); c.beginPath(); c.rect(0, 620, 900, 400); c.clip(); egg(c, 450, 580, 5.4); c.restore();
              chick(c, 440, 510, 4.6); line(c, [[215, 622], [270, 560], [330, 640], [400, 580], [470, 650], [540, 575], [610, 640], [685, 610]], 22, SHELL);
            } else {
              egg(c, 450 + Math.sin(t / 9) * kick, 560, 5.4 + kick * .008); egg(c, 520, 600, 3.6, 'rgba(59,18,48,.05)');
              const zig = [[450, 420], [505, 480], [430, 530], [520, 590], [400, 640], [540, 690], [350, 610], [590, 520], [300, 560], [620, 640], [310, 700], [560, 780]];
              for (let i = 0; i < 4; i++) { const k = clamp(f * 4 - i, 0, 1), p = zig.slice(i * 2, i * 2 + 5); if (k > 0) line(c, p.slice(0, 1 + Math.ceil(k * (p.length - 1))), 9, INK); }
            }
            text(c, String(30 - n), 450, 190, 110);
          },
          down(x, y, t) { if (t - last < 25) return; last = t; n++; kick = 22; S.play('tap'); if (n >= 30) { S.play('crack'); S.done(t); } },
          late: () => partial(n), demo: T => { const i = Math.floor(T / 230); if (i !== n) { n = Math.min(29, i); kick = 22; } return { x: 470, y: 640, down: T % 230 < 110 }; },
        };
      },
    },

    flip: {
      name: 'Flip it', how: 'Wait… and tap the moment it jumps', bg: '#7ed0c6', fg: INK, secs: 14, tap: true, show: v => `${Math.round(v / 3)} ms average`,
      bot: (r, s) => [around(r, s, 750, 1350), 8200 + r() * 700],
      make(S) {
        const waits = [0, 0, 0].map(() => 1100 + S.rnd() * 1900); let i = 0, from = 0, sig = null, sum = 0, note = '', noteAt = -9999, lock = 0;
        const next = t => { i++; from = t; sig = null; if (i === 3) S.done(sum); };
        return {
          draw(t) {
            const c = S.c, now = S.now();
            if (!S.idle && i < 3 && sig === null && t - from > waits[i]) { sig = now; S.play('jump'); }
            if (!S.idle && sig !== null && now - sig > 1500) { sum += 1500; note = 'Too slow'; noteAt = t; next(t); }
            if (S.idle) { const T = (now - S.t0) % 2600; sig = T > 1300 && T < 2100 ? now - T + 1300 : null; }
            const up = sig === null ? 0 : Math.sin(clamp((now - sig) / 450, 0, 1) * Math.PI) * 190 + 40;
            if (sig !== null) { S.flood(YOLK); }
            box(c, 640, 640, 400, 60, 30, '#7a2b1e'); oval(c, 420, 690, 330, 120, INK); oval(c, 420, 675, 290, 92, '#5c2a4c');
            const y = 660 - up * 1.3; oval(c, 420, y, 185, 58 + (sig !== null ? 12 : 0), SHELL); oval(c, 420, y - 16, 72, 36, sig === null ? YOLK : RED);
            if (sig !== null) text(c, 'Flip!', 450, 260, 130);
            else if (t - noteAt < 900) text(c, note, 450, 260, 72);
            for (let k = 0; k < 3; k++) dot(c, 370 + k * 80, 890, 24, k < i ? SHELL : 'rgba(59,18,48,.2)');
          },
          down(x, y, t) {
            if (i > 2 || t < lock) return;
            const late = sig === null ? null : S.stamp - sig;
            if (late === null || late < 60) { if (late === null) { sum += 700; note = 'Too early!'; noteAt = t; lock = t + 350; S.play('bad'); } return; }
            const ms = Math.min(1500, late); sum += ms; note = Math.round(ms) + ' ms'; noteAt = t; S.play('good'); next(t);
          },
          late: () => sum + (3 - i) * 1500, demo: T => ({ x: 560, y: 700, down: T % 2600 > 1420 && T % 2600 < 1700 }),
        };
      },
    },

    boil: {
      name: 'Boiled to the second', how: 'The clock hides. Tap at the right second', bg: '#e2402f', fg: '#fff', secs: 12, tap: true, show: v => v > 1e6 ? 'Never stopped' : `Off by ${secs(v)}`,
      bot: (r, s) => { const v = around(r, s, 60, 900); return [v, 5000 + r() * 1800]; },
      make(S) {
        const goal = 4 + Math.floor(S.rnd() * 4); let at = null;
        return {
          draw(t) {
            if (S.idle) t = S.now() - S.t0; const c = S.c, shown = at ?? t, dim = at !== null ? 1 : clamp(1 - (t - 1600) / 700, 0, 1);
            text(c, `Stop at ${goal}.00`, 450, 215, 82, '#fff');
            dot(c, 450, 590, 285, SHELL); dot(c, 450, 590, 240, '#ffd9cf');
            if (at === null && dim < 1) for (let k = 0; k < 5; k++) { const a = t / 700 + k * 1.26; dot(c, 450 + Math.cos(a) * 120, 590 + Math.sin(a * 1.3) * 80, 46 + Math.sin(a * 2) * 10, SHELL); }
            c.globalAlpha = dim; text(c, (shown / 1000).toFixed(2), 450, 595, 130); c.globalAlpha = 1;
            box(c, 420, 262, 60, 60, 12, SHELL);
            if (at === null) text(c, 'Tap anywhere to stop', 450, 935, 40, '#fff');
          },
          down(x, y, t) { if (at !== null || t < 700) return; at = t; S.play('bell'); S.done(Math.abs(t - goal * 1000)); },
          late: () => 2e6,
        };
      },
    },

    count: {
      name: 'Head count', how: 'Count the chicks that run past', bg: '#8fcf4f', fg: INK, secs: 13, show: v => v > 1e6 ? 'No answer' : v < 1e5 ? `Right, in ${secs(v)}` : `Off by ${Math.floor(v / 1e5)}`,
      bot: (r, s) => { const e = r() < .35 + s * .5 ? 0 : r() < .8 ? 1 : 2, ms = 700 + r() * 1900; return [e * 1e5 + ms, 5300 + ms]; },
      make(S) {
        const n = 8 + Math.floor(S.rnd() * 9), run = Array.from({ length: n }, () => ({ at: S.rnd() * 2700, y: 330 + S.rnd() * 480, dir: S.rnd() < .5 ? 1 : -1, v: .52 + S.rnd() * .3, s: 1.25 + S.rnd() * .5 })).sort((a, b) => a.y - b.y);
        const base = n - 1 - Math.floor(S.rnd() * 4), opts = [0, 1, 2, 3, 4, 5].map(i => base + i), OPEN = 5000; let pick = null;
        const spot = i => [100 + (i % 3) * 245, 400 + Math.floor(i / 3) * 235];
        return {
          draw(t) {
            const c = S.c;
            if (S.idle) { const T = S.now() - S.t0; for (const [y, s, d, o] of [[420, 1.8, 1, 0], [560, 2.2, -1, 500], [720, 2, 1, 1100]]) { const x = (T * .55 + o) % 1100 - 100; chick(c, d > 0 ? x : 900 - x, y, s, d, T / 60); } return; }
            if (t < OPEN) { for (const k of run) { const x = -90 + (t - k.at) * k.v; if (x > -90 && x < 990) chick(c, k.dir > 0 ? x : 900 - x, k.y, k.s, k.dir, t / 60); }
              // the hedges hide where chicks come from and go to
              for (const x of [-20, 920]) for (let k = 0; k < 7; k++) dot(c, x, 290 + k * 95, 74, '#3f8a2c'); return; }
            text(c, 'How many?', 450, 280, 84);
            opts.forEach((o, i) => { const [x, y] = spot(i); box(c, x, y, 210, 200, 44, pick === null ? SHELL : o === n ? YOLK : o === pick ? RED : 'rgba(255,250,242,.5)'); text(c, String(o), x + 105, y + 104, 88); });
          },
          down(x, y, t) {
            if (t < OPEN || pick !== null) return;
            const i = opts.findIndex((_, i) => { const [a, b] = spot(i); return x > a && x < a + 210 && y > b && y < b + 200; }); if (i < 0) return;
            pick = opts[i]; S.play(pick === n ? 'good' : 'bad'); S.done(Math.abs(pick - n) * 1e5 + (t - OPEN));
          },
          late: () => 2e6,
        };
      },
    },

    odd: {
      name: 'Odd egg out', how: 'Tap the egg that is different', bg: '#ff9db5', fg: INK, secs: 15, show: timed(4),
      bot: (r, s) => { const v = around(r, s, 4200, 10500); return [v, v]; },
      make(S) {
        const sizes = [3, 4, 4, 5], kinds = ['turn', 'look', 'smile', 'spot'].sort(() => S.rnd() - .5), odd = sizes.map(z => Math.floor(S.rnd() * z * z)); let b = 0, pen = 0, bad = -999, wrong = -1;
        const cell = i => { const z = sizes[b], w = 780 / z; return [60 + w * (i % z + .5), 190 + w * (Math.floor(i / z) + .5), w]; };
        return {
          draw(t) {
            const c = S.c, z = sizes[Math.min(b, 3)]; if (b > 3) { text(c, 'Done!', 450, 580, 130); return; }
            for (let i = 0; i < z * z; i++) {
              const [x, y, w] = cell(i), s = w / 140, k = i === odd[b] ? S.idle ? 'turn' : kinds[b] : '';
              const sh = i === wrong && t - bad < 350 ? Math.sin(t / 18) * 9 : 0;
              c.save(); c.translate(x + sh, y); c.scale(s, s); if (k === 'turn') c.rotate(Math.PI);
              egg(c, 0, 0, 1); const e = k === 'look' ? -5 : 5;
              dot(c, -15, 2, 9, INK); dot(c, 15, 2, 9, INK); dot(c, -15 + e * .7, -1, 3.6, '#fff'); dot(c, 15 + e * .7, -1, 3.6, '#fff');
              c.strokeStyle = INK; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); if (k === 'smile') c.arc(0, 34, 10, 3.5, 5.9); else c.arc(0, 19, 10, .4, 2.75); c.stroke();
              if (k !== 'spot') dot(c, 14, -30, 7, RED); c.restore();
            }
          },
          down(x, y, t) {
            if (b > 3) return; const z = sizes[b];
            for (let i = 0; i < z * z; i++) { const [a, d, w] = cell(i); if (Math.abs(x - a) < w / 2 && Math.abs(y - d) < w / 2) {
              if (i === odd[b]) { b++; S.play('good'); if (b === 4) S.done(t + pen); } else if (t - bad > 300) { pen += 1500; bad = t; wrong = i; S.play('bad'); S.toast('+1.5 s'); } return; } }
          },
          late: () => partial(b), demo: T => { const [x, y] = cell(odd[0]), f = clamp(T / 900, 0, 1); return { x: 450 + (x - 450) * f, y: 850 + (y + 62 - 850) * f, down: f === 1 && T % 800 < 300 }; },
        };
      },
    },

    order: {
      name: 'Pecking order', how: 'Tap 1 to 12 in order', bg: '#ffd21f', fg: INK, secs: 15, show: timed(12),
      bot: (r, s) => { const v = around(r, s, 6200, 11800); return [v, v]; },
      make(S) {
        const cells = Array.from({ length: 16 }, (_, i) => i).map(i => [i, S.rnd()]).sort((a, b) => a[1] - b[1]).slice(0, 12);
        const at = cells.map(([i]) => [150 + (i % 4) * 200 + (S.rnd() - .5) * 50, 275 + Math.floor(i / 4) * 195 + (S.rnd() - .5) * 46, (S.rnd() - .5) * .5]); let n = 0, pen = 0, bad = -999;
        return {
          draw(t) {
            at.forEach(([x, y, a], i) => { if (i < n) return; egg(S.c, x + (t - bad < 300 ? Math.sin(t / 16) * 7 : 0), y, 1.45, SHELL, a); text(S.c, String(i + 1), x, y + 8, 62); });
            if (n > 11) text(S.c, 'Done!', 450, 580, 130);
          },
          down(x, y, t) {
            let i = -1, d = 98; at.forEach(([a, b], k) => { const e = Math.hypot(x - a, y - b); if (k >= n && e < d) { d = e; i = k; } }); if (i < 0) return;
            if (i === n) { n++; S.play('peck', n); if (n === 12) S.done(t + pen); } else if (t - bad > 250) { bad = t; pen += 1000; S.play('bad'); S.toast('+1 s'); }
          },
          late: () => partial(n), demo: T => { const i = Math.floor(T / 700) % 5, f = clamp((T % 700) / 450, 0, 1), p = at[Math.max(0, i - 1)], q = at[i]; n = i; return { x: p[0] + (q[0] - p[0]) * f, y: p[1] + (q[1] - p[1]) * f, down: f === 1 }; },
        };
      },
    },

    spoon: {
      name: 'Egg and spoon', how: 'Slide left and right to keep it on', bg: '#5b8def', fg: '#fff', secs: 12, hold: true, show: v => v <= -12000 ? 'Never dropped it' : secs(-v),
      bot: (r, s) => { const v = Math.min(12000 + r() * 900, 3500 + s * 6500 + r() * 5000); return [-v, Math.min(v, 12000)]; },
      make(S) {
        const w = Array.from({ length: 3 }, () => [1.1 + S.rnd() * 2.2, S.rnd() * TAU]); let x = 0, v = 0, tilt = 0, want = 0, sim = 0, off = 0, fall = 0, rot = 0;
        const step = h => {
          const k = sim / 12000; tilt += (want - tilt) * h * 14;
          const push = w.reduce((a, [f, p]) => a + Math.sin(sim / 1000 * f + p), 0) * (90 + 330 * k);
          v += (2100 * tilt + (1 + 5 * k) * x + push - .5 * v) * h; x += v * h; rot += v * h / 75; sim += h * 1000; off += Math.abs(x) * h;
          if (Math.abs(x) > 330) { fall = .001; S.play('crack'); S.done(-sim); }
        };
        return {
          draw(t, dt) {
            if (!S.idle && !S.over) for (let left = Math.min(dt, 60) / 1000; left > 0 && !fall; left -= 1 / 240) step(Math.min(left, 1 / 240));
            if (fall) fall += dt;
            const c = S.c; c.save(); c.translate(450, 660); c.rotate(tilt * .55);
            box(c, -345, -14, 690, 34, 17, SHELL); box(c, -26, 0, 52, 330, 20, SHELL);
            c.save(); c.translate(x, -100 + (fall ? fall * fall / 900 : 0)); c.rotate(rot); S.me(c, 0, 0, 170); c.restore(); c.restore();
          },
          move(px) { want = clamp((px - 450) / 380, -1, 1) * .55; }, down(px) { this.move(px); },
          demo: T => { const s = Math.sin(T / 520); tilt = s * .35; x = -Math.sin(T / 520 + .9) * 120; rot = x / 75; return { x: 450 + s * 260, y: 880, down: true }; },
          late: () => sim < 11800 ? -sim : -12000 - clamp(900 - off / 12 * 6, 0, 900),
        };
      },
    },

    drop: {
      name: 'Egg drop', how: 'Slide to catch eggs, but not the green ones', bg: '#7ed0c6', fg: INK, secs: 11, hold: true, show: v => `${Math.floor(-v / 1000)} caught`,
      bot: (r, s) => [-(Math.round(8 + s * 6 + r() * 4) * 1000 + r() * 900), 10900],
      make(S) {
        const n = 26, it = Array.from({ length: n }, (_, i) => ({ at: 200 + i * 345 + S.rnd() * 160, x: 90 + S.rnd() * 720, v: .58 + i * .012, bad: S.rnd() < .28, r: S.rnd() * 6 })); let x = 450, want = 450, good = 0, fine = 0, pop = -999, sign = 1;
        return {
          draw(t, dt) {
            const c = S.c; x += clamp(want - x, -2.6 * dt, 2.6 * dt);
            for (const e of it) {
              if (e.end || S.idle) continue; const y = 130 + (t - e.at) * e.v; if (t < e.at) continue;
              if (y > 835 && y < 905 && Math.abs(e.x - x) < 112) { e.end = 1; good = Math.max(0, good + (e.bad ? -2 : 1)); if (!e.bad) fine += 1 - Math.abs(e.x - x) / 112; pop = t; sign = e.bad ? -2 : 1; S.play(e.bad ? 'bad' : 'pop'); continue; }
              if (y > 1100) { e.end = 1; continue; }
              if (e.bad) { egg(c, e.x, y, .95, '#4c7a1f', e.r); line(c, [[e.x - 15, y - 15], [e.x + 15, y + 15]], 9, INK); line(c, [[e.x + 15, y - 15], [e.x - 15, y + 15]], 9, INK); } else egg(c, e.x, y, .95, SHELL, Math.sin(t / 200 + e.r) * .4);
            }
            if (S.idle) { const T = (S.now() - S.t0) % 2400, y = 200 + T * .55; if (y < 850) egg(c, 270, y, .95); else if (T < 1700) text(c, '+1', 270, 790, 58); if (T > 700) { egg(c, 650, y - 380, .95, '#4c7a1f'); line(c, [[635, y - 395], [665, y - 365]], 9, INK); line(c, [[665, y - 395], [635, y - 365]], 9, INK); } }
            c.fillStyle = '#b5552b'; c.beginPath(); c.moveTo(x - 125, 860); c.lineTo(x + 125, 860); c.lineTo(x + 92, 975); c.lineTo(x - 92, 975); c.fill(); box(c, x - 135, 842, 270, 32, 16, '#7a2b1e');
            text(c, String(good), x, 925, 56, '#fff'); if (t - pop < 500) text(c, sign > 0 ? '+1' : '−2', x, 800 - (t - pop) / 8, 58, sign > 0 ? INK : RED);
          },
          move(px) { want = clamp(px, 60, 840); }, down(px) { this.move(px); },
          demo: T => { const C = T % 2400, f = C < 900 ? clamp(C / 700, 0, 1) : clamp(1 - (C - 1500) / 700, 0, 1), px = 560 - 290 * f; want = px; return { x: px + 40, y: 930, down: true }; },
          late: () => -(good * 1000 + Math.min(990, Math.round(fine * 38))),
        };
      },
    },

    halves: {
      name: 'Fair halves', how: 'Draw a line that cuts it in half', bg: '#b98be8', fg: INK, secs: 14, hold: true, show: v => `Off by ${(v / 2000).toFixed(1)}%`,
      bot: (r, s) => [around(r, s, 1800, 17000), 5000 + r() * 5000],
      make(S) {
        const shape = () => { const n = 11, off = S.rnd() * TAU; return Array.from({ length: n }, (_, i) => { const a = off + i / n * TAU, r = 190 + S.rnd() * 150; return [450 + Math.cos(a) * r, 570 + Math.sin(a) * r]; }); };
        const shapes = [shape(), shape()]; let k = 0, a = null, b = null, cut = null, sum = 0;
        const finish = t => { // which share of the shape lies on one side of the line
          const p = shapes[k], part = EGG.cutArea(p, a, b), pct = part * 100, off = Math.abs(pct - 50); sum += off * 1000; cut = { a, b, t, pct }; S.play(off < 3 ? 'good' : 'chop'); a = b = null; if (k === 1) S.done(sum);
        };
        return {
          draw(t) {
            if (cut && k === 0 && t - cut.t > 1300) { cut = null; k = 1; }
            const c = S.c, p = shapes[k], path = (q, col) => { c.fillStyle = col; c.strokeStyle = col; c.lineJoin = 'round'; c.lineWidth = 26; c.beginPath(); q.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill(); };
            path(p, SHELL); if (!cut) dot(c, 450, 570, 74, YOLK);
            if (cut) {
              const [l, r] = [EGG.clip(p, cut.a, cut.b, 1), EGG.clip(p, cut.a, cut.b, -1)], len = Math.hypot(cut.b[0] - cut.a[0], cut.b[1] - cut.a[1]), nx = -(cut.b[1] - cut.a[1]) / len, ny = (cut.b[0] - cut.a[0]) / len, g = Math.min(26, (t - cut.t) / 6);
              S.flood(this.bg); for (const [q, d, col] of [[l, 1, SHELL], [r, -1, YOLK]]) { c.save(); c.translate(nx * g * d, ny * g * d); path(q, col); c.restore(); }
              text(c, `${cut.pct.toFixed(1)}% and ${(100 - cut.pct).toFixed(1)}%`, 450, 200, 58);
            }
            if (a && b) { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, far = S.idle ? 0 : 1200, u = (b[0] - a[0]) / d * far, w = (b[1] - a[1]) / d * far; c.setLineDash([4, 26]); line(c, [[a[0] - u, a[1] - w], [a[0] + u, a[1] + w]], 9, INK); c.setLineDash([]); }
          },
          bg: '#b98be8',
          down(x, y) { if (!cut) { a = [x, y]; b = null; } }, move(x, y) { if (a) b = [x, y]; },
          up(t) { if (a && b && Math.hypot(a[0] - b[0], a[1] - b[1]) > 70) { const s = EGG.cutArea(shapes[k], a, b); if (s > .02 && s < .98) return finish(t); S.toast('Cut through the shape'); } a = b = null; },
          late: () => sum + (cut ? 1 - k : 2 - k) * 50000, demo: T => { const f = clamp((T % 1900) / 1200, 0, 1); a = [330, 260]; b = [330 + 250 * f, 260 + 640 * f]; return { x: b[0], y: b[1], down: f < 1 }; },
        };
      },
    },

    round: {
      name: 'Perfect yolk', how: 'Draw one big, round circle', bg: '#fffaf2', fg: INK, secs: 12, hold: true, show: v => v > 1e6 ? 'No circle' : `${(100 - v / 1000).toFixed(1)}% round`,
      bot: (r, s) => [around(r, s, 3500, 24000), 3000 + r() * 5000],
      make(S) {
        let p = [], fin = null;
        return {
          draw() {
            const c = S.c; if (S.idle) { c.setLineDash([4, 40]); c.strokeStyle = YOLK; c.lineWidth = 20; c.lineCap = 'round'; c.beginPath(); c.arc(450, 570, 270, 0, TAU); c.stroke(); c.setLineDash([]); return; }
            if (fin) { c.fillStyle = YOLK; c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill(); text(c, `${fin.toFixed(1)}%`, 450, 575, 92); }
            else if (p.length > 1) line(c, p, 22, YOLK); else dot(c, 450, 570, 10, 'rgba(59,18,48,.25)');
          },
          down(x, y) { if (!fin) p = [[x, y]]; },
          move(x, y) { if (fin || !p.length) return; const q = p[p.length - 1]; if (Math.hypot(x - q[0], y - q[1]) > 5) p.push([x, y]); },
          up() { if (fin || !p.length) return; const s = EGG.roundness(p); if (s.why) { p = []; return S.toast(s.why); } fin = s.pct; S.play(fin > 90 ? 'good' : 'pop'); S.done((100 - fin) * 1000); },
          demo: T => { const a = Math.min(TAU, (T % 2300) / 1700 * TAU) - 1.57, pts = []; for (let q = -1.57; q <= a; q += .12) pts.push([450 + Math.cos(q) * 270, 570 + Math.sin(q) * 270]); if (pts.length > 1) line(S.c, pts, 22, YOLK); return { x: 450 + Math.cos(a) * 270, y: 570 + Math.sin(a) * 270, down: true }; },
          late: () => { const s = EGG.roundness(p); return s.why ? 2e6 : (100 - s.pct) * 1000; },
        };
      },
    },

    fox: {
      name: 'Past the fox', how: 'Hold to run. Let go when the fox looks!', bg: '#2f9e63', fg: '#fff', secs: 17, tap: true, hold: true, show: timed('%'),
      bot: (r, s) => { const v = around(r, s, 7200, 14500); return [v, v]; },
      make(S) {
        const plan = []; let a = 0; while (a < 20000) { const go = 900 + S.rnd() * 1500, look = 800 + S.rnd() * 700; plan.push({ warn: a + go, look: a + go + 420, end: a + go + 420 + look }); a += go + 420 + look; }
        let d = 0, on = false, stun = 0, legs = 0, was = false;
        return {
          draw(t, dt) {
            const c = S.c, C = S.idle ? (S.now() - S.t0) % 3400 : 0, k = plan.find(p => t < p.end), sees = S.idle ? C > 1900 : t >= k.look, warn = S.idle ? C > 1500 : t >= k.warn; if (S.idle) { on = C < 1800; if (on) legs += dt; d = clamp(C / 1800, 0, 1) * .55; }
            if (sees && !was) S.play('fox'); was = sees;
            if (!S.idle && !S.over && on && t > stun) {
              if (t >= k.look + 170) { d = Math.max(0, d - .17); stun = t + 700; S.play('bad'); S.toast('Spotted!'); }
              else { d += Math.min(dt, 60) / 4700; legs += dt; if (d >= 1) { d = 1; S.play('good'); S.done(t); } }
            }
            S.flood(sees ? '#a8281c' : '#2f9e63'); c.fillStyle = 'rgba(0,0,0,.13)'; c.fillRect(-2000, 780, 5000, 900);
            // the hen house
            box(c, 720, 560, 230, 260, 14, '#7a2b1e'); c.fillStyle = YOLK; c.beginPath(); c.moveTo(690, 570); c.lineTo(835, 450); c.lineTo(980, 570); c.fill(); box(c, 780, 660, 110, 160, 55, INK);
            // the fox, from behind or staring straight at you
            c.save(); c.translate(430, 410); const O = '#ff8a2b'; if (warn && !sees) c.rotate(Math.sin(t / 25) * .05);
            oval(c, 0, 120, 120, 90, O); c.fillStyle = O; for (const m of [-1, 1]) { c.beginPath(); c.moveTo(m * 105, 10); c.lineTo(m * (warn ? 118 : 100), warn ? -170 : -110); c.lineTo(m * 15, -60); c.fill(); }
            oval(c, 0, 0, 118, 92, O);
            if (sees) { c.fillStyle = SHELL; c.beginPath(); c.moveTo(-112, 10); c.quadraticCurveTo(-40, 20, 0, 88); c.quadraticCurveTo(40, 20, 112, 10); c.quadraticCurveTo(80, 92, 0, 96); c.quadraticCurveTo(-80, 92, -112, 10); c.fill(); dot(c, -44, -8, 20, '#fff'); dot(c, 44, -8, 20, '#fff'); dot(c, -44, -4, 10, INK); dot(c, 44, -4, 10, INK); dot(c, 0, 74, 16, INK); }
            else { oval(c, 130, 130, 85, 42, O); oval(c, 190, 118, 38, 28, SHELL); }
            c.restore();
            const x = 40 + d * 780, hop = on && t > stun ? Math.abs(Math.sin(legs / 70)) * 24 : 0;
            if (d < 1) { line(c, [[x - 18, 850], [x - 18 + Math.sin(legs / 45) * 18, 892]], 11, INK); line(c, [[x + 18, 850], [x + 18 - Math.sin(legs / 45) * 18, 892]], 11, INK); c.save(); c.translate(x, 795 - hop); if (t < stun) c.rotate(-.5); S.me(c, 0, 0, 150); c.restore(); }
            box(c, 60, 935, 780, 22, 11, 'rgba(0,0,0,.25)'); if (d > .01) box(c, 60, 935, Math.max(22, 780 * d), 22, 11, YOLK);
          },
          down() { on = true; }, up() { on = false; }, late: () => partial(Math.min(99, Math.round(d * 100))), demo: T => ({ x: 620, y: 880, down: T % 3400 < 1800 }),
        };
      },
    },

    cups: {
      name: 'Which cup?', how: 'Follow the egg, then tap its cup', bg: '#ff8a4a', fg: INK, secs: 14, show: v => v > 1e6 ? 'No answer' : v < 5000 ? `Right, in ${secs(v)}` : 'Wrong cup',
      bot: (r, s) => { const ms = 500 + r() * 1500, e = r() < .5 + s * .4 ? 0 : 5000; return [ms + e, 7600 + ms]; },
      make(S) {
        const start = Math.floor(S.rnd() * 3), swaps = []; let t0 = 1500; for (let i = 0; i < 11; i++) { const a = Math.floor(S.rnd() * 3), b = (a + 1 + Math.floor(S.rnd() * 2)) % 3, ms = 640 - i * 27; swaps.push({ a, b, t: t0, ms }); t0 += ms + 25; }
        const OPEN = t0; let pen = 0, open = [], won = false;
        const place = t => { const at = [0, 1, 2]; for (const s of swaps) { const i = at.indexOf(s.a), j = at.indexOf(s.b), k = clamp((t - s.t) / s.ms, 0, 1); if (k <= 0) break; if (k < 1) { const e = k * k * (3 - 2 * k), o = at.map(p => [p, 0]); o[i] = [s.a + (s.b - s.a) * e, Math.sin(e * Math.PI)]; o[j] = [s.b + (s.a - s.b) * e, -Math.sin(e * Math.PI)]; return o; } at[i] = s.b; at[j] = s.a; } return at.map(p => [p, 0]); };
        return {
          draw(t) {
            if (S.idle) t = (S.now() - S.t0) % 4200; const c = S.c, pos = place(t), cup = (x, y, lift) => { c.save(); c.translate(x, y - lift); c.fillStyle = RED; c.beginPath(); c.moveTo(-78, -190); c.lineTo(78, -190); c.lineTo(112, 60); c.quadraticCurveTo(0, 96, -112, 60); c.fill(); box(c, -86, -206, 172, 34, 17, '#a8281c'); c.fillStyle = SHELL; c.fillRect(-95, -70, 190, 40); c.restore(); };
            c.fillStyle = '#7a2b1e'; c.fillRect(-2000, 660, 5000, 1500);
            const show = t < 900 ? 170 : t < 1300 ? 170 * (1 - (t - 900) / 400) : 0;
            [0, 1, 2].sort((a, b) => pos[a][1] - pos[b][1]).forEach(i => {
              const [p, z] = pos[i], x = 165 + p * 285, y = 690 + z * 85, up = open.includes(i) ? 190 : i === start ? show : 0;
              if (up) { oval(c, x, y + 60, 60, 16, 'rgba(0,0,0,.2)'); if (i === start) egg(c, x, y + 8, 1); } cup(x, y, up);
            });
            if (t >= OPEN && !won && !S.idle) text(c, 'Which one?', 450, 290, 88);
          },
          down(x, y, t) {
            if (t < OPEN || won) return; const pos = place(t), i = pos.findIndex(([p], i) => !open.includes(i) && Math.abs(x - 165 - p * 285) < 130 && y > 430 && y < 850); if (i < 0) return;
            open.push(i); if (i === start) { won = true; S.play('good'); S.done(t - OPEN + pen); } else { pen += 5000; S.play('bad'); }
          },
          late: () => 2e6,
        };
      },
    },

    whack: {
      name: 'Weasel whack', how: 'Hit the weasels, never the chicks', bg: '#6fbf5a', fg: INK, secs: 12, show: v => `${Math.max(0, Math.floor(-v / 1000))} hit`,
      bot: (r, s) => [-(Math.round(8 + s * 9 + r() * 4) * 1000 + r() * 900), 11900],
      make(S) {
        const holes = Array.from({ length: 9 }, (_, i) => [190 + i % 3 * 260, 400 + Math.floor(i / 3) * 225]), list = []; let at = 400, prev = -1, good = 0, quick = 0;
        while (at < 11400) { const k = at / 12000; let h; do h = Math.floor(S.rnd() * 9); while (h === prev || list.some(e => e.h === h && e.at + e.up + 250 > at)); prev = h; list.push({ at, h, up: 1050 - 380 * k, chick: S.rnd() < .24 }); at += 540 - 190 * k; }
        const beast = (c, x, y, chicky, sad) => {
          if (chicky) { dot(c, x, y - 34, 52, '#ffd21f'); dot(c, x - 17, y - 48, 7, INK); dot(c, x + 17, y - 48, 7, INK); c.fillStyle = RED; c.beginPath(); c.moveTo(x - 13, y - 34); c.lineTo(x + 13, y - 34); c.lineTo(x, y - 16); c.fill(); return; }
          dot(c, x - 37, y - 96, 15, '#c4692a'); dot(c, x + 37, y - 96, 15, '#c4692a'); box(c, x - 42, y - 112, 84, 200, 42, '#c4692a'); oval(c, x, y + 26, 28, 50, '#fff3dc'); // long and thin, with a mask
          oval(c, x, y - 34, 27, 19, '#fff3dc'); dot(c, x, y - 44, 9, INK); for (const m of [-1, 1]) { line(c, [[x + m * 16, y - 34], [x + m * 56, y - 42]], 3, INK); line(c, [[x + m * 16, y - 28], [x + m * 56, y - 24]], 3, INK); } box(c, x - 6, y - 26, 12, 13, 3, '#fff');
          for (const m of [-1, 1]) if (sad) { line(c, [[x + m * 21 - 9, y - 82], [x + m * 21 + 9, y - 64]], 6, INK); line(c, [[x + m * 21 + 9, y - 82], [x + m * 21 - 9, y - 64]], 6, INK); } else { dot(c, x + m * 20, y - 72, 13, '#fff'); dot(c, x + m * 18, y - 70, 7, INK); line(c, [[x + m * 36, y - 94], [x + m * 9, y - 84]], 7, INK); }
        };
        return {
          draw(t) {
            const c = S.c, T = S.idle ? (S.now() - S.t0) % 2600 : t, now = S.idle ? [{ at: 200, h: 4, up: 1000, hit: T > 900 && 900 }, { at: 1300, h: 6, up: 1100, chick: true }] : list;
            holes.forEach(([x, y], h) => {
              oval(c, x, y, 104, 40, '#7a4a1e'); oval(c, x, y + 4, 90, 30, '#3a1e0a'); const e = now.find(e => e.h === h && T >= e.at && T < (e.hit ? e.hit + 330 : e.at + e.up)); if (!e) return;
              const up = e.hit ? 1 - clamp((T - e.hit - 120) / 200, 0, 1) : Math.min(1, (T - e.at) / 110, (e.at + e.up - T) / 110);
              c.save(); c.beginPath(); c.rect(x - 130, y - 260, 260, 268); c.ellipse(x, y + 4, 90, 30, 0, 0, Math.PI); c.clip(); beast(c, x, y + 105 - up * 105, e.chick, e.hit); c.restore();
              if (e.hit) text(c, e.chick ? '−2' : '+1', x, y - 130 - (T - e.hit) / 8, 60, e.chick ? RED : SHELL);
            });
            text(c, String(S.idle ? +(T > 900) : good), 450, 205, 90);
          },
          down(x, y, t) {
            const e = list.find(e => !e.hit && t >= e.at && t < e.at + e.up && Math.abs(x - holes[e.h][0]) < 118 && y > holes[e.h][1] - 165 && y < holes[e.h][1] + 62); if (!e) return;
            e.hit = t; if (e.chick) { good = Math.max(0, good - 2); S.play('bad'); } else { good++; quick += 1 - (t - e.at) / e.up; S.play('pop'); }
          },
          late: () => -(good * 1000 + Math.min(990, Math.round(quick * 38))), demo: T => { const C = T % 2600, f = clamp((C - 400) / 450, 0, 1); return { x: 720 - 225 * f, y: 860 - 235 * f, down: C > 880 && C < 1150 }; },
        };
      },
    },

    fill: {
      name: 'To the line', how: 'Hold to pour, let go at the line', bg: '#ffcf8a', fg: INK, secs: 16, tap: true, hold: true, show: v => v > 1e6 ? 'Never poured' : `Off by ${(v / 3000).toFixed(1)}%`,
      bot: (r, s) => [around(r, s, 4200, 27000), 7000 + r() * 5000],
      make(S) {
        const cups = [0, 1, 2].map(() => ({ goal: .42 + S.rnd() * .46, rate: .26 + S.rnd() * .42 })); let i = 0, level = 0, on = false, from = 0, sum = 0, note = '', shut = 0, used = false;
        const finish = t => { const off = level >= 1.04 ? 40 : Math.min(40, Math.abs(level - cups[i].goal) * 100); sum += off * 1000; note = level >= 1.04 ? 'Spilled!' : off < 1.5 ? 'Perfect!' : `Off by ${off.toFixed(1)}%`; shut = t; on = false; used = true; S.play(off < 5 ? 'good' : 'bad'); if (i === 2) S.done(sum); };
        return {
          draw(t, dt) {
            const c = S.c; if (S.idle) { const T = (S.now() - S.t0) % 2800; level = clamp((T - 400) / 1200, 0, 1) * .66; on = T > 400 && T < 1600; }
            else { if (shut && i < 2 && t - shut > 850) { shut = 0; i++; level = 0; note = ''; } if (on && !shut) { level += cups[i].rate * Math.min(dt, 60) / 1000; if (level >= 1.04) finish(t); } }
            const goal = S.idle ? .66 : cups[i].goal, top = 390, high = 470, y = f => top + high * (1 - f), w = f => 150 + 55 * f;
            c.fillStyle = '#d98f4e'; c.fillRect(-2000, 885, 5000, 900);
            c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.moveTo(450 - w(1), top); c.lineTo(450 + w(1), top); c.lineTo(450 + w(0), top + high + 18); c.lineTo(450 - w(0), top + high + 18); c.fill();
            const l = Math.min(1, level); if (l > 0) { c.fillStyle = YOLK; c.beginPath(); c.moveTo(450 - w(l) + 14, y(l)); c.lineTo(450 + w(l) - 14, y(l)); c.lineTo(450 + w(0) - 14, y(0)); c.lineTo(450 - w(0) + 14, y(0)); c.fill(); oval(c, 450, y(l), w(l) - 14, 12, '#ffd21f'); }
            if (on) { box(c, 434, 200, 32, y(l) - 200, 14, YOLK); } egg(c, 450, 175, 1.15, SHELL, Math.PI); line(c, [[405, 205], [428, 190], [450, 212], [472, 190], [495, 205]], 7, INK);
            c.setLineDash([22, 14]); line(c, [[450 - w(goal) - 34, y(goal)], [450 + w(goal) + 34, y(goal)]], 9, RED); c.setLineDash([]);
            if (note) text(c, note, 450, 310, 70); for (let k = 0; k < 3; k++) dot(c, 370 + k * 80, 945, 20, k < i + (shut ? 1 : 0) ? INK : 'rgba(59,18,48,.25)');
          },
          down(x, y, t) { if (!shut) { on = true; from = t; S.play('tap'); } }, up(t) { if (!on) return; on = false; if (!shut && level > .04) finish(t); },
          late: () => used || level > .04 ? sum + (3 - i - (shut ? 1 : 0)) * 40000 : 2e6, demo: T => { const C = T % 2800; return { x: 700, y: 700, down: C > 400 && C < 1600 }; },
        };
      },
    },

    fly: {
      name: 'Learn to fly', how: 'Tap to flap through the gaps', bg: '#8fdcf0', fg: INK, secs: 15, tap: true, show: v => v <= -15000 ? 'Never crashed' : secs(-v),
      bot: (r, s) => { const v = Math.min(15000 + r() * 90, 3600 + s * 7000 + r() * 5500); return [-v, Math.min(v, 14900)]; },
      make(S) {
        const V = .29, gates = []; let mid = 560; for (let i = 0; i < 13; i++) { mid = clamp(mid + (S.rnd() - .5) * 460, 330, 780); gates.push({ x: 960 + i * 400, mid, gap: 300 - i * 6 }); }
        let y = 540, vy = 0, go = 0, sim = 0, wing = -999, dead = 0, fall = 0; const X = 250;
        return {
          draw(t, dt) {
            const c = S.c; let shift = t * V;
            if (S.idle) { const T = (S.now() - S.t0) % 3000; shift = T * V + 330; const u = T % 600; y = gates[0].mid + 60 - 150 * (u / 300 - (u / 300) ** 2 / 2) + (gates[0].mid - 560) * 0; wing = u < 160 ? S.now() : -999; }
            else if (!dead) {
              if (!go && t > 1300) go = 1; // hangs still for a moment, so nobody drops before they have understood
              for (let left = Math.min(dt, 60); left > 0 && go; left -= 4) { const h = Math.min(4, left); vy += .0021 * h; y += vy * h; } if (y < 170) { y = 170; vy = 0; }
              if (y > 925 || gates.some(g => Math.abs(g.x - shift - X) < 55 + 36 && Math.abs(y - g.mid) > g.gap / 2 - 38)) { dead = t; S.play('crack'); S.done(-t); }
            } else { shift = dead * V; fall += dt; }
            for (let k = 0; k < 9; k++) { const x = ((k * 330 - shift * .35) % 2970 + 2970) % 2970 - 500; oval(c, x, 220 + k * 97 % 260, 80, 30, 'rgba(255,255,255,.55)'); }
            for (const g of gates) { const x = g.x - shift; if (x < -900 || x > 2700) continue; for (const [a, b, cap] of [[-900, g.mid - g.gap / 2, g.mid - g.gap / 2 - 44], [g.mid + g.gap / 2, 1900, g.mid + g.gap / 2]]) { box(c, x - 46, a, 92, b - a, 8, '#c98a3a'); box(c, x - 60, cap, 120, 44, 14, '#7a2b1e'); } }
            c.fillStyle = '#fff'; c.fillRect(-2000, -900, 5000, 980); for (let k = -8; k < 16; k++) oval(c, k * 150 + 40, 78, 95, 34 + k * k % 3 * 9, '#fff'); // clouds, so the words above stay readable
            c.fillStyle = '#8fcf4f'; c.fillRect(-2000, 960, 5000, 900);
            const f = S.idle ? S.now() - wing < 160 : t - wing < 150, py = dead ? Math.min(925, y + fall * fall / 900) : y; c.save(); c.translate(X, py); c.rotate(dead ? 1.4 : clamp(vy * .7, -.4, .8)); S.me(c, 0, 0, 108); oval(c, -34, f ? 16 : -8, 27, 15, SHELL); line(c, [[-56, f ? 22 : -16], [-38, f ? 12 : -4]], 5, INK); c.restore();
          },
          down(x, a, t) { if (dead) return; go = 1; vy = -.68; wing = t; S.play('tap'); },
          late: () => -15000 - Math.round(90 * (1 - Math.abs(y - 550) / 500)), demo: T => ({ x: 600, y: 850, down: T % 600 < 160 }),
        };
      },
    },

    stack: {
      name: 'Pile them up', how: 'Tap to drop each tray on the pile', bg: '#c9a5ff', fg: INK, secs: 15, tap: true, show: v => `${Math.max(0, Math.floor(-v / 1000))} high`,
      bot: (r, s) => { const n = Math.round(4 + s * 12 + r() * 5); return [-(n * 1000 + r() * 400), Math.min(14900, 1500 + n * 760)]; },
      make(S) {
        const HI = 56, COL = ['#e2402f', '#ffb300', '#46b87a', '#4f86ec', '#ff9db5'], pile = [{ x: 450, w: 320 }]; let born = 0, side = 1, off = null, perfect = -999, cam = 0;
        const at = t => { const n = pile.length, p = ((t - born) * (.56 + n * .045) / 620 + .02) % 2; return 450 + side * ((p < 1 ? p : 2 - p) * 620 - 310); };
        const drop = t => {
          const under = pile[pile.length - 1]; let x = at(t), d = x - under.x; if (Math.abs(d) < 15) { x = under.x; d = 0; perfect = t; }
          const w = under.w - Math.abs(d); if (w < 6) { off = { x, w: under.w, t, y: pile.length }; S.play('bad'); S.done(-((pile.length - 1) * 1000 + under.w)); return; }
          if (d) off = { x: under.x + Math.sign(d) * (under.w / 2 + Math.abs(d) / 2), w: Math.abs(d), t, y: pile.length }; pile.push({ x: under.x + d / 2, w }); S.play(d ? 'pop' : 'peck', pile.length); born = t; side = -side;
        };
        const tray = (c, x, y, w, k) => { box(c, x - w / 2, y, w, HI - 4, Math.min(12, w / 2), COL[k % 5]); for (let q = 0; q < Math.floor(w / 46); q++) oval(c, x - w / 2 + 23 + q * 46 + (w % 46) / 2, y + 7, 15, 9, SHELL); };
        return {
          draw(t, dt) {
            const c = S.c; let x; if (S.idle) { const T = (S.now() - S.t0) % 2400; pile.length = T > 1500 ? 4 : 3; pile[1] = pile[2] = pile[3] = { x: 450, w: 320 }; if (T <= 1500) x = 450 + Math.cos(T / 1500 * Math.PI * 1.5) * 300; } else if (!S.over) x = at(t);
            const want = Math.max(0, pile.length - 8) * HI; cam += (want - cam) * Math.min(1, dt / 160); const y = n => 880 - n * HI + cam;
            c.fillStyle = '#8b6be0'; c.fillRect(-2000, y(0) + HI - 4, 5000, 2000); pile.forEach((p, n) => tray(c, p.x, y(n), p.w, n));
            if (x !== undefined && (S.idle || off?.y !== pile.length)) tray(c, x, y(pile.length) - 8, pile[pile.length - 1].w, pile.length);
            if (off && t - off.t < 900) { const f = t - off.t; tray(c, off.x, y(off.y) + f * f / 900, off.w, off.y); }
            text(c, String(pile.length - 1), 450, 205, 100); if (t - perfect < 700) text(c, 'Perfect!', 450, 305, 58);
          },
          down(x, y, t) { if (t - born > 130) drop(t); }, late: () => -((pile.length - 1) * 1000 + pile[pile.length - 1].w), demo: T => { const C = T % 2400; return { x: 690, y: 760, down: C > 1420 && C < 1700 }; },
        };
      },
    },

    hen: {
      name: 'Copy the hen', how: 'Watch the eggs light up, then copy', after: 10, bg: '#5a4bb0', fg: '#fff', secs: 20, show: v => `${Math.max(0, Math.ceil(-v / 1000))} copied`,
      bot: (r, s) => { const n = Math.round(4 + s * 13 + r() * 7); return [-(n * 1000 - 100 - r() * 800), Math.min(19800, 2800 + n * 780)]; },
      make(S) {
        const seq = Array.from({ length: 12 }, () => Math.floor(S.rnd() * 4)), COL = ['#e2402f', '#ffb300', '#46b87a', '#4f86ec'], spot = [[265, 400], [635, 400], [265, 760], [635, 760]], step = () => 430 - (len - 3) * 35;
        let len = 3, from = 500, at = 0, good = 0, last = 0, heard = -1, lit = -1, litAt = -999, bad = -1; const showing = t => t < from + len * step();
        return {
          draw(t) {
            const c = S.c; let glow = -1, hint;
            if (S.idle) { const T = (S.now() - S.t0) % 4200, k = [[300, 0], [750, 3], [1200, 1], [2300, 0], [2850, 3], [3400, 1]].find(([a]) => T > a && T < a + 330); glow = k ? k[1] : -1; hint = T < 1800 ? 'Watch…' : 'Your turn!'; }
            else {
              const k = Math.floor((t - from) / step()); if (showing(t) && k >= 0 && (t - from) % step() < step() * .74) { glow = seq[k]; if (heard !== len * 100 + k) { heard = len * 100 + k; S.play('peck', [0, 4, 7, 12][glow]); } }
              if (t - litAt < 200) glow = lit; hint = bad >= 0 ? 'Wrong one' : showing(t) ? 'Watch…' : 'Your turn!';
            }
            text(c, hint, 450, 190, 78, '#fff');
            spot.forEach(([x, y], i) => { c.globalAlpha = glow === i || i === bad ? 1 : .42; if (glow === i) dot(c, x, y, 172, 'rgba(255,255,255,.35)'); egg(c, x, y, glow === i ? 2.65 : 2.4, COL[i]); c.globalAlpha = 1; if (glow === i) { dot(c, x - 24, y - 4, 11, INK); dot(c, x + 24, y - 4, 11, INK); dot(c, x, y + 34, 14, INK); } });
            if (!S.idle && !showing(t)) for (let k = 0; k < len; k++) dot(c, 450 + (k - (len - 1) / 2) * 40, 955, 12, k < at ? '#fff' : 'rgba(255,255,255,.3)');
          },
          down(x, y, t) {
            if (showing(t) || bad >= 0 || t < from) return; const i = spot.findIndex(([a, b]) => near(x, y, a, b, 165)); if (i < 0) return; lit = i; litAt = t;
            if (i !== seq[at]) { bad = seq[at]; S.play('bad'); return S.done(this.late()); }
            S.play('peck', [0, 4, 7, 12][i]); good++; last = t; if (++at === len) { if (len === seq.length) return S.done(this.late()); len++; at = 0; from = t + 650; }
          },
          late: () => good ? -(good * 1000 - Math.min(950, last / 22)) : 0, demo: T => { const C = T % 4200, i = C < 2300 ? 0 : C < 2850 ? 3 : 1, [x, y] = C < 1900 ? [450, 900] : spot[C < 2650 ? 0 : C < 3200 ? 3 : 1]; return { x: x + 20, y: y + 30, down: C > 2300 && (C - 2300) % 550 < 260 && C < 3800 }; },
        };
      },
    },

    pairs: {
      name: 'Find the pairs', how: 'Turn two at a time, match them all', after: 20, bg: '#f7a072', fg: INK, secs: 22, show: timed(6),
      bot: (r, s) => { const v = around(r, s, 9000, 22000); return v < 21500 ? [v, v] : [partial(3 + Math.floor(r() * 3)), 21900]; },
      make(S) {
        const deck = Array.from({ length: 12 }, (_, i) => [i % 6, S.rnd()]).sort((a, b) => a[1] - b[1]).map(([k]) => ({ k, up: 0, won: 0 })), PEEK = 1500, COL = ['#e2402f', '#4f86ec', '#46b87a', '#ffb300', '#8b6be0', '#ff9db5']; let open = [], shut = 0, n = 0;
        const spot = i => [180 + i % 4 * 180, 330 + Math.floor(i / 4) * 235];
        const mark = (c, k, x, y) => { egg(c, x, y, 1.25, COL[k]); if (k === 0) dot(c, x, y + 6, 20, SHELL); if (k === 1) for (const d of [-20, 6, 32]) box(c, x - 38, y + d - 6, 76, 12, 5, SHELL); if (k === 2) { line(c, [[x - 20, y - 12], [x + 20, y + 28]], 13, SHELL); line(c, [[x + 20, y - 12], [x - 20, y + 28]], 13, SHELL); } if (k === 3) { c.fillStyle = INK; c.beginPath(); c.moveTo(x, y - 22); c.lineTo(x + 26, y + 26); c.lineTo(x - 26, y + 26); c.fill(); } if (k === 4) box(c, x - 20, y - 14, 40, 40, 6, '#ffd21f'); if (k === 5) for (const [a, b] of [[-17, -10], [17, -10], [-17, 24], [17, 24], [0, 7]]) dot(c, x + a, y + b, 8, INK); };
        return {
          draw(t) {
            const c = S.c, T = S.idle ? (S.now() - S.t0) % 3400 : 0, first = S.idle ? deck.findIndex((d, i) => i && d.k === deck[0].k) : 0;
            if (!S.idle && shut && t > shut) { open = []; shut = 0; }
            deck.forEach((d, i) => {
              const [x, y] = spot(i), show = S.idle ? (i === 0 && T > 700) || (i === first && T > 1900) : d.won || open.includes(i) || t < PEEK; c.globalAlpha = d.won && t - d.won > 250 ? .35 : 1;
              box(c, x - 80, y - 100, 160, 205, 26, show ? SHELL : '#a8281c'); if (show) mark(c, d.k, x, y); else { box(c, x - 64, y - 84, 128, 173, 18, '#c8392c'); text(c, '?', x, y + 6, 76, SHELL); } c.globalAlpha = 1;
            });
            if (t < PEEK && !S.idle) text(c, 'Remember them!', 450, 180, 62); else text(c, `${S.idle ? +(T > 1900) : n} of 6`, 450, 180, 62);
          },
          down(x, y, t) {
            if (t < PEEK) return; const i = deck.findIndex((d, i) => { const [a, b] = spot(i); return !d.won && Math.abs(x - a) < 88 && Math.abs(y - b) < 113; }); if (i < 0) return;
            if (shut) { open = []; shut = 0; } if (open.includes(i)) return; // no need to wait for the last two to turn back
            open.push(i); S.play('tap'); if (open.length < 2) return; const [a, b] = open.map(q => deck[q]);
            if (a.k === b.k) { a.won = b.won = t; open = []; n++; S.play('good'); if (n === 6) S.done(t); } else shut = t + 750;
          },
          late: () => partial(n), demo: T => { const C = T % 3400, j = deck.findIndex((d, i) => i && d.k === deck[0].k), [ax, ay] = spot(0), [bx, by] = spot(j), f = clamp((C - 1000) / 700, 0, 1); return { x: ax + (bx - ax) * f + 20, y: ay + (by - ay) * f + 30, down: (C > 650 && C < 900) || (C > 1850 && C < 2150) }; },
        };
      },
    },

    // Locked at first: `after` is how many matches somebody in the room must have played.
    toss: {
      name: 'Into the nest', how: 'Pull back and let go, three times', after: 5, bg: '#4fb3e8', fg: INK, secs: 16, hold: true, show: v => `${3 - Math.floor(v / 1000)} of 3 in`,
      bot: (r, s) => { let h = 0; for (let i = 0; i < 3; i++) h += r() < .12 + s * .6; return [(3 - h) * 1000 + r() * 850, 7500 + r() * 4500]; },
      make(S) {
        const nests = [0, 1, 2].map(i => [560 + S.rnd() * 250, 800 - S.rnd() * (120 + i * 130)]), from = [170, 790], G = .0021, FULL = 280;
        let i = 0, hits = 0, sum = 0, grab = null, pull = [0, 0], fly = null, note = '', noteAt = -9999;
        const speed = p => [-p[0] / FULL * 1.95, -p[1] / FULL * 1.95], aim = (x, y) => { const d = Math.hypot(x, y) || 1, k = Math.min(d, FULL) / d; return [x * k, y * k]; };
        const land = (t, off, hit) => { if (hit) hits++; sum += Math.min(300, off); note = hit ? 'In!' : off < 130 ? 'So close!' : 'Missed'; noteAt = t; S.play(hit ? 'good' : 'crack'); fly = null; if (++i === 3) S.done((3 - hits) * 1000 + sum); };
        const step = (h, t) => {
          const [nx, ny] = nests[i], y = fly.y; fly.vy += G * h; fly.x += fly.vx * h; fly.y += fly.vy * h; fly.r += h / 160; fly.off = Math.min(fly.off, Math.hypot(fly.x - nx, fly.y - ny));
          if (fly.vy > 0 && y <= ny && fly.y > ny && Math.abs(fly.x - nx) < 82) return land(t, Math.abs(fly.x - nx) / 2, true);
          if (fly.y > 930 || fly.x > 1300 || fly.x < -400) land(t, fly.off, false);
        };
        return {
          draw(t, dt) {
            const c = S.c; if (S.idle) { t = S.now() - S.t0; const T = t % 2600; if (T < 1200) { fly = null; const f = clamp(T / 900, 0, 1); pull = [-190 * f, 150 * f]; grab = [0, 0]; } else if (grab) { grab = null; const [a, b] = [1.12, -1.3]; fly = { x: from[0], y: from[1], vx: a, vy: b, r: 0, off: 999, at: T }; } if (fly) { const u = T - 1200; fly.x = from[0] + 1.12 * u * .42; fly.y = Math.min(700, from[1] - 1.36 * u * .72 + .0021 * u * u * .26); } }
            else if (fly) for (let left = Math.min(dt, 60); left > 0 && fly; left -= 4) step(Math.min(4, left), t);
            c.fillStyle = '#8fcf4f'; c.fillRect(-2000, 880, 5000, 900);
            const [nx, ny] = S.idle ? [660, 700] : nests[Math.min(i, 2)];
            box(c, nx - 14, ny + 20, 28, 900 - ny, 8, '#7a2b1e'); oval(c, nx, ny + 24, 104, 40, '#7a4a1e'); oval(c, nx, ny + 8, 92, 24, '#4a2a10');
            for (let k = 0; k < 7; k++) line(c, [[nx - 100 + k * 30, ny + 14 + (k % 2) * 12], [nx - 76 + k * 30, ny + 40 - (k % 3) * 9]], 6, '#c98a3a');
            line(c, [[from[0] - 34, from[1] + 5], [from[0], from[1] + 60], [from[0], 890]], 24, '#7a2b1e'); line(c, [[from[0] + 34, from[1] + 5], [from[0], from[1] + 60]], 24, '#7a2b1e');
            if (!fly && i < 3) {
              const x = from[0] + (grab ? pull[0] * .55 : 0), y = from[1] + (grab ? pull[1] * .55 : 0); line(c, [[from[0] - 34, from[1]], [x, y + 8], [from[0] + 34, from[1]]], 9, RED);
              if (grab) { const [vx, vy] = speed(pull); for (let k = 1; k < 8; k++) { const h = k * 55; dot(c, from[0] + vx * h, from[1] + vy * h + G * h * h / 2, 10 - k, SHELL); } }
              S.me(c, x, y, 110);
            }
            if (fly) { c.save(); c.translate(fly.x, fly.y); c.rotate(fly.r); S.me(c, 0, 0, 100); c.restore(); }
            for (let k = 0; k < 3; k++) dot(c, 390 + k * 60, 960, 17, k < i ? INK : 'rgba(59,18,48,.25)');
            if (t - noteAt < 1000) text(c, note, 450, 250, 92);
          },
          down(x, y) { if (!fly && i < 3) { grab = [x, y]; pull = [0, 0]; } }, move(x, y) { if (grab) pull = aim(x - grab[0], y - grab[1]); },
          up() { if (!grab) return; grab = null; if (Math.hypot(...pull) < 45) return S.toast('Pull further back'); const [vx, vy] = speed(pull); fly = { x: from[0], y: from[1], vx, vy, r: 0, off: 999 }; S.play('jump'); },
          late: () => (3 - hits) * 1000 + sum + (3 - i) * 300, demo: T => { const C = T % 2600, f = clamp(C / 900, 0, 1); return { x: 200 - 110 * f, y: 800 + 90 * f, down: C < 1200 }; },
        };
      },
    },

    pans: {
      name: 'Out of the pan', how: 'Slide your egg away from the shadows', after: 15, bg: '#f2c14e', fg: INK, secs: 15, hold: true, show: v => v <= -15000 ? 'Never hit' : secs(-v),
      bot: (r, s) => { const v = Math.min(15000 + r() * 90, 3500 + s * 7500 + r() * 5000); return [-v, Math.min(v, 14900)]; },
      make(S) {
        let x = 450, y = 600, hand = null, next = 700, n = 0, near = 0, dead = 0; const list = [];
        const put = (t, a, b) => { const k = clamp(t / 14000, 0, 1); list.push({ x: clamp(a, 90, 810), y: clamp(b, 270, 900), r: 132 + 48 * k, at: t, wait: 1000 - 450 * k }); };
        return {
          draw(t) {
            const c = S.c; if (S.idle) { t = S.now() - S.t0; const T = t % 2400, f = clamp((T - 500) / 500, 0, 1); x = 330 + 270 * f; y = 600; if (!list.length || T < list.T) { list.length = 0; list.push({ x: 330, y: 600, r: 150, at: t - T, wait: 1300 }); } list.T = T; }
            else if (!S.over) {
              while (t > next) { const k = clamp(t / 14000, 0, 1); if (n++ % 2) put(next, 90 + S.rnd() * 720, 270 + S.rnd() * 630); else put(next, x + (S.rnd() - .5) * 90, y + (S.rnd() - .5) * 90); next += 700 - 490 * k; }
              for (const p of list) if (!p.hit && t > p.at + p.wait) { p.hit = 1; const d = Math.hypot(p.x - x, p.y - y); if (d < p.r + 14) { dead = t; S.play('crack'); S.done(-t); break; } S.play('chop'); if (d < p.r + 75) { near++; S.toast('Close!'); } }
            }
            for (let k = 0; k < 6; k++) for (let j = 0; j < 6; j++) if ((k + j) % 2) box(c, k * 150, 200 + j * 135, 150, 135, 0, 'rgba(255,255,255,.16)');
            for (const p of list) { const f = (t - p.at) / p.wait; if (f < 0 || f > 1.45) continue;
              if (f < 1) { dot(c, p.x, p.y, p.r, 'rgba(59,18,48,.16)'); dot(c, p.x, p.y, p.r * f, 'rgba(59,18,48,.45)'); }
              else { c.globalAlpha = clamp((1.45 - f) / .25, 0, 1); c.save(); c.translate(p.x, p.y); c.rotate(p.x / 140); box(c, p.r - 8, -20, 170, 40, 18, '#7a2b1e'); dot(c, 0, 0, p.r, INK); dot(c, 0, 0, p.r * .8, '#5c2a4c'); c.restore(); c.globalAlpha = 1; } }
            if (dead) { oval(c, x, y, 96, 74, SHELL); dot(c, x, y, 36, YOLK); } else { oval(c, x, y + 46, 40, 12, 'rgba(59,18,48,.25)'); S.me(c, x, y, 118); }
          },
          down(a, b) { hand = [a, b]; }, move(a, b) { if (hand && !dead) { x = clamp(x + (a - hand[0]) * 1.25, 50, 850); y = clamp(y + (b - hand[1]) * 1.25, 240, 930); } hand = [a, b]; },
          late: () => -15000 - near * 10, demo: T => { const f = clamp((T % 2400 - 500) / 500, 0, 1); return { x: 330 + 270 * f, y: 660, down: true }; },
        };
      },
    },
  };

  EGG.unlocked = matches => Object.keys(G).filter(k => (G[k].after || 0) <= matches);
  // A result worth remembering: a finished run or a right answer.
  EGG.counts = (k, v) => k === 'cups' ? v < 5000 : k === 'count' ? v < 1e5 : k === 'drop' ? v <= -1000 : k === 'toss' ? v < 3000 : k === 'fill' ? v < 120000 : ['whack', 'stack'].includes(k) ? v <= -1000 : k === 'hen' ? v < 0 : v < 1e6;

  // How close two results were, in words, or '' where the difference says nothing.
  EGG.gap = (k, a, b) => {
    const d = Math.abs(a - b); if (a >= 1e6 || b >= 1e6) return '';
    if (['mash', 'boil', 'odd', 'order', 'fox', 'spoon', 'pans', 'fly', 'pairs'].includes(k)) return d < 10 ? 'a hair' : secs(d);
    if (k === 'drop') { const n = Math.abs(Math.floor(-a / 1000) - Math.floor(-b / 1000)); return n ? `${n} ${n > 1 ? 'eggs' : 'egg'}` : 'a hair'; }
    const units = { whack: ['weasel', 'weasels'], stack: ['tray', 'trays'], hen: ['egg', 'eggs'] }[k]; if (units) { const n = Math.abs(Math.floor(-a / 1000) - Math.floor(-b / 1000)); return n ? `${n} ${units[+(n > 1)]}` : 'a hair'; }
    if (k === 'fill') return `${(d / 3000).toFixed(1)}%`;
    if (k === 'halves' || k === 'round') return `${(d / (k === 'round' ? 1000 : 2000)).toFixed(1)}%`;
    return '';
  };

  // ---- the maths behind two of the games ----
  const side = (p, a, b) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  const area = p => Math.abs(p.reduce((s, q, i) => { const n = p[(i + 1) % p.length]; return s + q[0] * n[1] - n[0] * q[1]; }, 0)) / 2;
  EGG.clip = (poly, a, b, sign) => poly.flatMap((p, i) => {
    const q = poly[(i + 1) % poly.length], u = side(p, a, b) * sign, v = side(q, a, b) * sign, out = u >= 0 ? [p] : [];
    if ((u >= 0) !== (v >= 0)) { const k = u / (u - v); out.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]); } return out;
  });
  EGG.cutArea = (poly, a, b) => area(EGG.clip(poly, a, b, 1)) / area(poly);
  EGG.roundness = pts => {
    if (pts.length < 8) return { why: 'Draw a full circle' };
    // Even spacing first, so a slow hand does not count more than a fast one.
    const seg = pts.map((p, i) => i ? Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), len = seg.reduce((a, b) => a + b, 0), q = []; let run = 0, want = 0;
    for (let i = 1; i < pts.length; i++) { while (want <= run + seg[i] && seg[i]) { const k = (want - run) / seg[i]; q.push([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k]); want += len / 120; } run += seg[i]; }
    // The best centre is the one whose distance to the line varies least.
    let x = 0, y = 0; for (const p of q) { x += p[0] / q.length; y += p[1] / q.length; }
    for (let n = 0; n < 30; n++) { let r = 0, dx = 0, dy = 0; const d = q.map(p => Math.hypot(p[0] - x, p[1] - y) || 1); r = d.reduce((a, b) => a + b, 0) / q.length; q.forEach((p, i) => { dx += (p[0] - x) * (1 - r / d[i]); dy += (p[1] - y) * (1 - r / d[i]); }); x += dx / q.length * 1.5; y += dy / q.length * 1.5; }
    const d = q.map(p => Math.hypot(p[0] - x, p[1] - y)), r = d.reduce((a, b) => a + b, 0) / d.length; let turn = 0;
    for (let i = 1; i < q.length; i++) { let a = Math.atan2(q[i][1] - y, q[i][0] - x) - Math.atan2(q[i - 1][1] - y, q[i - 1][0] - x); if (a > Math.PI) a -= TAU; if (a < -Math.PI) a += TAU; turn += a; }
    if (Math.abs(turn) < 5) return { why: 'Go all the way round' }; if (r < 110) return { why: 'Bigger!' };
    const dev = Math.sqrt(d.reduce((a, b) => a + (b - r) ** 2, 0) / d.length) / r, gap = Math.hypot(q[0][0] - q[q.length - 1][0], q[0][1] - q[q.length - 1][1]) / r;
    return { pct: clamp(100 - dev * 330 - Math.max(0, gap - .05) * 12 - Math.max(0, Math.abs(turn) - TAU - .4) * 8, 0, 100) };
  };
  EGG.luck = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  EGG.show = (k, v) => v >= 3e6 ? 'No result' : G[k].show(v);
}
if (typeof module !== 'undefined') module.exports = EGG;
