// The rules: who plays, who cracks, who comes back. No screen, no network, no clock of its
// own. Whoever hosts the room feeds it players and messages, and it says what to send back.
var EGG = globalThis.EGG || (globalThis.EGG = {});
{
  const GRACE = 3000;       // extra wait for results from slow connections
  const AWAY = 12000;       // how long somebody may be gone before the match goes on without them
  const NONE = 3e6;         // the result of somebody who sent nothing
  const T = { first: 5600, again: 3800, result: 7500, last: 4500, hatch: 4200, pause: 6000 };

  EGG.Game = class {
    // send(playerId, message) delivers to one player.
    constructor({ send, now = Date.now, rnd = Math.random, max = 12 }) {
      Object.assign(this, { send, now, rnd, max });
      this.players = []; this.host = null; this.cfg = { lives: 0 }; this.firstOut = null; this.lines = 0; this.nextId = 1; this.v = 1; this.dirty = false; this.sentAt = 0;
      this.phase = 'lobby'; this.end = this.span = this.round = this.quiet = 0; this.k = null; this.seed = 0;
      this.scores = {}; this.splats = {}; this.thrown = {}; this.res = null; this.hist = []; this.bag = []; this.seen = new Set(); this.ready = new Set(); this.hatched = null; this.usedHatch = false; this.winner = null; this.full = 1;
    }

    // ---- people ----
    get(id) { return this.players.find(p => p.id === id); }
    active() { return this.players.filter(p => p.on); }
    // Somebody who refreshed the page is back in a moment, so they still count for a little while.
    around() { return this.players.filter(p => p.on || this.now() - p.offAt < AWAY); }
    alive() { return this.players.filter(p => p.alive); }
    running() { return !['lobby', 'over'].includes(this.phase); }
    add({ name, av, bot = false, tok = null, matches = 0 }) {
      if (this.players.length >= this.max) this.players = this.players.filter(p => p.on);
      if (this.players.length >= this.max) return null;
      const taken = new Set(this.players.map(p => p.slot)); let slot = 0; while (taken.has(slot)) slot++;
      const p = {
        id: 'p' + this.nextId++, name: this.cleanName(name), av: this.cleanLook(av), slot, bot, tok, matches: Math.max(0, matches | 0),
        on: true, offAt: 0, wins: 0, lives: 0, pan: 0, alive: !this.running(), skill: .15 + this.rnd() * .7,
      };
      this.players.push(p); if (!this.host && !bot) this.host = p.id; this.change(); return p; // joining mid-game means starting in the pan
    }
    cleanLook(av) { return (Array.isArray(av) ? av : []).slice(0, 5).map(n => (n | 0) & 15); }
    cleanName(name) {
      const base = String(name || '').replace(/[\p{C}]/gu, '').trim().slice(0, 12) || 'Egg'; let n = base, i = 2;
      while (this.players.some(p => p.name === n)) n = `${base} ${i++}`; return n;
    }
    leave(id) {
      const p = this.get(id); if (!p || !p.on) return; p.on = false; p.offAt = this.now();
      if (!this.running()) this.players = this.players.filter(q => q !== p);
      this.settle(); this.change();
    }
    back(id) { const p = this.get(id); if (p) { p.on = true; this.change(); } return p; }

    // One line of talk over a player's head, until the next round.
    say(p, text) { p.say = { text, n: ++this.lines }; this.change(); }

    // ---- telling people things ----
    change() { this.v++; this.dirty = true; }
    flush() {
      if (!this.dirty || (this.phase === 'play' && this.now() - this.sentAt < 350)) return; // many results arrive at once: send them together
      this.dirty = false; this.sentAt = this.now();
      for (const p of this.players) if (p.on && !p.bot) this.send(p.id, { t: 'v', s: this.view(p.id) });
    }
    view(id) {
      return {
        v: this.v, ph: this.phase, me: id, host: this.host, cfg: this.cfg, left: Math.max(0, this.end - this.now()), span: this.span, round: this.round, full: this.full, k: this.k, seed: this.seed, grace: GRACE,
        players: this.players.map(p => ({ id: p.id, name: p.name, av: p.av, slot: p.slot, bot: p.bot, on: p.on, wins: p.wins, lives: p.lives, pan: p.pan, alive: p.alive, full: p.full, boss: p.boss, say: p.say, king: p.king, stink: p.stink, matches: p.matches, done: p.id in this.scores, ready: this.ready.has(p.id) })),
        splats: this.splats, thrown: this.thrown, res: this.phase === 'result' ? this.res : null, hatched: this.hatched, usedHatch: this.usedHatch, winner: this.winner, hist: this.hist,
      };
    }
    // Another player takes over a room whose host vanished. The match carries on.
    adopt(view, myId, tok) {
      this.players = view.players.map(p => ({ ...p, tok: null, on: p.bot || p.id === myId, offAt: this.now(), skill: .15 + this.rnd() * .7 }));
      this.get(myId).tok = tok; this.nextId = 1 + Math.max(0, ...view.players.map(p => +p.id.slice(1)));
      this.cfg = view.cfg; this.host = myId; this.round = view.round; this.usedHatch = view.usedHatch; this.full = view.full; this.hist = view.hist || []; this.big = view.players.length; this.v = view.v + 1;
      if (['lobby', 'over'].includes(view.ph)) this.lobby(); else { this.phase = 'pause'; this.time(T.pause); }
      this.change();
    }

    // ---- the flow of a match ----
    // The only person playing is out, so nothing is left but computers playing each other.
    soloOut() { const humans = this.players.filter(p => !p.bot); return humans.length === 1 && !humans[0].alive; }
    time(ms) { this.ready.clear(); this.span = ms; this.end = this.now() + ms; }
    lobby() { this.phase = 'lobby'; this.end = 0; this.players = this.players.filter(p => p.on || p.offAt === this.now()); for (const p of this.players) p.alive = true; this.scores = {}; this.change(); }
    start() {
      this.players = this.players.filter(p => p.on); const n = this.players.length; if (n < 2) return;
      const lives = this.cfg.lives || (n === 2 ? 3 : n < 6 ? 2 : 1);
      for (const p of this.players) Object.assign(p, { lives: p.own || lives, full: p.own || lives, pan: 0, alive: true });
      Object.assign(this, { full: lives, round: 0, quiet: 0, hist: [], splats: {}, thrown: {}, usedHatch: n < 4 || !!this.cfg.level, firstOut: null, winner: null, hatched: null, big: n }); this.next();
    }
    next() {
      if (this.around().length < 2) return this.lobby(); if (this.alive().length < 2) return this.finish();
      const open = EGG.unlocked(Math.max(0, ...this.players.map(p => p.matches || 0))); // whoever has opened a mini-game brings it along for everybody
      if (!this.bag.length) { this.bag = [...open]; for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; } }
      if (!this.round) for (const k of ['fox', 'drop', 'mash']) if (!this.seen.has(k) && this.bag.includes(k)) this.bag.push(...this.bag.splice(this.bag.indexOf(k), 1)); // a new room starts with the games that need no explaining
      if (!this.round && this.seen.has('mash')) { const novel = open.filter(k => !this.seen.has(k) && (EGG.GAMES[k].after || this.seen.size > 9)); this.bag = [...this.bag.filter(k => !novel.includes(k)), ...novel]; } // just opened: play it now
      this.k = this.bag.pop(); this.round++; this.seed = Math.floor(this.rnd() * 1e9); this.scores = {}; this.hatched = null; this.res = null; for (const p of this.players) p.say = null;
      this.phase = 'intro'; this.time(this.seen.has(this.k) ? T.again : T.first); this.seen.add(this.k); this.change();
    }
    play() { this.phase = 'play'; this.time(EGG.GAMES[this.k].secs * 1000 + GRACE); this.change(); }
    score(p, m) {
      if (this.phase !== 'play' || m.r !== this.round || p.id in this.scores || !Number.isFinite(m.v)) return;
      this.scores[p.id] = Math.max(-1e6, Math.min(NONE, m.v)); this.change(); this.settle();
    }
    judge() {
      const up = this.alive(), s = p => this.scores[p.id] ?? NONE, worst = Math.max(...up.map(s)), best = Math.min(...up.map(s));
      let hit = up.filter(p => s(p) === worst);
      if (hit.length === up.length) { hit = ++this.quiet > 2 ? [up[Math.floor(this.rnd() * up.length)]] : []; } else this.quiet = 0; // a dead heat cracks nobody
      for (const p of this.active()) if (!p.alive && p.id in this.scores) p.pan += up.filter(q => s(q) > s(p)).length; // fried eggs score by beating survivors
      for (const p of hit) { p.lives--; if (p.lives < 1) { p.alive = false; p.pan = 0; } }
      const out = hit.filter(p => !p.alive).map(p => p.id), res = {}; for (const p of this.players) if (p.alive || hit.includes(p) || p.id in this.scores) res[p.id] = s(p);
      if (out.length) this.firstOut ??= out[0];
      const win = hit.length ? up.find(p => s(p) === best).id : null;
      this.res = { v: res, hit: hit.map(p => p.id), out, win }; this.hist.push({ k: this.k, win: this.get(win)?.name || '', out: out.map(id => this.get(id).name) });
      this.splats = {}; this.thrown = {}; this.phase = 'result'; this.time(this.soloOut() || this.alive().length < 2 ? T.last : T.result); this.change();
    }
    after() {
      if (this.soloOut() && this.alive().length > 1) { this.phase = 'over'; this.end = 0; return this.change(); } // over, with no winner
      const n = this.alive().length, pan = this.active().filter(p => !p.alive);
      if (!this.usedHatch && n > 1 && n <= (this.big > 5 ? 3 : 2) && pan.length > 1) { // once a match, the best fried egg comes back
        const p = pan.reduce((a, b) => b.pan > a.pan ? b : a); this.usedHatch = true; p.alive = true; p.lives = 1; this.hatched = p.id; delete this.splats[p.id];
        this.phase = 'hatch'; this.time(T.hatch); return this.change();
      }
      this.next();
    }
    // The crown and the smell are worn until the next match is over.
    finish() { const w = this.alive()[0]; if (w) { w.wins++; this.winner = w.id; } for (const p of this.players) { if (p.on && !p.bot) p.matches++; p.say = null; p.king = p === w; p.stink = p !== w && p.id === this.firstOut; } this.phase = 'over'; this.end = 0; this.change(); }

    settle() { // moves on when nobody is left to wait for
      if (this.running() && this.around().length < 2) return this.lobby();
      // Everybody has pressed the button: no reason to wait for the clock.
      if (['intro', 'result', 'hatch'].includes(this.phase) && this.ready.size && this.active().every(p => p.bot || this.ready.has(p.id))) this.end = this.now();
      if (this.phase !== 'play') return; const wait = this.active().filter(p => !(p.id in this.scores));
      if (!wait.length) this.judge(); else if (!wait.some(p => p.alive)) this.end = Math.min(this.end, this.now() + 2500);
    }
    tick() {
      const t = this.now();
      if (this.running() && !['play', 'pause'].includes(this.phase)) for (const p of this.alive()) if (!p.on && t - p.offAt > AWAY && this.alive().length > 1) { p.alive = false; p.pan = 0; this.change(); }
      if (this.end && t >= this.end) ({ intro: () => this.play(), play: () => this.judge(), result: () => this.after(), hatch: () => this.next(), pause: () => this.next() })[this.phase]?.();
      if (this.running() && this.around().length < 2) this.lobby();
      this.flush();
    }

    // ---- messages from players ----
    handle(id, m) {
      const p = this.get(id); if (!p || !m) return; const boss = id === this.host;
      switch (m.t) {
        case 'score': this.score(p, m); break;
        case 'yolk': { // fried eggs throw one yolk a round, and nobody gets more than two
          const q = this.get(m.who); if (this.phase !== 'result' || p.alive || !q?.alive || this.thrown[id]) break;
          const list = this.splats[q.id] ||= []; if (list.length > 1) break; list.push(p.name); this.thrown[id] = q.id; this.change(); break;
        }
        case 'ping': if (m.v !== this.v && !this.dirty) this.send(id, { t: 'v', s: this.view(id) }); this.send(id, { t: 'pong' }); break;
        case 'look': if (Array.isArray(m.av)) { p.av = this.cleanLook(m.av); this.change(); } break; // new clothes
        case 'cfg': if (boss && !this.running() && [0, 1, 2, 3].includes(m.lives)) { this.cfg = { lives: m.lives }; this.change(); } break;
        case 'start': if (boss && !this.running()) this.start(); break;
        case 'ready': if (m.at !== this.phase + this.round || this.ready.has(id)) break; this.ready.add(id); this.change(); this.settle(); break; // a late press from the screen before does not count
        case 'fresh': if (boss && this.active().filter(q => !q.bot).length === 1) this.start(); break;
        case 'lobby': if (boss && this.phase === 'over') this.lobby(); break;
        case 'bot': if (boss && this.phase === 'lobby') EGG.addBot(this); break;
        case 'kick': { const q = this.get(m.who); if (boss && q && q.id !== id) { this.onkick?.(q); this.leave(q.id); this.players = this.players.filter(r => r !== q); this.settle(); this.change(); } break; }
      }
      this.flush();
    }
  };
}
if (typeof module !== 'undefined') module.exports = EGG;
