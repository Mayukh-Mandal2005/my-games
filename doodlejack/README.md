# Doodlejack

A multiplayer drawing and guessing game for 2 to 12 friends. One draws, the rest guess, or spend ink on wrecking the drawing. No sign-up, nothing to install.

- **Pranks:** guess right to earn ink, then flip the artist's canvas, shake it, hide the ink, mix up the colours or swap the pen for a fat marker.
- **Faker round:** everyone adds one line to the same drawing, but one player only knows the category.
- **Gallery:** every drawing replays at the end and can be saved as a GIF.
- **Computer players** fill empty seats, or play a whole game with you.

## Put it online with GitHub Pages

1. Upload everything in this folder to a public GitHub repository.
2. Open the repository's Settings, then Pages. Under "Branch" choose `main` and `/ (root)`, and save.
3. After a minute or two the game is live at `https://<your-username>.github.io/<repository-name>/`.

Any other static host works too. There is nothing to build. On your own computer, run `npx serve` in this folder; opening `index.html` directly also works, but invite links will not.

## How players connect

The person who starts a room is its host. Their browser runs the rules, and the others connect straight to it with WebRTC. PeerJS's free public service only introduces the browsers to each other. If the host leaves, the next player takes over the room with the scores intact.

Some strict networks (certain offices, colleges and mobile carriers) block direct connections. The fix is the small relay in `server/`: every message then goes through a normal secure web connection. Set `relay` in `config.js` to use it.

The host's browser knows the secret word, so a technical host could peek. That is fine among friends. Public rooms with strangers would need the rules to run on a server; `engine.js` has no browser code, so it can move there as it is.

## What each file does

| File | Job |
| --- | --- |
| `engine.js` | The rules: turns, guesses, scores, pranks, faker rounds, and what each player may see. |
| `words.js` | The words, grouped by category. |
| `net.js` | Connecting players: direct (WebRTC), your own relay (WebSocket), or inside Claude. |
| `ink.js` | The canvas: drawing, fill, undo, replays and the GIF maker. |
| `bots.js`, `doodles.js` | Computer players and the pictures they can draw. |
| `faces.js`, `sound.js` | Player faces and icons (SVG), and sounds made in code. |
| `main.js` | Screens, the pen, chat, and running the room as host. |
| `config.js` | Settings: relay address, player limit. |
| `test.js` | Plays 200 whole games to check the rules: `node test.js` |
| `vendor/` | PeerJS 1.5.5 (MIT licence), the only library. |
| `server/` | The optional relay for Cloudflare Workers. |
