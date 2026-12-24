/* Ring and Run: ties it together. Reads keys and fingers, runs the clock, shows the words on screen. */
const App = (() => {
  const $ = id => document.getElementById(id), STEP = 1 / 120;
  const store = { get: k => { try { return localStorage.getItem('ring.' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('ring.' + k, v); } catch (e) {} } };
  let g, mode = 'title', paused = false, over = 0, cardUp = false, touch = matchMedia('(pointer: coarse)').matches;
  let island = { stage: 0, bells: 0, fails: 0 }, best = +store.get('best') || 0, learnt = !!store.get('learnt'), sayUntil = 0;
  const rival = +(location.hash.match(/^#beat-(\d{1,5})$/) || [])[1] || 0;           // a friend's score, from their link
  const NAMES = ['First light', 'High noon', 'Golden hour', 'Last light', 'Moonrise'];

  // ---- Input ----
  const held = new Set(); let drag = null;
  const LEFT = ['ArrowLeft', 'KeyA'], RIGHT = ['ArrowRight', 'KeyD'], UP = ['Space', 'ArrowUp', 'KeyW'];
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyM' && !e.repeat) return toggleSound();
    if (cardUp) return;                                      // the card's buttons handle their own keys
    if (['KeyP', 'Escape'].includes(e.code) && mode === 'run') return pause();
    if (mode === 'title') { if (e.code !== 'Tab' && !e.repeat && !e.target.closest?.('button')) { e.preventDefault(); begin(0); } return; }
    if ([...LEFT, ...RIGHT, ...UP].includes(e.code)) { e.preventDefault(); touch = false; }
    held.add(e.code); if (UP.includes(e.code) && !e.repeat) jump();
  });
  addEventListener('keyup', e => held.delete(e.code));
  addEventListener('blur', () => { held.clear(); drag = null; });
  const jump = () => { if (mode === 'run') Game.askJump(g); };
  // Drag to steer; a quick tap or a flick upwards jumps.
  addEventListener('pointerdown', e => {
    if (e.target.closest('button') || cardUp) return;
    if (mode === 'title') { touch = e.pointerType !== 'mouse'; begin(0); return; }
    if (drag) return jump();                                 // a second finger jumps while the first one steers
    touch = e.pointerType !== 'mouse'; drag = { id: e.pointerId, x0: e.clientX, from: g.x, target: g.x, at: performance.now(), moved: 0, trail: [[performance.now(), e.clientY]], flicked: false };
  });
  addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const t = performance.now(), wide = Math.min(innerWidth, 620);
    drag.moved = Math.max(drag.moved, Math.abs(e.clientX - drag.x0)); drag.target = drag.from + (e.clientX - drag.x0) / wide * 15;
    if (Math.abs(drag.target) > Game.EDGE) { drag.target = Math.sign(drag.target) * Game.EDGE; drag.from = drag.target; drag.x0 = e.clientX; }
    drag.trail.push([t, e.clientY]); while (drag.trail[0][0] < t - 130) drag.trail.shift();
    const rise = drag.trail[0][1] - e.clientY; if (rise > 38 && !drag.flicked) { drag.flicked = true; jump(); } else if (rise < 6) drag.flicked = false;
  });
  const lift = e => { if (!drag || e.pointerId !== drag.id) return; if (e.type === 'pointerup' && performance.now() - drag.at < 260 && drag.moved < 14 && !drag.flicked) jump(); drag = null; };
  addEventListener('pointerup', lift); addEventListener('pointercancel', lift); addEventListener('contextmenu', e => e.preventDefault());
  function readInput() {
    const steer = RIGHT.some(k => held.has(k)) - LEFT.some(k => held.has(k));
    return steer ? { steer } : drag && drag.moved > 5 ? { target: drag.target } : {};
  }

  // ---- Moving between title, run and cards ----
  function begin(stage) {
    Sound.wake(); Sound('press'); held.clear(); drag = null; hideCard(); over = 0; paused = false;
    if (!stage) island = { stage: 0, bells: 0, fails: island.stage ? 0 : island.fails };
    const wasTitle = mode === 'title';
    g = Game.create({ stage, bells: island.bells, fails: island.fails, teach: !learnt && !stage });
    if (!wasTitle) View.reset(g);
    mode = 'run'; $('title').hidden = true; $('hud').hidden = false; Sound.music(true); hud();
    if (stage) say(NAMES[stage % 5]); else if (rival) say('Beat ' + rival, 'Your friend rang ' + rival + ' bells');
    if (document.activeElement) document.activeElement.blur();
  }
  function saveBest() { const isNew = g.bells > best; if (isNew) { best = g.bells; store.set('best', best); } return isNew; }
  function pause() { if (mode !== 'run' || paused) return; paused = true; held.clear(); drag = null; Sound.hush(true); showCard('Paused', '', [['Keep running', resume], ['Start over', () => { Sound.hush(false); begin(0); }], leave], false); }
  function resume() { hideCard(); paused = false; Sound.hush(false); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  const leave = ['Main page', () => location.assign('../')];
  function showCard(title, text, buttons, scores = true) {
    $('ch').textContent = title; $('cp').textContent = text; $('cp').hidden = !text; $('score').hidden = !scores;
    if (scores) $('score').innerHTML = `<div><b>${g.bells}</b>bells rung</div><div><b>${best}</b>your best</div>` + (rival ? `<div><b>${rival}</b>to beat</div>` : '');
    $('cb').replaceChildren(...buttons.map(([label, act], i) => { const b = document.createElement('button'); b.textContent = label; if (!i) b.className = 'go'; b.onclick = () => act(b); return b; }));
    $('card').hidden = false; cardUp = true; $('cb').firstChild.focus({ preventScroll: true });
  }
  function hideCard() { $('card').hidden = true; cardUp = false; }
  async function challenge(b) {                              // copies a line to send to a friend, with a link when the page has its own address
    const own = window.top === window && location.protocol.startsWith('http'), link = own ? ' ' + location.origin + location.pathname + '#beat-' + g.bells : '';
    try { await navigator.clipboard.writeText(`I rang ${g.bells} bells in Ring and Run. Can you beat me?${link}`); b.textContent = 'Copied'; } catch (e) { b.textContent = 'Copying is blocked here'; }
  }
  function lost() {
    const isNew = saveBest(), again = g.cleared, line = isNew && g.bells > 10 ? 'That is your best yet.' : again ? 'You reached island ' + again + '. You can carry on from there.' : 'Follow the bells. They mark the safe way through.';
    const go = again ? [['Carry on from island ' + again, () => begin(again)], ['Start over', () => begin(0)]] : [['Run again', () => begin(0)]];
    showCard('The sea got you', line, [...go, leave, ['Challenge a friend', challenge]]);
  }
  function won() {
    saveBest(); showCard('You outran the sea', 'All five Great Bells are ringing, and the whole coast is safe on high ground.', [['Keep running', () => { hideCard(); island = { stage: g.cleared, bells: g.bells, fails: 0 }; begin(g.cleared); }], ['Start over', () => begin(0)], leave, ['Challenge a friend', challenge]]);
  }

  // ---- Words and numbers on screen ----
  function say(text, small = '', time = 2.2) { const el = $('say'); el.textContent = ''; if (text) { const b = document.createElement('b'); b.textContent = text; el.append(b); } if (small) { const s = document.createElement('small'); s.textContent = small; el.append(s); } el.classList.add('on'); sayUntil = time; }
  const HAND = kind => `<svg class="${kind}" viewBox="0 0 48 48" aria-hidden="true"><path d="M19 5a4 4 0 0 1 8 0v15l10 3a5 5 0 0 1 4 6l-3 11a6 6 0 0 1-6 4H22a7 7 0 0 1-6-3L7 28a4 4 0 0 1 6-5l6 6z"/></svg>`;
  const HINTS = { steer: () => touch ? HAND('drag') + 'Drag to steer' : '<kbd>←</kbd><kbd>→</kbd>Steer', jump: () => touch ? HAND('tap') + 'Tap to jump' : '<kbd class="press">Space</kbd>Jump' };
  let hintNow = '';
  function hint(name) { const key = name && name + touch; if (key === hintNow) return; hintNow = key; $('hint').hidden = !name; if (name) $('hint').innerHTML = HINTS[name](); }
  function hud() {
    $('bells').textContent = g.bells; const u = Math.min(1, Math.max(0, (g.s - Game.stageOf(g.s) * Game.STAGE) / Game.GREAT)), sea = u - g.gap / Game.GREAT * 2;   // the gap is drawn at double size so you can see it
    $('me').style.left = u * 100 + '%'; $('water').style.width = Math.max(0, sea) * 100 + '%';
  }
  function react() {
    for (const e of g.events) {
      if (e.type === 'bell') { Sound('bell', g.combo); const c = $('count'); c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); if (g.teach && g.bells === 1) say('', 'Every bell pushes the sea back', 2.6); }
      else Sound(e.type);
      if (e.type === 'pony') say('Gallop!', '', 1.4);
      if (e.type === 'jump' && !learnt && g.s > 40) { learnt = true; store.set('learnt', 1); }
      if (e.type === 'hit' && g.gap > 0 && g.gap < 6) say('Run!', '', 1);
      if (e.type === 'great') {
        const n = g.cleared; island = { stage: n, bells: g.bells, fails: 0 }; saveBest();
        if (g.mode === 'won') say('The last Great Bell'); else say('Great Bell ' + n, n === 1 ? 'High ground is safe. The sea is letting you through.' : NAMES[n % 5] + ' ahead', 3);
      }
      if (e.type === 'caught') { island.fails++; if (g.cleared > island.stage) island.stage = g.cleared; }
    }
  }

  // ---- The clock ----
  function tick(dt) {
    if (paused) return;
    if (mode === 'run') {
      const input = readInput(), n = Math.ceil(dt / STEP);      // several small steps a frame, so nothing can be jumped through
      for (let i = 0; i < n; i++) Game.step(g, dt / n, input);
      react(); hud();
      if (g.mode !== 'run') { mode = g.mode; over = 0; Sound.music(false); hint(''); }
      else hint(!g.teach ? '' : g.s > 2 && g.s < 48 && !g.steered ? 'steer' : !g.jumped && g.s > 46 ? 'jump' : '');
    } else if (mode !== 'title') { const was = over; over += dt; const wait = mode === 'won' ? 3 : 1.5; if (was < wait && over >= wait) mode === 'won' ? won() : lost(); }
    if (sayUntil > 0 && (sayUntil -= dt) <= 0) $('say').classList.remove('on');
    const danger = mode === 'run' ? Game.clamp(1 - (g.gap - 2) / 9, 0, 1) : mode === 'caught' ? Math.min(1, over * 1.5) : 0;
    $('spray').style.opacity = danger * .75; Sound.tick(danger);
    View.draw(g, dt, mode); g.events.length = 0;
  }
  let last = 0, auto = true;
  function frame(t) { requestAnimationFrame(frame); const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; if (!auto) return; if (mode === 'run' && !paused) View.watchSpeed(dt); tick(dt); }

  function toggleSound() { $('sound').classList.toggle('off', !Sound.toggle()); }
  $('sound').onclick = e => { toggleSound(); e.currentTarget.blur(); }; $('pause').onclick = pause; $('play').onclick = () => begin(0);
  $('sound').classList.toggle('off', !Sound.isOn());
  if (rival) $('best').textContent = `A friend rang ${rival} bells. Your turn.`; else if (best) $('best').textContent = `Your best: ${best} bells`;
  g = Game.create();
  try { View.init($('gl')); View.reset(g); requestAnimationFrame(frame); }
  catch (e) { $('title').querySelector('p').textContent = 'This game needs 3D graphics (WebGL), which this browser has turned off.'; $('play').hidden = true; console.error(e); }
  return { tick, begin, state: () => ({ g, mode, cardUp, paused }), manual: () => { auto = false; }, input: { held } };
})();
