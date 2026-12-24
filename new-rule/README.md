# New Rule

A colour fight on an Indian terrace for up to 8 friends. The first one out of each round adds a rule for everyone, and every rule stays until the match ends. By round 8 nobody knows what is going on, and the losers caused it. No sign-up, nothing to install.

- **Controls:** A and D to run, W or Space to jump (twice for a double jump), S to drop through a washing line, mouse to aim and shoot. Without a mouse, F or Enter shoots at the closest person. On a phone: left thumb to move, right thumb to tap (shoot) or drag (aim).
- **Rounds:** last one standing gets 3 points, and each person you soak is 1 point. After 40 seconds the street floods, so rounds stay short.
- **The rule:** the first one out picks one of two signs, or writes their own: "[Jump] and [you grow]". There are 21 rules about the place and 84 of the write-your-own kind.
- **Out?** You fly a kite over the terrace and blow the others about.
- **Computer players** fill empty seats, or play a whole match with you.

## Put it online

It is a folder of plain files with nothing to build, so any static host works, including Cloudflare Pages and GitHub Pages. On your own computer, run `npx serve` in this folder.

## How players connect

The person who starts a room is its host. Their browser runs the match and sends everyone the positions 20 times a second, straight over WebRTC. PeerJS's free public service only introduces the browsers to each other. If the host leaves, the next player takes over with the points and the rules intact.

Each guest's browser also runs the same physics a moment ahead with its own controls, so your person answers at once. When the host's version arrives, it rewinds, replays and eases away any difference (`sync.js`).

Some strict networks block direct connections. The fix is the small relay in `server/` (it needs a service with WebSockets, such as Cloudflare Workers); set `relay` in `config.js` to use it.

The host's browser decides everything, so a technical host could cheat. That is fine among friends. Public rooms with strangers would need `sim.js` and `game.js` to run on a server; they have no browser code, so they can move there as they are.

## What each file does

Reading them in this order works well.

| File | Job |
| --- | --- |
| `rules.js` | The list of rules, and the words on each sign. |
| `maps.js` | The five terraces, as lists of numbers. |
| `sim.js` | The physics, and what each rule does. 60 steps a second. |
| `game.js` | The match: players, rounds, points, who writes the next rule. |
| `bots.js` | Computer players. |
| `sync.js` | Hides network delay for guests. |
| `net.js` | Connecting browsers: WebRTC, or your own relay (WebSocket). |
| `room.js` | Hosting, joining, coming back after a refresh, taking over from a host who left. |
| `input.js` | Keyboard, mouse and touch, turned into one small set of controls. |
| `art.js` | All the drawing, on one 2D canvas. |
| `sound.js` | Sounds made in code. |
| `main.js` | Menus, signs, messages and the frame loop. |
| `config.js` | Settings: relay address, player limit. |
| `test.js` | Plays 40 matches, tries every rule, simulates bad connections: `node test.js` |
| `vendor/` | PeerJS 1.5.5 (MIT licence), the only library. |
| `server/` | The optional relay for Cloudflare Workers. |

## Add your own rule

1. Add a line to `PLACE` in `rules.js`, for example `tiny: 'Everyone is tiny'`. It can now turn up as a card.
2. Make it do something in `sim.js`. Inside `step` and the functions it calls, `law.place.tiny` is true while the sign is up.
3. Run `node test.js`, which tries every rule in the list.
