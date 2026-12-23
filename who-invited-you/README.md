# Who Invited You?

A multiplayer hide-in-the-crowd game for 2 to 10 friends, set at a wedding. One player is Aunty. The others are gatecrashers who look exactly like the computer-run guests. No sign-up, nothing to install.

- **Gatecrashers** have a secret list of four pranks. Stand at each spot for a few seconds, then slip out of the gate.
- **Aunty** walks up to anyone acting odd and asks "Who invited you?" Five wrong guesses and she loses.
- **Dances, photos and power cuts** test the crowd: everybody dances, everybody freezes, or nobody can see.
- **Caught players stay in** as cousins who can point at suspects. Late arrivals join the same way.
- **Computer players** fill empty seats, or play a whole game with you.

Click or tap to walk, or hold to steer. Arrow keys or WASD also work, with Space for the big button.

## Put it online with GitHub Pages

1. Upload everything in this folder to a public GitHub repository.
2. Open the repository's Settings, then Pages. Under "Branch" choose `main` and `/ (root)`, and save.
3. After a minute or two the game is live at `https://<your-username>.github.io/<repository-name>/`.

Any other static host works too. There is nothing to build. On your own computer, run `npx serve` in this folder.

## How players connect

The person who starts a room is its host. Their browser runs the rules, and the others connect straight to it with WebRTC. PeerJS's free public service only introduces the browsers to each other. If the host leaves, another player takes over, the scores are kept and the round starts again.

- The host sends everybody's position 10 times a second, at 5 characters a person. That is about 3 KB a second for each player.
- Your own character moves at once on your screen. The host is told each corner you turn and walks the same line.
- Nobody's screen is told which guests are human. Only the host's browser knows, so a technical host could peek. That is fine among friends. Public rooms with strangers would need `engine.js` to run on a server; it has no browser code, so it can move as it is.

Some strict networks (certain offices, colleges and mobile carriers) block direct connections. The fix is the small relay in `server/`. Set `relay` in `config.js` to use it.

## What each file does

| File | Job |
| --- | --- |
| `map.js` | The courtyard: spots, obstacles, walking and finding a way around. |
| `engine.js` | The rules: rounds, pranks, accusations, scores, the crowd's behaviour, and what each player may see. |
| `bots.js` | Computer players, as gatecrasher, Aunty and cousin. |
| `net.js` | Connecting players: direct (WebRTC), your own relay (WebSocket), or inside Claude. |
| `art.js` | Every picture, drawn in code. |
| `scene.js` | Smooths the positions that arrive and paints each frame. |
| `sound.js` | The band and the sound effects, made in code. |
| `main.js` | Screens, controls, and running the room as host. |
| `config.js` | Settings: relay address, player limit. |
| `test.js` | Checks the rules and plays 60 whole games: `node test.js` |
| `vendor/` | PeerJS 1.5.5 (MIT licence), the only library. |
| `server/` | The optional relay for Cloudflare Workers. |
