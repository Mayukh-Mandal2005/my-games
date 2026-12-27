// Computer players. The host runs them. Each has a fixed skill, so some are easier to beat than others.
var EGG = globalThis.EGG || (globalThis.EGG = {});
{
  const NAMES = ['Omelette', 'Benedict', 'Scramble', 'Yolanda', 'Shelley', 'Poacher', 'Humpty', 'Frittata', 'Meringue', 'Custard', 'Quiche'];
  const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  // Four kinds of people. % is the name of the one they talk about.
  const MOODS = ['cocky', 'nervous', 'sweet', 'grumpy'], TALK = {
    worst: { cocky: ['I let you have that one', 'My finger slipped, obviously'], nervous: ['Oh no oh no oh no', 'I panicked!'], sweet: ['Oops, my bad', 'You are all so good!'], grumpy: ['This game hates me', 'Rigged.'], all: ['Nooo!', 'Wait, what?', 'I blinked!', 'One more chance, please'] },
    out: { cocky: ['You will miss me', 'I was too good for this'], nervous: ['I knew it', 'I need to sit down'], sweet: ['Good luck, everyone!', 'That was fun!'], grumpy: ['Whatever.', 'I want a refund'], all: ['I am fried', 'Revenge is coming', 'Yolk time'] },
    best: { cocky: ['Too easy', 'Take notes', 'Was anyone else playing?'], nervous: ['Wait, I won?', 'Was that luck?'], sweet: ['Yay!', 'We did it! Well, I did'], grumpy: ['Finally', 'About time'], all: ['Did you see that?', 'Best one yet!'] },
    tease: { cocky: ['%, are you even trying?', 'Thanks for the help, %'], nervous: ['Phew, not me', 'Sorry, %!'], sweet: ['You will get it next time, %', 'So close, %!'], grumpy: ['Better you than me, %', 'Ha.'], all: ['Ooh, that hurt, %', 'I smell something, %'] },
    praise: { cocky: ['Lucky, %', 'I was about to do that'], nervous: ['% is scary', 'How did you do that, %?'], sweet: ['Wow, %!', 'Nice one, %!'], grumpy: ['Show-off', '% must be cheating'], all: ['Watch out for %', 'OK, % is good'] },
    throw: { cocky: ['Try this one, %'], nervous: ['Sorry! It slipped, %'], sweet: ['With love, %'], grumpy: ['Take that, %'], all: ['Splat!', 'For you, %'] },
    back: { all: ['Miss me?', 'I am back!', 'Now I am angry'] },
    champion: { cocky: ['As expected', 'Bow to me'], nervous: ['I am shaking'], sweet: ['Great game, all of you!'], grumpy: ['Can I go home now?'], all: ['Again? I dare you'] },
    congrats: { cocky: ['Rematch. Now.', 'Beginner\'s luck, %'], nervous: ['% is too strong'], sweet: ['You earned it, %!'], grumpy: ['Fine. You win.'], all: ['Again! Again!', 'I want a rematch, %'] },
  }, BOAST = { worst: ['A scratch.', 'You dare?', 'Now I am awake'], out: ['Impossible!', 'I will be back'], best: ['Kneel, breakfast', 'Weak eggs'], tease: ['Crack for me, %', 'I can hear you breaking, %'], praise: ['Enjoy it while it lasts, %'], champion: ['The carton is mine'], all: ['Hmph.'] };
  EGG.addBot = game => {
    const free = NAMES.filter(n => !game.players.some(p => p.name.startsWith(n))), r = () => Math.floor(game.rnd() * 12);
    return game.add({ name: free[Math.floor(game.rnd() * free.length)] || 'Bot', av: [r(), r(), r(), r(), r()], bot: true });
  };
  // Playing alone is a climb. Win a level and the next one opens; lose and try it again. Every fifth has a boss.
  // Five levels of easy wins first: a new player should beat somebody within a minute.
  const BOSS = ['Eggzilla', 'Yolkula', 'Scramblor', 'Shellraiser', 'Dr Poach', 'Omelord'];
  EGG.level = n => {
    const boss = n % 5 === 0, base = Math.min(.85, .05 + (n - 1) * .055), many = boss ? 2 : Math.min(6, 3 + Math.floor((n - 1) / 4));
    const foes = Array.from({ length: many }, (_, i) => ({ from: base, to: Math.min(1, base + .15), lives: boss || n < 6 ? 1 : n < 16 ? 1 + (i % 3 === 2) : 2 }));
    if (boss) foes.push({ name: BOSS[(n / 5 - 1) % BOSS.length], boss: true, from: Math.min(.95, base + .18), to: Math.min(1, base + .23), lives: 3 });
    return { n, boss: boss ? foes[many].name : '', foes };
  };
  // Clears the table and sets up a level.
  EGG.climb = (game, n) => {
    const me = game.players.find(p => !p.bot); game.players = [me]; game.cfg = { lives: 3, level: n };
    for (const f of EGG.level(n).foes) { const b = EGG.addBot(game); b.skill = f.from + game.rnd() * (f.to - f.from); b.own = f.lives; if (f.boss) Object.assign(b, { name: f.name, boss: true, av: [9, 0, 4, 1, 0] }); }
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
    // How good this one is today, at this game: everybody has games they love and games they hate, nerves on
    // the last life, a slip now and then, and yolk in the eyes hurts them as much as it hurts you.
    form(b) {
      const g = this.g, love = (hash(b.name + g.k) % 100) / 100 - .5, yolk = (g.splats[b.id] || []).length;
      return Math.max(0, Math.min(1, b.skill + love * .3 - yolk * .18 - (b.lives === 1 && b.full > 1 ? .05 : 0) - (g.rnd() < .06 ? .4 : 0)));
    }
    // Whom to blind: somebody who did it to me, else whoever is doing best, else anybody.
    target(b) {
      const g = this.g, up = g.alive(), foe = up.find(p => p.id === b.grudge); if (foe && g.rnd() < .8) return foe;
      const best = up.find(p => p.id === g.res?.win); return best && g.rnd() < .5 ? best : up[Math.floor(g.rnd() * up.length)];
    }
    talk(b, about, ms, who = '') { const g = this.g, lines = (TALK[about][MOODS[hash(b.name) % MOODS.length]] || []).concat(TALK[about].all); if (b.boss) lines.splice(0, lines.length, ...BOAST[about] || BOAST.all); let text; do text = lines[Math.floor(g.rnd() * lines.length)]; while (text === b.last && lines.length > 1); b.last = text; this.at(ms, () => g.say(b, text.replace('%', who))); }
    enter() {
      const g = this.g, bots = g.players.filter(p => p.bot && p.on), pick = list => list[Math.floor(g.rnd() * list.length)];
      if (g.phase === 'play') for (const b of bots) {
        for (const n of g.splats[b.id] || []) b.grudge = g.players.find(p => p.name === n)?.id; // remembers who threw it
        const [v, ms] = EGG.GAMES[g.k].bot(g.rnd, this.form(b)), r = g.round; this.at(ms + 80, () => g.handle(b.id, { t: 'score', r, v }));
      }
      if (g.phase === 'result') {
        const res = g.res, up = g.alive(), sad = bots.filter(b => res.hit.includes(b.id)), glad = bots.find(b => b.id === res.win), spoke = new Set();
        const speak = (b, about, ms, who) => { if (b && !spoke.has(b.id) && spoke.size < 2) { spoke.add(b.id); this.talk(b, about, ms, who); } };
        if (sad.length) { const b = pick(sad); if (!b.alive || g.rnd() < .75) speak(b, b.alive ? 'worst' : 'out', 2300 + g.rnd() * 500); }
        if (glad && g.rnd() < .55) speak(glad, 'best', 2900 + g.rnd() * 700);
        const person = g.players.find(p => !p.bot && res.hit.includes(p.id)), winner = g.players.find(p => !p.bot && p.id === res.win), calm = bots.filter(b => b.alive && !spoke.has(b.id));
        if (person && calm.length && g.rnd() < .6) speak(pick(calm), 'tease', 3000 + g.rnd() * 800, person.name); else if (winner && calm.length && g.rnd() < .5) speak(pick(calm), 'praise', 2900 + g.rnd() * 900, winner.name);
        for (const b of bots) if (!b.alive && up.length > 1 && g.rnd() < .6) this.at(3200 + g.rnd() * 3500, () => { const q = this.target(b); g.handle(b.id, { t: 'yolk', who: q.id }); if (g.thrown[b.id] && !b.say && g.rnd() < .6) this.talk(b, 'throw', 0, q.name); });
      }
      if (g.phase === 'hatch') { const b = bots.find(b => b.id === g.hatched); if (b) this.talk(b, 'back', 500); }
      if (g.phase === 'over' && g.winner) { const w = bots.find(b => b.id === g.winner), other = pick(bots.filter(b => b !== w)); if (w) this.talk(w, 'champion', 900); else if (other) this.talk(other, 'congrats', 1300, g.players.find(p => p.id === g.winner).name); }
    }
  };
}
if (typeof module !== 'undefined') module.exports = EGG;
