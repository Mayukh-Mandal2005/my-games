# Four Idiots, One Body

A co-op browser game for 1 to 8 friends. Each friend moves one arm or leg of the same man, from their own phone or computer, and together you get him through the day. When he falls over, the game says whose fault it was. No sign-up, nothing to install.

- **Controls:** drag anywhere to pull your limb, let go to put it down. With a mouse it is the same. On a keyboard, use the arrow keys or WASD, and Space for the next limb if you have several.
- **Legs** take turns: with both feet in the air he falls. **Arms** reach, carry, stop traffic, and keep the balance when stretched to the other side.
- **The day:** slap the alarm, cross the road, carry the chai, climb a wall for the kite, survive the wedding dance. Up to three stars each.
- **Limbs change hands** before every job.
- **1 player** moves all four limbs, **2 or 3** share them out, and **from the fifth player** two people pull the same limb, which goes to the middle. The host can also add computer players.

## Put it online

It is a static site with nothing to build. It works on GitHub Pages, on Vercel (import the repository, framework preset "Other", no build command) and on any other static host. On your own computer, run `npx serve` in the folder above and open `/four-idiots/`.

## How it works

The person who starts a room is its host. Their browser runs the body 60 steps a second and sends it to everyone 20 times a second, straight over WebRTC. PeerJS's free public service only introduces the browsers to each other, so Vercel or GitHub Pages never carries game traffic. If the host leaves, the next player takes over, keeps the stars and restarts the current job.

Players send only where their finger pulls: `[held, x, y]` per limb, measured from the shoulder or hip. Each guest's browser also runs the same body a moment ahead with its own finger, so your limb answers at once. When the host's version arrives it goes back, replays, and eases away any difference (`sync.js`).

The body is seven moving points (hips, chest, head, two hands, two feet) joined by springs. Elbows and knees are worked out only for drawing. Standing on one foot turns him into an upside-down pendulum: weight away from the foot tips him, a stretched arm pulls him back, and it gets harder the longer you wait. When he falls, the springs go slack and gravity does the rest.

Some strict networks block direct connections. The small relay in `../dunkem/server` works for this game too: deploy it and set `relay` in `config.js`.

The host's browser decides everything, so a technical host could cheat. That is fine among friends.

## What each file does

| File | Job |
| --- | --- |
| `sim.js` | The body, the balance and the five jobs. No browser code. Start reading at `step`. |
| `game.js` | The rules: players, who moves what, stars, blame. |
| `bots.js` | Computer players, one small brain per limb and job. |
| `sync.js` | Hides network delay for guests. |
| `net.js` | Connecting players: WebRTC, or your own relay (WebSocket). |
| `view.js` | All the drawing, on one 2D canvas. |
| `sound.js` | Sounds and the wedding band, made in code. |
| `main.js` | Menus, pulling limbs, the frame loop, and running the room as host. |
| `config.js` | Settings: relay address, player limit. |
| `test.js` | Plays 16 whole days and simulates bad connections: `node test.js` |
| `vendor/` | PeerJS 1.5.5 (MIT licence), the only library. |
