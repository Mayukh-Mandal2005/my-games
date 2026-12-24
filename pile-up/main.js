// Menus, controls and the frame loop. The rules live in sim.js and pile.js.
var PU = globalThis.PU || (globalThis.PU = {});
{
  const { level, sim, sound } = PU, $ = id => document.getElementById(id), app = $('app');
  const read = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } };
  const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
  const view = new PU.View($('view')), calm = matchMedia('(prefers-reduced-motion: reduce)'), coarse = matchMedia('(pointer: coarse)');

  let look = +(read('pu-look') ?? Math.floor(Math.random() * 10)), name = read('pu-name') ?? '';
  let tower = null, piles = [], camps = [], tops = [], deaths = 0, before = null, you = null, held = 0, crowd = 1, day = 0;
  let mode = null, skew = 0, screen = 'home', me = null, way = null, back = 0, fresh = null, stood = new Set(), refs = 0, mine = 0, asked = 0;
  const waiting = new Map(), others = new Map(), keys = new Set();
  const input = { dir: 0, jump: false };
  const open = () => camps.length - 1;
  const clock = () => (Date.now() + skew) / 1000;

  // ---- messages from the shared pile ----
  const on = m => {
    if (m.t === 'day') {
      const changed = day && m.day !== day;
      ({ day, piles, camps, tops, deaths, before, you, held, crowd } = m); skew = m.now - Date.now(); others.clear();
      tower = level.build(day, m.rooms);
      const kept = JSON.parse(read('pu-mine') ?? 'null'); mine = kept?.day === day ? kept.n : 0;
      for (const pile of piles) for (const b of pile) b.mine = b.owner === you;
      if (changed) { waiting.clear(); if (screen !== 'home') { say('A new tower is open. Everyone starts at the bottom.', 5); spawn(); show('game'); } }
      for (const [ref, w] of waiting) { piles[w.temp.room]?.push(w.temp); net.send({ ...w.sent, ref }); }
      news();
    } else if (m.t === 'body') {
      deaths = m.deaths; const w = waiting.get(m.ref), pile = piles[m.room];
      if (w) { waiting.delete(m.ref); drop(m.room, w.temp); if (fresh === w.temp) fresh = m.body; }
      for (const id of m.gone) { const i = pile.findIndex(b => b.id === id); if (i >= 0) pile.splice(i, 1); }
      m.body.mine = m.body.owner === you; pile.push(m.body);
      if (!m.ref) { view.burst(m.body.x, m.body.y, m.body.look, 9); for (const o of others.values()) if (o.name === m.body.name) o.x = o.tx = -9; }
      news();
    } else if (m.t === 'no') { const w = waiting.get(m.ref); if (w) { waiting.delete(m.ref); drop(w.temp.room, w.temp); mine = Math.max(0, mine - 1); } }
    else if (m.t === 'reach') {
      if (m.camp) { camps[m.room] = m.camp; const own = m.camp.owner === you; if (screen === 'game') { say(own ? `You opened camp ${m.room + 1}. Everyone starts here now.` : `${m.camp.name} opened camp ${m.room + 1}`, 4); sound.play('camp'); } }
      if (m.top) { tops.push(m.top); if (m.top.owner !== you && screen === 'game') { say(m.place === 1 ? `${m.top.name} is first to the top!` : `${m.top.name} reached the top`, 4); sound.play('camp'); } if (screen === 'end') ending(); }
      news();
    } else if (m.t === 'held') { held = m.n; if (screen === 'game') { say(`${m.by} just climbed on your body`, 2.5); sound.play('thanks'); } news(); }
    else if (m.t === 'at') { const o = others.get(m.k) ?? { x: m.x, y: m.y }; Object.assign(o, { tx: m.x, ty: m.y, f: m.f, name: m.name, look: m.look, t: clock() }); if (Math.abs(o.x - m.x) + Math.abs(o.y - m.y) > 8) { o.x = m.x; o.y = m.y; } others.set(m.k, o); }
    else if (m.t === 'crowd') { crowd = m.n; news(); }
    else if (m.t === 'bye') { others.delete(m.k); crowd = m.n; news(); }
  };
  const drop = (r, b) => { const i = piles[r]?.indexOf(b); if (i >= 0) piles[r].splice(i, 1); };
  const net = PU.connect({ name, look }, on, s => { mode = s; app.classList.toggle('lost', s === 'lost'); news(); });

  // ---- words on the screen ----
  let hush; const say = (text, time = 3) => { $('say').textContent = text; $('say').classList.add('on'); clearTimeout(hush); hush = setTimeout(() => $('say').classList.remove('on'), time * 1000); };
  const left = () => { const m = Math.max(0, Math.ceil((level.endOf(day) / 1000 - clock()) / 60)); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; };
  function news() {
    if (!tower) return;
    $('facts').textContent = `Tower ${day}, camp ${open() + 1} of ${tower.rooms.length}, ${many(deaths, 'death')}`;
    const s = [];
    if (mode === 'alone') s.push('The shared tower can’t be reached right now, so you are climbing alone on this device.');
    s.push(deaths ? `Tower ${day} has seen ${many(deaths, 'death')}.` : `Tower ${day} is empty. Someone has to go first.`);
    if (tops.length) s.push(`${tops[0].owner === you ? 'You were' : tops[0].name + ' was'} first to the top${tops.length > 1 ? ', and ' + (tops.length - 1) + ' followed' : ''}.`);
    else if (deaths) s.push(open() ? `Nobody has reached the top. Camp ${open() + 1} of ${tower.rooms.length} is open.` : 'Nobody has got past the first room.');
    if (held) s.push(`Your bodies have held up ${many(held, 'climber')}.`);
    if (crowd > 1) s.push(`${crowd} people are here now.`);
    s.push(`A new tower opens in ${left()}.`);
    $('news').textContent = s.join(' ');
  }
  setInterval(() => { news(); if (screen === 'end') $('nextIn').textContent = `A new tower opens in ${left()}.`; if (day && clock() * 1000 > level.endOf(day) + 1500 && Date.now() - asked > 20000) { asked = Date.now(); net.again(); } }, 5000);

  const show = s => { screen = app.dataset.screen = s; };
  const color = () => { document.documentElement.style.setProperty('--mine', PU.LOOKS[look]); for (const b of $('looks').children) b.setAttribute('aria-checked', b.dataset.look == look); };
  ['Red', 'Orange', 'Yellow', 'Green', 'Teal', 'Sky blue', 'Blue', 'Purple', 'Pink', 'Brown'].forEach((label, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.look = i; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', label); b.append(PU.face(i, 42));
    b.onclick = () => { look = i; write('pu-look', i); color(); sound.unlock(); sound.play('tap'); }; $('looks').append(b);
  });
  color(); $('name').value = name;

  // ---- today's challenge (../shared/daily.js): get past the room you started in ----
  let from = 0;
  function passed(room) {
    if (room <= from) return;
    from = room;
    // Opening a camp has its own words, so ours wait their turn.
    if (DAILY.mark({ pile: mine }, day)) setTimeout(() => { if (screen === 'game') say(`Today’s challenge done. ${DAILY.streakLine()}`, 4); }, room > open() ? 4200 : 0);
  }

  // ---- playing ----
  function spawn() { me = sim.spawn(tower, Math.min(open(), tower.rooms.length - 1)); me.squash = 1; way = new PU.Trail(me); back = 0; fresh = null; stood.clear(); from = Math.min(open(), tower.rooms.length - 1); }
  function start() { if (!tower) return; show('game'); spawn(); if (coarse.matches) $('keys').hidden = true; if (!read('pu-seen')) say(crowd > 1 || deaths ? 'Climb. Everything black kills you.' : 'Climb. Everything black kills you, and the first bodies have to be yours.', 5); else if (!DAILY.state().done.pile) say('Today’s challenge: get past this room.', 4); }
  $('enter').onsubmit = e => {
    e.preventDefault(); if (!tower) return;
    name = $('name').value.trim() || 'Nobody'; write('pu-name', name === 'Nobody' ? '' : name); net.me(name, look); $('name').blur(); sound.unlock(); start();
  };
  $('leave').onclick = () => { me = null; show('home'); news(); };
  $('again').onclick = () => { show('game'); spawn(); };
  $('mute').onclick = () => { sound.unlock(); label(sound.toggle()); }; const label = off => { $('mute').textContent = off ? 'Sound off' : 'Sound on'; $('mute').setAttribute('aria-pressed', off); }; label(sound.off);

  function die(cause) {
    const at = { x: me.x, y: me.y }, spot = sim.lay(tower, piles, at, cause);
    me.dead = true; back = clock() + .75; view.burst(at.x, at.y, look, 18); view.shake = 1; sound.play(cause.replace(/\d/g, ''));
    keys.delete('jump');
    if (!spot) return;
    const ref = ++refs, temp = { id: -ref, ...spot, name, look, mine: true, held: 0 }, sent = { t: 'die', day, ...at, cause, way: way.list, on: [...stood].filter(i => i > 0) };
    piles[spot.room].push(temp); fresh = temp; waiting.set(ref, { temp, sent }); net.send({ ...sent, ref });
    mine++; write('pu-mine', JSON.stringify({ day, n: mine }));
    const seen = +(read('pu-seen') ?? 0); write('pu-seen', seen + 1);
    const k = cause.replace(/\d/g, '');
    if (seen === 0) say('Your body stays there all day. Stand on it.', 4);
    else if (!read('pu-tip-' + k) && k !== 'spike') { write('pu-tip-' + k, 1); say({ saw: 'Saws jam once they have eaten five bodies.', beam: 'Your body blocks the beam. Pass behind it.', stomp: 'Bodies pile up under the stomper. Make it tall enough to step off.' }[k], 4.5); }
  }

  function ending() {
    const i = tops.findIndex(t => t.owner === you); if (i < 0) return;
    const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
    $('place').textContent = i ? `You are ${nth(i + 1)} to the top` : 'You are first to the top';
    $('story').textContent = `It took ${many(deaths, 'death')} to get here, and ${mine || 'none'} of them ${mine === 1 ? 'was' : 'were'} yours.${held ? ` Yours have held up ${many(held, 'climber')}.` : ''}`;
    $('tops').replaceChildren(...tops.slice(0, 8).map(t => { const li = document.createElement('li'), time = document.createElement('time'); li.append(PU.face(t.look, 30), t.name); time.textContent = new Date(t.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); li.append(time); li.className = t.owner === you ? 'me' : ''; return li; }));
    DAILY.mark({ top: i + 1, pile: mine }, day); $('streak').textContent = `Today’s challenge is done. ${DAILY.streakLine()}`;
    $('nextIn').textContent = `A new tower opens in ${left()}.`; $('share').textContent = 'Copy result';
  }
  $('share').onclick = async () => {
    const text = DAILY.text(new URL('../', location.href.split(/[?#]/)[0]).href);
    try { await navigator.clipboard.writeText(text); $('share').textContent = 'Copied'; } catch { $('story').textContent = text; }
  };

  let reached = -1, told = 0, lastAt = '';
  function tick() {
    if (!me) return;
    if (me.dead) { if (clock() > back) spawn(); return; }
    input.dir = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0); input.jump = keys.has('jump');
    if (screen !== 'game') { input.dir = 0; input.jump = false; }
    const wasOn = me.on, cause = sim.step(me, input, { tower, piles, time: clock() });
    if (me.jumped) sound.play('jump');
    if (me.landed) { me.landed = false; me.squash = 1; sound.play(me.on ? 'body' : 'land'); }
    if (me.on && me.on !== wasOn) stood.add(me.on.id);
    if (cause) return die(cause);
    way.add(me, tower, camps.length);
    if (me.ground) {
      const top = me.y >= tower.height + .9, r = top ? tower.rooms.length : level.roomAt(tower, me.y);
      if (me.y >= r * level.H + .9) passed(r);
      if (r > open() && me.y >= r * level.H + .9 && (reached !== r || clock() - told > 1) && !(top && tops.some(t => t.owner === you))) { reached = r; told = clock(); net.send({ t: 'reach', day, room: r, way: way.list, on: [...stood].filter(i => i > 0) }); }
      if (top && screen === 'game' && tops.some(t => t.owner === you)) { show('end'); ending(); sound.play('top'); for (let i = 0; i < 5; i++) view.burst(me.x + i - 2, me.y + 1, (look + i * 3) % 10, 16); }
    }
  }
  setInterval(() => { // let others see you, three times a second, only when someone is there
    if (!me || me.dead || crowd < 2 || crowd > 40 || document.hidden) return;
    const at = `${me.x.toFixed(1)},${me.y.toFixed(1)}`; if (at === lastAt) return; lastAt = at;
    net.send({ t: 'at', x: +me.x.toFixed(2), y: +me.y.toFixed(2), f: me.face });
  }, 330);

  // ---- controls ----
  const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'jump', ArrowUp: 'jump', KeyW: 'jump' };
  addEventListener('keydown', e => { const k = KEYS[e.code]; if (screen !== 'game' || !k) return; e.preventDefault(); keys.add(k); if (!e.repeat) sound.unlock(); if (k === 'jump') $('keys').classList.add('gone'); });
  addEventListener('keyup', e => keys.delete(KEYS[e.code]));
  addEventListener('blur', () => keys.clear());
  const fingers = new Map();
  const press = e => { // sliding a thumb from one arrow to the other works
    const hit = document.elementFromPoint(e.clientX, e.clientY)?.id, k = ['left', 'right', 'jump'].includes(hit) ? hit : null;
    if (k) fingers.set(e.pointerId, k); else if (!fingers.has(e.pointerId)) return; pads();
  };
  const pads = () => { const held = new Set(fingers.values()); for (const k of ['left', 'right', 'jump']) { $(k).classList.toggle('down', held.has(k)); if (held.has(k)) keys.add(k); else keys.delete(k); } };
  $('pad').addEventListener('pointerdown', e => { e.preventDefault(); e.target.releasePointerCapture?.(e.pointerId); sound.unlock(); press(e); });
  addEventListener('pointermove', e => { if (fingers.has(e.pointerId)) press(e); });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (fingers.delete(e.pointerId)) pads(); });
  addEventListener('contextmenu', e => { if (screen === 'game') e.preventDefault(); });
  addEventListener('resize', () => view.resize());
  document.fonts?.ready.then(() => view.resize());

  // ---- the frame loop ----
  let then = performance.now(), spare = 0;
  function frame(now) {
    requestAnimationFrame(frame);   // first, so one drawing mistake can't stop the game
    const dt = Math.min(.1, (now - then) / 1000); then = now;
    if (tower) {
      for (spare += dt; spare >= sim.STEP; spare -= sim.STEP) tick();
      for (const o of others.values()) { const e = 1 - Math.exp(-dt * 9); o.moving = Math.abs(o.tx - o.x) > .05; o.x += (o.tx - o.x) * e; o.y += (o.ty - o.y) * e; }
      const home = !me, span = Math.min(tower.height, (open() + 1) * level.H);
      const focus = home ? 6 + (calm.matches ? 0 : (.5 - .5 * Math.cos(now / 9000)) * Math.max(0, span - 8)) : me.y;
      view.draw({ tower, piles, camps, tops, open: open(), me, look, others: [...others.values()].filter(o => o.x > 0), time: clock(), focus, home, touch: coarse.matches, fresh: me?.dead ? fresh : null, calm: calm.matches }, dt);
    }
  }
  requestAnimationFrame(frame);
  PU.debug = { get me() { return me; }, set me(v) { me = v; }, get tower() { return tower; }, get piles() { return piles; }, get camps() { return camps; }, get mode() { return mode; }, get tops() { return tops; }, die, keys, input };
}
