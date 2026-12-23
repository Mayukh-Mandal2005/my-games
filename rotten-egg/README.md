# Rotten Egg

A last one standing party game for 2 to 12 friends. Everyone plays the same mini-game of about ten seconds, the worst egg cracks, and the last egg standing wins. No sign-up, nothing to install.

- **Twelve mini-games:** crack an egg, flip it on time, stop a clock you cannot see, count chicks, find the odd egg, tap numbers in order, balance on a spoon, catch falling eggs, cut a shape in half, draw a circle, sneak past a fox, follow the cup.
- **Knocked out is not over:** fried eggs keep playing. They throw yolk on a survivor's screen each round, and the one that beats the most survivors hatches back in once per match (with four or more players).
- **Computer players** fill empty places, or play a whole match with you.

## Put it online with GitHub Pages

1. Upload everything in this folder to a public GitHub repository.
2. Open the repository's Settings, then Pages. Under "Branch" choose `main` and `/ (root)`, and save.
3. After a minute or two the game is live at `https://<your-username>.github.io/<repository-name>/`.

Any other static host works too. There is nothing to build. On your own computer, run `npx serve` in this folder.

## How it works

The person who starts a room is its host. Their browser runs the rules, and the others connect straight to it with WebRTC. PeerJS's free public service only introduces the browsers to each other. If the host leaves, the next player takes over and the match carries on.

**Slow connections are fair.** The host sends only the name of the mini-game and a random seed, so everyone gets the same puzzle. Each device runs the game and times it by itself, then sends one number. The host waits three extra seconds for late results.

That also means a technical player could send a false result. That is fine among friends. Public rooms with strangers would need checks on a server.

Some strict networks block direct connections. The fix is the small relay in `server/`: set `relay` in `config.js` to use it.

## What each file does

| File | Job |
| --- | --- |
| `games.js` | The twelve mini-games. To add one, add an entry here. |
| `engine.js` | The rules: rounds, shells, knockouts, yolk, hatching back in. No browser code. |
| `stage.js` | Runs a mini-game on the canvas: clock, touch, mouse, keys. |
| `main.js` | Screens, menus, and running the room as host. |
| `net.js` | Connecting players: direct (WebRTC), your own relay (WebSocket), or inside Claude. |
| `bots.js`, `faces.js`, `sound.js` | Computer players, the egg characters (SVG), and sounds made in code. |
| `config.js` | Settings: relay address, player limit. |
| `test.js` | Checks the rules and plays 300 whole matches: `node test.js` |
| `vendor/` | PeerJS 1.5.5 (MIT licence), the only library. |
| `server/` | The optional relay for Cloudflare Workers. |
