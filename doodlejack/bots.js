// Computer players. They use the same messages as people do; the host runs them.
var DJ = globalThis.DJ || (globalThis.DJ = {});
{
  const NAMES = ['Biscuit', 'Pickle', 'Noodle', 'Waffle', 'Turnip', 'Crumpet', 'Mango', 'Sprocket'];
  // Small talk that fits the moment. Nobody says the same thing twice in one turn.
  const TALK = {
    early: ['ooh, a line', 'go on...', 'could be anything', 'keep going', 'so far, so mysterious', 'i trust you'],
    unsure: ['hmm', 'more detail!', 'add something else', 'what IS that', 'turn your head sideways', 'no idea yet', 'is it alive?'],
    close: ['i nearly have it', 'wait wait wait', 'tip of my tongue', 'oh i know this', 'don’t tell me'],
    letters: ['a letter, finally', 'that letter helps', 'ok now i’m thinking', 'letters! my favourite'],
  };
  // What a computer artist says while you guess its drawing.
  const ARTIST = {
    done: ['done! what is it?', 'ta-da. any ideas?', 'finished! your turn', 'there. what do you see?'],
    look: ['look at this bit', 'this part is the clue', 'see this?', 'this bit matters most'],
    paint: ['maybe some colour helps', 'let me colour it in', 'now with colour'],
    again: ['ok, let me draw it another way', 'hmm, let me try again', 'new drawing, same word', 'wait, i can do better', 'one more try'],
    bold: ['last chance, i made it bolder', 'almost out of time! look again'],
    oops: ['oops', 'no no, undo', 'that line was not the plan', 'slipped!'],
    ruined: ['hey! who did that?', 'my poor drawing. again!', 'very funny. starting over', 'that was going so well'],
  };
  const RED = 3;
  const any = a => a[Math.floor(Math.random() * a.length)];

  DJ.addBot = game => {
    const name = any(NAMES.filter(n => !game.players.some(p => p.name.startsWith(n)))) || 'Bot';
    let av = [0]; // somebody nobody else is dressed as
    for (let i = 0; i < 20 && DJ.botFace; i++) { av = DJ.botFace(); if (!av[5] || !game.players.some(p => p.av[5] === av[5])) break; }
    return game.add({ name, av, bot: true });
  };

  // Rounds off gentle bends, as a hand does. Sharp corners stay sharp.
  const soften = p => {
    const out = p.slice(0, 2), n = p.length;
    for (let i = 2; i < n - 2; i += 2) {
      const ax = p[i] - p[i - 2], ay = p[i + 1] - p[i - 1], bx = p[i + 2] - p[i], by = p[i + 3] - p[i + 1];
      if (Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by)) < 0.95) out.push(p[i] - ax * .28, p[i + 1] - ay * .28, p[i] + bx * .28, p[i + 1] + by * .28);
      else out.push(p[i], p[i + 1]);
    }
    return n > 2 ? out.concat(p.slice(-2)) : out;
  };
  // Splits a long pen stroke into the small pieces a real hand would send.
  const thick = DJ.hand = (s, steps = 18) => {
    const shake = Math.min(5, steps / 2);
    const q = soften(soften(s.p)), out = [q[0], q[1]];
    for (let i = 2; i < q.length; i += 2) {
      const [x0, y0, x1, y1] = [q[i - 2], q[i - 1], q[i], q[i + 1]];
      const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / (steps * 2.2)));
      for (let j = 1; j <= n; j++) out.push(x0 + (x1 - x0) * j / n + (Math.random() - .5) * shake, y0 + (y1 - y0) * j / n + (Math.random() - .5) * shake);
    }
    return out;
  };

  // The outlines of a picture, without the wide strokes that only colour it in.
  const outlines = way => { const all = way.filter(s => s.k === 'l'), ink = all.filter(s => s.c === 0 && s.w < 24); return ink.length ? ink : all; };
  // Would paint poured at x, y stay inside the lines? Looks at the canvas as small squares.
  const holds = (ops, x, y) => {
    const C = 4, W = DJ.W / C, H = DJ.H / C, map = new Uint8Array(W * H), at = (x, y) => Math.floor(y / C) * W + Math.floor(x / C);
    const pour = (i, to) => {
      const from = map[i]; if (from === to) return true;
      const todo = [i]; let open = false; map[i] = to;
      while (todo.length) {
        const j = todo.pop(), x = j % W, y = (j - x) / W; if (!x || !y || x === W - 1 || y === H - 1) open = true;
        for (const [n, ok] of [[j - 1, x > 0], [j + 1, x < W - 1], [j - W, y > 0], [j + W, y < H - 1]]) if (ok && map[n] === from) { map[n] = to; todo.push(n); }
      }
      return !open;
    };
    for (const { k, c, w, p } of ops) {
      if (k === 'f') { pour(at(p[0], p[1]), c + 1); continue; }
      const far = Math.max(0, w / 2 - 1), r = Math.ceil(far / C);
      for (let i = p.length > 2 ? 2 : 0; i < p.length; i += 2) {
        const a = Math.max(0, i - 2), n = Math.ceil(Math.hypot(p[i] - p[a], p[i + 1] - p[a + 1]) / C) || 1;
        for (let j = 0; j <= n; j++) {
          const px = p[a] + (p[i] - p[a]) * j / n, py = p[a + 1] + (p[i + 1] - p[a + 1]) * j / n, gx = Math.floor(px / C), gy = Math.floor(py / C);
          for (let v = gy - r; v <= gy + r; v++) for (let u = gx - r; u <= gx + r; u++) if (u >= 0 && v >= 0 && u < W && v < H && (u === gx && v === gy || Math.hypot((u + .5) * C - px, (v + .5) * C - py) <= far)) map[v * W + u] = c + 1;
        }
      }
    }
    const i = at(x, y); return i >= 0 && i < map.length && pour(i, 255);
  };
  DJ.holds = holds;

  // The eye knows a few hundred things as people sketch them. Pictures the players could draw themselves they also
  // know from memory: the lines, fitted into a small square and blurred, are compared with every picture there is.
  const N = 22, small = lines => {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of lines) p.forEach((v, i) => { if (i % 2) { y0 = Math.min(y0, v); y1 = Math.max(y1, v); } else { x0 = Math.min(x0, v); x1 = Math.max(x1, v); } });
    const k = (N - 3) / Math.max(x1 - x0, y1 - y0, 1), ox = N / 2 - (x0 + x1) / 2 * k, oy = N / 2 - (y0 + y1) / 2 * k, map = new Float32Array(N * N), out = new Float32Array(N * N);
    for (const p of lines) for (let i = 2; i < p.length; i += 2) {
      const n = Math.ceil(Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]) * k * 2) || 1;
      for (let j = 0; j <= n; j++) map[Math.floor((p[i - 1] + (p[i + 1] - p[i - 1]) * j / n) * k + oy) * N + Math.floor((p[i - 2] + (p[i] - p[i - 2]) * j / n) * k + ox)] = 1;
    }
    let sum = 0, len = 0;
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x; sum += out[i] = map[i] * 2 + map[i - 1] + map[i + 1] + map[i - N] + map[i + N]; }
    for (let i = 0; i < out.length; i++) { out[i] -= sum / out.length; len += out[i] ** 2; }
    return out.map(v => v / Math.sqrt(len || 1));
  };
  let album = null;
  DJ.recall = lines => {
    album ??= Object.keys(DJ.ART).flatMap(word => DJ.ways(word).map(way => ({ word, map: small(outlines(way).map(s => s.p)) })));
    const found = new Map(); if (!lines.length) return found;
    const me = small(lines);
    for (const { word, map } of album) {
      let a = 0, b = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = map[y * N + x]; a += v * me[y * N + x]; b += v * me[y * N + N - 1 - x]; }
      const p = Math.min(0.7, (Math.max(a, b) - 0.62) * 2.4); if (p > (found.get(word) || 0)) found.set(word, p);
    }
    return found;
  };

  DJ.Bots = class {
    constructor(game) { this.g = game; this.key = ''; this.plan = []; game.onheard = (text, p) => this.hear(text, p); game.onchat = (text, p) => this.chat(text, p); this.drew = new Map(); this.spoke = new Map(); }
    at(ms, fn) { this.plan.push({ t: this.g.now() + ms, fn }); }
    op(id, o) {
      if (o.k === 'f' && !holds(this.seenNow(), ...o.p)) return; // paint that would run out over the whole canvas
      this.g.handle(id, { t: 'op', d: this.g.did, n: this.g.log.length, o: this.g.phase === 'draw' && this.g.prank ? this.jolt(o) : o });
    }

    // Draws a list of strokes over roughly `ms`, starting after `wait`.
    draw(id, strokes, ms, wait = 0) {
      const jobs = [];
      for (const s of strokes) {
        if (s.k === 'f') { jobs.push({ k: 'f', c: s.c, p: s.p }); continue; }
        const p = thick(s);
        jobs.push({ k: 'b', c: s.c, w: s.w, p: p.slice(0, 2) });
        for (let i = 2; i < p.length; i += 6) jobs.push({ k: 'a', p: p.slice(i, i + 6) });
      }
      const gap = Math.min(90, ms / jobs.length);
      jobs.forEach((o, i) => this.at(wait + i * gap, () => this.op(id, o)));
      return wait + jobs.length * gap;
    }

    tick() {
      const g = this.g, key = [g.phase, g.did, g.fake?.step].join();
      if (key !== this.key) { this.key = key; this.plan = []; this.art = null; this.enter(); }
      if (g.rush && !this.rushed) { // the clock has jumped ahead: finish the drawing in the time that is left
        const t = g.now(), last = Math.max(t, ...this.plan.map(j => j.t)), k = Math.min(1, (g.end - t) * 0.6 / (last - t || 1));
        for (const j of this.plan) j.t = t + (j.t - t) * k;
      }
      this.rushed = g.rush;
      const now = g.now(), due = this.plan.filter(j => j.t <= now);
      this.plan = this.plan.filter(j => j.t > now);
      for (const j of due) { if ([g.phase, g.did, g.fake?.step].join() !== key) break; j.fn(); }
      if (this.art && g.phase === 'draw' && g.did === this.art.did) this.mind();
    }

    enter() {
      const g = this.g, bots = g.players.filter(p => p.bot && p.on);
      if (!bots.length) return;
      if (g.phase === 'draw') {
        const artist = g.get(g.turn);
        this.heard = new Set(); this.talked = new Set(); this.seen = null;
        for (const b of bots) if (b !== artist) this.watch(b);
        if (artist.bot) this.compose(artist.id);
      }
      if (g.phase === 'stroke' && g.get(g.turn)?.bot) {
        const f = g.fake, id = g.turn, art = f.art ??= this.parts(DJ.art(g.word.word) || []);
        const s = id === f.id || !art.length ? this.bluff() : art.shift();
        const t = this.draw(id, [s], 1800, 900);
        this.at(t + 400, () => g.handle(id, { t: 'done', d: g.did, s: f.step }));
      }
      if (g.phase === 'duel') for (const [i, b] of bots.entries()) {
        const give = () => { if (!g.duel.sheets[b.id]) g.handle(b.id, { t: 'sheet', d: g.did, log: this.quick(g.duel.tw, i) }); };
        this.at(g.span * (0.5 + Math.random() * 0.4), give);
        // Nobody should sit waiting for the computer: once every person is done, it finishes within seconds.
        for (let t = 2000; t < g.span * 0.9; t += 1000) this.at(t, () => { if (Math.random() < 0.6 && g.active().every(p => p.bot || g.duel.sheets[p.id])) give(); });
      }
      if (g.phase === 'judge') for (const b of bots) this.at(4000 + Math.random() * 8000, () => { // votes for the drawing that looks most like the word, give or take a mood
        const like = i => (DJ.look(g.duel.sheets[g.duel.order[i]].filter(o => o.k === 'b' && o.c === 0).map(o => o.p))?.get(g.word.word) || 0) + Math.random() * 0.7;
        const list = g.duel.order.map((id, i) => ({ id, i, like: like(i) })).filter(x => x.id !== b.id).sort((a, b) => b.like - a.like);
        if (list.length) g.handle(b.id, { t: 'fav', i: list[0].i });
      });
      if (g.phase === 'vote') for (const b of bots) {
        const others = g.fake.order.filter(id => id !== b.id);
        this.at(3000 + Math.random() * 7000, () => g.handle(b.id, { t: 'vote', who: b.id !== g.fake.id && Math.random() < 0.45 ? g.fake.id : any(others) }));
      }
      if (g.phase === 'steal' && g.get(g.fake.id)?.bot) this.at(3500, () => {
        const eye = this.look(); // the caught faker names the option that looks most like the drawing
        g.handle(g.fake.id, { t: 'steal', word: eye ? g.fake.options.reduce((a, b) => (eye.get(b) || 0) > (eye.get(a) || 0) ? b : a) : any(g.fake.options) });
      });
      if (g.phase === 'reveal' && g.last && !g.duel) { // one of them has something to say about the round
        const by = bots.find(b => b.id === g.last.byId), b = by && Math.random() < 0.6 ? by : any(bots);
        if (Math.random() < 0.7) this.at(1500 + Math.random() * 2500, () => this.speak(b, any(DJ.REPLIES.after[b === by ? 'artist' : 'any']), { word: g.last.word }));
      }
      if (g.phase === 'reveal') for (const b of bots) if (Math.random() < 0.6) this.at(1000 + Math.random() * 3000, () => g.handle(b.id, { t: 'react', k: any(['love', 'lol']) }));
    }
    // The outlines of a picture as single lines for several people to take turns with. Long ones are shared out.
    parts(way) {
      const long = s => s.p.reduce((n, v, i) => i < 2 ? n : n + Math.abs(v - s.p[i - 2]), 0), out = outlines(this.vary(way, '')).filter(s => long(s) > 60);
      while (out.length && out.length < 6) {
        const i = out.reduce((b, s, i) => long(s) > long(out[b]) ? i : b, 0), s = out[i]; if (long(s) < 400) break;
        const p = s.p.length > 6 ? s.p : [...s.p.slice(0, 2), (s.p[0] + s.p.at(-2)) / 2, (s.p[1] + s.p.at(-1)) / 2, ...s.p.slice(-2)], half = Math.floor(p.length / 4) * 2;
        out.splice(i, 1, { ...s, p: p.slice(0, half + 2) }, { ...s, p: p.slice(half) });
      }
      const main = [...out].sort((a, b) => long(b) - long(a)).slice(0, 6); // the big shapes first: there may be no turns left for the rest
      return [...out.filter(s => main.includes(s)), ...out.filter(s => !main.includes(s))];
    }
    // Players who know the same picture each draw it in their own hand: one wide with a thick pen, one narrow in a single colour.
    style(way, n) {
      if (!n) return way;
      const wide = n % 2, [kx, ky] = wide ? [1.12, 0.78] : [0.74, 1], fit = s => ({ ...s, p: s.p.map((v, i) => i % 2 ? DJ.H / 2 + (v - DJ.H / 2) * ky : DJ.W / 2 + (v - DJ.W / 2) * kx) });
      if (wide) return way.map(s => fit(s.k === 'l' && s.c === 0 && s.w < 24 ? { ...s, w: 26 } : s));
      const c = way.find(s => s.k === 'f' && ![0, 1, 2].includes(s.c))?.c ?? any([3, 6, 8]);
      return outlines(way).map(s => fit({ ...s, c, w: 12 }));
    }
    // A drawing for the draw-off, with the trouble that the catch gives a person.
    quick(tw, i) {
      const ways = DJ.ways(this.g.word.word); let art = ways.length ? this.style(ways[i % ways.length], Math.floor(i / ways.length)) : [this.bluff()];
      const far = s => s.p.reduce((n, v, i) => i < 2 ? n : n + Math.abs(v - s.p[i - 2]), 0);
      if (tw === 'line') art = [...outlines(art)].sort((a, b) => far(b) - far(a)).slice(0, 1);
      if (tw === 'blind') art = outlines(art);
      if (tw === 'fast') art = art.slice(0, Math.ceil(art.length * 0.7));
      const seen = [], out = [], turn = p => tw === 'flip' ? p.map((v, i) => (i % 2 ? DJ.H : DJ.W) - v) : p;
      for (const s of this.vary(art, this.g.word.word)) {
        if (s.k === 'f') { if (holds(seen, ...s.p)) { seen.push(s); out.push({ ...s, p: turn(s.p) }); } continue; }
        const dx = tw === 'blind' ? Math.random() * 260 - 130 : 0, dy = tw === 'blind' ? Math.random() * 200 - 100 : 0;
        const p = thick(s, tw === 'fast' || tw === 'blind' ? 18 : 8).map((v, i) => v + (i % 2 ? dy : dx)), pen = { k: 'b', c: s.c, w: tw === 'fat' ? 90 : s.w };
        seen.push({ ...pen, p }); out.push({ ...pen, p: turn(p.slice(0, 400)) });
        for (let j = 400; j < p.length; j += 400) out.push({ k: 'a', p: turn(p.slice(j, j + 400)) });
      }
      return out;
    }
    // ---- drawing, the way a person does it ----
    // It draws, waits for guesses, and when nobody gets it, points out what matters, adds colour, or draws the word another way.
    compose(id) {
      const g = this.g, word = g.word.word, ways = DJ.ways(word); if (!ways.length) return;
      // Clear drawings with something in them come first. A bare one of two lines is kept for later.
      const lines = way => outlines(way).map(s => s.p);
      this.art = { id, did: g.did, word, hue: DJ.hue(word), said: new Set(), wrong: '', tries: 0, rest: Infinity, queue: [], prank: null,
        ways: ways.map((plan, i) => { const way = this.vary(plan, word), eye = DJ.look(lines(way)); return { plan, way, eye, i, good: (eye?.get(word) ?? 0.8) + Math.min(5, way.length) * 0.1 + Math.random() * 0.8 - (this.drew.get(word) === i ? 0.7 : 0) }; }) };
      this.begin();
    }
    say(kind, text = any(ARTIST[kind].filter(t => !this.art.said.has(t)))) { if (text) { this.art.said.add(text); this.g.say(null, { k: 'say', by: this.art.id, text }); } }

    // Draws the word: a new way each time, unless the last one was ruined by a prank.
    begin(asked) {
      const g = this.g, a = this.art, left = g.end - g.now(), again = a.tries++ > 0;
      if (again && !asked) this.say(a.ruined ? 'ruined' : 'again');
      if (!again || !a.ruined) {
        const old = a.now; if (!a.queue.length) a.queue = a.ways.filter(w => w !== old || a.ways.length === 1);
        // If people keep seeing something else in it, the next drawing is the one that looks least like that.
        const wrong = this.known(), score = w => w.good - wrong.reduce((s, x) => s + (w.eye?.get(x) || 0), 0);
        a.now = a.queue.reduce((x, y) => score(y) > score(x) ? y : x); a.queue = a.queue.filter(w => w !== a.now); if (a.now === old) a.now.way = this.vary(a.now.plan, a.word); // the only way it knows, but not a copy
        this.drew.set(a.word, a.now.i);
      }
      a.ruined = a.touched = false; let way = a.now.way;
      const plain = way.every(s => s.k === 'l' && s.c === 0), key = again && plain && a.hue ? this.telling() : -1;
      if (key >= 0 && !a.hue.all) way = way.map((s, i) => i === key ? { ...s, c: a.hue.c, w: 22 } : s);
      const ms = Math.max(11000, Math.min(30000, 6000 + 1300 * way.length)) * g.span / 80000 * (again ? 0.6 : 1);
      if (again) this.op(a.id, { k: 'x' });
      const slip = !again && way.length > 2 && left > 20000 && Math.random() < 0.3 ? 1 + Math.floor(Math.random() * (way.length - 1)) : -1;
      this.settle(this.sketch(a.id, way, Math.min(ms, left - 4000), slip), again ? null : 'done');
    }
    // Moves the pen at the speed of a hand, for about `ms` in all. Returns when it will be finished.
    // `slip` is a line that comes out wrong the first time, is undone and drawn again.
    sketch(id, art, ms, slip = -1) {
      const far = s => { let d = 120; if (s.k !== 'f') for (let i = 2; i < s.p.length; i += 2) d += Math.hypot(s.p[i] - s.p[i - 2], s.p[i + 1] - s.p[i - 1]); return d; };
      const gap = Math.min(900, ms * 0.3 / art.length), total = art.reduce((n, s) => n + far(s), 0); let t = 500;
      const rest = () => gap * (0.4 + Math.random() * 1.2); // a hand stops to think, not to a beat
      for (const [at, s] of art.entries()) {
        if (s.k === 'f') { this.at(t, () => this.op(id, { k: 'f', c: s.c, p: s.p })); t += rest(); continue; }
        if (at === slip) {
          const off = thick({ p: s.p.map((v, i) => v + (i % 2 ? 1 : -1) * (40 + 90 * i / s.p.length)) }, 18);
          this.at(t, () => this.op(id, { k: 'b', c: s.c, w: s.w, p: off.slice(0, 2) }));
          this.at(t + 250, () => this.op(id, { k: 'a', p: off.slice(2, 400) }));
          this.at(t + 800, () => { this.op(id, { k: 'u' }); this.say('oops'); });
          t += 1300;
        }
        const own = Math.min((ms - gap * art.length) * far(s) / total, far(s) * 4), n = Math.max(1, Math.round(own / 100));
        const p = thick(s, Math.max(5, Math.min(18, far(s) / n / 5))), step = Math.ceil(p.length / 2 / n) * 2, count = Math.ceil(p.length / step);
        this.at(t, () => this.op(id, { k: 'b', c: s.c, w: s.w, p: p.slice(0, 2) }));
        for (let i = 0; i < count; i++) { const o = { k: 'a', p: p.slice(Math.max(2, i * step), (i + 1) * step) }; if (o.p.length) this.at(t + (i + 1) * own / count, () => this.op(id, o)); }
        t += own + rest();
      }
      return t;
    }
    // Nobody draws a thing the same way twice: the other way round, a bit smaller or tilted, off centre, lines begun from the other end.
    vary(way, word) {
      const flip = Math.random() < 0.5 && !/clock|watch|compass|calendar|map|error|way/.test(word || '') ? -1 : 1;
      const k = 0.84 + Math.random() * 0.18, turn = (Math.random() - 0.5) * 0.14, dx = (Math.random() - 0.5) * 140, dy = (Math.random() - 0.5) * 90;
      const cos = Math.cos(turn) * k, sin = Math.sin(turn) * k, bend = Math.random() * 14, p1 = Math.random() * 6, p2 = Math.random() * 6;
      const move = p => p.map((v, i) => {
        if (i % 2) return [];
        let x = (p[i] - DJ.W / 2) * flip, y = p[i + 1] - DJ.H / 2; x += bend * Math.sin(y / 170 + p1); y += bend * Math.sin(x / 190 + p2);
        return [Math.round(Math.max(0, Math.min(DJ.W, DJ.W / 2 + x * cos - y * sin + dx))), Math.round(Math.max(0, Math.min(DJ.H, DJ.H / 2 + x * sin + y * cos + dy)))];
      }).flat();
      const back = p => { const out = []; for (let i = p.length - 2; i >= 0; i -= 2) out.push(p[i], p[i + 1]); return out; };
      return way.map(s => ({ ...s, p: s.k === 'f' ? move(s.p) : Math.random() < 0.4 ? back(move(s.p)) : move(s.p) }));
    }
    // Once the pen is down, it gives people some time to guess.
    settle(ms, word) {
      const a = this.art; a.rest = Infinity;
      this.at(ms, () => { a.rest = this.g.now() + 6000 * this.g.span / 80000; a.since = this.g.now(); if (word) this.say(word); });
    }
    // While it waits: a wrong guess or a prank gets it going sooner.
    mind() {
      const g = this.g, a = this.art, t = g.now();
      if (a.rest === Infinity || g.rush) return;
      if (g.prank && g.prank !== a.prank) { a.prank = g.prank; a.rest = Math.min(a.rest, t + 500); }
      if (t < a.rest) return;
      const left = g.end - t; a.rest = Infinity;
      if (a.ruined && g.prank && g.prank.end - t < 3000) { a.rest = g.prank.end + 300; return; }
      if (left < 5000) return;
      if (!a.ruined && !a.touched) { a.touched = true; const more = this.touch(); if (more) return this.settle(this.sketch(a.id, more, Math.min(6500, left - 1000))); }
      if (left > 10000) return this.begin();
      if (a.last) return; a.last = true; // no time for a new drawing: go over this one in a thicker pen
      if (!a.ruined) { this.say('bold'); this.sketch(a.id, a.now.way.filter(s => s.k === 'l').map(s => ({ ...s, w: s.w + 10 })), left - 2500); }
    }
    // Words from the game that people have wrongly guessed so far.
    known() { return DJ.words.filter(w => this.heard.has(DJ.plain(w.word))).map(w => w.word); }

    // Which line gives the word away? The one without which the drawing looks least like it, and most like the wrong guesses.
    telling() {
      const { now: { way, eye }, word } = this.art, all = outlines(way), p = eye?.get(word); if (!p || all.length < 2) return -1;
      let best = 0.45, key = -1; const wrong = this.known(), part = this.art.hue && !this.art.hue.all;
      const far = s => s.p.reduce((n, v, i) => i < 2 ? n : n + Math.abs(v - s.p[i - 2]), 0), total = all.reduce((n, s) => n + far(s), 0);
      all.forEach((s, i) => {
        if (!part && far(s) > total * 0.45) return; // pointing at nearly everything points at nothing
        const rest = DJ.look(all.filter(x => x !== s).map(x => x.p));
        const gain = 1 - rest.get(word) / p + wrong.reduce((n, w) => n + (rest.get(w) || 0) - (eye.get(w) || 0), 0) + 0.35 * i / all.length - (i ? 0 : 0.3);
        if (gain > best) { best = gain; key = way.indexOf(s); }
      });
      return key;
    }
    // More strokes that make the drawing clearer, or null if only a new drawing will do.
    touch() {
      const a = this.art, way = a.now.way, plain = way.every(s => s.k === 'l' && s.c === 0), hue = plain && a.hue, key = this.telling(), more = [];
      if (hue?.all) {
        const spots = this.spots(); // colour in what is closed; go over the lines of what is not
        more.push(...(spots.length ? spots.map(p => ({ k: 'f', c: hue.c, p })) : [...way.map(s => ({ ...s, c: hue.c, w: 44 })), ...way.filter((s, i) => i !== key).map(s => ({ ...s, w: 12 }))]));
      }
      if (key >= 0) {
        const s = way[key]; if (plain) more.push({ ...s, c: hue ? hue.all ? 0 : hue.c : RED, w: 28 });
        let far = 0; for (let i = 0; i < s.p.length; i += 2) if (Math.abs(s.p[i] - 800) > Math.abs(s.p[far] - 800)) far = i;
        const side = s.p[far] < 800 ? -1 : 1, x = s.p[far] + side * 50, y = s.p[far + 1]; // an arrow from the nearer edge
        more.push({ k: 'l', c: RED, w: 20, p: [x + side * 210, y - 40, x, y] }, { k: 'l', c: RED, w: 20, p: [x + side * 75, y - 70, x, y, x + side * 85, y + 45] });
      }
      if (!more.length) return null;
      if (key >= 0) this.say('look', a.wrong && Math.random() < 0.6 ? `not “${a.wrong}”. look here` : undefined); else this.say('paint');
      return more;
    }
    // Middles of the biggest closed shapes on the canvas, where paint can't run out.
    spots() {
      const C = 5, W = DJ.W / C, H = DJ.H / C, map = new Uint8Array(W * H), wide = 20;
      for (const { k, p } of this.seenNow()) if (k === 'b') for (let i = 2; i < p.length; i += 2) {
        const n = Math.ceil(Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]) / 2) || 1;
        for (let j = 0; j <= n; j++) { const x = Math.floor((p[i - 2] + (p[i] - p[i - 2]) * j / n) / C), y = Math.floor((p[i - 1] + (p[i + 1] - p[i - 1]) * j / n) / C); if (x >= 0 && y >= 0 && x < W && y < H) map[y * W + x] = 1; }
      }
      const found = [];
      for (let at = 0; at < map.length; at++) if (!map[at]) {
        const todo = [at]; let size = 0, open = false, spot = null, room = 0; map[at] = 2;
        while (todo.length) {
          const i = todo.pop(), x = i % W, y = (i - x) / W; size++;
          if (!x || !y || x === W - 1 || y === H - 1) { open = true; }
          for (const [j, ok] of [[i - 1, x > 0], [i + 1, x < W - 1], [i - W, y > 0], [i + W, y < H - 1]]) if (ok && !map[j]) { map[j] = 2; todo.push(j); }
          if (!open && size % 7 === 1) { let r = 1; while (r < wide && [i - r, i + r, i - r * W, i + r * W].every(j => map[j] !== 1 && j >= 0 && j < map.length)) r++; if (r > room) { room = r; spot = [x * C + 2, y * C + 2]; } }
        }
        if (!open && size > 250 && room > 3) found.push({ size, spot });
      }
      const xs = [], ys = []; for (const { k, p } of this.seenNow()) if (k === 'b') p.forEach((v, i) => (i % 2 ? ys : xs).push(v));
      const best = found.sort((a, b) => b.size - a.size).slice(0, 4), box = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)) / C / C;
      return best.reduce((n, f) => n + f.size, 0) > box * 0.25 ? best.map(f => f.spot) : []; // a little paint in a corner only misleads
    }
    // What a prank does to a computer artist's pen.
    jolt(o) {
      const k = this.g.prank.k; if (o.k === 'x' || o.k === 'u') return o;
      if (o.k === 'b') this.slip = [Math.random() * 360 - 180, Math.random() * 280 - 140];
      if (this.art && k !== 'colour') this.art.ruined = true;
      if (k === 'marker') return o.k === 'b' ? { ...o, w: 120 } : o;
      if (k === 'colour') return o.k === 'a' ? o : { ...o, c: Math.floor(Math.random() * 14) };
      const move = { flip: (v, y) => (y ? DJ.H : DJ.W) - v, quake: v => v + (Math.random() - .5) * 70, ghost: (v, y) => v + (this.slip?.[y] || 0) }[k]; // it can't see where the last line was
      return move ? { ...o, p: o.p.map((v, i) => move(v, i % 2)) } : o;
    }

    // ---- guessing ----
    // What is on the canvas now: nothing from before the last wipe.
    seenNow() { const all = DJ.compile(this.g.log); return all.slice(all.map(o => o.k).lastIndexOf('x') + 1); }
    // The drawing as plain lines, seen through the eye. Looked at again only when it has changed.
    look() {
      const n = this.g.log.length;
      if (this.seen?.n !== n || this.seen.did !== this.g.did) {
        const pens = this.seenNow().filter(o => o.k === 'b'), ink = pens.filter(o => o.c === 0 && o.w < 24), eye = DJ.look(pens.map(o => o.p));
        if (eye) for (const [word, p] of DJ.recall((ink.length ? ink : pens).map(o => o.p))) eye.set(word, Math.max(p, eye.get(word) || 0));
        this.seen = { n, did: this.g.did, eye };
      }
      return this.seen.eye;
    }
    // Called with everything anyone says, so wrong words are never tried twice.
    hear(text, p) {
      this.heard?.add(DJ.plain(text)); this.heard?.add(DJ.plain(DJ.bare(text))); const a = this.art, t = this.g.now();
      if (!a || p.bot && text !== DJ.words.find(w => w.word === text)?.word) return; // small talk
      if (!p.bot && text.length <= 24) a.wrong = text;
      if (a.rest !== Infinity) a.rest = Math.min(a.rest, Math.max(t + 1500, a.since + 3500));
    }

    // ---- talking ----
    speak(b, line, fill = {}) {
      if (!line || !b.on) return;
      const g = this.g, text = line.replace(/\{(\w+)\}/g, (_, k) => fill[k] ?? (k === 'me' ? b.name : ''));
      if (g.phase === 'draw' && b.id === g.turn) g.say(null, { k: 'say', by: b.id, text }); else g.handle(b.id, { t: 'say', text });
    }
    // Somebody typed something. One computer player answers, after the time it takes to read and type.
    chat(text, p) {
      const g = this.g, drawing = g.phase === 'draw', bots = g.players.filter(b => b.bot && b.on);
      const named = bots.find(b => text.toLowerCase().includes(b.name.toLowerCase()));
      // While drawing, people who have the word talk among themselves, so whoever answers must be heard by the sender.
      const artist = drawing && bots.find(b => b.id === g.turn), knows = q => q.got || q.id === g.turn;
      const hears = bots.filter(b => !drawing || knows(b) === knows(p) || b === artist);
      let kind = DJ.intent(named ? text.replace(new RegExp(named.name, 'i'), '').trim() || 'hi' : text), who = named && hears.includes(named) ? named : null, said = DJ.bare(text).slice(0, 20);
      const a = artist && this.art, guess = a && !knows(p) && this.guessed(said);
      if (guess) {
        const part = a.word.toLowerCase().split(' ').some(w => w.length > 2 && said.toLowerCase().split(' ').includes(w));
        const cat = g.words().find(w => w.word === a.word)?.cat;
        kind = part ? 'part' : guess.cat === cat && !a.warmed ? 'warm' : Math.random() < 0.3 ? 'other' : null;
        if (kind === 'warm') a.warmed = true;
        who = kind && artist;
      }
      if (!kind || DJ.plain(said) === DJ.plain(g.word?.word || '')) return;
      who ??= artist && ['redraw', 'colour', 'bigger', 'hint', 'confused', 'mock', 'praise', 'asked'].includes(kind) ? artist : hears.length ? any(hears) : null;
      if (!who || g.now() - (this.spoke.get(who.id) || -1e9) < 3500) return;
      const lines = DJ.REPLIES[kind], list = (who === artist && lines.artist) || lines.any;
      if (!list) return;
      this.spoke.set(who.id, g.now());
      const wait = 900 + Math.random() * 1400;
      this.at(wait, () => this.speak(who, any(list), { you: p.name, said }));
      if (who === artist && ['redraw', 'colour', 'bigger'].includes(kind)) this.at(wait + 900, () => this.asked(kind));
    }
    // A word from the game that is in what somebody typed.
    guessed(said) { const t = DJ.plain(said); return this.g.words().find(w => DJ.plain(w.word) === t); }
    // Does what it was asked to do with the drawing, once each.
    asked(kind) {
      const a = this.art, g = this.g, left = g.end - g.now();
      if (!a || a.done?.has(kind) || g.rush || left < 8000) return;
      (a.done ??= new Set()).add(kind);
      this.plan = []; a.rest = Infinity;
      const lines = a.now.way.filter(s => s.k === 'l');
      if (kind === 'redraw') return this.begin(true);
      const hue = a.hue?.c ?? RED, spots = kind === 'colour' && a.hue?.all ? this.spots() : [];
      const more = spots.length ? spots.map(p => ({ k: 'f', c: hue, p })) : lines.map(s => kind === 'bigger' ? { ...s, w: s.w + 12 } : { ...s, c: hue, w: s.w + 4 });
      this.settle(this.sketch(a.id, more, Math.min(6000, left - 2000)));
    }

    // Everything a guesser may know: the drawing, the blanks and letters, and what was already said.
    // Returns the words it could be, each with how likely it looks. The answer itself is never used.
    ideas(mind) {
      const g = this.g, eye = this.look(), mask = g.mask;
      const fits = w => g.cfg.hide || w.length === mask.length && [...mask].every((c, i) => c === '_' ? /[\p{L}\p{N}]/u.test(w[i]) : c === w[i]);
      const list = g.words().filter(w => fits(w.word) && mind.has(w.word) && !this.heard.has(DJ.plain(w.word)));
      const blind = list.filter(w => !eye?.has(w.word)).length;
      return list.map(w => ({ word: w.word, p: eye?.has(w.word) ? eye.get(w.word) : 0.12 / blind })).sort((a, b) => b.p - a.p);
    }
    watch(b) {
      const g = this.g, wit = 0.6 + Math.random() * 0.8; // some are quicker than others today
      const chat = kind => {
        const t = any(TALK[kind].filter(t => !this.talked.has(t))); if (t) { this.talked.add(t); g.handle(b.id, { t: 'say', text: t }); }
      };
      // Nobody thinks of every word. Things they have often seen drawn come to mind easily, clever phrases less so.
      const mind = new Set(g.words().filter(w => Math.random() < ((DJ.canDraw(w.word) ? [0, 0.88, 0.8, 0.6] : [0, 0.6, 0.45, 0.3])[w.lv])).map(w => w.word));
      let mask = g.mask;
      const think = () => {
        if (b.got) return;
        const gone = 1 - (g.end - g.now()) / g.span, letter = mask !== g.mask; mask = g.mask;
        this.at((4500 + Math.random() * 6500) / wit, think);
        if (g.log.length < 4) return;
        const list = this.ideas(mind), best = list[0]; if (!best) return;
        const sure = best.p / (list.reduce((s, w) => s + w.p, 0) + 0.08); // it could always be something else
        // Early on it takes a clear drawing to speak up; near the end anything plausible will do.
        if (sure < 0.75 - gone * 0.75 * wit) { if (Math.random() < 0.3) chat(gone < 0.25 ? 'early' : letter ? 'letters' : sure > 0.3 ? 'close' : 'unsure'); return; }
        // Mostly the best idea, sometimes the next one: a player second-guessing.
        const sharp = 1 + gone * wit; let r = Math.random() * list.reduce((s, w) => s + w.p ** sharp, 0), pick = best;
        for (const w of list) { r -= w.p ** sharp; if (r <= 0) { pick = w; break; } }
        g.handle(b.id, { t: 'say', text: pick.word });
        if (b.got && Math.random() < 0.6) this.at(1200 + Math.random() * 3000, () => {
          const can = Object.keys(DJ.PRANKS).filter(k => DJ.PRANKS[k].cost <= b.ink);
          if (can.length) g.handle(b.id, { t: 'prank', k: any(can) });
        });
      };
      this.at(g.span * (0.12 + Math.random() * 0.13) / wit, think);
    }

    // A vague curve near the middle: what a faker with no idea would draw.
    bluff() {
      const x = 550 + Math.random() * 500, y = 400 + Math.random() * 400, r = 60 + Math.random() * 130, a = Math.random() * 6, p = [];
      for (let i = 0; i <= 14; i++) p.push(x + Math.cos(a + i * .25) * r * (1 + i / 20), y + Math.sin(a + i * .25) * r);
      return { k: 'l', c: 0, w: 14, p };
    }
  };
}
if (typeof module !== 'undefined') module.exports = DJ;
