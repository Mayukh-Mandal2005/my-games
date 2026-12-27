// Computer players. The host runs them. Each has a fixed skill, so some are easier to beat than others.
var EGG = globalThis.EGG || (globalThis.EGG = {});
{
  const NAMES = ['Omelette', 'Benedict', 'Scramble', 'Yolanda', 'Shelley', 'Poacher', 'Humpty', 'Frittata', 'Meringue', 'Custard', 'Quiche'];
  EGG.addBot = game => {
    const free = NAMES.filter(n => !game.players.some(p => p.name.startsWith(n))), r = () => Math.floor(game.rnd() * 12);
    return game.add({ name: free[Math.floor(game.rnd() * free.length)] || 'Bot', av: [r(), r(), r(), r(), r()], bot: true });
  };
  EGG.Bots = class {
    constructor(game) { this.g = game; this.key = ''; this.plan = []; }
    at(ms, fn) { this.plan.push({ t: this.g.now() + ms, fn }); }
    tick() {
      const g = this.g, key = g.phase + g.round; if (key !== this.key) { this.key = key; this.plan = []; this.rush = false; this.enter(); }
      const now = g.now(), due = this.plan.filter(j => j.t <= now); this.plan = this.plan.filter(j => j.t > now);
      // Once every person has finished, the computer players do not keep them waiting.
      if (g.phase === 'play' && !this.rush && !g.active().some(p => !p.bot && !(p.id in g.scores))) { this.rush = true; this.plan.sort((a, b) => a.t - b.t).forEach((j, i) => { j.t = Math.min(j.t, now + 250 + i * 200); }); }
      for (const j of due) if (g.phase + g.round === key) j.fn();
    }
    enter() {
      const g = this.g, bots = g.players.filter(p => p.bot && p.on);
      if (g.phase === 'play') for (const b of bots) { const [v, ms] = EGG.GAMES[g.k].bot(g.rnd, b.skill), r = g.round; this.at(ms + 80, () => g.handle(b.id, { t: 'score', r, v })); }
      if (g.phase === 'result') for (const b of bots) if (!b.alive && g.rnd() < .6) this.at(3200 + g.rnd() * 3500, () => { const up = g.alive(); g.handle(b.id, { t: 'yolk', who: up[Math.floor(g.rnd() * up.length)].id }); });
    }
  };
}
if (typeof module !== 'undefined') module.exports = EGG;
