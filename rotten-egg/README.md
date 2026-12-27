# Rotten Egg

A last one standing party game for 2 to 12 friends. Everyone plays the same mini-game of about ten seconds, the worst player loses a life, and the last egg standing wins. No sign-up, nothing to install.

- **Twenty mini-games:** crack an egg, flip it on time, stop a clock you cannot see, count chicks, find the odd egg, tap numbers in order, balance on a spoon, catch falling eggs, cut a shape in half, draw a circle, sneak past a fox, follow the cup, whack weasels, pour to a line, fly through gaps, stack trays, sling an egg into a nest, copy the hen, dodge frying pans, find the pairs. The last four are locked: they open after 5, 10, 15 and 20 matches (add `?all` to the address to open them all for testing), and whoever has opened one brings it along for the whole room.
- **No rules to read:** before each mini-game a card in the middle shows the rules, a hand doing it, a countdown and what is at stake, with the rest blurred. Results are a list from best to worst, with the worst one in red. A new room starts with the three simplest games.
- **Knocked out is not over:** fried eggs keep playing. They throw yolk on a survivor's screen each round, and the one that beats the most survivors hatches back in once per match (with four or more players).
- **Computer players** fill empty places, or play with you alone. That is a climb: win a level to open the next, with harder players each time and a boss every fifth level (`EGG.level` in `bots.js`). They behave like people: good at some games and bad at others, nervous on the last life, blinded by yolk, with a grudge against whoever threw it, and they talk (`TALK` in `bots.js`). They hurry up once every person has finished. Alone with them, the match ends the moment you are out, so you can start again at once.
- **Something to come back for:** your level, your best result in each mini-game and the matches you have played are kept in your browser.
- **Hatching:** every finished match gives an egg to crack open, with a new shell, pattern, face or hat inside. Some are rare. Tap your egg on the start screen to dress it.
- **The crown and the stink:** the winner wears a crown through the next match, and the first one out smells rotten, with flies.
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
| `games.js` | The twenty mini-games. To add one, add an entry here. |
| `engine.js` | The rules: rounds, lives, knockouts, yolk, hatching back in. No browser code. |
| `stage.js` | Runs a mini-game on the canvas: clock, touch, mouse, keys. |
| `main.js` | Screens, menus, and running the room as host. |
| `net.js` | Connecting players. The work is in `../shared/net.js`. |
| `closet.js` | What a player has hatched, what comes out of an egg, and the screens to open one and dress up. |
| `bots.js`, `faces.js`, `sound.js` | Computer players, the egg characters (SVG), and sounds made in code. |
| `config.js` | Settings: player limit. |
| `test.js` | Checks the rules and plays 300 whole matches: `node test.js` |
