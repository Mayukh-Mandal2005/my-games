# Ring and Run

A quick 3D running game for the browser. Ring the bells, outrun the sea.

**Play:** steer with the arrow keys (or A and D) and jump with Space. On a phone, drag to steer and tap to jump.

## Put it online

This game goes online with the rest of the site: see the [main README](../README.md).

## What each file does

| File | Job |
| --- | --- |
| `game.js` | The rules: speed, jumping, bumping into things, the sea, and how each beach is laid out. The difficulty table is `LEVELS`, near the top. |
| `models.js` | Every object, built from simple shapes. |
| `view.js` | Draws the world with three.js: sand, sea, light and camera. |
| `sound.js` | Makes the music and sounds in code. |
| `main.js` | Keys, touch, menus, and the loop that runs it all. |
| `style.css`, `index.html` | The page and the words on screen. |
| `three.min.js` | The three.js library (MIT licence). |
| `test.js` | Plays the game with pretend players to check the difficulty: `node test.js` |
