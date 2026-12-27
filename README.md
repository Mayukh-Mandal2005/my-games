# Game Over Bhai

Free browser games. The games are plain files, and a small Cloudflare server in `server/` runs the live parts. There is no framework, and nothing to build by hand.

| Folder | What it does for every game |
| --- | --- |
| `server/` | The live parts: `worker.js` answers the live addresses, `rooms.js` is one multiplayer room |
| `pack.mjs` | Runs by itself on every push: puts each page's scripts and styles inside the page |
| `shared/` | `net.js` connects the players of a room; `rooms-ui.js` gives every start screen the same "Create a room" and "Join a room"; `version.js` notices when two friends have different versions of a game; `home.js` is the house button that leads back to the main page, and asks first during a game; `offline.js` rests the buttons for rooms with friends while there is no internet; also the fonts, and PeerJS as a backup. |
| `sw.js` | Runs in the visitor's browser: saves the games and opens them without internet |
| `_headers` | Security rules and caching, sent with every file |

| Folder | Game |
| --- | --- |
| `new-rule/` | Arena fight where losers add the rules |
| `me-again/` | Ten-second fights where your past selves come back; also a daily game for one |
| `four-idiots/` | Co-op: each friend moves one limb of the same man |
| `doodlejack/` | Draw and guess, with sabotage |
| `paper-knuckles/` | Draw a fighter and battle |
| `humbug/` | Bluff trivia |
| `who-invited-you/` | Hide in the crowd at a wedding |
| `rotten-egg/` | Last-one-standing mini-games |
| `dunkem/` | Bumper car battle |
| `pile-up/` | One shared tower a day, climbed on the bodies of those who tried |
| `drowned-bells/` | Turn-based strategy, alone or against a friend: on one device, or each on their own |
| `ring-and-run/` | 3D runner (single player) |

The home page is `index.html`, with everything else in `home/`: `style.css`, `main.js` (buttons and links), `crew.js` (the living symbol), `ripples.js` (the colour rings behind it), `app.js` (the Install button) `flow.js` (what happens when the page scrolls or a genre is chosen) and `clips.js` (the moving pictures). To add a game, copy one of the cards in `index.html`, give it a colour (`--c`) and its genres (`data-genres`), put an 800x600 picture in `thumbs/`, add `data-clip` if there is also a clip (`thumbs/<game>.mp4`: about 4 seconds of real play, 560x420, no sound, under 300 KB), and optionally give the crew a scene in `home/crew.js`. For the preview people see when a link is posted, copy the `og:` lines from another game's page and run `node share-pictures.mjs <game>`, which makes `share/<game>.jpg` from the card.

To change the site's name everywhere: `node site-name.mjs "New Name"`. Add the new address at the end if that changes too.

To run on your computer: `npx wrangler dev`, then open the address it prints. That runs the server too.

To check the rules of a game: `node test.js` in its folder.

To put the whole site on Cloudflare, with the shared tower: `wrangler.jsonc` has the settings, and `pile-up/README.md` the steps.

## What happens when an update goes out

Cloudflare takes about a minute to bring an update everywhere, and for that minute it hands out old and new files at the same time. So `pack.mjs` puts every page in one piece, in `dist/`: a player gets either the old game or the new one, never half of each.

- **In the middle of a game:** nothing changes. The page already has all its code, and rooms reconnect by themselves.
- **Two friends with different versions in one room:** a guest with the old page is refreshed once, back into the same seat. If the host has the old page, the guest sees a short note about it.
- **Big files** (`*.min.js`, fonts, `doodlejack/eye.bin`) stay outside the page. If you ever change one, give it a new name.

## Names, and the owner's dashboard

`/owner/` shows who plays what: totals, charts, player names, busy hours and feedback. It opens with the secret `OWNER_KEY` set in Cloudflare. `/owner/#sample` shows the same page with made-up numbers and needs no key.

- `shared/nickname.js` gives every player a name. `NAME($('name').value)` is what they typed, or a funny one such as "Soggy Samosa", which stays the same in that browser.
- `shared/count.js` sends the counts, and who played what. A new game needs both files: `nickname.js` before its other scripts, `count.js` after them. It also needs `data-screen` on the page, with `home` and `lobby` for the screens where nobody plays yet.
- `server/stats.js` keeps it all. Names are deleted after 90 days. `privacy.html` promises this to visitors, so change the two together.

## Installing, and playing without internet

`site.webmanifest` makes the site an app that people can install. The Install button on the main page asks the browser to do it, or shows iPhone and iPad owners where to find it.

A visit to the main page saves all the games in the browser, about 2 MB to download. Without internet every game then works alone or against the computer; only rooms with friends and the shared tower of Pile Up need a connection.

- **Nobody stays on an old version.** The internet always goes first. The saved copy is only used when the site can't be reached, or takes more than 4 seconds to answer.
- **An update is saved as a whole or not at all.** `pack.mjs` writes a fingerprint of every file into `sw.js`. On the next visit the browser fetches the files that changed, and replaces the old set once every fingerprint is right.
- **A new game is saved by itself.** If it has rooms, load `shared/offline.js` in its page and give the parts of the start screen that need internet the class `with-friends`.
- **To take all this away again,** don't delete `sw.js`, because browsers would keep the one they have. Publish one that only says `self.addEventListener('activate', () => self.registration.unregister())`.

## Branches: the test site and the real site

| Branch | What a push to it does |
| --- | --- |
| `dev` | Updates the test site, https://dev-gameoverbhai.mandalbuilds.workers.dev |
| `main` | Updates the real site, https://gameoverbhai.mandalbuilds.workers.dev |

1. Start each new piece of work from `dev`, and push it to `dev`.
2. Play it on the test site, on a phone and with friends. The test site has its own rooms, tower, play counts and feedback, so nothing done there reaches the real one.
3. When the owner says it is ready, bring `main` up to `dev`: `git push origin origin/dev:main`. That is the moment players get it.

The test site is hidden from search engines, but anyone with its address can open it. Its settings are under `previews` in `wrangler.jsonc`: something new the server needs (a binding or a variable) has to be added there as well, and secrets are set separately for it.
