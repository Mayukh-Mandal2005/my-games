# Paper Knuckles

A multiplayer party game for 2 to 8 friends. Whatever you sketch comes alive as a paper cut-out and fights everyone else's sketch. No sign-up, nothing to install.

- **Ink is everything:** black is tough, red hurts, blue bounces, green grows back. Hits knock the ink off your drawing. Lose both eyes and you're out.
- **One control:** click or tap where you want to leap. Arrow keys work too.
- **Three fights:** you get more ink before each one, and whoever fell first gets extra.
- **Out early?** Drop paper balls on the others until the next fight.
- **Computer players** fill empty seats, or play a whole game with you.

## Put it online

This game is one folder of the whole site and shares its connection code (`../shared/net.js`) and fonts with the others, so it goes online with the site: see the [main README](../README.md). On your own computer, run `npx wrangler dev` at the top of the repository.

## How it works

The person who starts a room is its host. Their browser runs the rules and the physics, 240 steps a second, and sends everyone the positions 20 times a second. The other browsers smooth the movement in between.  If the host leaves, the next player takes over and the current fight restarts with scores and drawings intact.

A drawing becomes a string of beads about every 18 units along each line. The beads are the fighter's body, its weight and its health at once: each one collides, and each one can be knocked off.

Players first meet on the site's own room server, which works on any network, and move to a direct line when their browsers find one. `../shared/net.js` explains how.

The host's browser decides who hit whom, so a technical host could cheat. That is fine among friends. Public rooms with strangers would need `engine.js` and `sim.js` on a server; neither has browser code, so they can move there as they are.

## What each file does

| File | Job |
| --- | --- |
| `sim.js` | The physics: drawings as bodies, collisions, damage, arenas. |
| `engine.js` | The rules: drawing time, fights, points, ink, computer players. |
| `drawings.js` | Ready-made fighters and the name maker. |
| `net.js` | Connecting players. The work is in `../shared/net.js`. |
| `view.js` | Everything drawn: fighters, arenas, effects, the poster. |
| `main.js` | Screens, the drawing pad, controls, and running the room as host. |
| `sound.js` | Sounds made in code. |
| `config.js` | Settings: player limit. |
| `test.js` | Checks the rules and plays whole matches: `node test.js` |
