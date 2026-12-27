# Me Again

Ten-second fights in the neon rain for up to 6 friends. After every round time runs backwards, and everyone's past selves come back and do exactly what they did before. Round 1 has 4 people in the street. Round 6 has 24. No sign-up, nothing to install.

- **The one rule:** every you still standing when the clock hits zero is a point. So keep your past selves alive, and stop the others before they shoot.
- **Controls:** WASD or arrows to move, aim with the mouse and click to shoot, Space to dash. Shots pass through you while you dash. On a phone, drag to move; Shoot aims for you. Without a mouse, press J, F, X or Enter to shoot with the same help.
- **The red mark** is on whoever shot one of your past selves last time, and will do it again. Get them first and that past self lives. The small +2 next to each score is what that player would get if the clock stopped now. On a small screen, arrows at the edge point to people out of sight.
- **Five shots a round.** They bounce off one wall.
- **Been hit?** Keep playing. What you do is still recorded, so if a later you stops that shot, the rest of it counts.
- **Fight yourself:** a game for one. Smash every lamp in ten seconds while all your earlier rounds shoot at you. The street and lamps change every day and are the same for everyone.
- **Computer players** fill empty seats, or play a whole match with you. While you are the only person, they start gently and get better each round.

## Put it online

This game is one folder of the whole site and shares its connection code (`../shared/net.js`) and fonts with the others, so it goes online with the site: see the [main README](../README.md). On your own computer, run `npx wrangler dev` at the top of the repository.

## How past selves work

While you play, the host writes down where you are 20 times a second, plus the exact moment, place and direction of each shot. That recording (a "tape") is your past self. In the next round it is simply played back. Nothing about who gets hit is stored: hits are worked out again every time, which is why saving somebody changes what happens next.

A tape is about 1.5 KB, and everyone receives each one once. After that a past self costs a single number in each network update, so a crowded last round is as light on the network as the first.

## How players connect

The person who starts a room is its host. Their browser runs the match and sends everyone the positions 20 times a second, straight over WebRTC. If the host leaves, the next player takes over with the scores and past selves intact.

Each guest's browser also runs the same world a moment ahead with its own controls, so you move at once. When the host's version arrives, it rewinds, replays and eases away any difference (`sync.js`).

Players first meet on the site's own room server, which works on any network, and move to a direct line when their browsers find one. `../shared/net.js` explains how.

The host's browser decides everything, so a technical host could cheat. That is fine among friends. Public rooms with strangers would need `sim.js` and `game.js` to run on a server; they have no browser code, so they can move there as they are.

## What each file does

| File | Job |
| --- | --- |
| `sim.js` | The world: moving, shots, dashes, streets, and the tapes. 60 steps a second. |
| `game.js` | The rules: players, rounds, points. `Game` is for everyone, `Alone` is fighting yourself. |
| `bots.js` | Computer players, and the aiming help. |
| `sync.js` | Hides network delay for guests. |
| `net.js` | Connecting players. The work is in `../shared/net.js`. |
| `umbrellas.js` | The eight umbrellas. |
| `street.js` | The road, shops, signs and reflections, drawn once per street. |
| `view.js` | Everything that moves, drawn on one 2D canvas. |
| `sound.js` | Sounds and music made in code. Each round adds a part to the tune. |
| `main.js` | Menus, controls, the frame loop, and running the room as host. |
| `config.js` | Settings: player limit. |
| `test.js` | Plays whole matches and simulates bad connections: `node test.js` |
