// Computer players. They use the same messages as people do; the host runs them.
var HB = globalThis.HB || (globalThis.HB = {});
{
  const NAMES = ['Truffle', 'Nougat', 'Sherbet', 'Fudge', 'Jalebi', 'Bonbon', 'Barfi', 'Praline', 'Toffee', 'Pistachio'];
  const any = a => a[Math.floor(Math.random() * a.length)];
  HB.addBot = game => game.add({ name: any(NAMES.filter(n => !game.players.some(p => p.name.startsWith(n)))) || 'Bot', av: [0, 0, 0, 0].map(() => Math.floor(Math.random() * 15)), bot: true });

  HB.Bots = class {
    constructor(game) { this.g = game; this.key = ''; this.plan = []; }
    at(ms, fn) { this.plan.push({ t: this.g.now() + ms, fn }); }
    tick() {
      const g = this.g, key = g.phase + g.n;
      if (key !== this.key) { this.key = key; this.plan = []; this.enter(); }
      const due = this.plan.filter(j => j.t <= g.now()); this.plan = this.plan.filter(j => j.t > g.now());
      for (const j of due) if (g.phase + g.n === key) j.fn();
    }
    enter() {
      const g = this.g, q = g.q;
      for (const b of g.players.filter(p => p.bot && p.on)) {
        if (g.phase === 'write') this.at(4000 + Math.random() * 11000, () => {
          const f = g.idea(); if (f) return g.handle(b.id, { t: 'write', text: f });
          g.handle(b.id, { t: 'write', text: 'nothing at all' }); // every ready-made fake is taken
        });
        if (g.phase === 'vote') this.at(3500 + Math.random() * 8000, () => {
          if (q.votes[b.id]) return;
          const can = q.opts.map((o, i) => i).filter(i => !q.opts[i].by.includes(b.id));
          // Bots do not know the truth. They get lucky about a third of the time, and like answers by people.
          const pull = can.map(i => q.opts[i].true ? (can.length - 1) * .5 : q.opts[i].by.some(id => !g.get(id)?.bot) ? 1.6 : 1);
          let r = Math.random() * pull.reduce((a, b) => a + b, 0), k = 0; while (k < can.length - 1 && (r -= pull[k]) > 0) k++;
          g.handle(b.id, { t: 'vote', i: can[k], sure: Math.random() < .18 });
        });
        if (g.phase === 'reveal') this.at(g.span - 12000 + Math.random() * 5000, () => {
          const can = q.opts.map((o, i) => i).filter(i => !q.opts[i].true && q.opts[i].by.length && !q.opts[i].by.includes(b.id));
          if (can.length && Math.random() < .5) g.handle(b.id, { t: 'heart', i: any(can) });
        });
      }
    }
  };
}
if (typeof module !== 'undefined') module.exports = HB;
