// Runs one mini-game on a canvas that fills the window: the clock, touch, mouse, keys, and thrown yolk.
var EGG = globalThis.EGG || (globalThis.EGG = {});
{
  const cv = document.getElementById('cv'), c = cv.getContext('2d'), peek = document.getElementById('peek'), pc = peek.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  let S = null, g = null, raf = 0, stopT = 0, box = { x: 0, y: 0, k: 1, d: 1 }, last = 0, keys = {}, kx = 450, meImg = null, held = null;
  const fit = () => {
    const d = Math.min(devicePixelRatio || 1, 1.5), // Before a game, the whole screen is a blurred backdrop and a card shows a sharp copy of it (style.css).
      r = S?.intro ? { left: 0, top: 0, width: innerWidth, height: innerHeight } : document.getElementById('field').getBoundingClientRect();
    if (cv.width !== Math.round(innerWidth * d) || cv.height !== Math.round(innerHeight * d)) { cv.width = Math.round(innerWidth * d); cv.height = Math.round(innerHeight * d); }
    const k = Math.min(r.width / 900, r.height / 880); box = { k, d, x: r.left + (r.width - 900 * k) / 2, y: r.top + (r.height - 880 * k) / 2 - 120 * k }; // the top of the field is left free for the title
  };
  const flood = col => { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = col; c.fillRect(0, 0, cv.width, cv.height); c.restore(); };
  const blot = (x, y, r, rnd) => { c.beginPath(); for (let i = 0; i <= 18; i++) { const a = i / 18 * Math.PI * 2, q = r * (i % 18 ? .78 + rnd() * .42 : 1); c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } c.lineJoin = 'round'; c.lineWidth = r * .3; c.fill(); c.stroke(); };
  function yolk(t) {
    if (!S.splats.length || t > 3800) return; c.save(); c.globalAlpha = Math.min(1, (3800 - t) / 700); const slide = calm.matches ? 0 : Math.max(0, t - 900) / 11;
    S.splats.forEach((name, n) => {
      const rnd = EGG.luck(S.seed + n * 77); for (let i = 0; i < 3; i++) { const x = 160 + rnd() * 580, y = 300 + rnd() * 460 + slide, r = 105 + rnd() * 50; c.fillStyle = c.strokeStyle = '#fffaf2'; blot(x, y, r, rnd); c.fillStyle = '#ffb300'; c.beginPath(); c.arc(x, y, r * .5, 0, 7); c.fill(); }
      c.fillStyle = '#3b1230'; c.font = '40px Chango, "Arial Black", sans-serif'; c.textAlign = 'center'; c.fillText(`${name} threw yolk!`, 450, 420 + n * 200 + slide);
    }); c.restore();
  }
  // While a game is explained, a hand shows what to do.
  function hand(h) {
    if (!h) return; const k = h.down ? .9 : 1; c.save(); c.translate(h.x, h.y); if (h.down) { c.strokeStyle = '#fff'; c.lineWidth = 12; c.beginPath(); c.arc(0, 0, 62, 0, 7); c.stroke(); c.strokeStyle = '#3b1230'; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, 70, 0, 7); c.stroke(); }
    c.rotate(-.35); c.scale(k * 1.5, k * 1.5); c.fillStyle = '#fff'; c.strokeStyle = '#3b1230'; c.lineWidth = 7; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(-13, 6); c.quadraticCurveTo(-13, -8, 0, -8); c.quadraticCurveTo(13, -8, 13, 6); c.lineTo(13, 46); c.quadraticCurveTo(26, 36, 34, 50); c.quadraticCurveTo(46, 42, 53, 56); c.quadraticCurveTo(68, 52, 68, 70); c.lineTo(66, 100); c.quadraticCurveTo(60, 128, 30, 128); c.lineTo(10, 128); c.quadraticCurveTo(-10, 126, -22, 100); c.lineTo(-38, 72); c.quadraticCurveTo(-34, 56, -13, 70); c.closePath(); c.stroke(); c.fill(); c.restore();
  }
  function frame(now) {
    if (!S) return; raf = requestAnimationFrame(frame); const dt = Math.max(0, Math.min(100, now - last)); last = now; const t = S.idle ? 0 : performance.now() - S.t0;
    if (!S.idle && g.move && !S.over && (keys.ArrowLeft || keys.ArrowRight)) { kx = Math.max(40, Math.min(860, kx + ((keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0)) * dt * 1.5)); if (['spoon', 'drop'].includes(S.k)) g.move(kx, 500); }
    flood(S.meta.bg); c.setTransform(box.k * box.d, 0, 0, box.k * box.d, box.x * box.d, box.y * box.d); c.globalAlpha = 1; g.draw(t, dt);
    if (S.tip && now - S.tipAt < 900) { c.font = '54px Chango, "Arial Black", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; const w = c.measureText(S.tip).width + 60; c.fillStyle = '#3b1230'; c.beginPath(); c.roundRect(450 - w / 2, 480, w, 100, 50); c.fill(); c.fillStyle = '#fff'; c.fillText(S.tip, 450, 532); }
    if (!S.idle) yolk(t); else if (g.demo && !calm.matches) hand(g.demo(performance.now() - S.t0));
    if (S.intro) copy();
  }
  function copy() { // the part of the big picture that the game plays in, without the space left for the title
    const q = box.k * box.d, w = Math.round(900 * q), h = Math.round(880 * q); if (!w || !h) return;
    if (peek.width !== w || peek.height !== h) { peek.width = w; peek.height = h; }
    pc.drawImage(cv, box.x * box.d, box.y * box.d + 120 * q, w, h, 0, 0, w, h);
  }
  const pt = e => [(e.clientX - box.x) / box.k, (e.clientY - box.y) / box.k];
  const when = e => { const n = performance.now(), s = e.timeStamp; S.stamp = Math.abs(n - s) < 250 ? s : n; return S.stamp - S.t0; }; // the moment of the touch itself, not of the next frame
  const live = () => S && !S.idle && !S.over;

  EGG.stage = {
    // Shows a game: idle (a still preview) or for real, then calls done(result) once.
    run({ k, seed, idle = false, intro = false, limit = 0, splats = [], me, done }) {
      this.stop(); const meta = EGG.GAMES[k]; held = null; kx = 450; keys = {};
      if (me) { meImg = new Image(); meImg.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(me); }
      const s = S = {
        c, k, meta, seed, idle, intro, splats, over: false, t0: performance.now(), rnd: EGG.luck(seed), now: () => performance.now(), flood, play: (n, x) => idle || EGG.sound.play(n, x),
        toast(m) { s.tip = m; s.tipAt = performance.now(); }, me: (c, x, y, h) => { if (meImg?.complete && meImg.naturalWidth) c.drawImage(meImg, x - h * .379, y - h * .52, h * .758, h); },
        done(v) { if (s.over || idle) return; s.over = true; clearTimeout(stopT); done(v); },
      };
      g = meta.make(s); fit(); cv.hidden = false; last = performance.now(); raf = requestAnimationFrame(frame);
      if (!idle) stopT = setTimeout(() => { if (S === s) s.done(g.late()); }, limit);
    },
    // Everyone still in has finished: whoever is left hands in what they have.
    hurry(ms) { const s = S; if (!live()) return; clearTimeout(stopT); stopT = setTimeout(() => { if (S === s) s.done(g.late()); }, ms); },
    stop() { cancelAnimationFrame(raf); clearTimeout(stopT); S = g = null; cv.hidden = true; }, fit, get state() { return S && { k: S.k, idle: S.idle, over: S.over, g, box, t: performance.now() - S.t0 }; },
  };
  cv.addEventListener('pointerdown', e => { EGG.sound.unlock(); if (!live() || e.button) return; e.preventDefault(); if (held === null) { held = e.pointerId; try { cv.setPointerCapture(e.pointerId); } catch { /* gone already */ } } const t = when(e); g.down(...pt(e), t); });
  cv.addEventListener('pointermove', e => { if (!live() || (held !== null && e.pointerId !== held)) return; for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) g.move?.(...pt(q)); });
  const up = e => { if (e.pointerId !== held) return; held = null; if (live()) g.up?.(when(e)); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  addEventListener('keydown', e => { if (!live()) return; if (/^Arrow/.test(e.key)) { keys[e.key] = 1; e.preventDefault(); } if ((e.key === ' ' || e.key === 'Enter') && S.meta.tap) { e.preventDefault(); if (!e.repeat) g.down(450, 570, when(e)); } });
  addEventListener('keyup', e => { delete keys[e.key]; if (live() && S.meta.tap && (e.key === ' ' || e.key === 'Enter')) g.up?.(when(e)); });
  addEventListener('blur', () => { keys = {}; if (live()) g.up?.(performance.now() - S.t0); }); addEventListener('resize', () => S && fit());
}
