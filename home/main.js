// Connects the grid of games, the "Pick a game for me" button and the crew.
import { createCrew } from './crew.js';
import { createFlow } from './flow.js';
import { createClips } from './clips.js';
import { createApp } from './app.js';

const root = document.documentElement;
const $ = (id) => document.getElementById(id);
const pickButton = $('pick');
const playLink = $('play');
const caption = $('caption');
const motionButton = $('motion');

// The page itself is the list of games, with a colour each. Add one there and it works here too.
const games = [...document.querySelectorAll('.game')].map((link) => ({
  id: link.dataset.game,
  link,
  name: link.querySelector('.name').textContent,
  line: link.querySelector('.line').textContent,
  colour: link.style.getPropertyValue('--c').trim(),
}));

// Remembering things can fail in private windows. The page works the same without it.
const memory = {
  get: (key) => { try { return localStorage.getItem(key); } catch { return null; } },
  set: (key, value) => { try { localStorage.setItem(key, value); } catch { /* not remembered */ } },
  drop: (key) => { try { localStorage.removeItem(key); } catch { /* nothing to forget */ } },
};
for (const old of ['site-played', 'daily', 'daily-fed']) memory.drop(old); // things the site used to remember
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let still = memory.get('site-motion') ? memory.get('site-motion') === 'off' : calm.matches;

const flow = createFlow(games.map((g) => g.link), { still });
const clips = createClips(games.map((g) => g.link), { still });
const crew = createCrew($('crew'), {
  stage: document.querySelector('.stage'), ripples: $('ripples'), cards: flow.boxes, still,
});
if (!crew) root.classList.add('no-crew');

createApp({ button: $('install'), help: $('help'), ready: $('ready') });

let picked = null;    // chosen with the button
let pointedAt = null; // under the mouse, or reached with the keyboard

function show() {
  const game = pointedAt || picked;
  crew?.play(game ? game.id : 'rest');
  crew?.gather(games.indexOf(pointedAt));
  if (game?.colour) root.style.setProperty('--tint', game.colour);
  else root.style.removeProperty('--tint');
}

// Moving between two cards passes over a small gap, so wait a moment before letting go.
let letGo;
function point(game) {
  clearTimeout(letGo);
  if (game) { pointedAt = game; show(); }
  else letGo = setTimeout(() => { pointedAt = null; show(); }, 250);
}
for (const game of games) {
  game.link.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') point(game); });
  game.link.addEventListener('pointerleave', () => point(null));
  game.link.addEventListener('focus', () => { if (game.link.matches(':focus-visible')) point(game); });
  game.link.addEventListener('blur', () => point(null));
}

// Opening a game: its colour splashes over the page from where you pressed, then the game loads.
function splash(link, colour, x, y) {
  const flood = document.createElement('div');
  flood.className = 'flood';
  flood.style.cssText = `--c: ${colour}; --x: ${x}px; --y: ${y}px`;
  document.body.append(flood);
  let left = false;
  const go = () => { if (!left) { left = true; location.href = link; } };
  flood.addEventListener('animationend', go);
  setTimeout(go, 600);
}
function open(e, game) {
  // Leave new tabs and the reduced motion setting alone.
  if (still || !game || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  const box = e.currentTarget.getBoundingClientRect();
  const keyboard = !e.clientX && !e.clientY;
  splash(game.link.href, game.colour, keyboard ? box.left + box.width / 2 : e.clientX, keyboard ? box.top + box.height / 2 : e.clientY);
}
for (const game of games) game.link.addEventListener('click', (e) => open(e, game));

// Genres. Each card lists its own in data-genres.
const genres = [...document.querySelectorAll('.genres button')];
for (const button of genres) {
  button.addEventListener('click', () => {
    for (const other of genres) other.setAttribute('aria-pressed', other === button);
    const genre = button.dataset.genre;
    flow.filter((link) => !genre || link.dataset.genres.split(' ').includes(genre));
  });
}

playLink.addEventListener('click', (e) => open(e, picked));
// Coming back with the back button can show the page exactly as it was left.
window.addEventListener('pageshow', () => { document.querySelectorAll('.flood').forEach((flood) => flood.remove()); });

// Goes through every game in a random order before repeating one.
let deck = [];
function nextGame() {
  if (!deck.length) deck = games.filter((g) => g !== picked).sort(() => Math.random() - 0.5);
  return deck.pop();
}
pickButton.addEventListener('click', () => {
  picked = nextGame();
  pointedAt = null;
  crew?.toss();
  show();
  const name = document.createElement('b');
  name.textContent = picked.name;
  caption.replaceChildren(name, picked.line);
  playLink.href = picked.link.href;
  playLink.setAttribute('aria-label', `Play ${picked.name}`);
  playLink.hidden = false;
  pickButton.textContent = 'Pick another';
  pickButton.classList.add('plain');
});

// Without internet, say what still works. A page that opened from a saved copy has all the games.
const welcome = [...caption.childNodes];
function greet() {
  if (picked) return;
  if (navigator.onLine !== false) caption.replaceChildren(...welcome);
  else caption.textContent = navigator.serviceWorker?.controller
    ? 'You are offline. Every game still works alone or against the computer. Rooms with friends need internet.'
    : 'You are offline. The games open again when your internet is back.';
}
window.addEventListener('online', greet);
window.addEventListener('offline', greet);
greet();

// Left alone, the crew rehearses a game now and then.
let rehearsing = false;
setInterval(() => {
  if (still || picked || pointedAt || document.hidden) return;
  rehearsing = !rehearsing;
  crew?.play(rehearsing ? games[Math.floor(Math.random() * games.length)].id : 'rest');
}, 5000);

function setMotion() {
  root.classList.toggle('still', still);
  flow.setStill(still);
  clips.setStill(still);
  crew?.setStill(still);
  motionButton.textContent = still ? 'Play the animation' : 'Pause the animation';
}
motionButton.hidden = false;
setMotion();
motionButton.addEventListener('click', () => { still = !still; memory.set('site-motion', still ? 'off' : 'on'); setMotion(); });
calm.addEventListener?.('change', () => { if (!memory.get('site-motion')) { still = calm.matches; setMotion(); } });
