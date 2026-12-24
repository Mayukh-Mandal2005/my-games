# Pile Up

One brutal tower a day, the same for everyone. When you die, your body stays where it fell with your name on it, and the next climber stands on it. The first climbers can't win. The more people try, the closer the top gets.

- **Controls:** arrow keys or A and D to move, Space to jump. On a phone, buttons on the screen.
- **One rule:** everything black kills you. Everything in colour used to be a player.
- **What bodies do:** cover spikes, stick out of spiked walls as steps, block beams, jam saws (five bodies each), and pile up under the stomper until you can step off.
- **Camps:** the first person to reach a room opens its camp and everyone starts there from then on.
- **Thanks:** you are told when somebody climbs on your body.
- **The tower:** a new one opens at midnight in India. It gets taller when more people died the day before (5 to 12 rooms).
- **Daily challenge:** getting past the room you started in keeps your streak (`../shared/daily.js`). The streak lives in your browser only.

## Put it online

The whole site runs on Cloudflare's free plan from the `wrangler.jsonc` file at the top of the repository:

1. In the [Cloudflare dashboard](https://dash.cloudflare.com), open Workers & Pages, choose Create application, then GitHub, and pick the `my-games` repository. Make it a Worker, not a Pages project, and name it `peakgames`: it has to match the name in `wrangler.jsonc`.
2. Leave the build command empty. The deploy command is `npx wrangler deploy`.
3. In Settings, Build, Branch control, choose the branch to publish. It is `dev` for now. The first build runs on `main`, which has no games yet, so it fails.

Every push to that branch then publishes the site at `https://peakgames.mandalbuilds.workers.dev`.

On your own computer: `npx wrangler dev` at the top of the repository.

Without the server (GitHub Pages, or `npx serve`) the game still works, but the pile is only your own and stays in your browser. A page hosted elsewhere can use the Cloudflare pile if you put its address in `config.js`.

## How it works

Your browser runs the climbing, so controls answer at once. When you die it tells the server where and how. The server works out where the body lands with the same code, checks that this could have happened, saves it, and sends it to everyone over a WebSocket. Other climbers appear as see-through figures, three updates a second.

The server is one Cloudflare Durable Object. It sleeps when nobody sends anything, and keeps each room as one row in its SQLite storage. On the free plan the first limit you would meet is 100,000 requests a day, where 20 messages count as one request.

Your browser also writes down the way you came, about 15 notes a second, and sends it with every death and every new camp. The server checks that legs could have done it: no teleporting, flying, walking through walls or spikes, and every place you stood must really be there. It leaves out the timing of saws and the stomper, so a clever program could still cheat a little. Before giving out prizes, look at that again.

Names are visible to strangers, so `names.js` blocks abusive ones, spelling tricks included, without blocking real names such as Akshit or Nazia.

## What each file does

| File | Job |
| --- | --- |
| `level.js` | Builds the day's tower from its date. |
| `sim.js` | Movement, what kills you, where a body lands. |
| `pile.js` | The rules of the shared pile. Knows nothing about networks or databases. |
| `trail.js` | Writes down the way you came, and checks it on the server. |
| `names.js` | Which names strangers may see. |
| `host.js` | Runs one shared tower: messages in, news out, saving. |
| `server/tower.js` | Connects `host.js` to Cloudflare. The only file to rewrite for another host. |
| `net.js` | Connects the browser to the server, or runs `host.js` locally. |
| `view.js` | All the drawing, on one 2D canvas. |
| `sound.js` | Sounds made in code. |
| `main.js` | Menus, controls and the frame loop. |
| `test.js` | Proves every kind of room can be climbed, and only on bodies: `node test.js` |
