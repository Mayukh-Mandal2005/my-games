# Doodlejack

A multiplayer drawing and guessing game for 2 to 12 friends. One draws, the rest guess, or spend ink on wrecking the drawing. No sign-up, nothing to install.

- **Pranks:** guess right to earn ink, then flip the artist's canvas, shake it, hide the ink, mix up the colours or swap the pen for a fat marker.
- **Rounds:** as in skribbl.io, everyone draws once in each round, and the top bar says which round and which turn it is. The faker round and draw-off are extra turns the host can switch on. In a full game against the computer both are on, and take turns: a draw-off in one round, a faker round in the next.
- **Faker round:** everyone adds one line to the same drawing, but one player only knows the category.
- **Draw-off:** once a round when switched on, everyone draws the same word at the same time with a catch (eyes shut, one line, upside down, twelve seconds, fat pen). Then all vote, and nobody sees who drew what until the end.
- **Beat the clock:** a game for one. You draw word after word, the computer calls out what it sees, and every right answer adds time. High scores win extra characters.
- **Characters:** 26 film and series types to play as, or a face you make yourself.
- **Gallery:** every drawing replays at the end and can be saved as a GIF, and so can the whole game at once.
- **Drawing tools:** 26 colours, eraser, fill, undo and five pen sizes. Keys: B pen, E eraser, F fill, U undo, C clear, 1 to 5 or the mouse wheel for the size. The right mouse button draws in a second colour.
- **Room settings:** rounds, drawing time, how many words to choose from, how many letters appear, hidden word length, and Desi words.
- **People:** make your own face, like a drawing while it is being made, mute somebody, or vote them out.
- **Computer players** fill empty seats, or play a whole game with you. They look at the drawing, the letters and what has already been guessed, so they can be wrong but never repeat a wrong word. When one of them draws, it watches the guesses: if nobody gets it, it points out the part that matters, adds colour, or draws the word another way, and never twice quite the same. Pranks spoil its drawings too. They read chat: say hello, ask what it is, ask for another drawing or some colour, and one of them answers. A guess inside a question ("is it a cat?") counts. They are pattern matching (`talk.js`), not an AI: nothing typed leaves the game, and asked if they are people, they say no. Alone with them, you watch one draw first, and once you have guessed, the clock jumps ahead.
- **Words get harder** from the first round to the last. The artist picks one of three, and medium and hard words pay 1.5 and 2 times the points.
- **Quick guesses pay more:** the points fall as the clock runs, while letters appear one by one.

## Put it online

This game is one folder of the whole site and shares its connection code (`../shared/net.js`) and fonts with the others, so it goes online with the site: see the [main README](../README.md). On your own computer, run `npx wrangler dev` at the top of the repository.

## How players connect

The person who starts a room is its host. Their browser runs the rules, and the others connect straight to it with WebRTC. If the host leaves, the next player takes over the room with the scores intact.

Players first meet on the site's own room server, which works on any network, and move to a direct line when their browsers find one. `../shared/net.js` explains how.

The host's browser knows the secret word, so a technical host could peek. That is fine among friends. In a room of friends that is fine.

## Playing with strangers

**Play** joins one of the public rooms (`DJ.PUBLIC` in `net.js`) that has a free seat, or opens one. Their codes contain a U and an A, which private codes never do. In them:

- Everything goes through our server, never directly between browsers, so strangers don't see each other's IP address. The PeerJS backup is not used.
- Nobody is in charge: the game starts by itself, settings are the usual ones, and computer players make up the numbers to three. The room says so before the first game (nine seconds, in which the computers join in plain sight), each one wears a robot badge, and real people take their places. Somebody who arrives gets a turn in the same round.
- `clean.js` blanks swearing, links, numbers and handles in names and chat. Drawings cannot be filtered.
- **Report** hides that player for you. Two reports or more, from at least half of the other people, remove them, including whoever runs the room.

The first player's browser still runs the rules, so a technical stranger who got in first could peek at words or cheat. Stopping that would mean running `engine.js` on a server; it has no browser code, so it can move there as it is.

## What each file does

| File | Job |
| --- | --- |
| `clean.js` | The filter for rooms of strangers. |
| `engine.js` | The rules: turns, guesses, scores, pranks, faker rounds, and what each player may see. |
| `words.js` | Over 900 words in easy, medium and hard, grouped by category (only the faker is told the category), and 120 Desi words. |
| `net.js` | Connecting players. The work is in `../shared/net.js`. |
| `ink.js` | The canvas: drawing, fill, undo, replays and the GIF maker. |
| `run.js` | Beat the clock, the game for one. It answers the same messages as a room. |
| `bots.js` | Computer players: when they speak, what they guess, how they draw, and what they do when nobody gets it. |
| `art.js`, `doodles.js` | The pictures they can draw: about 540 words, as pen strokes and paint. `bots.js` checks that paint stays inside the lines before it pours any. |
| `sketches.js` | Real people's doodles. Used only by the tests; the game does not load it. |
| `eye.js`, `eye.bin` | How they recognise a drawing: a small neural network that runs in the host's browser. Loaded only in rooms with computer players. |
| `faces.js`, `sound.js` | Player faces and icons (SVG), and sounds made in code. |
| `main.js` | Screens, the pen, chat, and running the room as host. |
| `config.js` | Settings: player limit. |
| `test.js` | Plays 200 whole games to check the rules: `node test.js` |

## Credit

Most pictures in `art.js` were made from [OpenMoji](https://openmoji.org), the open-source emoji project, licensed [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/): turned into pen strokes and paint in the game's own colours. The rest are ours. That one file is therefore shared under CC BY-SA 4.0 too.

`sketches.js` holds drawings from [Quick, Draw!](https://github.com/googlecreativelab/quickdraw-dataset) by Google, licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), made smaller. `eye.bin` was trained on the same dataset: 273 kinds of drawing, 1,500 examples of each. It names the right one first time for about 66% of drawings it has not seen before, and has it in its top five for about 89%. The other words in the game it does not know by sight, so there they compare the lines with the pictures in `art.js` (`DJ.recall` in `bots.js`), and otherwise go by the letters.
