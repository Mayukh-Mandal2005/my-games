// Makes the page flow when it scrolls. Three small effects, all worked out from the scroll position:
//   1. The headline parts and the first screen floats off (--gone goes from 0 to 1).
//   2. Every card starts as a drop near the middle and opens into a picture (--open goes from 0 to 1).
//   3. Columns trail behind a fast scroll by a few pixels, so the grid feels liquid (--trail).
// style.css turns these numbers into movement. Without this file the page is simply already open.

const { abs, max, min } = Math;
const clamp = (x, lo, hi) => max(lo, min(hi, x));

export function createFlow(links, { still = false } = {}) {
  const root = document.documentElement;
  const cards = links.map((link) => ({ link, picture: link.querySelector('.picture'), open: 0, shown: -1, trail: 0, box: null }));
  let middle = 0;
  let reach = 1;      // how far down the page can scroll
  let frame = 0;
  let last = 0;
  let before = scrollY;
  let speed = 0;
  let gone = -1;

  // Where things are when nothing is moving. offsetTop ignores the effects, which is what we want.
  function measure() {
    middle = innerWidth / 2;
    reach = root.scrollHeight - innerHeight;
    for (const c of cards) {
      let x = 0;
      let y = 0;
      for (let el = c.picture; el; el = el.offsetParent) { x += el.offsetLeft; y += el.offsetTop; }
      Object.assign(c, { x, y, w: c.picture.offsetWidth, h: c.picture.offsetHeight });
      // -1 on the far left, 1 on the far right
      c.side = clamp((x + c.w / 2 - middle) / (middle || 1), -1, 1);
      c.link.style.setProperty('--side', c.side.toFixed(3));
    }
    wake();
  }

  function step(dt) {
    const y = scrollY;
    const v = dt ? (y - before) / dt : 0;
    before = y;
    speed += (v - speed) * min(1, dt * 10);
    let busy = abs(speed) > 4;

    const leaving = clamp(y / (innerHeight * 0.8), 0, 1);
    if (abs(leaving - gone) > 0.001) { gone = leaving; root.style.setProperty('--gone', gone.toFixed(3)); }

    for (const c of cards) {
      // Opens while its top edge rises through the lower part of the screen, later towards the edges.
      const start = c.y - innerHeight * (0.98 - 0.1 * abs(c.side));
      const end = min(start + innerHeight * 0.42, reach - 2);
      const want = clamp((y - start) / max(1, end - start), 0, 1);
      c.open += (want - c.open) * min(1, dt * 9);
      if (abs(want - c.open) < 0.002) c.open = want; else busy = true;
      const trail = clamp(speed * 0.012, -26, 26) * (0.35 + 0.65 * abs(c.side));
      if (abs(c.open - c.shown) > 0.0005) { c.shown = c.open; c.link.style.setProperty('--open', c.open.toFixed(4)); }
      if (abs(trail - c.trail) > 0.1) { c.trail = trail; c.link.style.setProperty('--trail', `${trail.toFixed(1)}px`); }
      // The same sums as in style.css, so the crew knows where the visible part of the card is.
      const shut = 1 - c.open;
      const w = c.w * (1 - 0.7 * shut);
      const h = c.h * (1 - 0.6 * shut);
      c.box = {
        x: c.x + (c.w - w) / 2 - c.side * shut * middle * 0.5,
        y: c.y - y + (c.h - h) / 2 + shut * 70 + c.trail,
        w, h, open: c.open,
      };
    }
    return busy;
  }

  // Runs while something is moving, then stops by itself.
  function tick(now) {
    const busy = step(min(0.05, (now - last) / 1000));
    last = now;
    frame = busy ? requestAnimationFrame(tick) : 0;
  }
  function wake() {
    if (still || frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function rest() {
    cancelAnimationFrame(frame);
    frame = 0;
    root.style.removeProperty('--gone');
    gone = -1;
    for (const c of cards) {
      c.link.style.removeProperty('--open');
      c.link.style.removeProperty('--trail');
      Object.assign(c, { shown: -1, trail: 0, box: null });
    }
  }

  new ResizeObserver(measure).observe(document.body);
  window.addEventListener('resize', measure);
  window.addEventListener('scroll', wake, { passive: true });
  measure();

  return {
    boxes: () => cards.map((c) => c.box),
    setStill(on) { still = on; if (still) rest(); else measure(); },
  };
}
