/* Ring and Run: everything you see. It reads the game's state and draws it with three.js. */
const View = (() => {
  const T = THREE, STRIP = 40, AHEAD = 150, BEHIND = 90;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let ren, scene, cam, sun, hemi, sky, W = 1, H = 1, quality = 1;
  const strips = new Map(), shown = new Map(), loose = [], geos = {}, gulls = [];
  const camPos = new T.Vector3(0, 3, -6), camLook = new T.Vector3(0, 1, 0), v1 = new T.Vector3(), v2 = new T.Vector3();
  let shake = 0, swing = 0, clock = 0, stride = 0, greatSwing = 0, snap = true, waveBase = null, tumble = 0;

  // The five beaches run from early morning to a moonlit night.
  const LIGHT = [
    { low: '#fbe3bf', high: '#5fbccb', deep: '#0f7886', shallow: '#66cdbb', sun: '#fff0d0', power: 0.68, fill: 0.54, ground: '#7d9a86' },
    { low: '#d3f1e6', high: '#2f9fc4', deep: '#0b6f8f', shallow: '#58cfc6', sun: '#ffffff', power: 0.7, fill: 0.54, ground: '#7da094' },
    { low: '#ffcf8f', high: '#4d9cad', deep: '#14697a', shallow: '#7cc7a4', sun: '#ffdca0', power: 0.7, fill: 0.52, ground: '#8f8a78' },
    { low: '#f58f6c', high: '#4c4391', deep: '#2b3f7c', shallow: '#c98a97', sun: '#ffb48a', power: 0.7, fill: 0.52, ground: '#6d5f8a' },
    { low: '#4c86a6', high: '#0e2350', deep: '#0b2c55', shallow: '#3f93a8', sun: '#bcd6ff', power: 0.6, fill: 0.54, ground: '#3d5a86' },
  ].map(o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? new T.Color(v) : v])));
  const now = Object.fromEntries(Object.entries(LIGHT[0]).map(([k, v]) => [k, v.clone ? v.clone() : v]));

  // The world curves away from the camera, so new beach rolls up over the horizon.
  const eye = { value: camPos };                            // three.js does not hand its own camera position to simple materials
  const BEND = 'float dz_=wp_.z-eye.z;wp_.y-=dz_*dz_*.00075;';
  function bent(mat) {
    mat.onBeforeCompile = sh => { sh.uniforms.eye = eye; sh.vertexShader = 'uniform vec3 eye;\n' + sh.vertexShader.replace('#include <project_vertex>', `vec4 wp_=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        wp_=instanceMatrix*wp_;
      #endif
      wp_=modelMatrix*wp_;${BEND}vec4 mvPosition=viewMatrix*wp_;gl_Position=projectionMatrix*mvPosition;`); };
    return mat;
  }
  const solid = bent(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  const glow = bent(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: '#0f5a48' }));
  const specks = bent(new T.MeshLambertMaterial({ flatShading: true }));

  // ---- The sea: one sheet that follows the same grid as the sand, so it knows how deep it is everywhere. ----
  const sea = { eye, level: { value: 0 }, front: { value: 60 }, time: { value: 0 }, wave: { value: 1 }, height: { value: 1 }, fog: { value: now.low }, deep: { value: now.deep }, shallow: { value: now.shallow }, light: { value: new T.Vector3(-.4, .6, -.5).normalize() } };
  const NOISE = `float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}`;
  const seaMat = new T.ShaderMaterial({ transparent: true, uniforms: sea,
    vertexShader: `attribute float land;varying vec3 w;varying float dep,crest;uniform float level,front,time,wave,height;uniform vec3 eye;${NOISE}
      void main(){vec3 p=position;float back=p.z-front+min(p.x*p.x*.075,17.)+(ns(vec2(p.x*.35,time*1.3))-.5)*2.;
      float rise=smoothstep(0.,3.2,back)*2.1+exp(-(back-3.6)*(back-3.6)/3.2)*1.5;
      p.y=level+(sin(p.x*.5+time*1.2)+sin(p.z*.4-time))*.035+rise*wave*height;
      dep=p.y-land;crest=wave*(smoothstep(-.2,1.2,back)-smoothstep(4.2,8.5,back)*.8);
      vec4 wp_=vec4(p,1.);w=p;${BEND}gl_Position=projectionMatrix*viewMatrix*wp_;}`,
    fragmentShader: `varying vec3 w;varying float dep,crest;uniform float time;uniform vec3 fog,deep,shallow,light;${NOISE}
      void main(){if(dep<0.)discard;float n=ns(w.xz*.9+time*.3),n2=ns(w.xz*2.6-time*.5);
      vec3 c=mix(shallow,deep,smoothstep(.1,2.4,dep+(n-.5)*.5));float a=mix(.55,.96,smoothstep(0.,1.4,dep));
      vec2 q=w.xz*1.1;vec3 nn=normalize(vec3(ns(q+vec2(.15,time*.6))-ns(q+vec2(-.15,time*.6)),.5,ns(q+vec2(time*.5,.15))-ns(q+vec2(time*.5,-.15))));
      vec3 v=normalize(cameraPosition-w);c+=pow(max(dot(reflect(-light,nn),v),0.),40.)*.4;
      float line=smoothstep(.34,0.,dep+(n2-.5)*.22)+smoothstep(.6,.95,sin(dep*8.+time*1.6+n*5.))*smoothstep(1.5,.2,dep)*.4;
      float foam=clamp(line+crest*smoothstep(.12,.55,n2*.6+n*.5+crest*.25-.12),0.,1.);
      c=mix(c,mix(fog,vec3(1.),.75),foam);a=max(a,foam);float far=length(w-cameraPosition);
      gl_FragColor=vec4(mix(c,fog,smoothstep(55.,138.,far)),mix(a,1.,smoothstep(55.,138.,far)));}` });

  // ---- The ground ----
  const COLS = [-170, -110, -75, -52, -38, -29, -23, -19, -16, -14, -12.5, -11, -10, -9, -8, -7, -6, -5, -3.6, -2.2, -.7, .7, 2.2, 3.6, 5, 6, 7, 8, 9, 10, 11, 12.5, 14, 16, 19, 23, 29, 38, 52, 75, 110, 170];
  const wobble = (a, b) => Math.sin(a * .21 + b * .13) * .5 + Math.sin(a * .07 - b * .31 + 2) * .5;
  function land(x, s) {                                      // full ground height, including the sides you can't run on
    const h = Game.hill(s), edge = 6.7 + wobble(s, x > 0 ? 9 : 1) * .9 + h * 3.4, out = Math.abs(x) - edge;
    const run = Game.groundY(x, s);
    if (out <= 0) return run + (Math.abs(x) > 5 ? wobble(s * 3, x * 5) * .08 : 0);
    return Math.max(-3, run - Game.smooth(0, 7, out) * (3.1 + h));
  }
  const SAND = new T.Color('#f0cd98'), SAND2 = new T.Color('#e6c088'), WET = new T.Color('#b08d68'), BED = new T.Color('#4f8d86'), TURF = new T.Color('#8fb765'), TURF2 = new T.Color('#7ea757'), CHALK = new T.Color('#e9e4d4'), PATH = new T.Color('#e8d3a2');
  function makeStrip(i) {
    const s0 = i * STRIP, pos = [], col = [], sp = [], dep = [], c = new T.Color(), grid = [];
    for (let r = 0; r <= STRIP; r++) grid.push(COLS.map(x => land(x, s0 + r)));
    const tri = (a, b, d) => {
      const pts = [a, b, d].map(([r, q]) => [COLS[q], grid[r][q], -(s0 + r)]), y = (pts[0][1] + pts[1][1] + pts[2][1]) / 3, x = (pts[0][0] + pts[1][0] + pts[2][0]) / 3, z = pts[0][2];
      const steep = Math.max(...pts.map(p => p[1])) - Math.min(...pts.map(p => p[1])), k = (Math.sin(z * 12.9 + x * 78.2) * 43758.5) % 1;
      if (y > 1.1) c.copy(Math.abs(x) > 6.5 && steep > .85 ? CHALK : Math.abs(x) < 2.4 ? PATH : Math.abs(k) > .5 ? TURF : TURF2);
      else if (y > .32) c.copy(Math.abs(k) > .55 ? SAND : SAND2); else if (y > -.35) c.copy(WET); else c.copy(BED);
      for (const p of pts) { pos.push(...p); col.push(c.r, c.g, c.b); }
    };
    for (let r = 0; r < STRIP; r++) for (let q = 0; q < COLS.length - 1; q++) {
      const a = [r, q], b = [r, q + 1], d = [r + 1, q], e = [r + 1, q + 1];
      if ((r + q) % 2) { tri(a, b, e); tri(a, e, d); } else { tri(a, b, d); tri(b, e, d); }
      for (const [rr, qq] of (r + q) % 2 ? [a, b, e, a, e, d] : [a, b, d, b, e, d]) { sp.push(COLS[qq], 0, -(s0 + rr)); dep.push(grid[rr][qq]); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const w = new T.BufferGeometry(); w.setAttribute('position', new T.Float32BufferAttribute(sp, 3)); w.setAttribute('land', new T.Float32BufferAttribute(dep, 1));
    const ground = new T.Mesh(g, solid), water = new T.Mesh(w, seaMat), props = new T.Mesh(Models.merge(Models.scenery(s0, STRIP, land)), solid);
    ground.receiveShadow = true; props.castShadow = props.receiveShadow = true;
    const group = new T.Group(); group.add(ground, water, props);
    group.children.forEach(m => { m.geometry.computeBoundingSphere(); m.geometry.boundingSphere.radius += 25; });
    return group;
  }
  function syncStrips(s, all) {
    const from = Math.floor((s - BEHIND) / STRIP), to = Math.floor((s + AHEAD) / STRIP);
    for (const [i, g] of strips) if (i < from || i > to) { scene.remove(g); g.children.forEach(m => m.geometry.dispose()); strips.delete(i); }
    for (let i = to; i >= from; i--) if (!strips.has(i)) { const g = makeStrip(i); strips.set(i, g); scene.add(g); if (!all) return; }   // one a frame, so it never stutters
  }

  // ---- The runner and the pony ----
  const geo = (kind, name) => geos[kind + name] || (geos[kind + name] = Models.merge(Models[kind][name]()));
  const mesh = (g, mat = solid) => { const m = new T.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; return m; };
  const hero = new T.Group(), rider = new T.Group(), pony = new T.Group(), part = {};
  function buildHero() {
    for (const [name, kind, x, y, z] of [['body', 'body', 0, 0, 0], ['head', 'head', 0, 1.56, 0], ['cape', 'cape', 0, 1.36, .2], ['legL', 'leg', -.14, .6, 0], ['legR', 'leg', .14, .6, 0], ['armL', 'arm', -.27, 1.28, 0], ['armR', 'arm', .27, 1.28, 0]]) { const m = mesh(geo('runner', kind)); m.position.set(x, y, z); rider.add(m); part[name] = m; }
    pony.add(mesh(geo('pony', 'body')));
    for (const [n, x, z] of [['p0', -.22, -.45], ['p1', .22, -.45], ['p2', -.22, .5], ['p3', .22, .5]]) { const m = mesh(geo('pony', 'leg')); m.position.set(x, .8, z); pony.add(m); part[n] = m; }
    pony.visible = false; hero.add(rider, pony); hero.rotation.order = 'YXZ'; scene.add(hero);
  }
  function poseHero(g, dt, mode) {
    const riding = g.pony > 0, air = !g.grounded, set = (n, rx, rz = 0) => { part[n].rotation.x = rx; part[n].rotation.z = rz; };
    pony.visible = riding; rider.position.y = riding ? .72 : 0;
    stride += dt * (mode === 'title' ? 5 : g.speed * 1.25) * g.slow;
    const c = Math.sin(stride), run = mode === 'title' ? .12 : 1;
    if (mode === 'caught') { tumble += dt * 7; hero.rotation.x = -tumble; hero.position.y += Math.min(1.2, tumble * .3); set('armL', 0, -2.2); set('armR', 0, 2.2); return; }
    if (mode === 'won') { const h = Math.abs(Math.sin(clock * 5)) * .6; hero.position.y += h; set('armL', 0, -2.7 + c * .2); set('armR', 0, 2.7 - c * .2); set('legL', 0); set('legR', 0); part.cape.rotation.x = -.2 - h * .4; hero.rotation.set(0, Math.PI, 0); return; }
    if (riding) { set('legL', -1.2, -.6); set('legR', -1.2, .6); set('armL', 1.1); set('armR', 1.1); for (let i = 0; i < 4; i++) part['p' + i].rotation.x = air ? (i < 2 ? .8 : -.8) : Math.sin(stride + (i % 2) * .7 + (i > 1 ? 2.6 : 0)) * .85; pony.rotation.x = Math.sin(stride) * .06; }
    else if (air) { set('legL', .9); set('legR', -.6); set('armL', -.4, -1.6); set('armR', -.4, 1.6); }
    else { set('legL', c * 1.05 * run); set('legR', -c * 1.05 * run); set('armL', -c * 1.1 * run, -.25); set('armR', c * 1.1 * run, .25); hero.position.y += Math.abs(Math.cos(stride)) * .1 * run; }
    part.cape.rotation.x = -(mode === 'title' ? .18 : .55 + Math.sin(stride * 2) * .12 + (air ? g.vy * -.05 : 0));
    part.head.rotation.x = g.stumble > 0 ? -.5 : .06; part.head.position.y = 1.56 + Math.abs(c) * .03 * run;
    hero.rotation.x = g.stumble > 0 ? -Math.sin(g.stumble / .55 * Math.PI) * .7 : mode === 'title' ? 0 : -.12; hero.rotation.z = -g.vx * .028; hero.rotation.y = -g.vx * .035;
  }

  // ---- Bells, rocks and the rest ----
  const spin = id => (id * 2.399) % 6.283;
  function syncItems(g) {
    const s = g.s, keep = new Set();
    for (const k of [Game.stageOf(s) - 1, Game.stageOf(s), Game.stageOf(s) + 1]) if (k >= 0) for (const it of Game.stage(k).items) {
      if (it.s < s - 22 || it.s > s + 135 || (g.taken.has(it.id) && it.type !== 'great')) continue;
      keep.add(it.id); let m = shown.get(it.id); if (!m) { m = makeItem(it); shown.set(it.id, m); scene.add(m); }
      if (it.type === 'bell') { m.rotation.z = Math.sin(clock * 3 + it.s * .5) * .22; m.rotation.y = Math.sin(clock * 1.3 + it.s * .5) * .5; }
      if (it.type === 'crab') { const x = Game.crabX(it, g.time); m.position.x = x; m.position.y = .5 + Math.abs(Math.sin(clock * 12 + it.id)) * .06; }
      if (it.type === 'pony') { m.position.y = .5 + Math.abs(Math.sin(clock * 4)) * .12; }
      if (it.type === 'great') m.userData.bell.rotation.x = g.cleared > Game.stageOf(it.s) ? Math.sin(greatSwing * 3.4) * .75 * Math.exp(-greatSwing * .28) : Math.sin(clock) * .03;
    }
    for (const [id, m] of shown) if (!keep.has(id)) { scene.remove(m); shown.delete(id); }
  }
  function makeItem(it) {
    let m; const y = .5 + Game.hill(it.s);
    if (it.type === 'pony') { m = new T.Group(); m.add(mesh(geo('pony', 'body'))); for (const [x, z] of [[-.22, -.45], [.22, -.45], [-.22, .5], [.22, .5]]) { const l = mesh(geo('pony', 'leg')); l.position.set(x, .8, z); m.add(l); } }
    else if (it.type === 'great') { m = new T.Group(); m.add(mesh(geo('things', 'great'))); const b = mesh(geo('things', 'greatBell'), glow); b.position.y = 7.9; m.userData.bell = b; m.add(b); m.scale.setScalar(1.35); }
    else m = mesh(geo('things', it.type), it.type === 'bell' ? glow : solid);
    m.position.set(it.x, it.type === 'bell' ? it.y + Game.hill(it.s) : y, -it.s);
    if (it.type === 'rock') { m.scale.setScalar(it.hw); m.rotation.y = spin(it.id); }
    if (it.type === 'log') m.scale.x = it.hw;
    if (it.type === 'hull') m.rotation.y = it.x > 0 ? .25 : Math.PI - .25;
    return m;
  }
  function knock(it, g, up) {                                // send a thing flying once it has been hit
    const m = shown.get(it.id); if (!m) return; shown.delete(it.id);
    const side = Math.sign(m.position.x - g.x) || 1, bell = it.type === 'bell';
    loose.push({ m, t: 0, life: bell ? .5 : 1.1, v: bell ? [0, 6, -g.speed * 1.25] : [side * 5, up, -g.speed * 1.15], r: bell ? [0, 14, 0] : [-6, 2, side * 5], bell });
  }

  // ---- Specks: sand, spray and sparks ----
  const N = 260; let dust, next = 0; const bits = Array.from({ length: N }, () => ({ t: 9, life: 1, p: [0, 0, 0], v: [0, 0, 0], size: 0 }));
  const FOAM = new T.Color('#f6fffa'), GRIT = new T.Color('#e8c58c'), SPARK = new T.Color('#8ff2d3'), EMBER = new T.Color('#ffd257');
  function burst(n, x, y, z, color, power, size, up = 1) {
    for (let i = 0; i < n; i++) { const b = bits[next]; b.t = 0; b.life = .4 + Math.random() * .5; b.size = size * (.5 + Math.random()); b.p = [x + (Math.random() - .5) * .5, y, z + (Math.random() - .5) * .5]; const a = Math.random() * 6.283; b.v = [Math.cos(a) * power * Math.random(), power * up * (.4 + Math.random() * .8), Math.sin(a) * power * Math.random()]; dust.setColorAt(next, color); next = (next + 1) % N; }
    dust.instanceColor.needsUpdate = true;
  }
  const mat4 = new T.Matrix4(), quat = new T.Quaternion(), eul = new T.Euler();
  function moveBits(dt) {
    bits.forEach((b, i) => { b.t += dt; const live = b.t < b.life; if (live) { b.v[1] -= 12 * dt; for (let j = 0; j < 3; j++) b.p[j] += b.v[j] * dt; }
      const k = live ? b.size * (1 - b.t / b.life) : 0; mat4.compose(v1.set(...b.p), quat.setFromEuler(eul.set(b.t * 6, i, 0)), v2.set(k, k, k)); dust.setMatrixAt(i, mat4); });
    dust.instanceMatrix.needsUpdate = true;
  }

  // ---- Set-up ----
  function init(canvas) {
    ren = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap;
    scene = new T.Scene(); scene.fog = new T.Fog(now.low, 55, 138); cam = new T.PerspectiveCamera(60, 1, .3, 400);
    hemi = new T.HemisphereLight('#ffffff', '#7d9a86', .6); sun = new T.DirectionalLight('#fff', .8); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0008; sun.shadow.normalBias = .04;
    Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 26, bottom: -16, near: 1, far: 80 }); scene.add(hemi, sun, sun.target);
    sky = new T.Mesh(new T.SphereGeometry(300, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { low: { value: now.low }, high: { value: now.high }, orb: { value: new T.Vector3(-.32, .17, -1).normalize() } },
      vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform vec3 low,high,orb;${NOISE}
        void main(){vec3 n=normalize(d),c=mix(low,high,smoothstep(.0,.55,n.y));float a=acos(clamp(dot(n,orb),-1.,1.));
        vec2 p=n.xz/(n.y+.22)*2.2;float cl=smoothstep(.56,.62,ns(p)*.65+ns(p*2.3)*.35)*smoothstep(.03,.2,n.y);c=mix(c,mix(low,vec3(1.),.5),cl*.5);
        c+=vec3(1.,.94,.8)*.3*exp(-a*4.);c=mix(c,vec3(1.,.98,.92),smoothstep(.088,.084,a));gl_FragColor=vec4(c,1.);}` }));
    sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);
    dust = new T.InstancedMesh(new T.OctahedronGeometry(1, 0), specks, N); dust.frustumCulled = false; for (let i = 0; i < N; i++) dust.setColorAt(i, FOAM); scene.add(dust);
    for (let i = 0; i < 5; i++) { const b = new T.Group(); b.add(mesh(geo('things', 'gull'))); for (const e of [1, -1]) { const w = mesh(geo('things', 'wing')); w.scale.x = e; b.add(w); } b.userData.o = [i * 1.7, 9 + i * 1.3, 7 + i * 3]; scene.add(b); gulls.push(b); }
    buildHero(); resize(); addEventListener('resize', resize);
  }
  function resize() { W = innerWidth; H = innerHeight; ren.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * quality); ren.setSize(W, H, false); cam.aspect = W / H; }
  let slowFrames = 0, frames = 0;
  function watchSpeed(dt) {                                  // slower devices get fewer pixels, then no shadows
    frames++; if (dt > 1 / 42) slowFrames++;
    if (frames < 90) return;
    if (slowFrames > 45 && quality > .5) { quality -= .2; if (quality < .65) sun.castShadow = false; resize(); }
    frames = slowFrames = 0;
  }

  function reset(g) { for (const m of shown.values()) scene.remove(m); shown.clear(); loose.forEach(l => scene.remove(l.m)); loose.length = 0; tumble = 0; swing = 0; snap = true; waveBase = null; greatSwing = 9; syncStrips(g.s, true); }

  const effects = {
    bell: (e, g) => { knock(e.it, g); burst(5, e.it.x, e.it.y + Game.hill(e.it.s), -e.it.s, SPARK, 4, .1); },
    hit: (e, g) => { knock(e.it, g, 6); shake = .5; burst(16, g.x, g.y + .5, -g.s, GRIT, 6, .16); }, smash: (e, g) => { knock(e.it, g, 9); shake = .2; burst(14, g.x, g.y + .6, -g.s - 1, GRIT, 7, .16); },
    bounce: (e, g) => { knock(e.it, g, 1); burst(8, g.x, g.y, -g.s, GRIT, 4, .12); }, land: (e, g) => burst(7, g.x, g.y, -g.s, GRIT, 3, .1), splash: (e, g) => burst(26, g.x, .1, -g.s - .5, FOAM, 6, .15, 1.2),
    pony: (e, g) => { const m = shown.get(e.it.id); if (m) { scene.remove(m); shown.delete(e.it.id); } burst(24, g.x, g.y + 1, -g.s, EMBER, 7, .14); },
    great: (e, g) => { greatSwing = 0; shake = .35; for (const x of [-4, 0, 4]) burst(30, x, 8, -g.s - 3, x ? EMBER : SPARK, 9, .2); }, caught: () => { shake = .6; },
  };

  // ---- One frame ----
  function draw(g, dt, mode) {
    clock += dt; greatSwing += dt; const s = g.s, k = Game.stageOf(s), z = -s;
    // Light: blend into the next beach while coming down off the island
    const u = s - k * Game.STAGE, a = LIGHT[k % 5], b = LIGHT[(k + 1) % 5], mix = Game.smooth(352, 398, u);
    for (const key in now) now[key].isColor ? now[key].copy(a[key]).lerp(b[key], mix) : now[key] = a[key] + (b[key] - a[key]) * mix;
    sun.color.copy(now.sun); sun.intensity = now.power; hemi.intensity = now.fill + swing * .06; hemi.groundColor.copy(now.ground);
    sun.position.set(-11, 24, z + 9 - swing * 22); sun.target.position.set(0, 0, z - 6);

    for (const e of g.events) if (effects[e.type]) effects[e.type](e, g);
    syncStrips(s); syncItems(g);
    for (let i = loose.length - 1; i >= 0; i--) { const l = loose[i]; l.t += dt; l.v[1] -= (l.bell ? 4 : 18) * dt; l.m.position.x += l.v[0] * dt; l.m.position.y += l.v[1] * dt; l.m.position.z += l.v[2] * dt; l.m.rotation.x += l.r[0] * dt; l.m.rotation.y += l.r[1] * dt; l.m.rotation.z += l.r[2] * dt; if (l.bell) l.m.scale.setScalar(1 - l.t / l.life); if (l.t >= l.life) { scene.remove(l.m); loose.splice(i, 1); } }

    hero.position.set(g.x, g.y, z); poseHero(g, dt, mode);
    if (mode === 'title') hero.rotation.y = -.35;
    if (mode === 'run') { if (g.wading && Math.random() < .5) burst(2, g.x, .1, z, FOAM, 4, .12); else if (g.grounded && Math.random() < dt * 14) burst(1, g.x, g.y + .05, z + .3, g.y < .8 ? GRIT : FOAM, 2, .07); if (g.pony > 0) burst(1, g.x, g.y + .3, z + .8, EMBER, 2, .1); }

    // The sea chases, and washes over the runner once it has won
    if (mode === 'caught') waveBase += dt * 9; else { const want = s - g.gap; waveBase = waveBase == null ? want : waveBase + (want - waveBase) * Math.min(1, dt * 6); }
    sea.front.value = -waveBase - .6; sea.time.value = clock; sea.level.value = Game.seaLevel(s);
    sea.wave.value = mode === 'won' ? 0 : 1 - Game.smooth(336, 350, u) * (1 - Game.smooth(396, 400, u));
    sea.height.value = .3 + .7 * Game.smooth(0, .8, swing);       // low while it is behind you, so it never hides the runner
    const danger = mode === 'run' ? Game.clamp(1 - (g.gap - 2) / 9, 0, 1) : 0;
    if (danger > .2 && Math.random() < danger * .7) burst(2, g.x + (Math.random() - .5) * 9, .6, z + g.gap * .75, FOAM, 5, .16, 1.3);

    // Camera: in front on the title, behind while running, round to the front when the sea wins
    const tall = W / H < .8, front = mode === 'title' ? 1 : mode === 'caught' ? 1 : mode === 'won' ? 1 : 0;
    swing += (front - swing) * (snap ? 1 : Math.min(1, dt * (front ? 2.6 : 2.4)));
    const back = tall ? 6.5 : 6.6, up = tall ? 4 : 3.7, follow = tall ? .85 : .7;
    const angle = swing * (Math.PI - .55), r = back + swing * (mode === 'title' ? -.6 : 2.5) + (g.pony > 0 ? .8 : 0) + danger * 3.2;
    const lift = up + (mode === 'title' ? swing * (tall ? -2.2 : -1.9) : swing * .6) + danger * 1.5, ground = mode === 'caught' ? .5 : Math.max(.5, g.y * .55 + (.5 + Game.hill(s)) * .45);
    v1.set(g.x * follow + Math.sin(angle) * r, ground + lift, z + Math.cos(angle) * r);
    const ahead = 5.5 * Math.cos(angle), aside = mode === 'title' && !tall ? -2.4 : 0;
    v2.set(g.x * (follow + .08) + Math.sin(angle) * -1 - aside, ground + (mode === 'title' ? (tall ? 1.5 : 1.6) : tall ? 1.7 : 1.0), z - ahead * (tall ? 1.15 : 1));
    const ease = snap ? 1 : 1 - Math.exp(-dt * 11); camPos.x += (v1.x - camPos.x) * ease; camPos.y += (v1.y - camPos.y) * ease; camPos.z = v1.z; camLook.x += (v2.x - camLook.x) * ease; camLook.y += (v2.y - camLook.y) * ease; camLook.z = v2.z; snap = false;
    shake = Math.max(0, shake - dt * 1.4); const sh = calm ? 0 : shake * .45 + danger * .035;
    cam.position.copy(camPos); cam.position.x += Math.sin(clock * 61) * sh; cam.position.y += Math.sin(clock * 47 + 1) * sh; cam.lookAt(camLook);
    const fov = (tall ? 72 : 58) + (calm ? 0 : (g.pony > 0 ? 10 : 0) + danger * 3); cam.fov += (fov - cam.fov) * Math.min(1, dt * 5 + (Math.abs(fov - cam.fov) > 12 ? 1 : 0)); cam.updateProjectionMatrix();
    sky.position.copy(cam.position);

    gulls.forEach((m, i) => { const [p, h, rad] = m.userData.o, t = clock * .35 + p; m.position.set(Math.sin(t) * rad * 1.6, h + Game.hill(s) * .6 + Math.sin(t * 2.1), z - 26 - i * 7 + Math.cos(t) * rad); m.rotation.y = -t + Math.PI; const f = Math.sin(clock * 7 + p) * .55; m.children[1].rotation.z = f; m.children[2].rotation.z = -f; });
    moveBits(dt * g.slow); ren.render(scene, cam);
  }
  return { init, draw, reset, watchSpeed, info: () => ren.info.render };
})();
