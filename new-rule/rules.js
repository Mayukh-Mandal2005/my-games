// Every rule a loser can add. There are two kinds:
//   PLACE rules change the whole terrace, e.g. 'ice'.
//   MOVE rules are built from two halves, e.g. 'jump>grow' means "Jump and you grow".
// A rule is stored and sent as that short text. sim.js decides what each one does.
var NR = globalThis.NR || (globalThis.NR = {});
{
  const PLACE = {
    ice: 'The floor is ice',
    bounce: 'Shots bounce',
    moon: 'Gravity is on holiday',
    giant: 'The last winner is a giant',
    kick: 'Shooting throws you backwards',
    rain: 'It rains colour',
    dark: 'Power cut',
    wrap: 'Walk off one side, come back on the other',
    wind: 'It is very windy',
    homing: 'Shots chase people',
    three: 'Every shot is three shots',
    fast: 'Everyone is in a hurry',
    pogo: 'The floor is bouncy',
    stomp: 'Landing on a head hurts',
    potato: 'Somebody is holding a cracker',
    flip: 'Everything is upside down',
    shuffle: 'Everyone swaps places now and then',
    huge: 'Shots are huge',
    slow: 'Shots are slow and never drop',
    magnet: 'People are magnetic',
    leak: 'The water tank is leaking',
  };
  const WHEN = {
    jump: 'Jump', shoot: 'Shoot', land: 'Land', hurt: 'Get hit', hit: 'Hit someone', still: 'Stand still', bump: 'Bump into someone',
  };
  const THEN = {
    grow: 'you grow', shrink: 'you shrink', fly: 'you fly up', swap: 'you swap places with someone', bomb: 'you drop a cracker',
    heal: 'you feel better', ouch: 'it hurts', freeze: 'you freeze', ring: 'you squirt everywhere', hide: 'you turn invisible',
    warp: 'you end up somewhere else', mix: 'you mix up left and right',
  };

  const split = rule => rule.split('>');
  const isMove = rule => { const [w, t] = split(String(rule)); return Object.hasOwn(WHEN, w) && Object.hasOwn(THEN, t ?? ''); };
  const isRule = rule => typeof rule === 'string' && (Object.hasOwn(PLACE, rule) || isMove(rule));
  const ruleText = rule => PLACE[rule] || (([w, t]) => `${WHEN[w]} and ${THEN[t]}`)(split(rule));

  const pick = list => list[Math.floor(Math.random() * list.length)];
  const randomMove = taken => { for (;;) { const r = `${pick(Object.keys(WHEN))}>${pick(Object.keys(THEN))}`; if (!taken.includes(r)) return r; } };
  // Two ready-made cards for the loser: one about the place, one about a move. The third card they write themselves.
  const deal = taken => {
    const left = Object.keys(PLACE).filter(r => !taken.includes(r));
    return [left.length ? pick(left) : randomMove(taken), randomMove(taken)];
  };

  Object.assign(NR, { PLACE, WHEN, THEN, isMove, isRule, ruleText, randomMove, deal, pick });
}
if (typeof module !== 'undefined') module.exports = NR;
