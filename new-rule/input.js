// The controls. Whatever you use (keyboard, mouse or touch), the game only ever sees NR.input:
// x and y from -100 to 100, a = where you aim (in thousandths of a radian), j = jump, s = shoot.
var NR = globalThis.NR || (globalThis.NR = {});
{
  const input = NR.input = { x: 0, y: 0, a: 0, j: 0, s: 0 };
  const KEYS = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'down', KeyS: 'down', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump',
    KeyF: 'shoot', KeyX: 'shoot', KeyJ: 'shoot', Enter: 'shoot', ShiftRight: 'shoot',
  };
  const TAP = 130; // even the quickest press lasts this many ms, so it is never missed
  const held = new Set(), until = { jump: 0, shoot: 0 };
  let mouse = null, clicking = false, stick = null, aim = null, view = null, el = null, active = () => false, wake = () => {};
  const typing = e => e.target.closest?.('input, select, textarea');
  const press = what => { held.add(what); if (what in until) until[what] = performance.now() + TAP; };

  NR.controls = {
    // canvas: the picture; v: the View, to turn screen points into terrace points; on(): are we playing?; first(): called on any press (sound needs it)
    start({ canvas, stickEl, jumpEl, v, on, first }) {
      view = v; el = stickEl; active = on; wake = first;
      addEventListener('keydown', e => {
        const what = KEYS[e.code]; if (!what || typing(e) || !active() || e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.target.closest?.('button') && (e.code === 'Enter' || e.code === 'Space')) return; // that key is for the button
        e.preventDefault(); if (!e.repeat) { wake(); press(what); if (what === 'shoot') mouse = null; }
      });
      addEventListener('keyup', e => held.delete(KEYS[e.code]));
      addEventListener('blur', this.release);
      canvas.addEventListener('pointerdown', e => {
        e.preventDefault(); document.activeElement?.blur(); if (!active()) return; wake(); try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
        if (e.pointerType === 'mouse') { mouse = [e.clientX, e.clientY]; if (e.button === 2) press('jump'); else { clicking = true; until.shoot = performance.now() + TAP; } return; }
        if (e.clientX < innerWidth / 2 && !stick) { stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; showStick(); }
        else if (!aim) aim = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, moved: false };
      });
      canvas.addEventListener('pointermove', e => {
        if (e.pointerType === 'mouse') { mouse = [e.clientX, e.clientY]; return; }
        if (stick?.id === e.pointerId) {
          const dx = e.clientX - stick.x, dy = e.clientY - stick.y, d = Math.hypot(dx, dy) || 1, f = Math.min(1, 46 / d);
          if (d > 80) { stick.x += dx * (1 - 80 / d); stick.y += dy * (1 - 80 / d); showStick(); } // the stick follows a thumb that wanders off
          stick.dx = dx * f / 46; stick.dy = dy * f / 46; el.firstChild.style.transform = `translate(${dx * f}px,${dy * f}px)`;
        } else if (aim?.id === e.pointerId) { aim.dx = e.clientX - aim.x; aim.dy = e.clientY - aim.y; if (Math.hypot(aim.dx, aim.dy) > 16) aim.moved = true; }
      });
      const lift = e => {
        if (e.pointerType === 'mouse') { if (e.button === 2) held.delete('jump'); else clicking = false; }
        else if (stick?.id === e.pointerId) { stick = null; el.classList.remove('on'); }
        else if (aim?.id === e.pointerId) { if (!aim.moved && e.type === 'pointerup') until.shoot = performance.now() + TAP; aim = null; }
      };
      canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift); canvas.addEventListener('contextmenu', e => e.preventDefault());
      jumpEl.addEventListener('pointerdown', e => { e.preventDefault(); wake(); press('jump'); jumpEl.classList.add('held'); jumpEl.setPointerCapture(e.pointerId); });
      for (const t of ['pointerup', 'pointercancel']) jumpEl.addEventListener(t, () => { held.delete('jump'); jumpEl.classList.remove('held'); });
    },
    release() { held.clear(); clicking = false; stick = aim = null; el?.classList.remove('on'); },
    // Called once a frame. `w` is the terrace, `me` our own id.
    read(w, me) {
      const now = performance.now(), body = w?.folk.find(c => c.id === me); let x = held.has('right') - held.has('left'), y = held.has('down') - held.has('jump');
      let jump = held.has('jump') || now < until.jump;
      if (stick) { x = Math.abs(stick.dx) > .22 ? NR.clamp(stick.dx * 1.4, -1, 1) : 0; y = stick.dy; jump ||= stick.dy < -.62; }
      const shoot = held.has('shoot') || clicking || aim?.moved || now < until.shoot;
      input.x = Math.round(x * 100); input.y = Math.round(y * 100); input.j = jump ? 1 : 0; input.s = shoot ? 1 : 0;
      if (!body) return;
      let a = null; const top = NR.middle(body), up = view.flip ? -1 : 1;
      if (aim?.moved) a = Math.atan2(aim.dy * up, aim.dx);
      else if (mouse) { const [mx, my] = view.spot(...mouse); a = Math.atan2(my - top, mx - body.x); }
      else if (shoot) a = nearest(w, body); // no pointer to aim with: the game picks the closest person
      else if (x) a = x < 0 ? Math.PI : 0;
      if (a !== null) input.a = Math.round(a * 1000);
    },
  };
  function showStick() { el.style.left = stick.x + 'px'; el.style.top = stick.y + 'px'; el.firstChild.style.transform = ''; el.classList.add('on'); }
  function nearest(w, body) {
    let best = null, d = 1200; for (const c of NR.alive(w)) if (c !== body && !c.hid) { const q = Math.hypot(c.x - body.x, c.y - body.y); if (q < d) { d = q; best = c; } }
    if (!best) return body.f < 0 ? Math.PI : 0;
    const drop = w.law.includes('slow') ? 0 : d * d / 3600; return Math.atan2(NR.middle(best) - drop - NR.middle(body), best.x - body.x);
  }
}
