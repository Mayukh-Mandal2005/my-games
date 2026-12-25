# Humbug

A multiplayer bluffing trivia game for 2 to 10 friends. Everyone invents a fake answer to a strange but true question, then votes for the real one. No sign-up, nothing to install.

- **Points:** 100 for finding the truth, 50 for each person your lie fools. The last question counts double.
- **I'm certain:** double your points if you are right, lose 50 if you are not, and pay the liar double.
- **Questions about you:** some rounds are about one of the players. They answer truthfully, the rest invent.
- **Warm-up:** when somebody in the room has never played, the first question only asks them to find the truth. After that they write lies too.
- **Ready-made lies:** each person is offered one or two to tap, for half points, while there are enough to go round.
- **The reveal** shows one answer at a time: who believed it, then that it was a humbug, and the truth last.
- **The best lies** are kept for the end and can be saved as pictures.
- **Computer players** fill empty seats, or play a whole game with you.

## Put it online

This game is one folder of the whole site and shares its connection code (`../shared/net.js`) and fonts with the others, so it goes online with the site: see the [main README](../README.md). On your own computer, run `npx wrangler dev` at the top of the repository.

## How players connect

The person who starts a room is its host. Their browser runs the rules, and the others connect straight to it with WebRTC. If the host leaves or refreshes, the game carries on with the scores intact.

Players first meet on the site's own room server, which works on any network, and move to a direct line when their browsers find one. `../shared/net.js` explains how.

The answers are in `questions.js`, which every browser downloads, so a determined friend could look them up. Public rooms with strangers would need the questions and rules on a server; `engine.js` has no browser code, so it can move there as it is.

## What each file does

| File | Job |
| --- | --- |
| `questions.js` | 82 questions with sources, and 14 "about you" questions. Add your own in the same shape. |
| `engine.js` | The rules: writing, voting, scoring, and what each player may see. |
| `bots.js` | Computer players. |
| `net.js` | Connecting players. The work is in `../shared/net.js`. |
| `main.js` | Screens, the reveal, and running the room as host. |
| `faces.js`, `sound.js` | The sweets with faces (SVG), and sounds made in code. |
| `config.js` | Settings: player limit. |
| `test.js` | Checks the questions and plays 300 whole games: `node test.js` |
