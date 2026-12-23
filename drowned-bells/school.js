/* The Drowned Bells: the hands-on lessons. Each lesson shows one idea, has the player do it with a
   pointer to follow, then has them do it again alone. ui.js runs these; this file is only the script. */
const School = (() => {
  const E = Engine, R = 3, g = E.grid(R), H = (q, r) => g.at[q + ',' + r];
  // One small map is used throughout, so it becomes familiar. Rows run from the rival's side to yours.
  const ROWS = [[0, 3, 3, 0], [1, 3, 3, 2, 0], [1, 2, 3, 2, 1, 0], [0, 1, 1, 1, 1, 1, 0], [1, 2, 1, 1, 2, 1], [3, 3, 2, 3, 3], [3, 3, 3, 3]];
  const A = H(-1, 1), B = H(1, 0), LEFT = H(-2, 2), RIGHT = H(0, 2), SAND = H(0, 1), MID = H(0, 0), MARSH = H(1, 1);
  // units: [player, type, hex, health]; bells: owners of the two bells
  function board({ units, phase = 0, bells = [-1, -1], salt = 0 }) {
    const S = { R, n: 2, seed: 4242, ev: 1, elev: ROWS.flat(), round: 1, phase, shift: 0, cur: 0, winner: null, target: 12, nid: 1, units: [], tolls: [], school: 1,
      settle: [{ h: H(-1, 3), type: 'keep', owner: 0, home: 0, used: 0 }, { h: H(1, -3), type: 'keep', owner: 1, home: 1, used: 0 }, { h: H(1, 2), type: 'village', owner: 0, used: 0 }],
      bells: [{ h: A, great: 0, owner: bells[0] }, { h: B, great: 0, owner: bells[1] }],
      P: ['ondry', 'vey'].map((house, i) => ({ house, ai: i ? 'sleep' : null, salt: i ? 0 : salt, renown: 0, alive: 1, due: 0, rites: 0, rited: 0, stats: { slain: 0, drowned: 0, rung: 0 } })) };
    for (const [p, t, h, hp] of units) S.units.push({ id: S.nid++, p, t, h, hp: hp || E.UNITS[t].hp, mvd: 0, act: 0, in: null });
    return S;
  }
  const u = (S, i) => S.units.find(x => x.id === i), foes = S => S.units.filter(x => x.p === 1);
  const dry = (S, x) => E.safe(E.UNITS[x.t].cls, S.elev[x.h], E.TIDE[E.nextPhase(S)]);
  /* A step has: say; and either hex or el (what to tap, with a pointer), or free (the player's own try);
     ok(S, x) is true once it is done. bad(S) gives a message when a try went wrong, and the try is reset.
     use lists the buttons a free step allows. set loads a new board. next shows a button instead. */
  const LESSONS = [
    { name: 'Moving', ui: [], set: { units: [[0, 'reeve', RIGHT], [0, 'reeve', LEFT]] }, steps: [
      { say: 'Hello! I will teach you. The red soldiers are yours. Tap this one.', hex: RIGHT, ok: (S, x) => x.sel === 1 },
      { say: 'White spots show where they can walk. Tap this one.', hex: MARSH, ok: S => u(S, 1).h === MARSH },
      { say: 'Now you try. Move your other soldier to any white spot.', free: 1, ok: S => u(S, 2).mvd }] },
    { name: 'Claiming bells', ui: [], set: { units: [[0, 'reeve', RIGHT], [0, 'reeve', LEFT]] }, steps: [
      { say: 'Bells win the game. Let us take one. Tap this soldier.', hex: LEFT, ok: (S, x) => x.sel === 2 },
      { say: 'Walk onto the bell.', hex: A, ok: S => S.bells[0].owner === 0 },
      { say: 'It flies your red flag now. Take the other bell on your own.', free: 1, ok: S => S.bells[1].owner === 0, bad: S => u(S, 1).mvd && 'Not quite. Walk all the way onto the bell.' }] },
    { name: 'The tide', ui: ['tide', 'end'], set: { phase: 1, bells: [0, 0], units: [[0, 'reeve', A], [0, 'reeve', SAND]] }, steps: [
      { say: 'The sea rises and falls. This clock shows when. Tap the top of the wave.', el: '#slots button[data-p="3"]', ok: (S, x) => x.peek === 3, hold: 2200 },
      { say: 'See? At high tide the sand is gone. Soldiers left there get hurt. Tap this one.', hex: A, ok: (S, x) => x.sel === 1 },
      { say: 'Green grass never floods. Bring them back to it.', hex: LEFT, ok: S => u(S, 1).h === LEFT },
      { say: 'Now save the other one. Blue spots will flood. White spots stay dry.', free: 1, ok: S => u(S, 2).mvd && dry(S, u(S, 2)), bad: S => u(S, 2).mvd && 'That spot will flood! Pick a white one.' },
      { say: 'Everyone is safe. End your turn and watch the water.', el: '#end', ok: S => S.phase === 2 }] },
    { name: 'Scoring', ui: ['tide', 'end', 'lords'], set: { phase: 2, bells: [0, 0], units: [[0, 'reeve', LEFT], [0, 'reeve', RIGHT]] }, steps: [
      { say: 'You hold two bells. They stay yours under water. When high tide comes, each one rings for a point.', next: 'Next' },
      { say: 'High tide is next. End your turn and listen.', el: '#end', ok: S => S.P[0].renown === 2 },
      { say: 'Two points! In a normal game, the first to 12 wins.', next: 'Next' },
      { say: 'Uh-oh. Blue has taken a bell. Take it back before the next high tide.', set: { phase: 0, bells: [0, 1], units: [[0, 'reeve', LEFT], [0, 'reeve', RIGHT]] }, free: 1, ok: S => S.bells[1].owner === 0, bad: S => u(S, 2).mvd && u(S, 1).mvd && 'Both soldiers have moved. Try again: walk onto the bell with the blue flag.' }] },
    { name: 'Fighting', ui: [], set: { units: [[0, 'reeve', RIGHT], [0, 'reeve', LEFT], [1, 'reeve', MID]] }, steps: [
      { say: 'An enemy! Tap your soldier.', hex: RIGHT, ok: (S, x) => x.sel === 1 },
      { say: 'A red ring means you can reach them. Tap the enemy to walk up and strike.', hex: MID, ok: S => u(S, 1).act },
      { say: 'They hit back a little. Now strike with your other soldier. Two together hit harder.', free: 1, ok: S => u(S, 2).act, bad: S => u(S, 2).mvd && !E.targets(S, u(S, 2)).length && 'Too far away. Tap the enemy with the red ring instead.' },
      { say: 'One more. This enemy is weak: the number over them is their health. Finish them off.', set: { units: [[0, 'reeve', RIGHT], [0, 'reeve', LEFT], [1, 'reeve', MID, 3]] }, free: 1, ok: S => !foes(S).length, bad: S => [1, 2].every(i => u(S, i).act || u(S, i).mvd && !E.targets(S, u(S, i)).length) && 'They got away. Tap your soldier, then the red-ringed enemy.' }] },
    { name: 'New soldiers', ui: ['lords', 'muster'], set: { salt: 14, units: [[0, 'reeve', LEFT]] }, steps: [
      { say: 'You earn salt every turn, and salt buys soldiers. Tap Muster.', el: '#bmuster', ok: (S, x) => x.tray === 'muster' },
      { say: 'Reeves are cheap and tough. Tap to buy one.', el: '#tray [data-t=reeve]', ok: S => S.units.length === 2 },
      { say: 'They appear at your keep and can move next turn. Now tap Village and buy one there too.', free: 1, use: ['muster'], ok: S => S.units.length === 3 }] },
  ];
  const TRICKS = [
    { name: 'Stilters', ui: ['tide'], set: { phase: 5, units: [[0, 'stilter', RIGHT]] }, steps: [
      { say: 'The Stilter walks on long legs, so shallow water does not hurt. Tap them.', hex: RIGHT, ok: (S, x) => x.sel === 1 },
      { say: 'Wade out and claim a bell while everyone else waits for the tide.', free: 1, ok: S => S.bells.some(b => b.owner === 0), bad: S => u(S, 1).mvd && 'Almost. Go all the way onto a bell.' }] },
    { name: 'Harpooners', ui: ['tide', 'end'], set: { phase: 2, units: [[0, 'harpoon', LEFT], [1, 'reeve', RIGHT, 7]] }, steps: [
      { say: 'The Harpooner strikes from two spots away and drags the enemy closer. Tap them.', hex: LEFT, ok: (S, x) => x.sel === 1 },
      { say: 'Drag that enemy off the dry grass. Tap them.', hex: RIGHT, ok: S => u(S, 1).act },
      { say: 'They are on low ground, and high tide is next. End your turn and see.', el: '#end', ok: S => S.phase === 3 },
      { say: 'The sea did the rest! Dragging someone into the tide is the best trick in the game.', next: 'Next' }] },
    { name: 'Rites', ui: ['lords', 'tide', 'end', 'rites'], set: { phase: 1, salt: 12, units: [[0, 'reeve', SAND]] }, steps: [
      { say: 'Salt also buys rites, which change the sea and the land. The tide is about to rise. Tap Rites.', el: '#brites', ok: (S, x) => x.tray === 'rites' },
      { say: 'Tap Raise the sand to lift the ground.', el: '#tray [data-r=raise]', ok: (S, x) => x.rite === 'raise' },
      { say: 'Lift the ground under your own soldier.', hex: SAND, ok: S => S.elev[SAND] === 2 },
      { say: 'Now end your turn. The water will go around them.', el: '#end', ok: S => S.phase === 2 }] },
  ];
  // Hints for the practice match, one at the start of each turn, chosen by the tide.
  const HINTS = [
    S => S.round === 1 ? 'This is a real match, but a short one: first to ' + S.target + ' points. Walk your soldiers toward the nearest bells.' : 'Low tide. This is the time to run out and claim bells.',
    () => 'The sea rises after this turn. Claim a bell if you can, but watch for blue spots.',
    () => 'High tide comes next, and every bell you hold will score. Get everyone onto grass or chalk.',
    () => 'The sand is under water. Heal in your keep and buy soldiers with your salt.',
    () => 'Still high tide. Line your soldiers up near the shore, ready to go.',
    () => 'The water is falling. Sand opens up next round, so move to the edge.',
  ];
  return { LESSONS, TRICKS, HINTS, board };
})();
if (typeof module !== 'undefined') module.exports = School;
