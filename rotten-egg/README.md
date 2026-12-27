# Rotten Egg

A last one standing party game for 2 to 12 friends. Everyone plays the same mini-game of about ten seconds, the worst player loses a life, and the last egg standing wins. No sign-up, nothing to install.

- **Twelve mini-games:** crack an egg, flip it on time, stop a clock you cannot see, count chicks, find the odd egg, tap numbers in order, balance on a spoon, catch falling eggs, cut a shape in half, draw a circle, sneak past a fox, follow the cup.
- **No rules to read:** before each mini-game a card in the middle shows the rules, a hand doing it, a countdown and what is at stake, with the rest blurred. Results are a list from best to worst, with the worst one in red. A new room starts with the three simplest games.
- **Knocked out is not over:** fried eggs keep playing. They throw yolk on a survivor's screen each round, and the one that beats the most survivors hatches back in once per match (with four or more players).
- **Computer players** fill empty places, or play a whole match with you. The first match alone is gentle, and they hurry up once every person has finished. Alone with them, the match ends the moment you are out, so you can start again at once.
- **No waiting around:** the next game starts as soon as everybody has pressed the button. The browser remembers which mini-games you know, so a returning player alone gets a new order straight away.

## Put it online

This game is one folder of the whole site and shares its connection code (`../shared/net.js`) and fonts with the others, so it goes online with the site: see the [main README](../README.md). On your own computer, run `npx wrangler dev` at the top of the repository.

## How it works

The person who starts a room is its host. Their browser runs the rules, and the others connect straight to it with WebRTC. If the host leaves, the next player takes over and the match carries on.

**Slow connections are fair.** The host sends only the name of the mini-game and a random seed, so everyone gets the same puzzle. Each device runs the game and times it by itself, then sends one number. The host waits three extra seconds for late results.

That also means a technical player could send a false result. That is fine among friends. Public rooms with strangers would need checks on a server.

Players first meet on the site's own room server, which works on any network, and move to a direct line when their browsers find one. `../shared/net.js` explains how.

## What each file does

| File | Job |
| --- | --- |
| `games.js` | The twelve mini-games. To add one, add an entry here. |
| `engine.js` | The rules: rounds, lives, knockouts, yolk, hatching back in. No browser code. |
| `stage.js` | Runs a mini-game on the canvas: clock, touch, mouse, keys. |
| `main.js` | Screens, menus, and running the room as host. |
| `net.js` | Connecting players. The work is in `../shared/net.js`. |
| `bots.js`, `faces.js`, `sound.js` | Computer players, the egg characters (SVG), and sounds made in code. |
| `config.js` | Settings: player limit. |
| `test.js` | Checks the rules and plays 300 whole matches: `node test.js` |
