# Dunkem

A bumper car battle for up to 8 friends, on a giant biscuit floating in a cup of chai. Ram the others into the tea while the biscuit goes soggy and gets bitten away. Last car on the biscuit wins the round. No sign-up, nothing to install.

- **Controls:** arrow keys or WASD to drive, Space to ram. On a phone, drag anywhere and tap Ram. A mouse works too: hold to drive, right-click to ram.
- **Points:** 3 for winning a round, 1 for each car you dunk.
- **Power-ups:** Giant, Turbo, Blast, Butter trail and Spare doughnut (saves you from one fall).
- **Twists:** from round 2 each round changes: a stirring teaspoon, a tipping cup, butter, sugar rush, faster rams.
- **Dunked?** You float around the cup on a doughnut and flick sugar cubes at whoever is left.
- **Computer players** fill empty seats, or play a whole match with you.

## Put it online with GitHub Pages

1. Upload everything in this folder to a public GitHub repository.
2. Open the repository's Settings, then Pages. Under "Branch" choose `main` and `/ (root)`, and save.
3. After a minute or two the game is live at `https://<your-username>.github.io/<repository-name>/`.

Any other static host works too. There is nothing to build. On your own computer, run `npx serve` in this folder.

## How players connect

The person who starts a room is its host. Their browser runs the match and sends everyone the positions 20 times a second, straight over WebRTC. PeerJS's free public service only introduces the browsers to each other. If the host leaves, the next player takes over with the scores intact.

Each guest's browser also runs the same physics a moment ahead with its own controls, so your car answers at once. When the host's version arrives, it rewinds, replays and eases away any difference (`sync.js`).

Some strict networks block direct connections. The fix is the small relay in `server/`; set `relay` in `config.js` to use it. A fast game sends many more messages than a drawing game, so check your use against the limits of Cloudflare's free plan.

The host's browser decides everything, so a technical host could cheat. That is fine among friends. Public rooms with strangers would need `sim.js` and `game.js` to run on a server; they have no browser code, so they can move there as they are.

## What each file does

| File | Job |
| --- | --- |
| `sim.js` | The physics: driving, ramming, bites, spoon, power-ups, 60 steps a second. |
| `game.js` | The rules: players, rounds, points, twists. |
| `bots.js` | Computer players. |
| `sync.js` | Hides network delay for guests. |
| `net.js` | Connecting players: WebRTC, your own relay (WebSocket), or inside Claude. |
| `art.js` | All the drawing, on one 2D canvas. |
| `sound.js` | Sounds made in code. |
| `main.js` | Menus, controls, the frame loop, and running the room as host. |
| `config.js` | Settings: relay address, player limit. |
| `test.js` | Plays 60 matches and simulates bad connections: `node test.js` |
| `vendor/` | PeerJS 1.5.5 (MIT licence), the only library. |
| `server/` | The optional relay for Cloudflare Workers. |
