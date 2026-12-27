# Four Idiots, One Body

A co-op browser game for 1 to 8 friends. Each friend moves one arm or leg of the same man, from their own phone or computer, and together you get him through the day. When he falls over, the game says whose fault it was. No sign-up, nothing to install.

- **Controls:** drag anywhere to pull your limb, let go to put it down. With a mouse it is the same. On a keyboard, use the arrow keys or WASD, and Space for the next limb if you have several.
- **Legs** take turns: with both feet in the air he falls. **Arms** reach, carry, stop traffic, and keep the balance when stretched to the other side.
- **The day** is five jobs out of eleven, drawn from a shuffled bag, so any job can come first and none comes back until all have been played: slap the alarm, cross the road, eat golgappas from two sellers at once, carry the chai, climb a wall for the kite, slap the mosquito (which likes to sit on him), score three goals (a full swing takes the keeper with it), save the window from the cricket ball (swing at the last moment for four or six), ride the local bus, break the dahi handi, survive the wedding. Up to three stars each.
- **Twists:** from the second job on, about every second one is different: the floor is ice, gravity is on holiday, there is a power cut, his hands are huge, or the limbs keep changing hands.
- **Surprises** come at random moments in every job: Mummy calls (a hand has to hold the phone to his ear before she throws her slipper), he has to sneeze, an earthquake, a gust of wind, an itch that another limb has to scratch, a power cut, everybody's limbs swapped.
- **Today's job:** one job a day (India time), the same for everyone, with the same twist and the same surprises, played alone or in a room. It ends with a score you can send to friends. Your best of the day stays in your browser.
- **Outfits:** stars from every job add up, and buy him shades (4), a cap (10), a pagdi (18), a garland (28), a sherwani (40) and a crown (60). The newest one goes on by itself, and anyone in a room can change what he wears.
- **Video:** at the end, the worst fall can be saved or sent as a video of a few seconds. It is made on the device; nothing is uploaded.
- **Secret traitor:** with three or more people, the host can switch it on. One of them secretly has to cause three disasters. At the end everybody votes.
- **Replays** of the day's worst falls run at the end. Each browser keeps its own; nothing is sent.
- **Limbs change hands** before every job.
- **1 player** moves all four limbs, **2 or 3** share them out, and **from the fifth player** two people pull the same limb, which goes to the middle. The host can also add computer players.

## Put it online

This game is one folder of the whole site and shares its connection code (`../shared/net.js`) and fonts with the others, so it goes online with the site: see the [main README](../README.md). On your own computer, run `npx wrangler dev` at the top of the repository.

## How it works

The person who starts a room is its host. Their browser runs the body 60 steps a second and sends it to everyone 20 times a second, over a direct line (WebRTC) where there is one, so our server seldom carries game traffic.

Players send only where their finger pulls: `[held, x, y]` per limb, measured from the shoulder or hip. Each guest's browser also runs the same body a moment ahead with its own finger, so your limb answers at once. When the host's version arrives it goes back, replays, and eases away any difference (`sync.js`).

The body is seven moving points (hips, chest, head, two hands, two feet) joined by springs. Muscles are only so strong and every limb has weight, so a hard swing also moves the body. Elbows, knees, fingers and the belly that keeps wobbling are worked out only for drawing (`man.js`). Standing on one foot turns him into an upside-down pendulum: weight away from the foot tips him, a stretched arm pulls him back, and it gets harder the longer you wait. When he falls, the muscles let go, and the seven points fall as seven weights tied together, with joints that bend only so far.

The picture is flat 2D on one canvas, printed like an old matchbox label: each place gets two or three tints of one ink, and only the man's four limbs are in full colour, so you can find yours. Everything is drawn in code, so there are no pictures to download. A hand is always where your finger is, because the game itself is flat too. If a phone can't keep up, the picture gets a little softer.

Players first meet on the site's own room server, which works on any network, and move to a direct line when their browsers find one. `../shared/net.js` explains how.

The host's browser decides everything, so a technical host could cheat. That is fine among friends.

## What each file does

| File | Job |
| --- | --- |
| `sim.js` | The body, the balance, the eleven jobs, the twists and the surprises. No browser code. Start reading at `step`. |
| `game.js` | The rules: players, who moves what, the bag of jobs, stars, blame, the traitor and the vote. |
| `bots.js` | Computer players, one small brain per limb and job. |
| `sync.js` | Hides network delay for guests. |
| `net.js` | Connecting players. The work is in `../shared/net.js`. |
| `pen.js` | The inks and the basic shapes everything is drawn with, and the bystanders. |
| `man.js` | The man: turns the seven points into a body with elbows, knees and a face, and the things he carries. |
| `places.js` | The eleven places. |
| `view.js` | Where the camera looks (`FRAME`, and `SLIM` for upright screens), what he does with his arms after a job, and the rings, words and names on top. |
| `sound.js` | Sounds and the wedding band, made in code. |
| `main.js` | Menus, pulling limbs, the frame loop, the replays, and running the room as host. |
| `config.js` | Settings: player limit. |
| `test.js` | Plays 40 whole days, checks the surprises, the traitor and today's job, and simulates bad connections: `node test.js` |
