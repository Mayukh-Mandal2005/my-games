// Connects the grid of games, the "Pick a game for me" button and the crew.
import { createCrew } from './crew.js';
import { createFlow } from './flow.js';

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
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let still = memory.get('site-motion') ? memory.get('site-motion') === 'off' : calm.matches;

const flow = createFlow(games.map((g) => g.link), { still });
const crew = createCrew($('crew'), {
  stage: document.querySelector('.stage'), ripples: $('ripples'), cards: flow.boxes, still,
});
if (!crew) root.classList.add('no-crew');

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
for (const link of document.querySelectorAll('.today a')) {
  link.addEventListener('click', (e) => open(e, { link, colour: link.style.getPropertyValue('--c').trim() }));
}

// Genres. Each card lists its own in data-genres.
const genres = [...document.querySelectorAll('.genres button')];
for (const button of genres) {
  button.addEventListener('click', () => {
    for (const other of genres) other.setAttribute('aria-pressed', other === button);
    const genre = button.dataset.genre;
    flow.filter((link) => !genre || link.dataset.genres.split(' ').includes(genre));
  });
}

// "Play again": what this browser played last. The games write the list themselves (shared/played.js),
// so a game opened from a friend's link is in it too. It is never sent anywhere.
function ago(time) {
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(time).setHours(0, 0, 0, 0)) / 864e5);
  return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : `${days} days ago`;
}
function showRecent() {
  let played = {};
  try { played = JSON.parse(memory.get('site-played')) || {}; } catch { /* not a list we wrote */ }
  const recent = games.filter((g) => Number(played[g.id]) > 0).sort((a, b) => played[b.id] - played[a.id]).slice(0, 4);
  $('recent').hidden = !recent.length;
  $('recent').querySelector('ul').replaceChildren(...recent.map((game) => {
    const link = document.createElement('a');
    link.href = game.link.href;
    link.style.setProperty('--c', game.colour);
    const picture = new Image(56, 56);
    picture.src = game.link.querySelector('img').src;
    picture.alt = '';
    const name = document.createElement('b');
    name.textContent = game.name;
    const when = document.createElement('span');
    when.textContent = ago(played[game.id]);
    link.append(picture, name, when);
    link.addEventListener('click', (e) => open(e, game));
    const item = document.createElement('li');
    item.append(link);
    return item;
  }));
}
showRecent();
$('forget').addEventListener('click', () => { memory.drop('site-played'); showRecent(); $('games').scrollIntoView({ block: 'nearest' }); });
playLink.addEventListener('click', (e) => open(e, picked));
// Coming back with the back button can show the page exactly as it was left.
window.addEventListener('pageshow', () => { document.querySelectorAll('.flood').forEach((flood) => flood.remove()); showRecent(); });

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
  crew?.setStill(still);
  motionButton.textContent = still ? 'Play the animation' : 'Pause the animation';
}
motionButton.hidden = false;
setMotion();
motionButton.addEventListener('click', () => { still = !still; memory.set('site-motion', still ? 'off' : 'on'); setMotion(); });
calm.addEventListener?.('change', () => { if (!memory.get('site-motion')) { still = calm.matches; setMotion(); } });
