// Connects the list of games, the "Pick a game for me" button and the crew.
import { createCrew } from './crew.js';

const root = document.documentElement;
const $ = (id) => document.getElementById(id);
const pickButton = $('pick');
const playLink = $('play');
const caption = $('caption');
const motionButton = $('motion');

// The page itself is the list of games. Add a game there and it works here too.
const games = [...document.querySelectorAll('.game')].map((link) => ({
  id: link.dataset.game,
  link,
  name: link.querySelector('.name').textContent,
  line: link.querySelector('.line').textContent,
}));

const TINTS = {
  'pile-up': '#7a4dff', 'new-rule': '#1f9cff', 'me-again': '#00b8a0', 'four-idiots': '#a06bff',
  doodlejack: '#ffb800', 'paper-knuckles': '#ff4d3d', humbug: '#ff5fa8', 'who-invited-you': '#e0115f',
  'rotten-egg': '#12b59a', dunkem: '#ff8a1f', 'drowned-bells': '#4a6cff', 'ring-and-run': '#ffa53d',
};

// Remembering the pause can fail in private windows. The page works the same without it.
const memory = {
  get: () => { try { return localStorage.getItem('site-motion'); } catch { return null; } },
  set: (value) => { try { localStorage.setItem('site-motion', value); } catch { /* not remembered */ } },
};
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let still = memory.get() ? memory.get() === 'off' : calm.matches;

const crew = createCrew($('crew'), { still });
if (!crew) root.classList.add('no-crew');

let picked = null;    // chosen with the button
let pointedAt = null; // under the mouse, or reached with the keyboard

function show() {
  const game = pointedAt || picked;
  crew?.play(game ? game.id : 'rest');
  if (game && TINTS[game.id]) root.style.setProperty('--tint', TINTS[game.id]);
  else root.style.removeProperty('--tint');
}

// Moving between two rows passes over a small gap, so wait a moment before letting go.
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
  pickButton.classList.add('again');
});

// Left alone, the crew rehearses a game now and then.
let rehearsing = false;
setInterval(() => {
  if (still || picked || pointedAt || document.hidden) return;
  rehearsing = !rehearsing;
  crew?.play(rehearsing ? games[Math.floor(Math.random() * games.length)].id : 'rest');
}, 5000);

function setMotion() {
  crew?.setStill(still);
  motionButton.textContent = still ? 'Play the animation' : 'Pause the animation';
}
if (crew) {
  motionButton.hidden = false;
  setMotion();
  motionButton.addEventListener('click', () => { still = !still; memory.set(still ? 'off' : 'on'); setMotion(); });
  calm.addEventListener?.('change', () => { if (!memory.get()) { still = calm.matches; setMotion(); } });
}
