# Four Idiots, One Body

A co-op browser game for 1 to 8 friends. Each friend moves one arm or leg of the same man, from their own phone or computer, and together you get him through the day. When he falls over, the game says whose fault it was. No sign-up, nothing to install.

- **Controls:** drag anywhere to pull your limb, let go to put it down. With a mouse it is the same. On a keyboard, use the arrow keys or WASD, and Space for the next limb if you have several.
- **Legs** take turns: with both feet in the air he falls. **Arms** reach, carry, stop traffic, and keep the balance when stretched to the other side.
- **The day** starts with slapping the alarm and ends with surviving the wedding dance. The three jobs between them come out of a bag, so the next day is different: cross the road, eat golgappas from two sellers at once, carry the chai, climb a wall for the kite, slap the mosquito (which likes to sit on him). Up to three stars each.
- **Surprises:** Mummy calls, and a hand has to hold the phone to his ear before she throws her slipper. Or he has to sneeze: both feet down, or a hand on his nose.
- **Secret traitor:** with three or more people, the host can switch it on. One of them secretly has to cause three disasters. At the end everybody votes.
- **Replays** of the day's worst falls run at the end. Each browser keeps its own; nothing is sent.
- **Limbs change hands** before every job.
- **1 player** moves all four limbs, **2 or 3** share them out, and **from the fifth player** two people pull the same limb, which goes to the middle. The host can also add computer players.

## Put it online

This game is one folder of the whole site and shares its connection code (`../shared/net.js`) and fonts with the others, so it goes online with the site: see the [main README](../README.md). On your own computer, run `npx wrangler dev` at the top of the repository.

## How it works

The person who starts a room is its host. Their browser runs the body 60 steps a second and sends it to everyone 20 times a second, over a direct line (WebRTC) where there is one, so our server seldom carries game traffic.

Players send only where their finger pulls: `[held, x, y]` per limb, measured from the shoulder or hip. Each guest's browser also runs the same body a moment ahead with its own finger, so your limb answers at once. When the host's version arrives it goes back, replays, and eases away any difference (`sync.js`).

The body is seven moving points (hips, chest, head, two hands, two feet) joined by springs. Elbows and knees are worked out only for drawing. Standing on one foot turns him into an upside-down pendulum: weight away from the foot tips him, a stretched arm pulls him back, and it gets harder the longer you wait. When he falls, the springs go slack and gravity does the rest.

Players first meet on the site's own room server, which works on any network, and move to a direct line when their browsers find one. `../shared/net.js` explains how.

The host's browser decides everything, so a technical host could cheat. That is fine among friends.

## What each file does

| File | Job |
| --- | --- |
| `sim.js` | The body, the balance, the seven jobs and the surprises. No browser code. Start reading at `step`. |
| `game.js` | The rules: players, who moves what, which jobs, stars, blame, the traitor and the vote. |
| `bots.js` | Computer players, one small brain per limb and job. |
| `sync.js` | Hides network delay for guests. |
| `net.js` | Connecting players. The work is in `../shared/net.js`. |
| `view.js` | All the drawing, on one 2D canvas. |
| `sound.js` | Sounds and the wedding band, made in code. |
| `main.js` | Menus, pulling limbs, the frame loop, the replays, and running the room as host. |
| `config.js` | Settings: player limit. |
| `test.js` | Plays 24 whole days, checks the surprises and the traitor, and simulates bad connections: `node test.js` |
