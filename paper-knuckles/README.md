# Paper Knuckles

A multiplayer party game for 2 to 8 friends. Whatever you sketch comes alive as a paper cut-out and fights everyone else's sketch. No sign-up, nothing to install.

- **Drawn in three steps, then armed:** body, legs, arms. Each part has its own ink, a dotted line shows where to start, and the part moves as soon as it is drawn.
- **Real creatures:** the legs walk and jump, the arms swing and hit. Lose a leg and you limp; lose them all and you hop on your belly.
- **One control:** tap somebody to go and hit them, tap anywhere else to go there. Or use the arrow keys (or WASD) and space.
- **A weapon for every fight:** Mjolnir (slow and heavy, calls lightning), an ink gun (hits from far away, fires one big shot), a knife (very fast, dashes through people), a frying pan (sends people flying, shakes the floor), a bow (lobs three arrows and hops back, or rains them from above), a glow sword (longest reach, throws a wave of light), or bare hands (more life, spins and hits everyone around). The special move needs a few seconds before it can be used again.
- **Attack keys:** J to hit, K to kick, L for the special move (or space, X and C). Phones and tablets get the same three as buttons, and a thumb stick to walk and jump.
- **Two eyes, one life bar:** the first eye pops off at half life, the second at zero, and then you're out.
- **Three fights:** more ink for every part before each one, healing ink from the second fight, and extra for whoever fell first.
- **Out early?** Drop paper balls on the others until the next fight.
- **Fits every screen:** held upright, a phone shows the fight between the players' life bars and the controls; on its side, the controls lie over the corners and turn see-through when somebody is behind them.
- **Computer players** fill empty seats. Alone, you start against one, and one more joins in each fight.
- **The computer keeps up with you:** alone, winning a fight with more than half your life left makes it quicker in the next one.

## Put it online

This game is one folder of the whole site and shares its connection code (`../shared/net.js`) and fonts with the others, so it goes online with the site: see the [main README](../README.md). On your own computer, run `npx wrangler dev` at the top of the repository.

## How it works

The person who starts a room is its host. Their browser runs the rules and the physics, 120 steps a second, and sends everyone the positions 20 times a second. The other browsers smooth the movement in between. If the host leaves, the next player takes over and the current fight restarts with scores and drawings intact.

**From drawing to creature** (`PK.rig` in `sim.js`): every line becomes a string of beads, about 18 units apart. A blue or red line is pinned where it meets the body, and whatever sticks out becomes a leg or an arm. One line across the body gives two, a hand drawn separately joins its arm, and a line that touches the body at both ends, like a crown, stays put.

**Moving it** (`PK.pose`): there are no stored animations. A formula gives every arm and leg a turn and a bend for each moment, from how fast the creature walks and how far it is into a swing. The host uses the same formula to see what a swing touches, so what you see is what counts.

**Weapons** (`PK.WEAPONS`): the arm furthest forward holds the weapon. Each weapon is one row of numbers: how hard it hits, how long a swing takes, how far it pushes, and how long the special needs. Shots and lightning are part of the physics on the host, which tells everyone else where they are. Lightning marks the ground for half a second first, so it can be dodged.

**Damage:** a hit takes life, and tears off as much ink as that life was worth, nearest to the hit first. An arm or leg that is cut through falls off from there.

The numbers to tune (life, damage, swing time) are in `PK.TUNE` and `PK.WEAPONS`.

Players first meet on the site's own room server, which works on any network, and move to a direct line when their browsers find one. `../shared/net.js` explains how.

The host's browser decides who hit whom, so a technical host could cheat. That is fine among friends. Public rooms with strangers would need `engine.js` and `sim.js` on a server; neither has browser code, so they can move there as they are.

## What each file does

| File | Job |
| --- | --- |
| `sim.js` | Drawings as creatures: finding the arms and legs, walking, weapons, damage, arenas. |
| `bosses.js` | The computer bosses, and the fighter-in-a-link. |
| `engine.js` | The rules: drawing time, fights, points, ink, computer players. |
| `drawings.js` | Ready-made fighters, the dotted suggestions, and the name maker. |
| `net.js` | Connecting players. The work is in `../shared/net.js`. |
| `view.js` | Everything drawn: fighters, arenas, effects, the poster. |
| `main.js` | Screens, the drawing steps, controls, and running the room as host. |
| `sound.js` | Sounds made in code. |
| `config.js` | Settings: player limit. |
| `test.js` | Checks the rules and plays whole matches: `node test.js` |

## Fighting alone

- **A twist in every fight:** moon jump, thin paper, rubber day, full power or paper rain (`PK.TWISTS` in `sim.js`).
- **Computer bosses:** five drawn fighters, each with a trick, unlocked one by one. How far you got is kept in the browser. They are in `bosses.js`.
- **Send my fighter:** the end screen makes a link that holds your drawing and name. Whoever opens it fights a computer playing your fighter. Nothing is stored on a server.
