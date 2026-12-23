# Humbug

A multiplayer bluffing trivia game for 2 to 10 friends. Everyone invents a fake answer to a strange but true question, then votes for the real one. No sign-up, nothing to install.

- **Points:** 100 for finding the truth, 50 for each person your lie fools. The last question counts double.
- **I'm certain:** double your points if you are right, lose 50 if you are not, and pay the liar double.
- **Questions about you:** some rounds are about one of the players. They answer truthfully, the rest invent.
- **Borrow a lie:** stuck players can take a ready-made one for half points.
- **The best lies** are kept for the end and can be saved as pictures.
- **Computer players** fill empty seats, or play a whole game with you.

## Put it online with GitHub Pages

1. Upload everything in this folder to a public GitHub repository.
2. Open the repository's Settings, then Pages. Under "Branch" choose `main` and `/ (root)`, and save.
3. After a minute or two the game is live at `https://<your-username>.github.io/<repository-name>/`.

Any other static host works too. There is nothing to build. On your own computer, run `npx serve` in this folder.

## How players connect

The person who starts a room is its host. Their browser runs the rules, and the others connect straight to it with WebRTC. PeerJS's free public service only introduces the browsers to each other. If the host leaves or refreshes, the game carries on with the scores intact.

Some strict networks (certain offices, colleges and mobile carriers) block direct connections. The fix is the small relay in `server/`. Set `relay` in `config.js` to use it.

The answers are in `questions.js`, which every browser downloads, so a determined friend could look them up. Public rooms with strangers would need the questions and rules on a server; `engine.js` has no browser code, so it can move there as it is.

## What each file does

| File | Job |
| --- | --- |
| `questions.js` | 82 questions with sources, and 14 "about you" questions. Add your own in the same shape. |
| `engine.js` | The rules: writing, voting, scoring, and what each player may see. |
| `bots.js` | Computer players. |
| `net.js` | Connecting players: direct (WebRTC), your own relay (WebSocket), or inside Claude. |
| `main.js` | Screens, the reveal, and running the room as host. |
| `faces.js`, `sound.js` | The sweets with faces (SVG), and sounds made in code. |
| `config.js` | Settings: relay address, player limit. |
| `test.js` | Checks the questions and plays 300 whole games: `node test.js` |
| `vendor/` | PeerJS 1.5.5 (MIT licence), the only library. |
| `server/` | The optional relay for Cloudflare Workers. |
