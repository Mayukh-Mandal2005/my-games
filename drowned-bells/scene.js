/* The Drowned Bells: everything you see. Terrain, sea, soldiers, camera and the badge overlay (three.js r149). */
const View = (() => {
  const T = THREE, S3 = Math.sqrt(3);
  const TOP = [-1.05, 0, .34, .74, 1.25], SEA = [-.17, .17, .53];
  const TEAM = ['#f2503b', '#4a3fb5', '#f3c22e', '#c9d3cc'];       // the last colour means unclaimed
  const LAND = ['#5d8a86', '#e3c594', '#a9b56b', '#6fa35a', '#e6e3d6'];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let ren, scene, cam, sun, hemi, water, sky, terrain, decor = [], over, ctx, S = null, g = null, W = 1, H = 1;
  let topY = [], sea = SEA[0], seaStage = 0, tweens = [], floats = [], t0 = performance.now(), speed = 1, dirty = 3;
  const units = new Map(), places = [], pools = {}, look = { x: 0, z: 0, d: 20, az: 0, po: .82, tx: 0, tz: 0, td: 20, taz: 0, tpo: .82 };
  let warn = new Set(), sel = null, insets = { top: 0, bottom: 0 }, attract = false;

  // ---------- Model kit: coloured primitives merged into one mesh ----------
  const mat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const leaf = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });     // instanced props need a material of their own
  const ghost = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, color: '#9aa3a0' });
  const box = (x, y, z) => new T.BoxGeometry(x, y, z), cyl = (a, b, h, n = 7) => new T.CylinderGeometry(a, b, h, n), cone = (r, h, n = 7) => new T.ConeGeometry(r, h, n), ball = (r, d = 1) => new T.IcosahedronGeometry(r, d);
  function merge(parts) {
    const pos = [], col = [], m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), c = new T.Color();
    for (const [geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx] of parts) {
      const p = (geo.index ? geo.toNonIndexed() : geo).attributes.position;
      m.compose(new T.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new T.Vector3(sx, sy, sz)); c.set(color);
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); }
    }
    const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); b.setAttribute('color', new T.Float32BufferAttribute(col, 3)); b.computeVertexNormals(); return b;
  }
  const SKIN = '#e2b08a', WOOD = '#8a5a3a', DARK = '#4b3a34', IRON = '#5d6b70', LINEN = '#f3eee0', BRONZE = '#4fa58c', STONE = '#cfcabb';
  const shade = (c, k) => '#' + new T.Color(c).multiplyScalar(k).getHexString();
  const MODELS = {
    reeve: c => [
      [cone(.25, .52, 8), c, 0, .3, 0], [cyl(.13, .2, .22, 8), shade(c, .8), 0, .5, 0], [ball(.125), SKIN, 0, .7, 0],
      [cone(.17, .17, 8), IRON, 0, .83, 0], [cyl(.175, .175, .03, 8), IRON, 0, .76, 0],
      [cyl(.02, .02, 1.15, 5), WOOD, .27, .57, .05], [cone(.05, .18, 5), LINEN, .27, 1.22, .05],
      [cyl(.21, .21, .05, 10), LINEN, -.2, .42, .17, 1.45, 0, .25], [cyl(.13, .13, .06, 10), c, -.205, .425, .185, 1.45, 0, .25], [ball(.05), IRON, -.21, .43, .22]],
    stilter: c => [
      [cyl(.025, .03, 1.0, 5), WOOD, -.13, .48, .03, .06, 0, -.07], [cyl(.025, .03, 1.0, 5), WOOD, .13, .48, -.03, -.06, 0, .07],
      [box(.12, .04, .1), WOOD, -.11, .74, .02], [box(.12, .04, .1), WOOD, .11, .74, -.02],
      [cone(.2, .5, 7), c, 0, 1.05, 0], [box(.1, .3, .05), LINEN, 0, 1.03, .13, -.3], [ball(.11), SKIN, 0, 1.36, 0],
      [cone(.3, .16, 10), '#d9b765', 0, 1.47, 0], [cyl(.018, .018, 1.0, 5), WOOD, .3, 1.05, .1, .3, 0, -.25], [cone(.06, .2, 4), IRON, .43, 1.56, .25, .3, 0, -.25]],
    harpoon: c => [
      [cone(.27, .5, 7), '#5b6e72', 0, .27, 0], [cyl(.15, .21, .24, 7), c, 0, .48, 0], [ball(.12), SKIN, 0, .69, .01],
      [cone(.17, .3, 7), c, 0, .8, -.05, -.35], [cyl(.022, .022, 1.35, 5), WOOD, .22, .72, .1, 1.15, 0, 0], [cone(.075, .24, 4), LINEN, .22, 1.02, .77, 1.15, 0, 0],
      [new T.TorusGeometry(.13, .04, 5, 9), '#d9b765', -.23, .42, .1, .2, .7, 0], [new T.TorusGeometry(.1, .035, 5, 9), '#d9b765', -.25, .36, .12, .2, .7, 0]],
    cog: c => [
      [cyl(.36, .2, .3, 6), WOOD, 0, .12, 0, 0, 0, 0, 1, 1, 1.85], [cyl(.4, .37, .07, 6), shade(c, .9), 0, .29, 0, 0, 0, 0, 1, 1, 1.85], [cyl(.32, .32, .02, 6), '#b98a5c', 0, .33, 0, 0, 0, 0, 1, 1, 1.85],
      [box(.44, .18, .24), WOOD, 0, .4, -.52], [cone(.05, .5, 5), WOOD, 0, .42, .82, 1.1], [cyl(.03, .035, 1.35, 6), DARK, 0, .95, 0],
      [box(.86, .035, .035), DARK, 0, 1.5, .02], [box(.8, .34, .03), LINEN, 0, 1.31, .06, -.16], [box(.76, .36, .03), c, 0, .97, .1, 0], [box(.7, .1, .03), LINEN, 0, .75, .07, .25],
      [box(.3, .1, .02), c, .14, 1.66, 0]],
    bombard: c => [
      [cyl(.2, .2, .08, 9), DARK, -.24, .2, 0, 0, 0, 1.57], [cyl(.2, .2, .08, 9), DARK, .24, .2, 0, 0, 0, 1.57], [cyl(.07, .07, .1, 7), c, -.28, .2, 0, 0, 0, 1.57], [cyl(.07, .07, .1, 7), c, .28, .2, 0, 0, 0, 1.57],
      [box(.3, .14, .75), WOOD, 0, .24, -.16, .12], [cyl(.13, .17, .8, 9), BRONZE, 0, .48, .12, 1.1], [cyl(.17, .17, .08, 9), shade(BRONZE, .8), 0, .655, .46, 1.1], [cyl(.18, .18, .07, 9), shade(BRONZE, .8), 0, .36, -.1, 1.1],
      [cone(.17, .4, 7), c, -.33, .24, -.45], [ball(.1), SKIN, -.33, .52, -.45], [cyl(.12, .12, .07, 7), c, -.33, .61, -.45]],
  };
  const keepModel = c => [
    [cyl(.36, .42, .95, 9), STONE, 0, .47, 0], [cyl(.43, .37, .16, 9), shade(STONE, .9), 0, 1.0, 0], ...[0, 1, 2, 3, 4, 5].map(i => [box(.13, .13, .1), STONE, Math.sin(i * 1.047) * .37, 1.13, Math.cos(i * 1.047) * .37, 0, i * 1.047]),
    [cone(.31, .46, 9), c, 0, 1.36, 0], [cyl(.02, .02, .5, 5), DARK, 0, 1.75, 0], [box(.32, .19, .02), c, .17, 1.88, 0],
    [cyl(.2, .23, .6, 8), shade(STONE, .94), -.48, .3, .16], [cone(.25, .3, 8), c, -.48, .74, .16], [cyl(.17, .2, .45, 8), shade(STONE, .94), .48, .22, .14], [cone(.22, .26, 8), c, .48, .57, .14],
    [box(.2, .3, .05), DARK, 0, .16, .4], [box(.07, .16, .05), DARK, 0, .68, .385]];
  const villageModel = c => { const hut = (x, z, s, r) => [[box(.36, .24, .3), LINEN, x, .12 * s, z, 0, r, 0, s], [cyl(.29, .29, .4, 3), c, x, .31 * s, z, Math.PI / 2, 0, r + Math.PI, s, s, s * .72]].map(p => p);
    const roof = (x, z, s, r) => [[box(.4 * s, .24 * s, .32 * s), LINEN, x, .12 * s, z, 0, r], [cone(.33 * s, .26 * s, 4), c, x, .37 * s, z, 0, r + .785], [box(.08 * s, .14 * s, .02), DARK, x + Math.sin(r) * .17 * s, .07 * s, z + Math.cos(r) * .17 * s, 0, r]];
    return [...roof(-.38, -.3, 1.05, .3), ...roof(.12, -.52, .9, -.15), ...roof(.5, -.2, .85, -.5)]; };
  const bellModel = (great) => { const k = great ? 1.3 : 1; return [
    [box(.15, .95, .18), STONE, -.36, .47, 0], [box(.15, .95, .18), shade(STONE, .92), .36, .47, 0], [box(.22, .1, .26), shade(STONE, .85), -.36, .05, 0], [box(.22, .1, .26), shade(STONE, .85), .36, .05, 0],
    [box(.32, .15, .2), STONE, -.24, 1.0, 0, 0, 0, .55], [box(.32, .15, .2), shade(STONE, .94), .24, 1.0, 0, 0, 0, -.55], [box(.16, .2, .22), STONE, 0, 1.12, 0], [box(.1, .06, .2), '#7da05c', -.38, .97, .02],
    [cyl(.02, .02, .16, 5), DARK, 0, .96, 0]].map(p => { p[2] = (p[2] || 0) * k; p[3] = (p[3] || 0) * k; p[4] = (p[4] || 0) * k; p[8] = k; return p; }); };
  const bellBody = c => [[ball(.12), c, 0, -.06, 0], [cyl(.12, .2, .22, 10), c, 0, -.18, 0], [cyl(.2, .27, .09, 10), shade(c, .85), 0, -.33, 0], [ball(.055), DARK, 0, -.4, 0]];
  const buoyModel = c => [[cyl(.15, .11, .14, 8), c, 0, .03, 0], [cyl(.155, .155, .04, 8), LINEN, 0, .05, 0], [cyl(.018, .018, .85, 5), DARK, 0, .45, 0], [box(.36, .22, .02), c, .19, .76, 0]];
  const cache = {};
  const model = (k, make) => cache[k] || (cache[k] = merge(make()));
  const mesh = geo => { const m = new T.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m; };

  // ---------- Set-up ----------
  function init(canvas, overlay) {
    ren = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    ren.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap; ren.shadowMap.autoUpdate = false;
    over = overlay; ctx = overlay.getContext('2d');
    scene = new T.Scene(); cam = new T.PerspectiveCamera(36, 1, .5, 260);
    hemi = new T.HemisphereLight('#ffffff', '#6b8f86', .62); scene.add(hemi);
    sun = new T.DirectionalLight('#fff0d8', .72); sun.position.set(-13, 19, 9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
    Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 60 }); scene.add(sun);
    sky = new T.Mesh(new T.SphereGeometry(200, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { lo: { value: new T.Color() }, hi: { value: new T.Color() }, moon: { value: new T.Vector3(.27, .14, -1).normalize() }, glow: { value: 0 } },
      vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform vec3 lo,hi,moon;uniform float glow;
        void main(){vec3 n=normalize(d);vec3 c=mix(lo,hi,smoothstep(0.,.5,n.y));float a=acos(clamp(dot(n,moon),-1.,1.));
        float disc=smoothstep(.092,.089,a);vec2 p=(n.xy-moon.xy)*26.;float crater=smoothstep(.5,.3,length(p-vec2(-.7,.5)))*.09+smoothstep(.75,.5,length(p-vec2(.7,-.4)))*.07+smoothstep(.35,.2,length(p-vec2(.3,1.2)))*.08;
        c=mix(c,vec3(1.,.98,.92)-crater,disc*.95);c+=(1.-disc)*vec3(1.,.93,.8)*.3*exp(-a*5.)*smoothstep(0.,.16,n.y);gl_FragColor=vec4(c,1.);}` }));
    scene.add(sky);
    water = new T.Mesh(new T.PlaneGeometry(420, 420).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false,
      uniforms: { hmap: { value: null }, span: { value: 16 }, level: { value: 0 }, time: { value: 0 }, fog: { value: new T.Color() }, deep: { value: new T.Color('#0f6f7d') }, shal: { value: new T.Color('#5cc4b4') }, sunDir: { value: sun.position.clone().normalize() }, night: { value: 0 } },
      vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `varying vec3 w;uniform sampler2D hmap;uniform float span,level,time,night;uniform vec3 fog,deep,shal,sunDir;
        float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
        void main(){vec2 uv=w.xz/span*.5+.5;float h=-2.;if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.)h=texture2D(hmap,uv).r*4.-2.;
        float d=level-h,n=ns(w.xz*1.3+time*.25),n2=ns(w.xz*3.1-time*.35),far=length(w-cameraPosition);
        vec3 c=mix(shal,deep,smoothstep(.05,1.25,d+(n-.5)*.18));float a=mix(.5,.95,smoothstep(.0,1.1,d));
        c=mix(c,c*vec3(.62,.66,.95),night);
        float e=.12;vec2 q=w.xz*1.7;vec3 nn=normalize(vec3(ns(q+vec2(e,time*.5))-ns(q-vec2(e,-time*.5)),.55,ns(q+vec2(time*.4,e))-ns(q+vec2(time*.4,-e))));
        vec3 v=normalize(cameraPosition-w);float sp=pow(max(dot(reflect(-sunDir,nn),v),0.),60.);c+=sp*.35;
        float fr=pow(1.-max(v.y,0.),3.);c=mix(c,fog,fr*.55);
        float edge=smoothstep(.30,.0,d+(n2-.5)*.1);float ring=smoothstep(.55,.9,sin(d*19.+time*1.5+n*5.))*smoothstep(.62,.12,d)*.5;
        float foam=clamp(edge*.85+ring*step(.02,d),0.,1.);c=mix(c,vec3(.97,1.,.97)*(1.-night*.12),foam);a=max(a,foam*.9);
        float crest=smoothstep(.79,.86,ns(w.xz*vec2(.55,1.7)+vec2(time*.12,0.)))*smoothstep(1.,1.9,d);c+=crest*.1;
        float f=smoothstep(26.,105.,far);gl_FragColor=vec4(mix(c,fog,f),mix(a,1.,f));}` }));
    water.renderOrder = 1; scene.add(water);
    const ringGeo = (a, b) => { const s = new T.RingGeometry(a, b, 6, 1, Math.PI / 6); return s.rotateX(-Math.PI / 2); };
    const pool = (name, geo, color, op) => { const m = new T.InstancedMesh(geo, new T.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false }), 200); m.count = 0; m.renderOrder = 3; m.frustumCulled = false; scene.add(m); pools[name] = m; };
    pool('move', ringGeo(0, .66), '#ffffff', .62); pool('wet', ringGeo(0, .66), '#1746c4', .6); pool('hit', ringGeo(.55, .88), '#ff2f1f', .85); pool('rite', ringGeo(.5, .84), '#ffffff', .7); pool('sel', ringGeo(.78, .92), '#ffffff', 1); pool('hover', ringGeo(.86, .93), '#ffffff', .75); pool('ready', ringGeo(.84, .9), '#ffffff', .55);
    resize(); addEventListener('resize', resize); requestAnimationFrame(frame);
  }
  function resize() {
    const r = ren.domElement.parentElement.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height);
    ren.setSize(W, H, false); const k = Math.min(devicePixelRatio || 1, 2); over.width = W * k; over.height = H * k; ctx.setTransform(k, 0, 0, k, 0, 0); cam.aspect = W / H; cam.updateProjectionMatrix(); if (S && !attract) fit(true); if (ch.on) { cam.fov = W < H ? 66 : 56; cam.updateProjectionMatrix(); }
  }
  const X = h => S3 * (g.hex[h][0] + g.hex[h][1] / 2), Z = h => 1.5 * g.hex[h][1];
  const surf = h => Math.max(topY[h], sea);
  const standY = (cls, h) => cls === 'boat' ? Math.max(topY[h], sea - .06) : Math.max(topY[h], sea - .5);

  // ---------- Building a map ----------
  function prism() {
    const pos = [], col = [], ring = (r, y) => [...Array(6)].map((_, i) => [Math.sin(i * Math.PI / 3) * r, y, Math.cos(i * Math.PI / 3) * r]);
    const a = ring(.9, 0), b = ring(.975, -.07), c = ring(.99, -3), tri = (p, q, r, k) => { pos.push(...p, ...q, ...r); for (let i = 0; i < 3; i++) col.push(k[i][0], k[i][1], k[i][2]); };
    const top = [1, 1, 1], bev = [1.1, 1.1, 1.08], hi = [.86, .82, .76], lo = [.5, .5, .5];
    for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; tri([0, 0, 0], a[i], a[j], [top, top, top]); tri(a[i], b[i], b[j], [top, bev, bev]); tri(a[i], b[j], a[j], [top, bev, top]); tri(b[i], c[i], c[j], [hi, lo, lo]); tri(b[i], c[j], b[j], [hi, lo, hi]); }
    const m = new T.BufferGeometry(); m.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); m.setAttribute('color', new T.Float32BufferAttribute(col, 3)); m.computeVertexNormals(); return m;
  }
  function load(state) {
    S = state; g = Engine.grid(S.R); topY = S.elev.map(e => TOP[e]);
    for (const u of units.values()) scene.remove(u.o); units.clear();
    for (const p of places) scene.remove(p.o); places.length = 0;
    if (terrain) { scene.remove(terrain); terrain.dispose(); }
    terrain = new T.InstancedMesh(prism(), mat, g.n); terrain.castShadow = terrain.receiveShadow = true; terrain.frustumCulled = false; scene.add(terrain);
    for (const st of S.settle) { const o = new T.Group(); scene.add(o); places.push({ kind: st.type, h: st.h, o, owner: null }); }
    S.bells.forEach((b, i) => { const o = new T.Group(); scene.add(o); places.push({ kind: 'bell', h: b.h, o, owner: null, great: b.great, i }); });
    sea = SEA[Engine.stage(S)]; seaStage = Engine.stage(S); tweens = []; floats = [];
    sync(S); fit(true);
  }
  function paintTerrain() {
    const m = new T.Matrix4(), c = new T.Color(), r = Engine.rng(S.seed + 5);
    for (let i = 0; i < g.n; i++) { m.makeTranslation(X(i), topY[i], Z(i)); terrain.setMatrixAt(i, m); c.set(LAND[S.elev[i]]).multiplyScalar(.93 + r() * .13); terrain.setColorAt(i, c); }
    terrain.instanceMatrix.needsUpdate = terrain.instanceColor.needsUpdate = true;
  }
  function heightMap() {
    const N = 256, span = S3 * (S.R + 2.2); let a = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const wx = ((x + .5) / N * 2 - 1) * span, wz = ((y + .5) / N * 2 - 1) * span; const h = hexAt(wx, wz); a[y * N + x] = h == null ? -1.7 : topY[h] }
    for (let k = 0; k < 3; k++) { const b = new Float32Array(a); for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x; b[i] = (a[i] * 2 + a[i - 1] + a[i + 1] + a[i - N] + a[i + N]) / 6; } a = b; }
    const d = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { d[i * 4] = Math.round((a[i] + 2) / 4 * 255); d[i * 4 + 3] = 255; }
    const u = water.material.uniforms; if (u.hmap.value) u.hmap.value.dispose(); const t = new T.DataTexture(d, N, N, T.RGBAFormat); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; u.hmap.value = t; u.span.value = span;
  }
  function plant() {
    for (const d of decor) { scene.remove(d); d.dispose(); } decor = [];
    const lists = { tree: [], reed: [], rock: [], shell: [] }, busy = new Set([...S.settle.map(s => s.h), ...S.bells.map(b => b.h)]);
    for (let i = 0; i < g.n; i++) {
      const r = Engine.rng(S.seed * 131 + i), e = S.elev[i], put = (l, n, a, b, s0, s1) => { const base = r() * 6.28; for (let k = 0; k < n; k++) { const an = base + k * (6.28 / n) * (.7 + r() * .5), d = a + r() * (b - a); lists[l].push([i, X(i) + Math.cos(an) * d, Z(i) + Math.sin(an) * d, s0 + r() * (s1 - s0), r() * 6.28]); } };
      if (e === 3 && !busy.has(i)) put('tree', r() < .55 ? 2 + (r() * 3 | 0) : 0, .55, .72, .6, 1.1);
      if (e === 2) put('reed', 3 + (r() * 4 | 0), .5, .76, .7, 1.3);
      if (e === 4) put('rock', 3 + (r() * 2 | 0), .48, .68, .7, 1.5);
      if (e === 1) put('shell', 2 + (r() * 3 | 0), .35, .75, .6, 1.2);
      if (e === 3 && busy.has(i)) put('tree', 1, .72, .76, .5, .7);
    }
    const geo = { tree: () => [[cyl(.035, .05, .2, 5), WOOD, 0, .1, 0], [ball(.2), '#3f7f4a', 0, .36, 0, 0, 0, 0, 1, 1.15, 1], [ball(.12), '#5a9a55', .09, .5, .04]], reed: () => [[cone(.03, .42, 4), '#7f9a48', 0, .2, 0, .1], [cone(.03, .34, 4), '#93a955', .07, .16, .03, 0, 0, -.2], [cone(.03, .3, 4), '#6f8b41', -.06, .14, .04, .1, 0, .22]],
      rock: () => [[ball(.17, 0), '#f1eee2', 0, .06, 0, .3, .4, 0, 1, .9, 1.1], [ball(.09, 0), '#d5d0c0', .16, .03, .06]], shell: () => [[ball(.05, 0), '#fbf3e2', 0, .015, 0, 0, 0, 0, 1, .5, 1], [ball(.035, 0), '#c79f6c', .09, .01, .05, 0, 0, 0, 1, .5, 1]] };
    const m = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
    for (const k in lists) { if (!lists[k].length) continue; const im = new T.InstancedMesh(model('d' + k, geo[k]), leaf, lists[k].length); im.castShadow = k !== 'shell'; im.receiveShadow = true; im.frustumCulled = false; lists[k].forEach(([h, x, z, s, a], i) => { m.compose(new T.Vector3(x, topY[h] - .01, z), q.setFromAxisAngle(up, a), new T.Vector3(s, s, s)); im.setMatrixAt(i, m); }); scene.add(im); decor.push(im); }
  }
  let builtEv = null;
  function dress(p, owner) {
    if (p.owner === owner && p.o.children.length) return; p.owner = owner; p.o.clear(); const c = TEAM[owner < 0 ? 3 : owner], k = owner < 0 ? 'n' : owner;
    if (p.kind === 'keep') { const m = mesh(model('keep' + k, () => keepModel(c))); m.position.set(0, 0, -.38); m.scale.setScalar(.86); p.o.add(m); }
    else if (p.kind === 'village') p.o.add(mesh(model('vil' + k, () => villageModel(owner < 0 ? '#a89a7c' : c))));
    else {
      const s = p.great ? 1.3 : 1, arch = mesh(model('arch' + p.great, () => bellModel(p.great))); arch.position.z = -.4; p.o.add(arch);
      p.bell = mesh(model('body', () => bellBody(BRONZE))); p.bell.position.set(0, .92 * s, -.4); p.bell.scale.setScalar(s * 1.05); p.o.add(p.bell);
      p.buoy = mesh(model('buoy' + k, () => buoyModel(owner < 0 ? '#f7f5ea' : c))); p.buoy.position.set(.55, 0, .28); p.buoy.scale.setScalar(owner < 0 ? .8 : 1.1); p.o.add(p.buoy);
    }
  }
  // Match every object to the rules state, with no animation.
  function sync(state) {
    S = state; topY = S.elev.map(e => TOP[e]);
    const tag = S.seed + ':' + S.n + ':' + S.ev; if (tag !== builtEv) { builtEv = tag; heightMap(); plant(); } paintTerrain();
    for (const p of places) { const own = p.kind === 'bell' ? S.bells.find(b => b.h === p.h) : S.settle.find(s => s.h === p.h); dress(p, own.owner); p.o.position.set(X(p.h), topY[p.h], Z(p.h)); }
    const ids = new Set();
    for (const u of S.units) { ids.add(u.id); const v = units.get(u.id) || make(u); Object.assign(v, { h: u.h, hp: u.hp, in: u.in, spent: u.p === S.cur && u.act && true || u.p === S.cur && u.mvd && !Engine.targets(S, u).length }); if (v !== ch.v) { if (v.lead) { v.lead = null; v.y = null; v.jump = 0; } put(v); v.o.visible = u.in == null; } v.m.material = v.spent && !attract ? ghost : mat; }
    for (const [id, v] of units) if (!ids.has(id)) { scene.remove(v.o); units.delete(id); }
    dirty = 3;
  }
  function make(u) {
    const o = new T.Group(), m = mesh(model(u.t + u.p, () => MODELS[u.t](TEAM[u.p])));
    const disc = u.t === 'cog' ? null : mesh(model('disc' + u.p, () => [[cyl(.36, .4, .07, 14), TEAM[u.p], 0, .03, 0], [cyl(.31, .31, .02, 14), LINEN, 0, .07, 0]]));
    m.scale.setScalar(u.t === 'cog' ? .92 : 1.02); if (disc) { o.add(disc); m.position.y = .06; } o.add(m); o.rotation.y = u.p === 0 ? .25 + Math.PI * .85 : .25; scene.add(o);
    const v = { id: u.id, t: u.t, p: u.p, h: u.h, hp: u.hp, o, m, cls: Engine.UNITS[u.t].cls, jump: 0 }; units.set(u.id, v); return v;
  }
  const occupied = h => places.some(p => p.h === h);
  function put(v) { v.x = X(v.h); v.z = Z(v.h) + (occupied(v.h) ? .32 : 0); v.o.position.set(v.x, standY(v.cls, v.h), v.z); }

  // ---------- Time ----------
  const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  function tween(ms, fn) { return new Promise(done => tweens.push({ t: 0, ms, fn, done })); }
  const wait = ms => tween(ms, () => {});
  let last = performance.now();
  // Slow device: trade sharpness and shadows for smooth movement, one notch at a time.
  let slow = 0, notch = 0;
  function pace(ms) {
    if (ms > 400 || notch > 2 || attract) return; slow = slow * .96 + ms * .04; if (slow < 42) return; slow = 20; notch++;
    if (notch === 1) ren.setPixelRatio(1); else if (notch === 2) { sun.shadow.mapSize.set(1024, 1024); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } ren.setPixelRatio(.75); } else { sun.castShadow = false; ren.setPixelRatio(.6); }
    ren.setSize(W, H, false);
  }
  function frame(now) {
    requestAnimationFrame(frame); const raw = now - last, dt = Math.min(110, raw); last = now; pace(raw);
    if (tweens.length) { dirty = 2; for (const w of tweens.slice()) { w.t += dt * speed; const k = Math.min(1, w.t / w.ms); w.fn(ease(k), k); if (k >= 1) { tweens.splice(tweens.indexOf(w), 1); w.done(); } } }
    if (!S) return;
    const time = (now - t0) / 1000, k = 1 - Math.exp(-dt / 130);
    if (attract) { look.taz = Math.sin(time * .05) * .35; const c = Math.sin(time * .32) * .5 + .5; sea = SEA[0] + (SEA[2] - SEA[0]) * (calm ? .3 : ease(c)); }
    for (const a of ['x', 'z', 'd', 'az', 'po']) look[a] += (look['t' + a] - look[a]) * k;
    for (const v of units.values()) if (v.lead) follow(v, dt / 1000);
    if (ch.on && !attract) chase(dt); else aim(look);
    const f = Math.max(0, Math.min(1, (sea - SEA[0]) / (SEA[2] - SEA[0]))), U = water.material.uniforms, mix = (a, b) => new T.Color(a).lerp(new T.Color(b), f);
    water.position.y = sea; U.level.value = sea; U.time.value = calm ? 0 : time; U.night.value = f * .5; const lo = mix('#ffdcb4', '#a9b7e0'), hi = mix('#63aebb', '#2f3f86'); U.fog.value.copy(lo); sky.material.uniforms.lo.value.copy(lo); sky.material.uniforms.hi.value.copy(hi); sky.position.copy(cam.position);
    sun.color.copy(mix('#fff0d8', '#d3dcff')); sun.intensity = .74 - f * .16; hemi.color.copy(mix('#fff8ec', '#cdd8ff')); hemi.intensity = .62 - f * .04;
    for (const v of units.values()) { v.o.position.y = (v.y != null ? v.y : standY(v.cls, v.h)) + v.jump; if (v.cls === 'boat' && !calm && topY[v.h] < sea) { v.o.position.y += Math.sin(time * 1.7 + v.id) * .03; v.m.rotation.z = Math.sin(time * 1.3 + v.id) * .05; v.m.rotation.x = 0; } else if (v.cls === 'boat') v.m.rotation.z = topY[v.h] >= sea ? .28 : 0; }
    for (const p of places) if (p.buoy) { const fl = topY[p.h] < sea; p.buoy.position.y = Math.max(0, sea - topY[p.h] - .02) + (fl && !calm ? Math.sin(time * 1.5 + p.i) * .03 : 0); p.buoy.rotation.z = fl && !calm ? Math.sin(time * 1.2 + p.i * 2) * .1 : 0; p.bell.rotation.x = p.swing ? Math.sin(p.swing * 14) * .5 * Math.max(0, 1 - p.swing) : 0; }
    if (dirty > 0 || attract) { ren.shadowMap.needsUpdate = true; dirty--; }
    ren.render(scene, cam); badges(now, dt);
  }

  // ---------- Walking a figure yourself: third- and first-person camera ----------
  const ch = { on: false, first: false, v: null, ok: null, ix: 0, iy: 0, path: [], hex: null, x: 0, y: 1, z: 0, tx: 0, ty: 1, tz: 0, yaw: 0, pit: .36, dist: 3.9, td: 3.9, follow: null, onHex: null, onEnd: null };
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), solid = (x, z) => places.some(p => p.kind === 'keep' && Math.hypot(x - p.o.position.x, z - p.o.position.z + .38) < .36);
  function setMode(m) { const was = ch.on; ch.on = m !== 'map'; ch.first = m === 'first'; cam.fov = ch.on ? (W < H ? 66 : 56) : 36; cam.updateProjectionMatrix(); pools.move.material.opacity = ch.on ? .34 : .62; pools.wet.material.opacity = ch.on ? .5 : .6; if (was && !ch.on) { ride(null); fit(true); } for (const v of units.values()) v.o.visible = v.in == null; }
  // Take hold of a figure. ok: every hex it may walk on this turn.
  function ride(id, ok, onHex) {
    if (ch.v) { ch.v.o.visible = ch.v.in == null; ch.v.y = null; ch.v.jump = 0; } ch.v = null; ch.path = []; ch.onEnd = null; if (id == null) return;
    const v = units.get(id); if (!v) return; put(v); v.h0 = v.h; v.o.visible = true; Object.assign(ch, { v, ok, onHex, hex: v.h, follow: null, td: 3.9 });
  }
  function let_go() { if (ch.v) { ch.v.snap = true; const v = ch.v; v.keepY = v.o.position.y; ride(null); v.o.visible = true; } }
  // A friend on another device walks this figure: it follows the places their device sends, and the camera follows it.
  function lead(id, x, z) {
    for (const v of units.values()) if (v.lead && v.id !== id) { v.lead = null; v.y = null; v.jump = 0; put(v); }
    const v = units.get(id); if (!v || v === ch.v) return; if (hexAt(x, z) == null) return; v.lead = [x, z]; v.o.visible = true; if (ch.on) ch.follow = v;
  }
  function follow(v, sec) {
    const p = v.o.position, dx = v.lead[0] - p.x, dz = v.lead[1] - p.z, d = Math.hypot(dx, dz), st = Math.min(d, Math.max(d * 5, .6) * sec), h = hexAt(p.x, p.z), y = standY(v.cls, h == null ? v.h : h);
    v.y = v.y == null ? y : v.y + (y - v.y) * Math.min(1, sec * 11); if (d < .02) { v.jump = 0; return; }
    p.x += dx / d * st; p.z += dz / d * st; v.o.rotation.y += wrap(Math.atan2(dx, dz) - v.o.rotation.y) * Math.min(1, sec * 12); v.jump = v.cls === 'boat' || calm ? 0 : Math.abs(Math.sin(performance.now() / 95)) * .07; dirty = 2;
  }
  function watch(h, d = 6.5) { ch.follow = null; ch.tx = X(h); ch.tz = Z(h); ch.ty = surf(h) + .7; ch.td = d; }
  function chase(dt) {
    const v = ch.v, sec = dt / 1000;
    if (v) {
      const p = v.o.position; let dx = 0, dz = 0, auto = false; const m = Math.hypot(ch.ix, ch.iy);
      if (m > .12) { ch.path = []; ch.onEnd = null; const k = Math.min(1, m) / m, c = Math.cos(ch.yaw), s = Math.sin(ch.yaw); dx = (c * ch.ix - s * ch.iy) * k; dz = (-s * ch.ix - c * ch.iy) * k; }
      else if (ch.path.length) { const h = ch.path[0], ax = X(h) - p.x, az = Z(h) + (occupied(h) ? .32 : 0) - p.z, d = Math.hypot(ax, az); auto = true; if (d < .07) { ch.path.shift(); if (!ch.path.length && ch.onEnd) { const f = ch.onEnd; ch.onEnd = null; f(); if (ch.v !== v) return; } } else { dx = ax / d; dz = az / d; } }
      const moving = Math.hypot(dx, dz) > .05;
      if (moving) {
        const st = 2.7 * sec * (auto ? 1.25 * Math.min(3, speed) : 1), can = (x, z) => { const h = hexAt(x, z); return h != null && ch.ok.has(h) && (auto || !solid(x, z)); };
        const nx = p.x + dx * st, nz = p.z + dz * st; if (can(nx, nz)) { p.x = nx; p.z = nz; }
        else for (const a of [.5, -.5, 1, -1, 1.35, -1.35]) { const c = Math.cos(a), q = Math.sin(a), x = p.x + (dx * c - dz * q) * st * c, z = p.z + (dx * q + dz * c) * st * c; if (can(x, z)) { p.x = x; p.z = z; break; } }
        const want = Math.atan2(dx, dz); v.o.rotation.y += wrap(want - v.o.rotation.y) * Math.min(1, sec * 12);
        if (auto || ch.iy > -.3) ch.yaw += wrap(want + Math.PI - ch.yaw) * Math.min(1, sec * (auto ? 1.8 : 1.3)); v.jump = v.cls === 'boat' || calm ? 0 : Math.abs(Math.sin(performance.now() / 95)) * .07; dirty = 2;
      } else v.jump = 0;
      const h = hexAt(p.x, p.z); v.h0 = h == null ? ch.hex : h; const y = standY(v.cls, v.h0); v.y = (v.y == null ? y : v.y) + (y - (v.y == null ? y : v.y)) * Math.min(1, sec * 11);
      ch.tx = p.x; ch.tz = p.z; ch.ty = v.y + (v.t === 'stilter' ? 1.35 : 1.0);
      if (h != null && h !== ch.hex) { ch.hex = h; if (ch.onHex) ch.onHex(h); }
    } else if (ch.follow && units.has(ch.follow.id)) { const p = ch.follow.o.position; ch.tx = p.x; ch.tz = p.z; ch.ty = p.y + .7; ch.td = 6.5; }
    const k = 1 - Math.exp(-dt / (ch.v ? 90 : 260)); for (const a of ['x', 'y', 'z']) ch[a] += (ch['t' + a] - ch[a]) * k; ch.dist += (ch.td - ch.dist) * k;
    const first = ch.first && ch.v, sy = Math.sin(ch.yaw), cy = Math.cos(ch.yaw);
    if (first) { ch.v.o.visible = false; const e = ch.y + .12; cam.position.set(ch.x, e, ch.z); cam.lookAt(ch.x - sy * 4, e - (ch.pit - .2) * 3.4, ch.z - cy * 4); }
    else { const pit = Math.max(ch.pit, ch.v ? .1 : .5), r = ch.dist * Math.cos(pit); let x = ch.x + sy * r, z = ch.z + cy * r, y = ch.y + ch.dist * Math.sin(pit) + .25; const h = hexAt(x, z); y = Math.max(y, (h == null ? sea : surf(h)) + .55); cam.position.set(x, y, z); cam.lookAt(ch.x - sy * .9, ch.y + .1, ch.z - cy * .9); }
    cam.updateMatrixWorld();
  }
  let goal = null, beam = null;
  function setGoal(o) {
    goal = o; if (!beam) { beam = new T.Mesh(new T.CylinderGeometry(.5, .5, 5, 20, 1, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: 'varying float y;void main(){y=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float y;void main(){gl_FragColor=vec4(1.,1.,.94,.5*pow(1.-y,2.));}' })); beam.renderOrder = 4; scene.add(beam); }
    beam.visible = !!o && ch.on; if (o) beam.position.set(X(o.h), surf(o.h) + 2.5, Z(o.h));
  }
  function drawGoal(now) {
    if (!goal || !ch.on) return; let [x, y, z] = screen(X(goal.h), surf(goal.h) + 2.15, Z(goal.h)); const back = z > 1, m = 34, top = insets.top + 34, bot = H - (W < 620 ? 250 : 130);
    if (back) { x = W - x; y = bot; } const off = back || x < m || x > W - m || y < top || y > bot; if (back) x = x < W / 2 ? m : W - m; const cx = Math.max(m, Math.min(W - m, x)), cy = Math.max(top, Math.min(bot, y)), b = calm ? 0 : Math.sin(now / 220) * 4;
    ctx.save(); ctx.translate(cx, cy + (off ? 0 : b)); if (off) ctx.rotate(back ? (cx < W / 2 ? Math.PI / 2 : -Math.PI / 2) : Math.atan2(y - cy, x - cx) - Math.PI / 2); ctx.beginPath(); ctx.moveTo(0, 15); ctx.lineTo(15, -7); ctx.lineTo(0, -1); ctx.lineTo(-15, -7); ctx.closePath(); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#0a2c31'; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fill(); ctx.restore();
  }

  // ---------- Badges and floating numbers ----------
  const V = new T.Vector3();
  function screen(x, y, z) { V.set(x, y, z).project(cam); return [(V.x * .5 + .5) * W, (-V.y * .5 + .5) * H, V.z]; }
  function badges(now, dt) {
    ctx.clearRect(0, 0, W, H); if (attract) return;
    drawGoal(now); let px = Math.max(10, Math.min(15, 270 / look.d)); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const list = [...units.values()].filter(v => v.o.visible).map(v => ({ v, s: screen(v.o.position.x, v.o.position.y + (v.t === 'cog' ? 1.9 : v.t === 'stilter' ? 1.95 : 1.42), v.o.position.z) })).sort((a, b) => b.s[2] - a.s[2]);
    for (const { v, s: [x, y, zz] } of list) {
      if (zz > 1) continue; if (ch.on) { if (v === ch.v) continue; px = Math.max(9, Math.min(18, 80 / cam.position.distanceTo(v.o.position))); }
      const w = px * 1.9, h = px * 1.5, max = Engine.UNITS[v.t].hp; ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(8,34,38,.9)'; rr(x - w / 2 - 2, y - h / 2 - 2, w + 4, h + 8, 5); ctx.fillStyle = v.p === 2 ? '#c79300' : TEAM[v.p]; rr(x - w / 2, y - h / 2, w, h, 4);
      ctx.fillStyle = '#fff'; ctx.font = `700 ${px * 1.15}px "Alegreya Sans",sans-serif`; ctx.fillText(Math.max(0, v.hp), x, y + 1);
      ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(x - w / 2, y + h / 2 + 2, w, 2.5); ctx.fillStyle = '#fff'; ctx.fillRect(x - w / 2, y + h / 2 + 2, w * Math.max(0, v.hp) / max, 2.5);
      if (S.units.some(c => c.in === v.id)) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + w / 2 + 5, y - h / 2 + 1, 5, 0, 7); ctx.fill(); ctx.fillStyle = TEAM[v.p]; ctx.beginPath(); ctx.arc(x + w / 2 + 5, y - h / 2 + 1, 3, 0, 7); ctx.fill(); }
      if (warn.has(v.id)) { const X0 = x - w / 2 - px * .95, r = px * .82; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(X0, y, r, 0, 7); ctx.fill(); ctx.strokeStyle = '#1746c4'; ctx.lineWidth = 2; for (const o of [-.28, .28]) { ctx.beginPath(); for (let i = 0; i <= 10; i++) { const a = X0 - r * .6 + i / 10 * r * 1.2, b = y + o * r + Math.sin(i / 10 * 9.4) * r * .17; i ? ctx.lineTo(a, b) : ctx.moveTo(a, b); } ctx.stroke(); } }
    }
    for (const f of floats.slice()) { f.t += dt * Math.min(speed, 1.6) / 1300; if (f.t > 1) { floats.splice(floats.indexOf(f), 1); continue; } const [x, y, zz] = screen(f.x, f.y + f.t * .9, f.z); if (zz > 1) continue; ctx.globalAlpha = Math.min(1, (1 - f.t) * 2.5); ctx.font = `700 ${f.size || 24}px "Grenze Gotisch",serif`; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(8,34,38,.9)'; ctx.lineJoin = 'round'; ctx.strokeText(f.s, x, y); ctx.fillStyle = f.c; ctx.fillText(f.s, x, y); }
    ctx.globalAlpha = 1;
  }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.fill(); }
  const float = (h, s, c = '#fff', size) => floats.push({ x: X(h), y: surf(h) + 1.3, z: Z(h), s, c, t: 0, size });

  // ---------- Playing back what happened ----------
  const face = (v, h) => { v.o.rotation.y = Math.atan2(X(h) - X(v.h), Z(h) - Z(v.h)); };
  async function slide(v, path, ms) {
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i]; if (a === b) continue; v.h = a; face(v, b);
      const x0 = v.o.position.x, z0 = v.o.position.z, x1 = X(b), z1 = Z(b) + (i === path.length - 1 && occupied(b) ? .32 : 0), y0 = standY(v.cls, a), y1 = standY(v.cls, b);
      await tween(ms, (e, k) => { v.o.position.x = x0 + (x1 - x0) * e; v.o.position.z = z0 + (z1 - z0) * e; v.y = y0 + (y1 - y0) * e; v.jump = v.cls === 'boat' ? 0 : Math.sin(k * Math.PI) * .16; }); v.h = b; v.y = null; v.jump = 0;
    }
  }
  async function vanish(v, sink) { if (!v) return; await tween(sink ? 700 : 380, e => { v.y = standY(v.cls, v.h) - e * (sink ? 1.6 : .3); v.o.rotation.x = e * (sink ? .5 : 1.35); if (!sink) v.o.scale.setScalar(1 - e * .7); }); scene.remove(v.o); units.delete(v.id); }
  async function play(e, sound) {
    const v = units.get(e.id);
    if (e.e === 'move') { if (!v) return; if (v.lead) { v.lead = null; v.snap = true; v.keepY = v.o.position.y - v.jump; v.jump = 0; } else if (e.off != null) { const c = units.get(e.off); if (c) { v.o.position.copy(c.o.position); } v.o.visible = true; v.h = e.from; } sound('step', v.cls); const end = e.path[e.path.length - 1];
      if (v.snap) { v.snap = false; const x0 = v.o.position.x, z0 = v.o.position.z, y0 = v.keepY, x1 = X(end), z1 = Z(end) + (occupied(end) ? .32 : 0), y1 = standY(v.cls, end); await tween(200, k => { v.o.position.x = x0 + (x1 - x0) * k; v.o.position.z = z0 + (z1 - z0) * k; v.y = y0 + (y1 - y0) * k; }); v.h = end; v.y = null; }
      else { if (ch.on) ch.follow = v; await slide(v, e.path, v.cls === 'boat' ? 170 : ch.on ? 270 : 210); } if (e.board != null) { v.o.visible = false; float(e.path[e.path.length - 1], 'Aboard'); } }
    else if (e.e === 'hit') {
      const d = units.get(e.v); if (!v || !d) return; v.snap = false; if (ch.on) { ch.follow = null; ch.tx = (v.o.position.x + d.o.position.x) / 2; ch.tz = (v.o.position.z + d.o.position.z) / 2; ch.ty = v.o.position.y + .7; ch.td = 5; } face(v, e.h); const x = v.o.position.x, z = v.o.position.z, dx = X(e.h) - X(e.from), dz = Z(e.h) - Z(e.from), far = Math.hypot(dx, dz) > 2;
      if (far) { sound(e.t === 'bombard' ? 'boom' : 'throw'); const s = mesh(model('shot' + e.t, () => e.t === 'bombard' ? [[ball(.12), DARK]] : [[cyl(.025, .025, .9, 5), WOOD, 0, 0, 0, Math.PI / 2], [cone(.08, .22, 4), LINEN, 0, 0, .5, Math.PI / 2]])); scene.add(s); s.rotation.y = Math.atan2(dx, dz); const y0 = v.o.position.y + .8, y1 = d.o.position.y + .6, arc = e.t === 'bombard' ? 2.6 : .7; await tween(e.t === 'bombard' ? 520 : 300, (_, k) => s.position.set(x + dx * k, y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * arc, z + dz * k)); scene.remove(s); }
      else await tween(130, k => { v.o.position.x = x + dx * .35 * k; v.o.position.z = z + dz * .35 * k; });
      sound('hit'); d.hp -= e.n; float(e.h, '−' + e.n, '#ffd9d2', 30); const bx = d.o.position.x, bz = d.o.position.z;
      await tween(200, (_, k) => { d.o.position.x = bx + Math.sin(k * 20) * .07 * (1 - k); if (!far) { v.o.position.x = x + dx * .35 * (1 - k); v.o.position.z = z + dz * .35 * (1 - k); } }); d.o.position.set(bx, d.o.position.y, bz);
      if (e.back) { v.hp -= e.back; float(e.from, '−' + e.back, '#ffd9d2', 26); sound('hit'); await wait(260); }
      if (d.hp <= 0) await wait(60);
    }
    else if (e.e === 'drag') { sound('drag'); if (v) { float(e.h, 'Dragged'); const r = v.o.rotation.y; await slide(v, [e.from, e.h], 300); v.o.rotation.y = r; } }
    else if (e.e === 'die') { sound(e.why === 'drown' ? 'splash' : 'fall'); if (e.why === 'drown') float(e.h, 'Drowned', '#cfe3ff', 26); await vanish(v, e.why === 'drown' || v && v.cls === 'boat'); }
    else if (e.e === 'flood') { sound('splash'); if (v) v.hp -= e.n; float(e.h, '−' + e.n, '#cfe3ff', 28); await wait(380); }
    else if (e.e === 'heal') { if (v) float(e.h, '+3', '#d5ffd9', 20); }
    else if (e.e === 'ring') { const p = places.find(p => p.h === e.h); dress(p, e.p); dirty = 3; sound('bell', p.i); float(e.h, 'Claimed', '#fff', 26); await tween(620, (_, k) => { p.swing = k; }); p.swing = 0; }
    else if (e.e === 'take') { dress(places.find(p => p.h === e.h), e.p); sound('take'); float(e.h, 'Taken', '#fff', 26); await wait(300); }
    else if (e.e === 'siege') { sound('alarm'); float(e.h, 'Under siege', '#ffd9d2', 28); await wait(500); }
    else if (e.e === 'recruit') { const u = S.units.find(u => u.id === e.id) || Object.assign({ hp: Engine.UNITS[e.t].hp }, e); const n = units.get(e.id) || make(u); n.h = e.h; put(n); sound('take'); await tween(320, k => n.o.scale.setScalar(.2 + .8 * k)); }
    else if (e.e === 'rite') { sound('rite'); if (e.h == null) { await wait(400); return; } const a = topY[e.h], b = TOP[S.elev[e.h]]; await tween(900, k => { topY[e.h] = a + (b - a) * k; paintTerrain(); for (const p of places) if (p.h === e.h) p.o.position.y = topY[e.h]; }); }
    else if (e.e === 'tide') { const from = SEA[Engine.TIDE[e.from]], to = SEA[Engine.TIDE[e.to]]; seaStage = Engine.TIDE[e.to]; if (from !== to || Math.abs(sea - to) > .01) { sound('tide'); const a = sea; await tween(1500, k => { sea = a + (to - a) * k; }); } sea = to; }
    else if (e.e === 'toll') { focusAll(); for (const b of e.bells) { if (ch.on) watch(b.h, 6); const p = places.find(p => p.h === b.h); if (ch.on) await wait(320); sound('toll', p.i); float(b.h, '+' + (b.great ? 2 : 1), '#fff', 38); tween(1400, (_, k) => { p.swing = k; }).then(() => { p.swing = 0; }); await wait(520); } await wait(e.bells.length ? 700 : 100); }
  }

  // ---------- Camera and picking ----------
  function aim(l) { const sp = Math.sin(l.po), cp = Math.cos(l.po); cam.position.set(l.x + l.d * sp * Math.sin(l.az), l.d * cp + .4, l.z + l.d * sp * Math.cos(l.az)); cam.lookAt(l.x, attract ? (W > 900 ? 3.4 : -1) : .2, l.z); cam.updateMatrixWorld(); }
  // Frame the whole map inside the part of the screen the panels leave free.
  function fit(now) {
    if (!S || ch.on) return; const l = { x: 0, z: 0, d: 30, az: 0, po: W < 620 ? .7 : .8 }, x0 = W < 620 ? -14 : 16, x1 = W - x0, y0 = insets.top + (W < 620 ? 4 : -12), y1 = H - insets.bottom - 8, land = S.elev.map((e, h) => e ? h : -1).filter(h => h >= 0);
    for (let k = 0; k < 8; k++) {
      aim(l); let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const h of land) for (const y of [0, 1.8]) { const p = screen(X(h), y, Z(h)); a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); }
      const m = l.d * 2 * Math.tan(cam.fov * Math.PI / 360) / H; l.x += ((a + b) / 2 - (x0 + x1) / 2) * m; l.z += ((c + d) / 2 - (y0 + y1) / 2) * m / Math.cos(l.po); l.d = Math.max(11, Math.min(62, l.d * Math.max((b - a + 50) / (x1 - x0), (d - c + 24) / Math.max(160, y1 - y0))));
    }
    for (const a in l) { look['t' + a] = l[a]; if (now) look[a] = l[a]; }
  }
  function focusAll() { if (!calm) fit(false); }
  function focus(h) { if (ch.on) { if (!ch.follow || ch.follow.h !== h) watch(h); return; } const [x, y] = screen(X(h), 0, Z(h)); if (x > W * .12 && x < W * .88 && y > insets.top + 40 && y < H - insets.bottom - 40) return; look.tx = X(h) * .8; look.tz = Z(h) * .8 + insets.bottom / H * look.td * .4; }
  function pan(dx, dy) { const k = look.d * 2 * Math.tan(cam.fov * Math.PI / 360) / H, c = Math.cos(look.az), s = Math.sin(look.az), m = S.R * 1.6, a = -dx * k, b = -dy * k / Math.cos(look.po) * .8; look.tx = Math.max(-m, Math.min(m, look.tx + a * c + b * s)); look.tz = Math.max(-m, Math.min(m, look.tz - a * s + b * c)); look.x = look.tx; look.z = look.tz; }
  const zoom = k => { look.td = Math.max(8, Math.min(62, look.td * k)); };
  const turn = (a, b = 0) => { look.taz += a; look.tpo = Math.max(.25, Math.min(1.25, look.tpo + b)); };
  function hexAt(x, z) { const r = z / 1.5, q = x / S3 - r / 2; let a = Math.round(q), b = Math.round(r), c = Math.round(-q - r); const da = Math.abs(a - q), db = Math.abs(b - r), dc = Math.abs(c + q + r); if (da > db && da > dc) a = -b - c; else if (db > dc) b = -a - c; const i = g.at[a + ',' + b]; return i === undefined ? null : i; }
  const ray = new T.Raycaster(), P = new T.Vector3(), plane = new T.Plane(new T.Vector3(0, 1, 0));
  function pick(px, py) {
    ray.setFromCamera({ x: px / W * 2 - 1, y: 1 - py / H * 2 }, cam);
    let best = null, bd = ch.on ? 60 : 26;                                       // a click on a figure counts as its hex
    for (const v of units.values()) if (v.o.visible && v !== ch.v) { const a = screen(v.o.position.x, v.o.position.y + .55, v.o.position.z), k = ch.on ? Math.min(60, 170 / cam.position.distanceTo(v.o.position)) : 420 / look.d, d = a[2] > 1 ? 1e9 : Math.hypot(a[0] - px, (a[1] - py) * .75); if (d < Math.min(bd, k)) { bd = d; best = v.h; } }
    if (best != null) return best;
    const lv = [...new Set(topY.map(y => Math.max(y, sea).toFixed(2)))].map(Number).sort((a, b) => b - a);
    for (const y of lv) { plane.constant = -y; if (!ray.ray.intersectPlane(plane, P)) continue; const h = hexAt(P.x, P.z); if (h != null && Math.abs(Math.max(topY[h], sea) - y) < .02) return h; }
    plane.constant = -.2; return ray.ray.intersectPlane(plane, P) ? hexAt(P.x, P.z) : null;
  }
  const M = new T.Matrix4();
  function marks(name, hs) { const m = pools[name]; m.count = hs.length; hs.forEach((h, i) => { M.makeTranslation(X(h), surf(h) + .035, Z(h)); m.setMatrixAt(i, M); }); m.instanceMatrix.needsUpdate = true; m.userData = hs; }
  function relevel() { for (const k in pools) marks(k, pools[k].userData.length ? pools[k].userData : []); }
  function clearMarks(keep = []) { for (const k in pools) if (!keep.includes(k)) marks(k, []); }
  function setSea(stage, ms = 450) { const a = sea, b = SEA[stage]; if (Math.abs(a - b) < .01) { sea = b; return Promise.resolve(); } return tween(ms, k => { sea = a + (b - a) * k; relevel(); }); }

  // ---------- Portraits for the cards ----------
  const shots = {};
  function portrait(t, p) {
    const k = t + p; if (shots[k]) return shots[k];
    const c = document.createElement('canvas'), N = 168; c.width = c.height = N; const s = new T.Scene(), m = new T.Mesh(model(t + p, () => MODELS[t](TEAM[p])), mat); m.rotation.y = t === 'cog' ? .9 : .5; s.add(m, new T.HemisphereLight('#fff', '#8aa', .75)); const l = new T.DirectionalLight('#fff4e0', .6); l.position.set(-3, 5, 4); s.add(l);
    m.geometry.computeBoundingSphere(); const b = m.geometry.boundingSphere, q = new T.PerspectiveCamera(28, 1, .1, 30), d = b.radius / Math.tan(14 * Math.PI / 180) * .98; q.position.set(0, b.center.y + d * .3, d); q.lookAt(0, b.center.y, 0);
    const pr = ren.getPixelRatio(); ren.setPixelRatio(1); ren.setSize(N, N, false); ren.setClearColor(0, 0); ren.render(s, q); c.getContext('2d').drawImage(ren.domElement, 0, 0, N, N); ren.setPixelRatio(pr); ren.setSize(W, H, false); if (S) ren.render(scene, cam);
    return shots[k] = c.toDataURL();
  }
  return { setMode, ride, letGo: let_go, watch, setGoal, steer: (x, y) => { ch.ix = x; ch.iy = y; }, walk: (path, end) => { ch.path = path; ch.onEnd = end; if (!path.length && end) { ch.onEnd = null; end(); } }, walking: () => ch.path.length > 0, lead, pose: () => ch.v ? { id: ch.v.id, x: Math.round(ch.v.o.position.x * 100) / 100, z: Math.round(ch.v.o.position.z * 100) / 100 } : null, here: () => ch.v ? ch.v.h0 == null ? ch.v.h : ch.v.h0 : null,
    orbit: (dx, dy) => { ch.yaw -= dx * .006; ch.pit = Math.max(.02, Math.min(1.2, ch.pit + dy * .004)); }, dolly: k => { ch.td = Math.max(2.3, Math.min(9, ch.td * k)); }, faceTo: (h, now) => { const p = ch.v ? ch.v.o.position : { x: ch.tx, z: ch.tz }, w = Math.atan2(X(h) - p.x, Z(h) - p.z) + Math.PI; if (Math.hypot(X(h) - p.x, Z(h) - p.z) > .4) ch.yaw += now ? wrap(w - ch.yaw) : wrap(w - ch.yaw); if (ch.v) ch.v.o.rotation.y = w - Math.PI; },
    init, load, sync, play, fit, focus, pan, zoom, turn, pick, marks, clearMarks, setSea, portrait, wait, TEAM,
    point: h => screen(X(h), surf(h) + .7, Z(h)), setWarn: s => { warn = s; }, setSpeed: k => { speed = k; }, setInsets: (t, b) => { insets = { top: t, bottom: b }; },
    attract: on => { attract = on; cam.fov = on || !ch.on ? 36 : W < H ? 66 : 56; cam.updateProjectionMatrix(); setGoal(on ? null : goal); if (on) Object.assign(look, { tx: W > 900 ? -4.2 : 0, tz: W > 900 ? 1 : 0, td: W > 900 ? 21 : 33, tpo: W > 900 ? 1.36 : 1.25, taz: 0 }), Object.assign(look, { x: look.tx, z: look.tz, d: look.td, po: look.tpo }); else { sea = SEA[Engine.stage(S)]; } dirty = 3; } };
})();
