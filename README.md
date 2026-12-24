# Peak Games

Free browser games. There is nothing to build: the games are plain files, and a small Cloudflare server in `server/` runs the live parts.

| Folder | What it does for every game |
| --- | --- |
| `server/` | The live parts: `worker.js` answers the live addresses, `rooms.js` is one multiplayer room |
| `shared/` | `net.js` connects the players of a room; also the fonts, and PeerJS as a backup. `played.js` remembers, in the player's browser only, what was played last. `daily.js` is the daily challenge and the streak |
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
| `drowned-bells/` | Turn-based strategy (single player) |
| `ring-and-run/` | 3D runner (single player) |

The home page is `index.html`, with everything else in `home/`: `style.css`, `main.js` (buttons and links), `crew.js` (the living symbol), `ripples.js` (the colour rings behind it) and `flow.js` (what happens when the page scrolls or a genre is chosen). "Today's challenge" is `daily.js`, with the streak as a pet in `caterpillar.js` and the two little films in `scenes.js`. To add a game, copy one of the cards in `index.html`, give it a colour (`--c`) and its genres (`data-genres`), put an 800x600 picture in `thumbs/`, and optionally give the crew a scene in `home/crew.js`. Load `shared/played.js` in the game's page, so that "Play again" on the home page knows about it. For the preview people see when a link is posted, copy the `og:` lines from another game's page and run `node share-pictures.mjs <game>`, which makes `share/<game>.jpg` from the card.

To change the site's name everywhere: `node site-name.mjs "New Name"`. Add the new address at the end if that changes too.

To run on your computer: `npx wrangler dev`, then open the address it prints. That runs the server too.

To check the rules of a game: `node test.js` in its folder.

To put the whole site on Cloudflare, with the shared tower: `wrangler.jsonc` has the settings, and `pile-up/README.md` the steps.

## Branches

`dev` holds the current games. Start each new piece of work from `dev`. `main` is updated only when the owner says the games are ready.
