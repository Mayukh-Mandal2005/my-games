/* Plays the game without a screen, with players of different skill.   Run:  node test.js
   Add a player's name to run only that one:  node test.js casual  */
const Game = require('./game.js');

// skill: how far ahead the player sees, how often they miss something, how late they react.
function play({ miss, idle, mash }, seed, from) {
  const g = Game.create({ teach: from === 0, stage: from || 0, fails: play.fails || 0 }), rnd = Game.randomFrom(seed), judged = new Map();
  const notices = it => { if (!judged.has(it.id)) judged.set(it.id, rnd() >= miss); return judged.get(it.id); };
  let target = 0, hits = 0;
  for (let n = 0; n < 60 * 400 && g.mode === 'run'; n++) {
    const v = g.speed, k = Game.stageOf(g.s), now = [];
    for (const list of [Game.stage(k).items, Game.stage(k + 1).items]) for (const i of list) { if (i.s > g.s + v * 1.1) break; if (i.s > g.s - .5 && !g.taken.has(i.id)) now.push(i); }
    if (!idle) {
      const bell = now.find(i => i.type === 'bell' && i.s > g.s + .2 && notices(i)); if (bell) target = bell.x;
      const block = now.find(i => ['rock', 'log', 'crab', 'post', 'hull'].includes(i.type) && i.s < g.s + v * .7 && notices(i) && Math.abs((i.type === 'crab' ? Game.crabX(i, g.time + (i.s - g.s) / v) : i.x) - target) < i.hw + .45);
      if (block && block.h > 1.3) target = block.x + (block.x > 0 ? -1 : 1) * (block.hw + .6);
      else if (block && block.s - g.s < v * .36 && g.grounded) Game.askJump(g);
      const ch = Game.stage(Game.stageOf(g.s)).channels.find(c => c.s - c.half - g.s > 0 && c.s - g.s < v * .38 && notices({ id: 'c' + c.s }));
      if (ch && g.grounded && !g.onRamp) Game.askJump(g);
      if (g.teach && !g.jumped && g.slow < .3 && n % 60 === 0) Game.askJump(g);
    } else { if (g.slow < .3) Game.askJump(g); if (mash) { if (rnd() < .03) Game.askJump(g); if (rnd() < .03) target = rnd() * 8 - 4; } }
    Game.step(g, 1 / 60, { target });
    for (const e of g.events) if (e.type === 'hit' || e.type === 'splash') { hits++; if (process.env.V) console.log(e.type, e.it && e.it.type, 'stage', Game.stageOf(e.s), 'at', (e.s % 400).toFixed(0)); }
    g.events.length = 0;
  }
  return { g, hits };
}
function session(player, seed) {             // keep trying from the last island, as a real player would
  let stage = 0, tries = 0, fails = 0; const first = [];
  while (stage <= Game.LAST && tries < 30) { play.fails = fails; const r = play(player, seed * 100 + tries, stage); tries++; if (tries === 1) first.push(r.g.s); if (r.g.mode === 'won') return { tries, first: first[0], bells: r.g.bells, won: true }; fails = r.g.cleared > stage ? 0 : fails + 1; stage = r.g.cleared; }
  return { tries, first: first[0], won: false };
}
const people = { perfect: { miss: 0 }, good: { miss: .12 }, casual: { miss: .3 }, beginner: { miss: .5 }, 'random buttons': { idle: true, mash: true }, 'hands off': { idle: true } };
const only = process.argv[2];
for (const [name, p] of Object.entries(people)) {
  if (only && only !== name) continue;
  const runs = Array.from({ length: 40 }, (_, i) => session(p, i + 1)), avg = f => (runs.reduce((a, r) => a + f(r), 0) / runs.length);
  console.log(name.padEnd(15), 'first run reaches', avg(r => r.first).toFixed(0).padStart(5), 'm   finishes', (avg(r => +r.won) * 100).toFixed(0) + '%', '  tries', avg(r => r.tries).toFixed(1));
}
if (only) process.exit();
const p = play({ miss: 0 }, 1, 0); console.log('perfect: mode', p.g.mode, 'trips', p.hits, 'bells', p.g.bells, 'seconds', p.g.time.toFixed(0));
for (let k = 0; k < 7; k++) { const t = {}; Game.stage(k).items.forEach(i => t[i.type] = (t[i.type] || 0) + 1); console.log(k, JSON.stringify(t), 'channels', Game.stage(k).channels.length); }
