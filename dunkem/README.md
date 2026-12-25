# Dunkem

A bumper car battle for up to 8 friends, on a giant biscuit floating in a cup of chai. Ram the others into the tea while the biscuit goes soggy and gets bitten away. Last car on the biscuit wins the round. No sign-up, nothing to install.

- **Controls:** arrow keys or WASD to drive, Space to ram. On a phone, drag anywhere and tap Ram. A mouse works too: hold to drive, right-click to ram.
- **Two on one screen:** two people share one device, with no internet needed. On a keyboard, one has WASD and Space, the other has the arrows and Enter. On a phone or tablet each has their own side, or their own end when it is held upright. Drag to drive; tap, or press Ram, to ram.
- **Points:** 3 for winning a round (5 in the last one), 1 for each car you dunk. Whoever is ahead wears the crown, and dunking them counts 2.
- **Power-ups:** Giant, Turbo, Blast, Butter trail and Spare doughnut (saves you from one fall).
- **Twists:** from round 2 each round changes: a stirring teaspoon, a tipping cup, butter, sugar rush, faster rams.
- **Dunked?** You float around the cup on a doughnut and flick sugar cubes at whoever is left.
- **Computer players** fill empty seats, or play a whole match with you.

## Put it online

This game is one folder of the whole site and shares its connection code (`../shared/net.js`) and fonts with the others, so it goes online with the site: see the [main README](../README.md). On your own computer, run `npx wrangler dev` at the top of the repository.

## How players connect

The person who starts a room is its host. Their browser runs the match and sends everyone the positions 20 times a second, straight over WebRTC. If the host leaves, the next player takes over with the scores intact.

Each guest's browser also runs the same physics a moment ahead with its own controls, so your car answers at once. When the host's version arrives, it rewinds, replays and eases away any difference (`sync.js`).

Players first meet on the site's own room server, which works on any network, and move to a direct line when their browsers find one. `../shared/net.js` explains how.

The host's browser decides everything, so a technical host could cheat. That is fine among friends. Public rooms with strangers would need `sim.js` and `game.js` to run on a server; they have no browser code, so they can move there as they are.

## What each file does

| File | Job |
| --- | --- |
| `sim.js` | The physics: driving, ramming, bites, spoon, power-ups, 60 steps a second. |
| `game.js` | The rules: players, rounds, points, twists. |
| `bots.js` | Computer players. |
| `sync.js` | Hides network delay for guests. |
| `net.js` | Connecting players. The work is in `../shared/net.js`. |
| `art.js` | All the drawing, on one 2D canvas. |
| `sound.js` | Sounds made in code. |
| `hands.js` | Keyboard, touch and mouse, for one person or for two on the same device. |
| `main.js` | Menus, the frame loop, and running the room as host. |
| `config.js` | Settings: player limit. |
| `test.js` | Plays 60 matches and simulates bad connections: `node test.js` |
