# Ring and Run

A quick 3D running game for the browser. Ring the bells, outrun the sea.

**Play:** steer with the arrow keys (or A and D) and jump with Space. On a phone, drag to steer and tap to jump.

## Put it on GitHub Pages

1. Upload everything in this folder to a public GitHub repository.
2. In the repository, open Settings, then Pages. Under "Branch" choose `main` and `/ (root)`, and save.
3. After a minute or two the game is live at `https://<your-username>.github.io/<repository-name>/`.

There is nothing to install or build. To try it on your own computer, open `index.html`.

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
