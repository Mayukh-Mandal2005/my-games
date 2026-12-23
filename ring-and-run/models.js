/* Ring and Run: every object, built from simple coloured shapes merged into one mesh.
   Each part is [shape, colour, x, y, z, turnX, turnY, turnZ, scaleX, scaleY, scaleZ].     */
const Models = (() => {
  const T = THREE;
  const box = (x, y, z) => new T.BoxGeometry(x, y, z), cyl = (top, bottom, h, n = 7) => new T.CylinderGeometry(top, bottom, h, n);
  const cone = (r, h, n = 7) => new T.ConeGeometry(r, h, n), ball = (r, d = 1) => new T.IcosahedronGeometry(r, d);
  const shade = (c, k) => '#' + new T.Color(c).multiplyScalar(k).getHexString();
  const RED = '#f2503b', SKIN = '#e2b08a', WOOD = '#8a5a3a', DARK = '#4b3a34', LINEN = '#f3eee0', STONE = '#d6d1c2', BRONZE = '#2fc3a0', CHALK = '#ece8da', GRASS = '#7fae5a';

  function merge(parts) {
    const pos = [], col = [], m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), c = new T.Color();
    for (const [geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx] of parts) {
      const p = (geo.index ? geo.toNonIndexed() : geo).attributes.position;
      m.compose(new T.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new T.Vector3(sx, sy, sz)); c.set(color);
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    return g;
  }

  // ---- The runner, in pieces so they can move. Facing -z (away from the camera). ----
  const runner = {
    body: () => [[cyl(.17, .4, .72, 9), RED, 0, 1.0, 0], [cyl(.4, .43, .08, 9), LINEN, 0, .64, 0], [cyl(.24, .26, .08, 9), DARK, 0, .98, 0], [ball(.1), BRONZE, .27, .9, .1], [cyl(.07, .13, .13, 8), BRONZE, .27, .83, .1]],
    head: () => [[ball(.31, 2), RED, 0, .05, .06], [cyl(.25, .27, .1, 14), LINEN, 0, .02, -.2, Math.PI / 2], [cyl(.21, .22, .08, 14), '#f0bd97', 0, .02, -.24, Math.PI / 2], [cone(.2, .42, 7), RED, 0, .22, .27, 1.15], [ball(.036), DARK, -.085, .05, -.285], [ball(.036), DARK, .085, .05, -.285], [ball(.03), '#e58a6c', 0, -.01, -.29], [box(.1, .022, .02), '#b4553d', 0, -.085, -.28], [cyl(.085, .1, .18, 7), '#5a3524', 0, .17, -.24, Math.PI / 2, 0, 0, 1.6, 1, .5]],
    cape: () => [[box(.56, .62, .05), shade(RED, .86), 0, -.31, 0], [box(.58, .08, .06), LINEN, 0, -.6, 0]],
    leg: () => [[cyl(.09, .08, .5, 6), DARK, 0, -.25, 0], [box(.17, .13, .3), WOOD, 0, -.52, -.05]],
    arm: () => [[cyl(.07, .08, .42, 6), shade(RED, .92), 0, -.2, 0], [ball(.085), SKIN, 0, -.44, 0]],
  };
  const pony = {
    body: () => [[cyl(.36, .4, 1.25, 8), LINEN, 0, 1.0, 0, Math.PI / 2], [cyl(.18, .28, .85, 7), LINEN, 0, 1.45, -.72, -.55], [box(.24, .27, .56), LINEN, 0, 1.82, -1.05, .3], [box(.2, .2, .18), '#d9cfc0', 0, 1.72, -1.32, .3],
      [cone(.07, .2, 4), LINEN, -.09, 2.03, -.86], [cone(.07, .2, 4), LINEN, .09, 2.03, -.86], [box(.09, .7, .22), RED, 0, 1.68, -.6, -.55], [cone(.13, .75, 6), RED, 0, .95, .85, Math.PI - .5],
      [box(.78, .07, .6), RED, 0, 1.38, .08], [ball(.045), DARK, -.13, 1.87, -1.1], [ball(.045), DARK, .13, 1.87, -1.1]],
    leg: () => [[cyl(.1, .07, .72, 6), LINEN, 0, -.36, 0], [cyl(.09, .1, .12, 6), DARK, 0, -.74, 0]],
  };

  // ---- Things on the sand ----
  const things = {
    bell: () => [[ball(.17), BRONZE, 0, .3, 0], [cyl(.17, .3, .42, 10), BRONZE, 0, .1, 0], [cyl(.3, .41, .14, 10), shade(BRONZE, .78), 0, -.16, 0], [ball(.1), DARK, 0, -.27, 0], [cyl(.05, .05, .16, 6), LINEN, 0, .5, 0], [cyl(.19, .2, .06, 10), LINEN, 0, .24, 0]],
    rock: () => [[new T.DodecahedronGeometry(1, 0), '#77838a', 0, .35, 0, .3, .5, .1, 1, .78, .85], [new T.DodecahedronGeometry(.5, 0), '#5f6c74', .62, .15, .35, .8, .2, 0], [ball(.2, 0), '#8fae62', -.2, 1.02, .1, 0, 0, 0, 1.6, .5, 1.4]],
    log: () => [[cyl(.36, .36, 2, 8), WOOD, 0, .36, 0, 0, 0, Math.PI / 2], [cyl(.372, .372, .14, 8), LINEN, -.55, .36, 0, 0, 0, Math.PI / 2], [cyl(.372, .372, .14, 8), LINEN, .55, .36, 0, 0, 0, Math.PI / 2], [cyl(.27, .27, 2.02, 8), '#d2a26c', 0, .36, 0, 0, 0, Math.PI / 2]],
    crab: () => [[ball(.42, 1), '#e0562f', 0, .42, 0, 0, 0, 0, 1.35, .7, 1], ...[-1, 1].flatMap(e => [[ball(.2, 1), '#e0562f', e * .72, .62, .3, 0, 0, 0, 1, 1.1, .8], [cone(.1, .28, 4), '#f07a4c', e * .72, .85, .3], [cyl(.03, .03, .26, 4), DARK, e * .16, .78, .22], [ball(.08), LINEN, e * .16, .92, .22], [ball(.045), DARK, e * .16, .93, .29], [cyl(.05, .03, .5, 4), '#b8401f', e * .6, .2, .1, 0, 0, e * .8], [cyl(.05, .03, .5, 4), '#b8401f', e * .58, .2, -.2, 0, 0, e * .8]])],
    post: () => [[cyl(.24, .32, 3, 7), STONE, 0, 1.5, 0], [box(.72, .24, .72), shade(STONE, .88), 0, 3.05, 0], [box(.7, .3, .7), shade(STONE, .82), 0, .15, 0], [cyl(.335, .345, .5, 7), '#7da05c', 0, .5, 0]],
    hull: () => [[cyl(1.25, .5, 1.7, 7), WOOD, 0, 1.15, 0, 0, 0, .28, 1.35, 1, .8], [cyl(1.32, 1.27, .18, 7), LINEN, -.27, 2.05, 0, 0, 0, .28, 1.35, 1, .8], [cyl(.07, .1, 3.2, 6), DARK, -.6, 2.9, 0, 0, 0, .28], [box(1.5, .09, .09), DARK, -.8, 3.5, 0, 0, 0, .28], [box(1.2, .9, .05), RED, -.68, 3.05, .06, 0, 0, .28]],
    ramp: () => { const a = Math.atan2(1.5, 4.4), len = Math.hypot(1.5, 4.4); return [...[-1.2, -.6, 0, .6, 1.2].map((x, i) => [box(.56, .12, len), i % 2 ? '#b98a5c' : '#c99a68', x, .72, 0, a]), [box(.12, .3, len), RED, -1.55, .78, 0, a], [box(.12, .3, len), RED, 1.55, .78, 0, a], [box(3, .1, .14), LINEN, 0, 1.38, -1.85, a], [box(.24, 1.35, .24), DARK, -1.2, .65, -2.0], [box(.24, 1.35, .24), DARK, 1.2, .65, -2.0]]; },
    great: () => [...[-1, 1].flatMap(e => [[box(1.5, 7, 1.7), STONE, e * 6.4, 3.5, 0], [box(2, 1, 2.2), shade(STONE, .85), e * 6.4, .5, 0], [box(1.9, .5, 2.1), shade(STONE, .9), e * 6.4, 7.1, 0], [cone(1.35, 1.9, 4), RED, e * 6.4, 9, 0, 0, Math.PI / 4], [box(2.4, 1, 1.4), STONE, e * 4.9, 7.4, 0, 0, 0, -e * .5]]), [box(8.6, 1.1, 1.4), shade(STONE, .95), 0, 8.1, 0], [cone(1.1, 1.3, 4), shade(STONE, .9), 0, 9.2, 0, 0, Math.PI / 4]],
    greatBell: () => [[cyl(.12, .12, .8, 6), DARK, 0, -.3, 0], [ball(.75, 1), BRONZE, 0, -1.1, 0], [cyl(.75, 1.25, 1.7, 14), BRONZE, 0, -2, 0], [cyl(1.25, 1.7, .5, 14), shade(BRONZE, .8), 0, -3.05, 0], [cyl(.8, .83, .2, 14), LINEN, 0, -1.4, 0], [ball(.38), DARK, 0, -3.45, 0]],
    gull: () => [[ball(.2, 1), LINEN, 0, 0, 0, 0, 0, 0, .8, .7, 1.7], [cone(.05, .2, 4), '#f3a52e', 0, 0, -.4, -Math.PI / 2]],
    wing: () => [[box(.8, .04, .28), LINEN, .4, 0, 0], [box(.3, .045, .2), '#5d6b70', .9, 0, .03]],
  };

  // ---- Scenery beside the course ----
  const house = (x, y, z, s, turn, roof) => [[box(2.4, 1.8, 2), LINEN, x, y + .9 * s, z, 0, turn, 0, s], [cone(2, 1.5, 4), roof, x, y + 2.5 * s, z, 0, turn + Math.PI / 4, 0, s], [box(.5, .9, .1), DARK, x + Math.sin(turn) * 1.02 * s, y + .45 * s, z + Math.cos(turn) * 1.02 * s, 0, turn, 0, s]];
  const tree = (x, y, z, s) => [[cyl(.14, .2, 1, 5), WOOD, x, y + .5 * s, z, 0, 0, 0, s], [ball(1, 1), GRASS, x, y + 1.8 * s, z, 0, 0, 0, s], [ball(.65, 1), shade(GRASS, .86), x + .6 * s, y + 1.3 * s, z, 0, 0, 0, s]];
  const stack = (x, y, z, s, r) => [[cyl(1.7, 2.5, 7, 7), CHALK, x, y + 3 * s, z, 0, r, .05, s], [cyl(2.3, 2.8, 1.6, 7), shade(CHALK, .82), x, y + .3 * s, z, 0, r + .4, 0, s], [cyl(1.5, 1.8, .7, 7), GRASS, x - .15 * s, y + 6.7 * s, z, 0, r, .05, s], [cyl(1.1, 1.5, 3.4, 6), CHALK, x + 3 * s, y + 1.3 * s, z + s, 0, r, -.08, s], [cyl(1, 1.12, .4, 6), GRASS, x + 3.13 * s, y + 3.1 * s, z + s, 0, r, -.08, s]];
  const drownedTower = (x, y, z, s, r) => [[box(2.6, 7, 2.6), STONE, x, y + 1.8 * s, z, .07, r, .1, s], [box(3, .5, 3), shade(STONE, .85), x - .5 * s, y + 5.2 * s, z + .35 * s, .07, r, .1, s], [cone(2.1, 3, 4), '#3f6f78', x - .7 * s, y + 6.9 * s, z + .5 * s, .07, r + Math.PI / 4, .1, s], [box(1, 1.7, 2.7), DARK, x - .33 * s, y + 3.7 * s, z + .25 * s, .07, r, .1, s]];
  const arch = (x, y, z, s, r) => [[cyl(1.2, 1.8, 6, 6), CHALK, x - 2.6 * s * Math.cos(r), y + 2 * s, z + 2.6 * s * Math.sin(r), 0, r, 0, s], [cyl(1.2, 1.9, 6, 6), CHALK, x + 2.6 * s * Math.cos(r), y + 2 * s, z - 2.6 * s * Math.sin(r), 0, r, 0, s], [box(7.6, 1.8, 2.4), CHALK, x, y + 5.4 * s, z, 0, r, 0, s], [box(7.8, .45, 2.6), GRASS, x, y + 6.4 * s, z, 0, r, 0, s]];
  const landmarks = [
    (x, y, z) => [...house(x, y, z, 1.4, -.4, RED), ...house(x + 5, y, z - 5, 1.1, -.8, '#3f6f78'), ...house(x + 1, y, z + 7, 1.2, -.2, '#f0b43c')],
    (x, y, z) => [[cyl(1.2, 2, 6, 8), LINEN, x, y + 3, z], [cone(1.5, 1.6, 8), RED, x, y + 6.8, z], ...[0, 1, 2, 3].map(i => [box(.7, 4.2, .1), LINEN, x + Math.sin(i * 1.571 + .5) * 2.3, y + 5.6 + Math.cos(i * 1.571 + .5) * 2.3, z + 1.8, 0, 0, -(i * 1.571 + .5)]), ...house(x + 5, y, z - 5, 1.1, -.6, '#3f6f78')],
    (x, y, z) => [0, 1, 2, 3, 4, 5].flatMap(i => [[box(1, 4 + i % 3, .9), STONE, x + Math.sin(i * 1.05) * 4, y + 2, z + Math.cos(i * 1.05) * 4, 0, i * 1.05, .04]]).concat([[box(4.4, .8, 1), shade(STONE, .9), x + 1.7, y + 4.7, z + 2.9, 0, .55]], tree(x + 6, y, z - 6, 1.4)),
    (x, y, z) => [[cyl(1.2, 1.9, 9, 10), LINEN, x, y + 4.5, z], [cyl(1.42, 1.56, 1.6, 10), RED, x, y + 6, z], [cyl(1.72, 1.86, 1.6, 10), RED, x, y + 2.4, z], [cyl(1.5, 1.5, .3, 10), DARK, x, y + 9.1, z], [cyl(.8, .8, 1.3, 8), '#fff2a8', x, y + 9.9, z], [cone(1.3, 1.2, 10), RED, x, y + 11.1, z], ...house(x + 5, y, z + 3, 1, -.5, '#3f6f78')],
    (x, y, z) => [[box(5, 6, 11), STONE, x + 2, y + 3, z], [cyl(3.5, 3.5, 11.2, 3), '#3f6f78', x + 2, y + 7, z, Math.PI / 2, 0, 0, 1, 1, .62], [box(4, 14, 4), STONE, x, y + 7, z + 6], [cone(3.4, 6, 4), RED, x, y + 17, z + 6, 0, Math.PI / 4], [box(1.4, 2.6, 4.1), DARK, x, y + 11, z + 6], [box(1, 3, 4.1), '#fff2a8', x, y + 4, z + 6.03]],
  ];

  // Scenery for one 40 m strip. `ground` gives the height at a point; `s` runs forward, so z = -s.
  function scenery(s0, len, ground) {
    const parts = [], rnd = Game.randomFrom(5000 + Math.round(s0)), k = Game.stageOf(s0 + len / 2), z0 = Math.round(s0 / len) * len;
    for (const e of [-1, 1]) {
      const u = s0 + rnd() * len, x = e * (19 + rnd() * 26), pick = rnd(), size = .8 + rnd() * .8, base = -2.2, r = rnd() * 3;
      if (Game.hill(u) < .01) parts.push(...(pick < .45 ? stack : pick < .75 ? drownedTower : arch)(x, base, -u, size, r));
      const far = s0 + rnd() * len; if (Game.hill(far) < .01) parts.push(...stack(e * (55 + rnd() * 35), base, -far, 1.6 + rnd() * 1.6, r));
      for (let i = 0; i < 3; i++) { const p = s0 + rnd() * len, px = e * (6 + rnd() * 2.4), g = ground(px, p); if (g > .2 && g < 1) { const t = rnd(); if (t < .5) parts.push([new T.DodecahedronGeometry(.3 + rnd() * .35, 0), '#8d979a', px, g, -p, rnd() * 3, rnd() * 3]); else for (let j = 0; j < 4; j++) parts.push([cone(.05, .7 + rnd() * .5, 4), '#8a9a4a', px + rnd() * .5, g + .3, -p + rnd() * .5, rnd() * .4 - .2, 0, rnd() * .4 - .2]); } }
      for (let i = 0; i < 4; i++) { const p = s0 + rnd() * len, px = e * (8.5 + rnd() * 11), g = ground(px, p); if (g > 4.2 && Math.abs(p % 400 - Game.GREAT) > 5 && !(e > 0 && px < 26 && Math.abs(p % 400 - 372) < 12)) parts.push(...tree(px, g - .1, -p, .9 + rnd() * .7)); }
    }
    const mark = k * Game.STAGE + 372; if (mark >= s0 && mark < s0 + len) parts.push(...landmarks[Math.min(k, 4)](16, 4.4, -mark));
    return parts;
  }
  return { merge, runner, pony, things, scenery };
})();
