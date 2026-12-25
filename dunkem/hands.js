// Controls: keyboard, touch and mouse, turned into a direction and a ram for each pair of hands.
// Usually there is one pair. With two people on one device, each gets their own keys or their own
// part of the screen: left and right, or the two ends of a phone held upright.
var DK = globalThis.DK || (globalThis.DK = {});
{
  const ALONE = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', Space: 'ram', ShiftLeft: 'ram', ShiftRight: 'ram', Enter: 'ram' };
  // No Shift or Ctrl here: tapping Shift opens a Windows message, and Ctrl with the other person's W closes the tab.
  const SHARED = [{ KeyW: 'u', KeyS: 'd', KeyA: 'l', KeyD: 'r', Space: 'ram' }, { ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r', Enter: 'ram', NumpadEnter: 'ram', Numpad0: 'ram', Slash: 'ram' }];
  const TAP = 130, upright = matchMedia('(orientation: portrait)');

  // cv: the canvas. parts: [{ stick, ram }, { stick, ram }], the page elements for each pair of hands.
  // playing(): is there a car to drive?  racing(): is the game itself on screen?  touched(): called on every press.
  DK.Hands = class {
    constructor(cv, parts, { playing, racing, touched }) {
      this.two = false; this.mouse = null; this.owner = new Map(); // which hands each finger belongs to
      this.all = parts.map(p => ({ ...p, keys: new Set(), held: false, till: 0, thumb: null, ctl: { x: 0, y: 0, r: 0 } }));

      addEventListener('keydown', e => {
        const [h, q] = this.find(e.code); if (!q || e.target.closest?.('input') || !playing() || e.ctrlKey || e.metaKey) return;
        if (q === 'ram' && !racing()) return; // Space and Enter still press buttons in the menus
        e.preventDefault(); if (e.repeat) return; touched(); if (q === 'ram') this.ram(h, true); else h.keys.add(q);
      });
      addEventListener('keyup', e => { const [h, q] = this.find(e.code); if (q === 'ram') h.held = false; else h?.keys.delete(q); });
      addEventListener('blur', () => this.letGo());

      cv.addEventListener('pointerdown', e => {
        e.preventDefault(); document.activeElement?.blur(); if (!playing()) return; touched(); try { cv.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
        if (e.pointerType === 'mouse') { if (this.two) return; if (e.button === 2) this.ram(this.all[0], true); else this.mouse = [e.clientX, e.clientY]; return; }
        const h = this.sideOf(e); this.owner.set(e.pointerId, h);
        if (h.thumb) return this.ram(h, true); // a second finger anywhere on your side also rams
        h.thumb = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, at: performance.now(), far: 0 }; this.place(h); h.stick.firstElementChild.style.transform = ''; h.stick.classList.add('on');
      });
      cv.addEventListener('pointermove', e => {
        if (this.mouse && e.pointerType === 'mouse') this.mouse = [e.clientX, e.clientY];
        const h = this.owner.get(e.pointerId), t = h?.thumb; if (t?.id !== e.pointerId) return;
        const dx = e.clientX - t.x, dy = e.clientY - t.y, d = Math.hypot(dx, dy) || 1, f = Math.min(1, 46 / d); t.far = Math.max(t.far, d);
        if (d > 80) { t.x += dx * (1 - 80 / d); t.y += dy * (1 - 80 / d); this.place(h); } // the stick follows a thumb that wanders off
        t.dx = dx * f / 46; t.dy = dy * f / 46; h.stick.firstElementChild.style.transform = `translate(${dx * f}px,${dy * f}px)`;
      });
      const lift = e => {
        if (e.pointerType === 'mouse') { if (e.button === 2) this.all[0].held = false; else this.mouse = null; return; }
        const h = this.owner.get(e.pointerId); this.owner.delete(e.pointerId); if (!h) return;
        if (h.thumb?.id !== e.pointerId) { h.held = false; return; }
        // Sharing a phone often leaves one thumb each, so a quick tap rams too.
        if (this.two && e.type === 'pointerup' && h.thumb.far < 12 && performance.now() - h.thumb.at < 220) h.till = performance.now() + TAP;
        this.drop(h);
      };
      cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift); cv.addEventListener('contextmenu', e => e.preventDefault());

      for (const h of this.all) {
        h.ram.addEventListener('pointerdown', e => { e.preventDefault(); touched(); this.ram(h, true); h.ram.classList.add('held'); h.ram.setPointerCapture(e.pointerId); });
        for (const t of ['pointerup', 'pointercancel']) h.ram.addEventListener(t, () => { h.held = false; h.ram.classList.remove('held'); });
      }
    }
    // [whose key this is, what it does]
    find(code) { if (!this.two) return ALONE[code] ? [this.all[0], ALONE[code]] : []; const i = SHARED.findIndex(k => k[code]); return i < 0 ? [] : [this.all[i], SHARED[i][code]]; }
    sideOf(e) { return this.all[!this.two ? 0 : upright.matches ? +(e.clientY < innerHeight / 2) : +(e.clientX > innerWidth / 2)]; }
    ram(h, on) { h.held = on; if (on) h.till = performance.now() + TAP; } // even the quickest tap lasts long enough to count
    place(h) { h.stick.style.left = h.thumb.x + 'px'; h.stick.style.top = h.thumb.y + 'px'; }
    drop(h) { h.thumb = null; h.stick.classList.remove('on'); h.stick.style.left = h.stick.style.top = h.stick.firstElementChild.style.transform = ''; }
    letGo() { this.mouse = null; this.owner.clear(); for (const h of this.all) { h.keys.clear(); h.held = false; h.till = 0; h.ram.classList.remove('held'); this.drop(h); } }
    share(two) { this.letGo(); this.two = two; }

    // Works out this moment's controls. aim(mouse) gives the way from your car to the mouse, or nothing.
    read(now, aim) {
      for (const h of this.all) {
        let x = h.keys.has('r') - h.keys.has('l'), y = h.keys.has('d') - h.keys.has('u');
        if (h.thumb) { x = h.thumb.dx; y = h.thumb.dy; } else if (this.mouse && h === this.all[0]) [x, y] = aim(this.mouse) || [x, y];
        const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; }
        h.ctl.x = Math.round(x * 100); h.ctl.y = Math.round(y * 100); h.ctl.r = h.held || now < h.till ? 1 : 0;
      }
    }
  };
}
