// Makes the pictures people see when a link is posted on WhatsApp, X, LinkedIn and so on: share/<game>.jpg.
// Everything on them comes from the game's card in index.html. The site's name is left out on purpose,
// so changing the name never needs new pictures. Needs Playwright (npm i -g playwright):
//   node share-pictures.mjs            every game, and the home page
//   node share-pictures.mjs humbug     only that one ("home" is the home page)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const only = process.argv[2];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp' };

// A tiny server for this folder, only while the script runs.
const server = createServer(async (request, response) => {
  const path = new URL(request.url, 'http://localhost').pathname.replace(/\/$/, '/index.html');
  try {
    const file = await readFile(new URL(`.${path}`, import.meta.url));
    response.writeHead(200, { 'Content-Type': types[extname(path)] || 'application/octet-stream' }).end(file);
  } catch { response.writeHead(404).end(); }
}).listen(0, '127.0.0.1');
await new Promise((done) => server.once('listening', done));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: 'light' });
await page.goto(`http://127.0.0.1:${server.address().port}/`);
const save = (name) => page.screenshot({ path: `share/${name}.jpg`, type: 'jpeg', quality: 86 });

const games = await page.$$eval('.game', (cards) => cards.map((card) => ({
  id: card.dataset.game,
  name: card.querySelector('.name').textContent,
  players: card.querySelector('.players').textContent,
  colour: card.style.getPropertyValue('--c'),
})));

if (!only || only === 'home') {
  // The real first screen, without its small print: the headline on the left, the crew on the right.
  await page.addStyleTag({ content: `
    header, .hero .button, .hero p, main, footer { display: none !important; }
    .hero { display: block !important; position: relative; height: 630px !important; min-height: 0 !important; padding: 0 !important; }
    h1 { display: block !important; position: absolute; left: 72px; top: 214px; font-size: 92px !important; line-height: 1 !important; white-space: nowrap; }
    h1 span { display: block !important; transform: none !important; }
    .stage { position: absolute; left: 590px; top: -10px; width: 640px; height: 650px; margin: 0 !important; }` });
  await page.waitForTimeout(3000);
  await save('home');
}

for (const game of games.filter((g) => !only || g.id === only)) {
  await page.evaluate(({ id, name, players, colour }) => {
    const drop = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>
      <ellipse cx="${x - r * 0.24}" cy="${y - r * 0.12}" rx="${r * 0.11}" ry="${r * 0.18}" fill="#131b33"/>
      <ellipse cx="${x + r * 0.3}" cy="${y - r * 0.12}" rx="${r * 0.11}" ry="${r * 0.18}" fill="#131b33"/>`;
    const friends = ['#2f6bff', '#ffb800', '#ff4d3d', '#19b89a', '#8ed14b', '#ff7eb6'].filter((c) => c !== colour);
    document.body.innerHTML = `
      <style>
        body { margin: 0; width: 1200px; height: 630px; overflow: hidden; background: ${colour}; color: #fff; }
        body > * { position: absolute; }
        svg { left: 0; top: 0; }
        .shot { box-sizing: border-box; left: 520px; top: 102px; width: 616px; height: 462px; border: 9px solid #fff; border-radius: 48px; object-fit: cover; }
        .words { left: 64px; top: 102px; width: 420px; height: 462px; display: flex; flex-direction: column; justify-content: center; gap: 20px; }
        .words b { font-size: 92px; font-weight: 600; line-height: 1; letter-spacing: -.035em; }
        .words span { font-size: 34px; font-weight: 500; }
      </style>
      <svg width="1200" height="630">
        ${[760, 640, 530, 430].map((r) => `<circle cx="828" cy="333" r="${r}" fill="#fff" opacity=".09"/>`).join('')}
        ${drop(640, 98, 46, friends[0])}${drop(716, 88, 56, friends[1])}${drop(1040, 92, 50, friends[2])}
      </svg>
      <img class="shot" src="thumbs/${id}.webp" alt="">
      <div class="words"><b></b><span></span></div>`;
    const title = document.querySelector('.words b');
    title.textContent = name;
    document.querySelector('.words span').textContent = players;
    // White or dark words, whichever is easier to read on this colour.
    const [r, g, b] = colour.match(/\w\w/g).map((h) => (parseInt(h, 16) / 255) ** 2.2);
    document.body.style.color = 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.24 ? '#131b33' : '#fff';
    for (let size = 92; title.scrollWidth > 420; size -= 2) title.style.fontSize = `${size}px`;
    return Promise.all([document.querySelector('.shot').decode(), document.fonts.ready]);
  }, game);
  await save(game.id);
}

await browser.close();
server.close();
