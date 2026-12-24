# Peak Games

Free browser games. There is nothing to build: every folder is a static site. Pile Up also has a small server for its shared tower, in `pile-up/server/`.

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

To run on your computer: `npx serve`, then open the address it prints.

To put the whole site on Cloudflare, with the shared tower: `wrangler.jsonc` has the settings, and `pile-up/README.md` the steps.

## Branches

`dev` holds the current games. Start each new piece of work from `dev`. `main` is updated only when the owner says the games are ready.
