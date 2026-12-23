// Computer players. They use the same messages as people do; the host runs them.
var DJ = globalThis.DJ || (globalThis.DJ = {});
{
  const NAMES = ['Biscuit', 'Pickle', 'Noodle', 'Waffle', 'Turnip', 'Crumpet', 'Mango', 'Sprocket'];
  const CHAT = ['hmm', 'is it alive?', 'what IS that', 'ooh', 'i know this one', 'wait', 'more detail!', 'art!'];
  const any = a => a[Math.floor(Math.random() * a.length)];

  DJ.addBot = game => {
    const name = any(NAMES.filter(n => !game.players.some(p => p.name.startsWith(n)))) || 'Bot';
    return game.add({ name, av: [0, 0, 0, 0].map(() => Math.floor(Math.random() * 10)), bot: true });
  };

  // Splits a long pen stroke into the small pieces a real hand would send.
  const thick = (s, steps = 18) => {
    const out = [s.p[0], s.p[1]];
    for (let i = 2; i < s.p.length; i += 2) {
      const [x0, y0, x1, y1] = [s.p[i - 2], s.p[i - 1], s.p[i], s.p[i + 1]];
      const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / (steps * 2.2)));
      for (let j = 1; j <= n; j++) out.push(x0 + (x1 - x0) * j / n + (Math.random() - .5) * 5, y0 + (y1 - y0) * j / n + (Math.random() - .5) * 5);
    }
    return out;
  };

  DJ.Bots = class {
    constructor(game) { this.g = game; this.key = ''; this.plan = []; }
    at(ms, fn) { this.plan.push({ t: this.g.now() + ms, fn }); }
    op(id, o) { this.g.handle(id, { t: 'op', d: this.g.did, n: this.g.log.length, o }); }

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
      if (key !== this.key) { this.key = key; this.plan = []; this.enter(); }
      const now = g.now(), due = this.plan.filter(j => j.t <= now);
      this.plan = this.plan.filter(j => j.t > now);
      for (const j of due) { if ([g.phase, g.did, g.fake?.step].join() !== key) break; j.fn(); }
    }

    enter() {
      const g = this.g, bots = g.players.filter(p => p.bot && p.on);
      if (!bots.length) return;
      if (g.phase === 'draw') {
        const artist = g.get(g.turn), art = DJ.doodles[g.word.word];
        if (artist.bot && art) {
          // Spread the drawing out, so there is something left to guess.
          let wait = 800; const each = Math.min(3200, g.span * 0.6 / art.length);
          for (const s of art) { this.draw(artist.id, [s], each * 0.8, wait); wait += each; }
        }
        const same = DJ.words.filter(w => w.cat === g.word.cat && w.word !== g.word.word);
        for (const b of bots) {
          if (b === artist) continue;
          const solve = g.span * (0.35 + Math.random() * 0.95);
          for (let t = 7000 + Math.random() * 9000; t < Math.min(solve, g.span) - 1500; t += 9000 + Math.random() * 14000)
            this.at(t, () => g.log.length && g.handle(b.id, { t: 'say', text: Math.random() < 0.3 ? any(CHAT) : any(same)?.word || any(CHAT) }));
          this.at(solve, () => {
            if (g.log.length < 4) return;
            g.handle(b.id, { t: 'say', text: g.word.word });
            if (Math.random() < 0.6) this.at(1200 + Math.random() * 3000, () => {
              const can = Object.keys(DJ.PRANKS).filter(k => DJ.PRANKS[k].cost <= b.ink);
              if (can.length) g.handle(b.id, { t: 'prank', k: any(can) });
            });
          });
        }
      }
      if (g.phase === 'stroke' && g.get(g.turn)?.bot) {
        const f = g.fake, id = g.turn, art = (DJ.doodles[g.word.word] || []).filter(s => s.k === 'l');
        const s = id === f.id || f.step >= art.length ? this.bluff() : art[f.step];
        const t = this.draw(id, [s], 1800, 900);
        this.at(t + 400, () => g.handle(id, { t: 'done', d: g.did, s: f.step }));
      }
      if (g.phase === 'vote') for (const b of bots) {
        const others = g.fake.order.filter(id => id !== b.id);
        this.at(3000 + Math.random() * 7000, () => g.handle(b.id, { t: 'vote', who: b.id !== g.fake.id && Math.random() < 0.45 ? g.fake.id : any(others) }));
      }
      if (g.phase === 'steal' && g.get(g.fake.id)?.bot) this.at(3500, () => g.handle(g.fake.id, { t: 'steal', word: any(g.fake.options) }));
      if (g.phase === 'reveal') for (const b of bots) if (Math.random() < 0.6) this.at(1000 + Math.random() * 3000, () => g.handle(b.id, { t: 'react', k: any(['love', 'lol']) }));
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
