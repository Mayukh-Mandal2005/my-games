// "Today's challenge" on the home page. The rules and the streak are in shared/daily.js.
// This file shows them: the streak is a caterpillar (caterpillar.js), and each challenge is a little film (scenes.js).
import { createCaterpillar, PRIZES } from './caterpillar.js';
import { street, tower } from './scenes.js';

const $ = (id) => document.getElementById(id);
const DAILY = globalThis.DAILY;
const root = document.documentElement;
const section = $('today');
const pet = $('caterpillar');
const caterpillar = createCaterpillar(pet);
const films = [...section.querySelectorAll('.arenas a')].map((link) => ({
  canvas: link.querySelector('canvas'),
  play: link.dataset.task === 'me' ? street : tower,
}));

// ---- What it says ----
function speech({ streak, best, done }) {
  const fed = done.me || done.pile;
  const next = PRIZES.find((p) => p.day > streak);
  const wait = next && next.day - streak;
  const prize = next ? `${wait === 1 ? 'One more day' : `${wait} more days`} and I get ${next.name}.` : 'Look at me fly.';
  if (fed) return streak === 1 ? `I hatched! ${prize}` : `Yum. ${streak} days old! ${prize}`;
  if (streak) return `Day ${streak + 1} and I’m hungry. Beat either one in ${DAILY.timeLeft()}, or I’m gone.`;
  if (best > 1) return `Psst. Beat either one and I hatch. The last one lived ${best} days.`;
  return 'Psst. Beat either one and I hatch. Then feed me every day.';
}

function show() {
  const state = DAILY.state();
  const { result, done, streak, best, kept } = state;
  const fed = done.me || done.pile;
  caterpillar.set({ days: streak, fed });
  $('streak').textContent = speech(state).replace(/(\d+) /g, '$1\u00a0'); // numbers stay with their word
  $('new-in').textContent = [
    fed ? `I’m hungry again in ${DAILY.timeLeft()}.` : streak ? '' : `New challenges in ${DAILY.timeLeft()}.`,
    streak && best > streak ? `The oldest one lived ${best} days.` : '',
  ].join(' ');
  $('copy-result').hidden = !fed;
  $('not-kept').hidden = kept;
  const status = {
    me: done.me ? `Done, ${DAILY.many(result.me, 'round')}` : result.me ? `Your best today: ${DAILY.many(result.me, 'round')}` : 'Me Again',
    pile: done.pile ? `Done, ${result.pile ? DAILY.many(result.pile, 'death') : 'no deaths'}` : 'Pile Up',
  };
  for (const link of section.querySelectorAll('.arenas a')) {
    link.classList.toggle('done', done[link.dataset.task]);
    link.querySelector('span').textContent = status[link.dataset.task];
  }
  if (root.classList.contains('still')) paint();
}

// It eats while you watch: once, the first time you see it after beating a challenge.
function eat() {
  const { day, streak, done } = DAILY.state();
  if (!done.me && !done.pile) return;
  let seen = null;
  try { seen = localStorage.getItem('daily-fed'); localStorage.setItem('daily-fed', day); } catch { return; }
  if (seen !== String(day) && streak) caterpillar.eat(clock);
}

$('copy-result').addEventListener('click', async () => {
  const button = $('copy-result');
  const text = DAILY.text(new URL('.', location.href.split(/[?#]/)[0]).href);
  try { await navigator.clipboard.writeText(text); button.textContent = 'Copied'; } catch { button.textContent = 'Could not copy'; }
  setTimeout(() => { button.textContent = 'Copy result'; }, 2500);
});

// ---- Drawing: only while it is on the screen and moving is allowed ----
let clock = 0;
let before = 0;
let frame = 0;
let inView = false;

function fit(canvas) {
  const sharp = Math.min(window.devicePixelRatio || 1, 2);
  const [w, h] = [canvas.clientWidth, canvas.clientHeight];
  const [cw, ch] = [Math.round(w * sharp), Math.round(h * sharp)];
  if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
  return [ctx, w, h];
}
function paint() {
  // When nothing may move, show the most telling moment of each film.
  const still = root.classList.contains('still');
  for (const film of films) {
    const [ctx, w, h] = fit(film.canvas);
    if (w && h) film.play(ctx, w, h, still ? 6.55 : clock);
  }
  const [ctx, w, h] = fit(pet);
  if (!w || !h) return;
  ctx.clearRect(0, 0, w, h);
  const head = caterpillar.draw(w, h, still ? 1 : clock, getComputedStyle(section).color);
  // The bubble follows the head, but stays wide enough to read on a phone.
  const push = Math.max(0, Math.min(head.x - 70, w * (w < 600 ? 0.2 : 0.38)));
  section.style.setProperty('--push', `${push.toFixed(1)}px`);
  section.style.setProperty('--tail', `${(head.x - push).toFixed(1)}px`);
}
function run(now) {
  frame = 0;
  clock += Math.max(0, Math.min(0.05, (now - before) / 1000));
  before = now;
  paint();
  wake();
}
function wake() {
  if (frame || !inView || document.hidden || root.classList.contains('still')) return;
  frame = requestAnimationFrame(run);
}

new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting;
  before = performance.now();
  wake();
}).observe(section);
new IntersectionObserver(([entry]) => { if (entry.isIntersecting) eat(); }, { threshold: 1 }).observe(pet);
new MutationObserver(() => { paint(); wake(); }).observe(root, { attributeFilter: ['class'] });
new ResizeObserver(paint).observe(section);
document.fonts?.ready.then(paint);

// It watches your mouse.
addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || !inView) return;
  const box = pet.getBoundingClientRect();
  caterpillar.lookAt([e.clientX - box.left, e.clientY - box.top]);
}, { passive: true });

show();
paint();
setInterval(show, 30000);
// Coming back from a game, or to a tab left open since yesterday.
addEventListener('pageshow', () => { show(); wake(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { show(); before = performance.now(); wake(); } });
