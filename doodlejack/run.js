// Beat the clock: a game for one. You draw word after word, and the computer calls out what it sees.
// It answers the same messages as a room does, so the screens and the pen need not know the difference.
var DJ = globalThis.DJ || (globalThis.DJ = {});
{
  const START = 60000, ME = 'p1', EYE = 'p2', any = a => a[Math.floor(Math.random() * a.length)];
  // Every right answer adds time, a little less each time.
  const bonus = score => Math.max(1, 11 - Math.floor(score / 2));
  const GUESS = [w => `${w}?`, w => `is it ${/^[aeiou]/.test(w) ? 'an' : 'a'} ${w}?`, w => `i see ${/^[aeiou]/.test(w) ? 'an' : 'a'} ${w}`, w => `${w}, surely`];

  DJ.Run = class {
    constructor({ send, now = Date.now, name, av, eyeAv, best = 0, used = new Set() }) {
      Object.assign(this, { send, now, best, used }); this.v = 1; this.did = 0; this.gallery = [];
      this.players = [{ id: ME, name, av, slot: 0, bot: false }, { id: EYE, name: 'Computer', av: eyeAv, slot: 1, bot: true }];
      this.start();
    }
    start() {
      Object.assign(this, { score: 0, skipped: 0, nudged: false, phase: 'ready', end: this.now() + 6000, span: 6000, gallery: [], log: [], word: null, prank: null, quick: null, dirty: true });
      this.did++;
    }
    say(m) { this.send(ME, { t: 'chat', by: EYE, ...m }); }
    change() { this.v++; this.dirty = true; }
    flush() { if (this.dirty) { this.dirty = false; this.send(ME, { t: 'v', s: this.view() }); } }
    view() {
      const over = this.phase === 'over', t = this.now();
      return {
        v: this.v, ph: this.phase, me: ME, host: ME, cfg: DJ.DEFAULTS, left: Math.max(0, this.end - t), span: this.span, round: 1, queue: [], did: this.did, n: this.log.length,
        turn: this.phase === 'draw' ? ME : null, word: this.word?.word, lv: this.word?.lv, react: null, cool: 0,
        players: this.players.map(p => ({ ...p, on: true, score: p.id === ME ? this.score : 0, ink: 0, got: false, delta: 0 })),
        prank: this.prank && { k: this.prank.k, by: EYE, left: Math.max(0, this.prank.end - t) },
        run: { score: this.score, best: this.best },
        ...(over ? { gal: this.gallery.map(({ log, ...g }) => g), awards: this.quick ? [{ name: 'Fastest drawing', who: this.quick.word, what: `${(this.quick.ms / 1000).toFixed(1)} seconds` }] : [] } : {}),
      };
    }
    next() {
      const known = new Set(DJ.eyeWords()), lv = this.score < 4 ? 1 : Math.random() < 0.5 ? 1 : 2;
      const all = DJ.words.filter(w => known.has(w.word)); let list = all.filter(w => w.lv === lv && !this.used.has(w.word));
      if (!list.length) { this.used.clear(); list = all; }
      this.word = any(list); this.used.add(this.word.word); this.onword?.(this.used);
      const t = this.now(), n = this.gallery.length + this.skipped;
      Object.assign(this, { log: [], prank: null, since: t, looked: 0, spoke: 0, said: new Set(), solved: 0, phase: 'draw' });
      // Now and then something goes wrong on purpose, and never the same thing twice in a row.
      this.trouble = n > 2 && Math.random() < 0.4 ? any(Object.keys(DJ.PRANKS).filter(k => k !== this.lastPrank)) : null;
      this.did++; this.change();
      if (!n) this.say({ k: 'say', text: 'draw it, and i’ll shout what i see' });
    }
    tick() {
      const t = this.now();
      if (this.phase === 'ready' && t >= this.end) { this.end = t + START; this.span = START; this.next(); }
      if (this.phase === 'draw') {
        if (this.solved) { if (t >= this.solved) this.next(); }
        else if (t >= this.end) { this.phase = 'over'; this.end = 0; this.prank = null; this.change(); }
        else {
          if (this.prank && t >= this.prank.end) { this.prank = null; this.change(); }
          if (this.trouble && t - this.since > 2200) {
            const k = this.lastPrank = this.trouble; this.trouble = null; this.prank = { k, end: t + DJ.PRANKS[k].ms }; this.say({ k: 'prank', text: DJ.PRANKS[k].did }); this.change();
          }
          if (t - this.looked > 350) this.look(t);
        }
      }
      this.flush();
    }
    look(t) {
      this.looked = t; const n = this.log.length, wait = t - this.since;
      if (!n && wait > 6000 && !this.nudged) { this.nudged = true; this.say({ k: 'say', text: 'go on, any scribble. i’m watching' }); }
      if (!n || wait < 1200) return;
      const all = DJ.compile(this.log), lines = all.slice(all.map(o => o.k).lastIndexOf('x') + 1).filter(o => o.k === 'b' && o.c !== 1).map(o => o.p);
      const far = lines.reduce((s, p) => s + p.reduce((m, v, i) => i < 2 ? m : m + Math.abs(v - p[i - 2]), 0), 0); if (far < 700) return;
      const eye = DJ.look(lines); if (!eye) return;
      const top = [...eye].sort((a, b) => b[1] - a[1]), word = this.word.word, rank = top.findIndex(([w]) => w === word), p = eye.get(word);
      // It has to be fairly sure at first. The longer you try, the more it meets you halfway.
      if (rank === 0 && p > 0.3 || rank < 3 && p > 0.1 && wait > 9000 || rank < 6 && p > 0.03 && wait > 16000) return this.right(t);
      const [guess] = top.find(([w]) => w !== word && !this.said.has(w)) || [];
      if (guess && rank !== 0 && t - this.spoke > 1700 && eye.get(guess) > 0.12) { this.spoke = t; this.said.add(guess); this.say({ k: 'say', text: any(GUESS)(guess) }); }
    }
    right(t) {
      const add = bonus(this.score) * 1000, ms = t - this.since; this.score++;
      if (!this.quick || ms < this.quick.ms) this.quick = { word: this.word.word, ms };
      this.gallery.push({ did: this.did, word: this.word.word, by: this.players[0].name, byId: ME, fake: false, love: 0, lol: 0, log: this.log });
      this.solved = t + 1100; this.end += add + 1100; this.span = Math.max(START, this.end - t); this.prank = null; // the clock stands still while you enjoy it
      this.say({ k: 'ok', text: `got it: ${this.word.word}!` }); this.send(ME, { t: 'hit', word: this.word.word, secs: add / 1000 }); this.change();
    }
    handle(id, m) {
      if (m.t === 'op' && this.phase === 'draw' && m.d === this.did && !this.solved) { const o = DJ.cleanOp(m.o); if (o) this.log.push(o); }
      else if (m.t === 'skip' && this.phase === 'draw' && !this.solved) { this.skipped++; this.end -= 3000; this.say({ k: 'word', text: `Skipped “${this.word.word}”` }); this.next(); }
      else if (m.t === 'gal') { const g = this.gallery.find(g => g.did === m.d); if (g) this.send(ME, { t: 'gal', d: g.did, log: g.log }); }
      else if (m.t === 'start' && this.phase === 'over') { this.best = Math.max(this.best, this.score); this.start(); }
      this.flush();
    }
  };
}
if (typeof module !== 'undefined') module.exports = DJ;
