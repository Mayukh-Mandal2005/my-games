// The rules. No browser code in here, so it runs in a page, in a test, or on a server.
// One player's browser (the host) runs a Game; everyone else only sends what they want to do.
var WY = globalThis.WY || (globalThis.WY = {});
{
  const { SPOTS, GATE, FLOOR, path, walk, at } = WY;
  const SPEED = { guest: 95, aunty: 150, cousin: 165 }, REACH = 120, HOLD = 3500, NUDGE = 14;
  const EVENTS = { dance: 7000, photo: 5000, dark: 5500 };
  const DEFAULTS = { crowd: 45, secs: 120, events: true };
  const LOOKS = 160;
  const NO = ['I’m the groom’s dentist!', 'I’m the bride’s brother!', 'I paid for these flowers!', 'We met at breakfast!', 'You’re my godmother!', 'I’m the priest’s cousin!', 'I introduced the couple!', 'I’m literally on the invitation!', 'I came from Canada for this!', 'I am the caterer!', 'I taught the groom maths!', 'You pinched my cheek an hour ago!'];
  const YES = ['Um… the food smelled nice.', 'Is this not the bus stop?', 'I’m with… him?', 'I can explain the biryani.', 'I know a guy who knows the groom.', 'Okay, okay, I’m leaving!', 'Which wedding is this?', 'I came for the laddoos.'];
  const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const num = (v, lo, hi) => typeof v === 'number' && v >= lo && v <= hi;
  const inside = s => { const a = rnd(0, 7), r = Math.sqrt(Math.random()) * .9; return [s.x + Math.cos(a) * r * s.rx, s.y + Math.sin(a) * r * s.ry]; };

  // Positions go out as short text: 5 letters for each person.
  const B = 88, put = n => { const c = 35 + n; return String.fromCharCode(c >= 92 ? c + 1 : c); }, get = (s, i) => { const c = s.charCodeAt(i); return c > 92 ? c - 36 : c - 35; };
  const pack = cs => cs.map(c => { const x = Math.round(c.x * 4), y = Math.round(c.y * 4); return put(Math.floor(x / B)) + put(x % B) + put(Math.floor(y / B)) + put(y % B) + put((c.left ? 1 : 0) | (c.dance ? 2 : 0) | (c.gone ? 4 : 0) | (c.stun ? 8 : 0) | (c.moving ? 16 : 0)); }).join('');
  const unpack = s => { const out = []; for (let i = 0; i + 4 < s.length; i += 5) { const f = get(s, i + 4); out.push({ x: (get(s, i) * B + get(s, i + 1)) / 4, y: (get(s, i + 2) * B + get(s, i + 3)) / 4, left: !!(f & 1), dance: !!(f & 2), gone: !!(f & 4), stun: !!(f & 8), moving: !!(f & 16) }); } return out; };

  class Game {
    constructor({ send, cast, max = 10, now = Date.now, rate = 100 }) {
      Object.assign(this, { send, cast, max, now, rate, players: [], cfg: { ...DEFAULTS }, phase: 'lobby', nextId: 1, v: 0, dirty: true, host: null, round: 0, rounds: 0, order: [], chars: [], looks: [], sp: {}, vip: [], hunters: [], patience: 0, ev: null, end: 0, awards: [], why: '', mess: {}, last: now(), sentAt: 0, pings: [] });
    }
    get(id) { return this.players.find(p => p.id === id); }
    change() { this.dirty = true; }
    // ---- people coming and going ----
    add({ name, av, tok = null, bot = false }) {
      if (this.players.length >= this.max) return null;
      let clean = String(name ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 14) || 'Guest';
      if (this.players.some(p => p.name === clean)) { let n = 2; while (this.players.some(p => p.name === `${clean.slice(0, 11)} ${n}`)) n++; clean = `${clean.slice(0, 11)} ${n}`; }
      const p = { id: 'p' + this.nextId++, name: clean, av: num(av, 0, LOOKS - 1) ? Math.floor(av) : 0, tok, bot, on: true, score: 0, delta: 0, role: 'cousin', st: '', tasks: [], cid: -1, tally: { pranks: 0, caught: 0, wrong: 0, dance: 0, away: 0 } };
      this.players.push(p); this.host ??= p.id;
      if (this.phase === 'play') this.cousin(p);
      this.change(); return p;
    }
    leave(id) {
      const p = this.get(id); if (!p || !p.on) return; p.on = false; p.offAt = this.now();
      if (this.phase === 'lobby') this.players = this.players.filter(q => q !== p);
      const c = this.chars[p.cid]; if (c) { if (p.role === 'crasher') this.toNpc(c); else { c.q = []; c.d = -1; } }
      this.change();
    }
    back(id) {
      const p = this.get(id); if (!p) return; p.on = true;
      const c = this.chars[p.cid]; if (c && p.role === 'crasher' && !p.st) Object.assign(c, { npc: false, q: [], d: -1 });
      this.change();
    }
    adopt(view, myId, tok) { // carry on after the last host left
      this.players = view.players.map(p => ({ ...p, tok: null, on: !!p.bot || p.id === myId, offAt: this.now(), delta: 0, role: 'cousin', st: '', tasks: [], cid: -1, tally: { pranks: 0, caught: 0, wrong: 0, dance: 0, away: 0 } }));
      this.get(myId).tok = tok; this.host = myId; this.nextId = 1 + Math.max(0, ...view.players.map(p => +p.id.slice(1) || 0));
      this.cfg = { ...DEFAULTS, ...view.cfg }; this.v = view.v + 1; this.order = view.order || []; this.rounds = view.rounds;
      if (view.ph === 'lobby' || view.ph === 'over') this.phase = 'lobby';
      else { this.round = view.ph === 'reveal' ? view.round : view.round - 1; this.phase = 'pause'; this.time(6000); }
      this.change();
    }

    // ---- the flow of a game ----
    time(ms) { this.end = this.now() + ms; }
    start() {
      this.players = this.players.filter(p => p.on); if (this.players.length < 2) return;
      for (const p of this.players) Object.assign(p, { score: 0, delta: 0, tally: { pranks: 0, caught: 0, wrong: 0, dance: 0, away: 0 } });
      const people = shuffle(this.players.filter(p => !p.bot)), bots = shuffle(this.players.filter(p => p.bot)), per = this.players.length >= 8 ? 2 : 1;
      let order = people.length > 1 ? people.map(p => p.id) : [bots[0], people[0], bots[1] || bots[0]].filter(Boolean).map(p => p.id);
      if (order.length === 2 && people.length === 2) order = order.concat(order);
      if (order.length % per && this.players.length > order.length) order.push((bots[0] || pick(this.players.filter(p => !order.includes(p.id)))).id);
      this.order = []; while (order.length && this.order.length < 7) this.order.push(order.splice(0, per));
      this.rounds = this.order.length; this.round = 0; this.next();
    }
    next() {
      this.players = this.players.filter(p => p.on || this.now() - p.offAt < 60000);
      if (this.round >= this.rounds || this.players.filter(p => p.on).length < 2) return this.finish();
      this.round++; const now = this.now(), live = this.players.filter(p => p.on);
      let hs = (this.order[this.round - 1] || []).filter(id => this.get(id)?.on); if (!hs.length) hs = [pick(live).id];
      if (hs.length >= live.length) hs = hs.slice(0, 1);
      this.hunters = hs; this.sp = {}; this.vip = []; this.pings = []; this.mess = {}; this.patience = 5; this.why = ''; this.ev = null; this.bag = [];
      const crashers = live.filter(p => !hs.includes(p.id));
      // A small set of outfits, so everybody has a few lookalikes.
      const outfits = shuffle([...Array(LOOKS).keys()]).slice(0, 14), n = Math.max(this.cfg.crowd, crashers.length + 10);
      this.chars = []; this.looks = [];
      for (let i = 0; i < n; i++) {
        const spot = Math.random() < .55 ? inside(pick(SPOTS)) : Math.random() < .4 ? inside(FLOOR) : [rnd(120, 1680), rnd(400, 1100)], [x, y] = path(900, 480, ...spot).pop();
        this.chars.push(this.body(x, y, true)); this.looks.push(outfits[i % outfits.length]);
      }
      shuffle(this.looks); const seats = shuffle([...Array(n).keys()]);
      crashers.forEach((p, i) => { Object.assign(p, { role: 'crasher', st: '', delta: 0, did: 0, cid: seats[i] }); this.chars[p.cid].npc = false; p.tasks = shuffle([...SPOTS.keys()]).slice(0, 4).map(s => ({ s, done: false })); p.at = -1; p.dancing = 0; });
      hs.forEach((id, i) => { const p = this.get(id); Object.assign(p, { role: 'aunty', st: '', delta: 0, did: 0, tasks: [] }); this.special(p, 900 + (i - (hs.length - 1) / 2) * 90, 470, 'aunty'); });
      for (const p of this.players) if (!p.on) Object.assign(p, { role: 'cousin', cid: -1, tasks: [], delta: 0, did: 0, st: '' });
      this.crew = crashers.length; this.phase = 'ready'; this.time(7500); this.nextEv = now + 7500 + rnd(14000, 19000); this.change();
    }
    body(x, y, npc) { return { x, y, q: [], d: -1, npc, left: Math.random() < .5, moving: false, dance: false, gone: false, stun: false, wait: this.now() + rnd(0, 7000), hush: 0 }; }
    special(p, x, y, k) { const c = this.body(x, y, false); p.cid = this.chars.push(c) - 1; this.looks.push(p.av); this.sp[p.cid] = { p: p.id, k }; return c; }
    cousin(p, x = GATE.x, y = GATE.y - 30) { p.role = 'cousin'; p.tasks = []; this.special(p, x, y, 'cousin'); }
    toNpc(c) { c.npc = true; c.d = -1; c.wait = this.now() + rnd(500, 4000); }
    // Every real person is caught or gone, so only computer players are left in this round.
    idle() { return !this.players.some(p => !p.bot && p.on && (this.hunters.includes(p.id) || (p.role === 'crasher' && !p.st))); }
    active() { return this.players.filter(p => p.role === 'crasher' && !p.st && p.on); }
    stop(why) {
      if (this.phase !== 'play') return; this.why = why; this.ev = null;
      const pay = (p, n) => { p.delta += n; p.score += n; };
      for (const p of this.active()) { if (why === 'patience' || why === 'nohunter') pay(p, 100); p.st = 'left'; }
      this.phase = 'reveal'; this.time(10000); for (const c of this.chars) { c.q = []; c.d = -1; c.moving = c.dance = false; } this.change();
    }
    finish() {
      if (!this.players.some(p => p.score)) { this.phase = 'lobby'; return this.change(); }
      const best = (k, name, say) => { const t = [...this.players].sort((a, b) => b.tally[k] - a.tally[k])[0]; return t && t.tally[k] > 0 ? { name, who: t.name, what: say(t.tally[k]) } : null; };
      const s = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
      this.awards = [best('pranks', 'Menace to the family', n => s(n, 'prank')), best('caught', 'Sharpest eyes', n => `${n} caught`), best('dance', 'Life of the party', n => `${s(Math.round(n / 1000), 'second')} of dancing`), best('wrong', 'Most apologies owed', n => `${s(n, 'innocent guest')} accused`)].filter(Boolean);
      this.phase = 'over'; this.change();
    }

    // ---- what players ask for ----
    handle(id, m) {
      const p = this.get(id); if (!p || !m || typeof m !== 'object') return;
      const boss = id === this.host, c = this.chars[p.cid], now = this.now();
      switch (m.t) {
        case 'ping?': if (m.v !== this.v) this.send(id, { t: 'v', s: this.view(id) }); else this.send(id, { t: 'ok' }); return;
        case 'cfg': if (boss && this.phase === 'lobby' && m.c) { const g = m.c; this.cfg = { crowd: [30, 45, 60].includes(g.crowd) ? g.crowd : 45, secs: [90, 120, 180].includes(g.secs) ? g.secs : 120, events: g.events !== false }; this.change(); } return;
        case 'start': if (boss && ['lobby', 'over'].includes(this.phase)) this.start(); return;
        case 'lobby': if (boss && this.phase === 'over') { this.phase = 'lobby'; this.players = this.players.filter(q => q.on); this.change(); } return;
        case 'bot': if (boss && this.phase === 'lobby') WY.addBot(this); return;
        case 'kick': if (boss && m.who !== id && this.get(m.who)) { const q = this.get(m.who); this.leave(q.id); this.players = this.players.filter(x => x !== q); this.onkick?.(q); this.change(); } return;
      }
      if (m.t === 'skip' && boss && this.phase === 'play' && this.idle()) return this.stop('time');
      if (this.phase !== 'play' || !c || c.gone || c.npc) return;
      if (m.t === 'mv') { // where they turned (p), then either corner points (q) or a direction (d)
        if (c.stun || !Array.isArray(m.p) || !num(m.p[0], 0, WY.W) || !num(m.p[1], 0, WY.H)) return;
        const pts = Array.isArray(m.q) ? m.q.slice(0, 40).filter(q => Array.isArray(q) && num(q[0], 0, WY.W) && num(q[1], 0, WY.H)) : [];
        const tail = c.q.length ? c.q[c.q.length - 1] : [c.x, c.y], gap = Math.hypot(m.p[0] - tail[0], m.p[1] - tail[1]);
        if (c.d < 0) c.q = []; // still on an older walk: go straight to where they turned
        if (c.q.length > 60 || gap > 700) c.q = [];
        if (Math.hypot(m.p[0] - c.x, m.p[1] - c.y) > NUDGE || c.q.length) { if (WY.sees(...(c.q[c.q.length - 1] || [c.x, c.y]), ...m.p)) c.q.push([m.p[0], m.p[1]]); else c.q.push(...path(...(c.q[c.q.length - 1] || [c.x, c.y]), ...m.p)); }
        let [lx, ly] = c.q[c.q.length - 1] || [c.x, c.y];
        for (const q of pts) { if (!WY.sees(lx, ly, ...q)) { c.q.push(...path(lx, ly, ...q)); break; } c.q.push([q[0], q[1]]); [lx, ly] = q; }
        c.d = num(m.d, 0, 15) ? Math.floor(m.d) : -1; c.dance = false; return;
      }
      if (m.t === 'dance' && !c.stun) { c.dance = !!m.on; if (c.dance) { c.q = []; c.d = -1; } return; }
      if (m.t === 'acc' && p.role === 'aunty') return this.accuse(p, c, m.c);
      if (m.t === 'point' && p.role === 'cousin' && now > (p.cool || 0)) {
        const g = this.chars[m.c]; if (!g || g.gone || this.sp[m.c]) return;
        p.cool = now + 5000; this.pings.push({ by: p.id, c: m.c, at: now }); this.cast({ t: 'fx', k: 'point', c: m.c, by: p.id });
      }
    }
    accuse(p, c, cid) {
      const g = this.chars[cid], now = this.now(); if (!g || g.gone || c.stun || this.sp[cid] || this.vip.includes(cid) || this.ev?.k === 'dark' || Math.hypot(g.x - c.x, g.y - c.y) > REACH + 45) return;
      const q = this.players.find(x => x.role === 'crasher' && !x.st && x.cid === cid);
      c.q = []; c.d = -1; c.left = g.x < c.x;
      if (q && q.on) {
        const n = Math.max(100, Math.min(400, Math.round(600 / this.crew / 10) * 10)); p.score += n; p.delta += n; p.tally.caught++;
        for (const by of new Set(this.pings.filter(x => x.c === cid && now - x.at < 12000).map(x => x.by))) { const f = this.get(by); if (f) { f.score += 50; f.delta += 50; } }
        q.st = 'caught'; q.was = cid; g.gone = true; this.cast({ t: 'fx', k: 'caught', c: cid, who: q.id, by: p.id, x: Math.round(g.x), y: Math.round(g.y), look: this.looks[cid], say: pick(YES) });
        this.cousin(q, g.x, g.y);
      } else {
        this.patience--; p.tally.wrong++; this.vip.push(cid); c.stun = true; c.free = now + 2400; c.dance = false; g.q = []; g.wait = now + 3000; g.dance = false; g.hush = now + 2600; g.left = c.x < g.x;
        this.cast({ t: 'fx', k: 'wrong', c: cid, by: p.id, say: pick(NO) });
      }
      this.change();
    }

    // ---- time passing ----
    tick() {
      const now = this.now(), dt = Math.min(250, now - this.last); this.last = now;
      if (!this.players.find(p => p.id === this.host)?.on) { const h = this.players.find(p => p.on && !p.bot); if (h && h.id !== this.host) { this.host = h.id; this.change(); } }
      if (['ready', 'play', 'reveal'].includes(this.phase)) {
        if (this.phase !== 'reveal') this.move(now, dt);
        if (now - this.sentAt >= this.rate - 5) { this.sentAt = now; this.cast({ t: 's', n: Math.round(now % 1e9), d: pack(this.chars) }); }
      }
      if (this.phase === 'play') {
        if (!this.active().length) this.stop('all'); else if (this.patience <= 0) this.stop('patience');
        else if (!this.hunters.some(id => this.get(id)?.on)) this.stop('nohunter'); else if (now >= this.end) this.stop('time');
      } else if (now >= this.end) {
        if (this.phase === 'ready') { this.phase = 'play'; for (const c of this.chars) if (!c.npc) { c.d = -1; c.dance = c.gone = false; } this.time(this.cfg.secs * 1000); this.change(); }
        else if (this.phase === 'reveal' || this.phase === 'pause') this.next();
      }
      this.flush();
    }
    move(now, dt) {
      const ev = this.ev;
      if (ev && now > ev.end) { this.ev = null; this.nextEv = now + rnd(13000, 20000); this.change(); }
      if (!this.ev && this.cfg.events && this.phase === 'play' && now > this.nextEv && this.end - now > 9000) {
        if (!this.bag.length) this.bag = this.round === 1 && !this.used ? ['dark', 'photo', 'dance'] : shuffle(['dance', 'dance', 'photo', 'dark']); this.used = true;
        const k = this.bag.pop(); this.ev = { k, end: now + EVENTS[k], at: now };
        for (const c of this.chars) if (c.npc) { c.react = Math.random() < .06 ? Infinity : now + rnd(350, 1700); c.over = this.ev.end + rnd(-300, 1500); }
        this.change();
      }
      this.chars.forEach((c, i) => {
        if (c.npc || (this.phase === 'ready' && !this.sp[i])) return this.mind(c, now, dt); // before the start, everyone strolls alike
        if (c.stun && now > c.free) c.stun = false;
        const s = this.sp[i], v = SPEED[s ? s.k : 'guest'];
        if (!c.stun && this.phase === 'play') walk(c, v * dt / 1000);
        else c.moving = false;
      });
      if (this.phase !== 'play') return;
      for (const p of this.active()) {
        const c = this.chars[p.cid]; if (c.dance) p.tally.dance += dt;
        const t = c.moving ? -1 : p.tasks.findIndex(t => !t.done && at(c, SPOTS[t.s]));
        if (t !== p.at) { p.at = t; p.since = now; this.send(p.id, { t: 'do', s: t < 0 ? -1 : p.tasks[t].s, ms: HOLD }); }
        if (t >= 0 && now - p.since >= HOLD) {
          const s = p.tasks[t].s; p.tasks[t].done = true; p.at = -1; p.score += 100; p.delta += 100; p.tally.pranks++; p.did++; this.mess[s] = now + 14000;
          this.cast({ t: 'fx', k: 'prank', s }); this.send(p.id, { t: 'fx', k: 'mine' }); this.change();
        }
        if (p.tasks.every(t => t.done) && at(c, GATE)) { p.st = 'away'; p.score += 200; p.delta += 200; p.tally.away++; c.gone = true; this.cast({ t: 'fx', k: 'away' }); this.send(p.id, { t: 'fx', k: 'out' }); this.cousin(p); this.change(); }
      }
    }
    // What the computer-run guests do. Players hide among these, so they stop at the same places,
    // hesitate, change their minds, and now and then ignore the DJ.
    mind(c, now, dt) {
      if (c.gone) { if (now > c.wait) { c.gone = false; c.wait = now + rnd(300, 2000); } return; }
      const ev = this.ev, k = ev && now > c.react && now < c.over ? ev.k : null;
      c.moving = false; if (now < c.hush) return;
      if (k === 'dance') { c.dance = true; c.jig = c.over; return; }
      if (k === 'photo') { c.dance = false; return; }
      if (c.dance && now > (c.jig || 0)) c.dance = false; if (c.dance) return;
      if (now < (c.pause || 0)) return;
      if (c.q.length || c.d >= 0) {
        if (c.d >= 0 && now > c.turn) { if (--c.turns > 0) { c.d = (c.d + pick([-3, -2, -1, 1, 2, 3]) + 16) % 16; c.turn = now + rnd(300, 1100); } else { c.d = -1; c.wait = now + rnd(800, 5000); } }
        if (Math.random() < dt / 1000 * .06) c.pause = now + rnd(250, 1400);
        if (Math.random() < dt / 1000 * .02) { c.q = []; c.wait = now + rnd(200, 900); }
        walk(c, SPEED.guest * dt / 1000); if (!c.q.length && c.d < 0) this.arrive(c, now); return;
      }
      if (now < c.wait) return;
      const r = Math.random(); let to; c.plan = '';
      if (r < .6) to = inside(pick(SPOTS)); else if (r < .72) { to = inside(FLOOR); c.plan = 'jig'; } else if (r < .78) { to = inside(GATE); c.plan = 'gate'; }
      else if (r < .9) { c.d = Math.floor(Math.random() * 16); c.turns = 1 + Math.floor(Math.random() * 4); c.turn = now + rnd(300, 1200); return; }
      else to = [c.x + rnd(-260, 260), c.y + rnd(-200, 200)];
      c.q = path(c.x, c.y, ...to);
    }
    arrive(c, now) {
      c.wait = now + (Math.random() < .25 ? rnd(400, 2500) : rnd(3000, 9500));
      if (c.plan === 'jig' && Math.random() < .7) { c.dance = true; c.jig = now + rnd(2500, 8000); c.wait = c.jig + rnd(200, 2000); }
      if (c.plan === 'gate' && Math.random() < .5) { c.gone = true; c.wait = now + rnd(3000, 9000); }
      c.plan = '';
    }

    // ---- what each player may see ----
    view(id) {
      const me = this.get(id), now = this.now(), ph = this.phase, show = ph === 'reveal' || ph === 'over', on = ph !== 'lobby' && ph !== 'over' && ph !== 'pause';
      const v = {
        v: this.v, me: id, ph, left: Math.max(0, this.end - now), round: this.round, rounds: this.rounds, order: this.order, cfg: this.cfg, host: this.host,
        players: this.players.map(p => ({ id: p.id, name: p.name, av: p.av, bot: p.bot, on: p.on, score: ph === 'play' ? p.score - (p.role === 'crasher' ? p.delta : 0) : p.score, delta: show ? p.delta : 0, role: on ? p.role : '', st: on ? p.st : '', crew: on && (p.role === 'crasher' || !!p.st), pranks: show ? p.did || 0 : 0 })),
        awards: ph === 'over' ? this.awards : [], why: this.why,
      };
      if (on) Object.assign(v, {
        looks: this.looks, sp: this.sp, vip: this.vip, patience: this.patience, hunters: this.hunters, idle: ph === 'play' && this.idle(), ev: this.ev && { k: this.ev.k, left: this.ev.end - now },
        role: me?.role, cid: me?.cid ?? -1, tasks: me?.role === 'crasher' ? me.tasks : [], mates: this.crew, st: me?.st || '',
        who: show ? this.players.filter(p => p.role === 'crasher' && p.cid >= 0).map(p => ({ p: p.id, c: p.cid })) : [],
      });
      return v;
    }
    flush() { if (!this.dirty) return; this.dirty = false; this.v++; for (const p of this.players) if (p.on && !p.bot) this.send(p.id, { t: 'v', s: this.view(p.id) }); }
  }
  Object.assign(WY, { Game, DEFAULTS, SPEED, REACH, HOLD, LOOKS, pack, unpack, rnd, pick, inside });
}
if (typeof module !== 'undefined') module.exports = WY;
