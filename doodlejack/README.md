# Doodlejack

A multiplayer drawing and guessing game for 2 to 12 friends. One draws, the rest guess, or spend ink on wrecking the drawing. No sign-up, nothing to install.

- **Pranks:** guess right to earn ink, then flip the artist's canvas, shake it, hide the ink, mix up the colours or swap the pen for a fat marker.
- **Faker round:** everyone adds one line to the same drawing, but one player only knows the category.
- **Gallery:** every drawing replays at the end and can be saved as a GIF.
- **Computer players** fill empty seats, or play a whole game with you.

## Put it online

This game is one folder of the whole site and shares its connection code (`../shared/net.js`) and fonts with the others, so it goes online with the site: see the [main README](../README.md). On your own computer, run `npx wrangler dev` at the top of the repository.

## How players connect

The person who starts a room is its host. Their browser runs the rules, and the others connect straight to it with WebRTC. If the host leaves, the next player takes over the room with the scores intact.

Players first meet on the site's own room server, which works on any network, and move to a direct line when their browsers find one. `../shared/net.js` explains how.

The host's browser knows the secret word, so a technical host could peek. That is fine among friends. Public rooms with strangers would need the rules to run on a server; `engine.js` has no browser code, so it can move there as it is.

## What each file does

| File | Job |
| --- | --- |
| `engine.js` | The rules: turns, guesses, scores, pranks, faker rounds, and what each player may see. |
| `words.js` | The words, grouped by category. |
| `net.js` | Connecting players. The work is in `../shared/net.js`. |
| `ink.js` | The canvas: drawing, fill, undo, replays and the GIF maker. |
| `bots.js`, `doodles.js` | Computer players and the pictures they can draw. |
| `faces.js`, `sound.js` | Player faces and icons (SVG), and sounds made in code. |
| `main.js` | Screens, the pen, chat, and running the room as host. |
| `config.js` | Settings: player limit. |
| `test.js` | Plays 200 whole games to check the rules: `node test.js` |
