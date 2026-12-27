// The player's side: menus, pulling limbs, the frame loop, and running the room when you are its host.
{
  const $ = id => document.getElementById(id), app = $('app'), cv = $('view'), wait = ms => new Promise(r => setTimeout(r, ms));
  const keep = {
    get(k, s = 'localStorage') { try { return JSON.parse(window[s].getItem('fi-' + k)); } catch { return null; } },
    set(k, v, s = 'localStorage') { try { window[s].setItem('fi-' + k, JSON.stringify(v)); } catch { /* storage blocked */ } },
  };
  // Names go in as text, never as markup.
  const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in e && k !== 'style' ? e[k] = v : e.setAttribute(k, v); e.append(...kids.filter(k => k != null)); return e; };
  let view = new FI.View(cv);
  const sound = FI.sound, touch = matchMedia('(pointer: coarse)').matches, LIMBS = FI.LIMBS;

  let info = null, me = null, code = null, solo = false, game = null, guest = null, port = null, conns = null, stopLoop = null, clock = 0, carry = 0, prev = null, seenEv = 0, joinTok = null, hopping = false, heard = 0;
  const world = () => game ? game.w : guest?.w, myLimbs = () => me && info ? [0, 1, 2, 3].filter(l => info.own[l].includes(me)) : [];

  // ---------------- pulling limbs ----------------
  // pulls[limb] = [held, x, y], measured from the shoulder or hip. A finger anywhere on the screen
  // drags the limb by the same amount; with several limbs you get the one nearest to your finger.
  // A foot (and on the wall or the dance floor also a hand) stays where the finger put it while the
  // body moves above it. Otherwise a hand moves along with the body, as an arm does when you walk.
  const pulls = {}, fingers = new Map(), keys = new Set(); let sel = 0, didPull = 0;
  const KEYS = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
  const offset = l => { const w = world(), j = FI.joint(w, l), p = FI.at(w, l + 3); return [p.x - j.x, p.y - j.y]; };
  const hold = (l, x, y) => { const R = FI.reach(l), d = Math.hypot(x, y); if (d > R) { x *= R / d; y *= R / d; } pulls[l] = [1, Math.round(x * 10) / 10, Math.round(y * 10) / 10]; return d; };
  const release = l => { if (pulls[l]) pulls[l] = [0, pulls[l][1], pulls[l][2]]; };
  const nearest = (ls, px, py) => { const w = world(), [x, y] = view.spot(px, py), far = l => { const p = FI.at(w, l + 3); return Math.hypot(p.x - x, p.y - y); }; return [...ls].sort((a, b) => far(a) - far(b))[0]; };
  let hover = -1, pulledAt = 0; const tried = [0, 0, 0, 0], pulled = l => { didPull++; tried[l]++; pulledAt = performance.now(); };
  const letGo = () => { fingers.clear(); keys.clear(); for (const l in pulls) release(l); };
  cv.addEventListener('pointerdown', e => {
    e.preventDefault(); document.activeElement?.blur(); sound.unlock(); const w = world(); if (!me || !w || e.button > 0) return; try { cv.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    const taken = [...fingers.values()].map(f => f.l), free = myLimbs().filter(l => !taken.includes(l)); if (!free.length) return;
    const l = nearest(free, e.clientX, e.clientY), [ox, oy] = offset(l);
    fingers.set(e.pointerId, { l, ox, oy, x: e.clientX, y: e.clientY, cx: e.clientX, cy: e.clientY, x0: e.clientX, y0: e.clientY, j: FI.joint(w, l) }); sel = l; hover = -1; hold(l, ox, oy); pulled(l);
  });
  cv.addEventListener('pointermove', e => {
    const f = fingers.get(e.pointerId); if (f) { f.cx = e.clientX; f.cy = e.clientY; follow(f); } else if (e.pointerType === 'mouse') { const mine = me && world() ? myLimbs() : []; hover = mine.length > 1 ? nearest(mine, e.clientX, e.clientY) : -1; }
  });
  function follow(f) {
    const w = world(); if (!w) return; const k = (touch ? 1.25 : 1) / view.scale, j = FI.isLeg(f.l) || ['climb', 'dance', 'puri', 'bite', 'goal', 'ball', 'bus', 'pot'].includes(w.job) ? FI.joint(w, f.l) : f.j;
    const x = f.ox + f.j.x - j.x + (f.cx - f.x) * k, y = f.oy + f.j.y - j.y + (f.cy - f.y) * k, d = hold(f.l, x, y), R = FI.reach(f.l) + 12;
    if (d > R) { f.ox = x * R / d; f.oy = y * R / d; f.x = f.cx; f.y = f.cy; f.j = j; } // past the limb's length: turning back answers at once
  }
  // Newcomers tap the clock or the snack and wait. Two taps that went nowhere earn an explanation, twice at most.
  let taps = 0, explained = 0;
  for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, e => {
    const f = fingers.get(e.pointerId); if (!f) return; fingers.delete(e.pointerId); release(f.l);
    if (t !== 'pointerup' || shown !== 'game' || world()?.ph !== 'play') return; const moved = Math.hypot(f.cx - f.x0, f.cy - f.y0) > 14;
    taps = moved ? 0 : taps + 1; if (taps > 1 && explained < 2) { taps = 0; explained++; flash('Tapping does nothing. Drag: your finger pulls the nearest hand or foot.', 4200); }
  });
  addEventListener('contextmenu', e => { if (touch || e.target === cv) e.preventDefault(); });
  addEventListener('keydown', e => {
    if (!me || e.target.closest?.('input') || e.ctrlKey || e.metaKey || e.altKey || !['game', 'lobby'].includes(shown)) return; const q = KEYS[e.code], mine = myLimbs();
    if (e.code === 'Space' && !e.target.closest?.('button')) { e.preventDefault(); if (!e.repeat && mine.length) { release(sel); keys.clear(); sel = mine[(mine.indexOf(sel) + 1) % mine.length]; sound.unlock(); sound.play('tap'); chosen = performance.now(); } return; }
    if (!q || !mine.length) return; e.preventDefault(); if (e.repeat) return; sound.unlock(); if (!mine.includes(sel)) sel = mine[0]; if (!keys.size) { hold(sel, ...offset(sel)); pulled(sel); chosen = performance.now(); } keys.add(q);
  });
  addEventListener('keyup', e => { const q = KEYS[e.code]; if (keys.delete(q) && !keys.size) release(sel); });
  addEventListener('blur', letGo); let chosen = -1e9;
  function readKeys(dt) { for (const f of fingers.values()) follow(f); if (keys.size && pulls[sel]) hold(sel, pulls[sel][1] + (keys.has('r') - keys.has('l')) * 230 * dt, pulls[sel][2] + (keys.has('d') - keys.has('u')) * 230 * dt); const mine = myLimbs(); for (const l in pulls) if (!mine.includes(+l)) delete pulls[l]; for (const [id, f] of fingers) if (!mine.includes(f.l)) fingers.delete(id); }
  let told = '', toldAt = 0;
  function tellHost(now) { // guests: at once when something changes, and ten times a second regardless
    if (!guest || !port) return; const s = JSON.stringify(pulls), gap = now - toldAt; if (gap < (s === told ? 100 : 28)) return;
    told = s; toldAt = now; port.fast({ t: 'i', n: Math.round(now), q: pulls });
  }

  // ---------------- his clothes ----------------
  // Stars earned on this device, kept here and nowhere else, open new things for him to wear.
  const wallet = () => +keep.get('stars') || 0, opened = () => FI.OUTFITS.filter(o => wallet() >= o.stars);
  const myFit = () => (opened().find(o => o.id === keep.get('fit')) || FI.OUTFITS[0]).id;
  let fresh = '';
  function fits() {
    const id = info?.fit || myFit(), now = FI.OUTFITS.find(o => o.id === id), next = FI.OUTFITS.find(o => o.stars > wallet());
    for (const b of document.querySelectorAll('.fit')) b.textContent = `He wears: ${now.name}` + (next && next !== now && !b.closest('#lobby') ? ` (${next.stars - wallet()} stars to ${next.name})` : '');
  }
  function dress() { // the next thing that is open
    const list = opened(), id = list[(list.findIndex(o => o.id === (info?.fit || myFit())) + 1) % list.length].id; sound.unlock(); sound.play('tap'); keep.set('fit', id); if (me) toHost({ t: 'fit', k: id }); fits();
  }
  function earn(n) {
    const had = opened().length; keep.set('stars', wallet() + n); const got = opened().slice(had).at(-1); if (got) { fresh = got.name; keep.set('fit', got.id); toHost({ t: 'fit', k: got.id }); }
  }

  // ---------------- connecting ----------------
  const toHost = m => { if (game) game.handle(me, m); else port?.send(m); };
  // A timer in a worker keeps its pace when the host looks at another tab.
  const every = (ms, fn) => {
    try {
      const url = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${ms})`], { type: 'text/javascript' })), w = new Worker(url); let plain;
      w.onmessage = fn; w.onerror = () => { plain ??= setInterval(fn, ms); }; return () => { w.terminate(); clearInterval(plain); URL.revokeObjectURL(url); };
    } catch { const t = setInterval(fn, ms); return () => clearInterval(t); }
  };
  const token = () => joinTok ||= keep.get('tok', 'sessionStorage') || (t => (keep.set('tok', t, 'sessionStorage'), t))(Math.random().toString(36).slice(2) + Date.now().toString(36));
  const myName = () => NAME($('name').value);

  // The host's clock. Called every frame, and by the timer when the tab is hidden.
  function runWorld() {
    if (!game) return; const now = performance.now(); carry += Math.min(250, now - clock) * .06; clock = now; if (me) game.input(me, pulls);
    while (carry >= 1) { carry--; prev = game.w.b.slice(); game.tick(); if (!game) return; if (port && conns?.size && game.w.t % 3 === 0) port.cast({ t: 's', s: FI.pack(game.w) }); }
  }
  function boot(g) { game = g; guest = null; clock = performance.now(); carry = 0; prev = null; }

  function runHost(p, from) {
    port = p; conns = new Map(); const seen = new Map(), late = new Map(), banned = new Set(), old = guest?.w;
    boot(new FI.Game((id, m) => { if (id === me) onInfo(m.s); else { const c = conns.get(id); if (c !== undefined) p?.send(c, m); } }));
    game.bag = keep.get('bag') || []; game.first = keep.get('first') || []; game.onchoose = q => { keep.set('bag', q.bag); keep.set('first', q.first); }; // so that tomorrow doesn't start like today
    if (from) game.adopt(from, old, me, token()); else me = game.add({ name: myName(), tok: token() }).id;
    if (!from) game.fit = myFit();
    seenEv = game.w.evn - 1; const who = c => { for (const [id, x] of conns) if (x === c) return id; }, lose = id => { conns.delete(id); game.leave(id); };
    const mine = game, over = () => game !== mine; // once we have left, late messages must not touch whatever runs next
    game.onkick = q => { if (q.tok) banned.add(q.tok); const c = conns.get(q.id); if (c !== undefined) p?.send(c, { t: 'no', why: 'removed' }); conns.delete(q.id); };
    if (p) {
      p.onmsg = (c, m) => {
        if (over()) return; seen.set(c, Date.now());
        if (m.t === 'hello') {
          if (who(c)) return; if (banned.has(m.tok)) return p.send(c, { t: 'no', why: 'removed' });
          let q = game.players.find(q => q.tok && q.tok === m.tok) || game.players.find(q => q.id === m.id && !q.tok && !q.bot && !q.on);
          if (q) q.tok = m.tok; else q = game.add({ name: m.name, tok: String(m.tok) });
          if (!q) return p.send(c, { t: 'no', why: 'full' });
          conns.set(q.id, c); if (!q.on) game.back(q.id); p.send(c, { t: 'welcome', id: q.id, s: game.view() }); game.dirty = true; return;
        }
        const id = who(c); if (!id) return;
        if (m.t === 'ping') return p.send(c, { t: 'pong', at: m.at });
        if (m.t === 'i') { if (m.n < (late.get(c) || 0)) return; late.set(c, m.n); } // an old one overtaken on the way
        if (m.t === 'bye') lose(id); else game.handle(id, m);
      };
      p.onleave = c => { if (over()) return; const id = who(c); if (id) lose(id); };
      p.onlost = () => { if (over()) return; stopHost(); hop(); }; // someone else holds this room now, or the relay dropped us: come back as a player
    }
    stopLoop = every(25, () => { if (document.hidden) { runWorld(); letGo(); } if (game) for (const [id, c] of conns) if (Date.now() - (seen.get(c) || 0) > 12000) lose(id); });
    game.flush();
  }
  function stopHost() { stopLoop?.(); stopLoop = null; game = conns = null; }

  async function connect() {
    const p = await FI.net().join(code); port = p; let s;
    await new Promise((ok, no) => {
      const bad = why => { clearTimeout(t); p.close(); no(Object.assign(new Error(), { code: why })); }, t = setTimeout(() => bad('offline'), 9000);
      p.onmsg = m => { if (m.t === 'no') bad(m.why); if (m.t === 'welcome') { clearTimeout(t); me = m.id; s = m.s; ok(); } };
      p.onclose = () => bad('offline'); p.send({ t: 'hello', name: myName(), tok: token(), id: me });
    });
    game = null; guest = new FI.Guest(); seenEv = -1; heard = performance.now(); p.onmsg = onMessage; p.onclose = () => { if (port === p) hop(); }; info = null; onInfo(s); ping();
  }
  function onMessage(m) {
    heard = performance.now();
    if (m.t === 's') { try { guest.news(m.s, heard); } catch { /* a garbled update: the next one is 50 ms away */ } if (seenEv < 0 && guest.w) seenEv = guest.ev.at(-1)?.[0] || 0; }
    else if (m.t === 'v') onInfo(m.s); else if (m.t === 'pong') guest.pong(heard - m.at); else if (m.t === 'bye') hop(); else if (m.t === 'no') quit(WHY[m.why]);
  }
  const ping = () => { if (guest && port) port.send({ t: 'ping', at: performance.now() }); };
  setInterval(() => { if (!guest || !port || hopping) return; if (performance.now() - heard > 6500) return hop(); ping(); }, 1000);

  // The host has gone. Everyone looks for a new one; the next player in line becomes it.
  async function hop() {
    if (hopping || solo || !code) return; hopping = true; letGo();
    const last = info, room = code; port?.close(); port = null; if (!last) { hopping = false; return quit(WHY.offline); }
    const line = last.players.filter(p => p.on && !p.bot && p.id !== last.host).map(p => p.id), at = line.indexOf(me), rank = at < 0 ? line.length : at, t0 = Date.now(), done = () => { hopping = false; $('lost').classList.remove('on'); };
    $('lost').classList.add('on'); await wait(500); // let the old host's connection close first
    while (Date.now() - t0 < 60000 && code === room) {
      try { await connect(); return done(); } catch (e) {
        if (['full', 'removed'].includes(e.code)) { done(); return quit(WHY[e.code]); }
        if (e.code === 'noroom' && Date.now() - t0 > rank * 4000) try { const p = await FI.net().host(room); if (code !== room) { p.close(); return done(); } runHost(p, last); return done(); } catch { /* somebody was quicker: join them */ }
      }
      await wait(700);
    }
    done(); if (code === room) quit(WHY.offline);
  }
  const WHY = {
    noroom: 'That room is not open. Check the code, or create your own room.', full: 'That room is full.', removed: 'The host removed you from that room.',
    offline: 'Could not connect. Check your internet. If it works, we are very busy right now, so try again later.', blocked: 'Your network blocked the connection. Try mobile data or another Wi-Fi.',
  };
  const newCode = () => Array.from({ length: 5 }, () => 'BCDFGHJKLMNPQRSTVWXZ'[Math.floor(Math.random() * 20)]).join('');
  const busy = on => { for (const b of $('enter').querySelectorAll('button')) b.disabled = on; };
  const setHash = h => { try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch { /* not allowed here */ } };

  async function open(kind, want, day) {
    sound.unlock(); keep.set('name', $('name').value.trim()); $('note').textContent = ''; document.activeElement?.blur();
    solo = kind === 'solo'; info = null; me = null; guest = null;
    if (solo) { game = null; runHost(null); game.start(day); return; }
    code = want || newCode(); busy(true); $('note').textContent = kind === 'join' ? 'Joining…' : 'Opening your room…';
    try {
      if (kind === 'join') await connect();
      else for (let i = 0; ; i++) try { runHost(await FI.net().host(code)); break; } catch (e) { if (e.code !== 'taken' || i > 3) throw e; if (want) { await connect(); break; } code = newCode(); }
      $('note').textContent = ''; setHash(code); navigator.wakeLock?.request('screen').catch(() => {});
    } catch (e) { port?.close(); port = null; code = null; me = null; $('note').textContent = WHY[e.code] || WHY.offline; if (!game) startDemo(); }
    busy(false);
  }
  function quit(why = '') {
    if (conns) for (const [, c] of conns) port?.send(c, { t: 'bye' }); else port?.send({ t: 'bye' });
    const p = port; port = null; code = null; stopHost(); guest = null; setTimeout(() => p?.close(), 200);
    info = null; me = null; solo = false; fresh = ''; fits(); letGo(); keep.set('last', null, 'sessionStorage'); setHash(''); invited(''); $('note').textContent = why; screen('home'); overlays(); startDemo();
  }
  addEventListener('pagehide', () => { if (conns) for (const [, c] of conns) port?.send(c, { t: 'bye' }); else port?.send({ t: 'bye' }); });
  addEventListener('pageshow', e => { if (e.persisted && code) location.reload(); });

  // ---------------- screens ----------------
  let shown = 'home', hole = null;
  function screen(s) { if (shown !== s) { shown = s; app.dataset.screen = s; hole = null; $('hint').classList.remove('on'); } }
  const findHole = () => { if (hole) return hole; const r = document.querySelector(`#${shown} .hole`).getBoundingClientRect(); return hole = { x: r.left, y: r.top, w: Math.max(60, r.width), h: Math.max(60, r.height) }; };
  const player = id => info?.players.find(p => p.id === id), nameOf = id => id === me ? 'You' : player(id)?.name || 'Somebody', plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
  const ownersOf = l => (info?.own[l] || []).map(nameOf), dots = ls => ls.map(l => el('i', { className: 'dot', style: `background:${LIMBS[l].c}` })), limbsOf = id => [0, 1, 2, 3].filter(l => info.own[l].includes(id));
  const star = on => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'star'); s.innerHTML = `<path d="M12 2l3 6.6 7 .8-5.200 4.900 1.400 7L12 17.800 5.800 21.300l1.400-7L2 9.400l7-.8z" fill="${on ? '#ffb81c' : 'none'}" stroke="#1b1842" stroke-width="2" stroke-linejoin="round"/>`; return s; };
  const starRow = n => el('span', { role: 'img', 'aria-label': `${n} of 3 stars` }, star(n > 0), star(n > 1), star(n > 2));
  new ResizeObserver(() => { hole = null; }).observe(app); addEventListener('resize', () => { hole = null; view.resize(); });

  const FAULT = { air: 'Both feet in the air', tip: 'Lost the balance', hit: 'Too slow for the traffic', grip: 'One limb is not enough', hands: 'Nobody had a hand on the wall', spill: 'Spilled a chai', mummy: 'Ignored Mummy’s call', sneeze: 'Let go during a sneeze', bite: 'Let the mosquito win', itch: 'Nobody scratched the itch', quake: 'Lifted a foot in an earthquake', split: 'Did the splits', edge: 'Stepped off his friends', glass: 'Let the ball through' };
  const jobAt = (s, i) => FI.JOB[s?.plan?.[i]];
  const faultText = (why, job) => why === 'pet' ? job === 'chai' ? 'Stepped on the dog' : 'Stepped on the cat' : FAULT[why] || '';
  // What to do differently, said right after it went wrong.
  const LESSON = { air: 'One foot down before the other goes up.', tip: 'Tipping over? Stretch an arm out to the other side.', hands: 'One hand holds the wall while the other reaches.', grip: 'On the wall, move one limb at a time.', pet: 'Lift the foot over it and land on the other side.', mummy: 'When Mummy calls, a hand takes the phone and holds it to his ear.', sneeze: 'Before he sneezes: everything down, everybody hold on.', itch: 'When something itches, another hand or foot has to scratch it.', quake: 'In an earthquake both feet stay on the floor.', split: 'On ice his feet keep sliding. Take small steps.', edge: 'You stand on shoulders. Take small steps.' };
  // The one word everybody waits for.
  function blame(l, why) {
    const s = $('stamp'), names = (info?.own[l] || []).map(id => player(id)?.name || '?'), alone = info?.players.filter(p => p.on).length < 2; s.classList.remove('on'); void s.offsetWidth; s.style.background = LIMBS[l].c; s.style.color = l === 1 ? '#1b1842' : '#fff';
    s.replaceChildren(el('b', {}, alone ? `Blame the ${LIMBS[l].name}` : `Blame ${list(names)}!`), el('span', {}, faultText(why, jobAt(info, info?.job)?.id))); s.classList.add('on');
  }

  function onInfo(s) {
    if (!me || info && s.v < info.v) return; const old = info; info = s; hole = null; if (code) keep.set('last', { code, me, info: s }, 'sessionStorage');
    if (old?.ph === 'play' && s.ph === 'done') { fresh = ''; earn(s.stars[s.job] || 0); }
    screen({ lobby: 'lobby', over: 'end' }[s.ph] || 'game'); fits(); const boss = s.host === me, on = s.players.filter(p => p.on), job = jobAt(s, s.job), people = on.filter(p => !p.bot).length;
    if (old?.ph === 'play' && s.ph === 'play' && old.job === s.job && on.length > 1) { const was = [0, 1, 2, 3].filter(l => old.own[l].includes(me)).join(), now = limbsOf(me); if (was !== now.join()) { letGo(); flash(`Switch! You are now the ${list(now.map(l => LIMBS[l].name))}.`, 4200); } }
    if (s.job === 0 && s.ph === 'intro' && (old?.job !== 0 || old.ph !== 'intro')) clips.length = 0, video = null;
    if (shown === 'lobby') {
      $('codeBig').textContent = code || ''; $('share').hidden = !navigator.share;
      $('crowd').replaceChildren(...on.map(p => el('li', {}, ...dots(limbsOf(p.id)), el('span', {}, p.id === me ? `${p.name} (you) ` : p.name + ' ', el('small', {}, limbsOf(p.id).length > 3 ? 'everything' : list(limbsOf(p.id).map(l => LIMBS[l].name)))), boss && p.id !== me ? el('button', { type: 'button', 'aria-label': `Remove ${p.name}`, onclick: () => toHost({ t: 'kick', id: p.id }) }, 'Remove') : null)));
      $('addBot').hidden = !boss || on.length >= FI.config.maxPlayers; $('start').hidden = !boss; $('startDaily').hidden = !boss; $('startDaily').textContent = `Today’s job: ${FI.JOB[FI.daily(FI.today()).id].name}`; $('startNote').textContent = s.soon ? 'The host left. The job starts again in a moment.' : boss ? 'Drag your limb around while you wait.' : 'Drag your limb around while you wait. The host starts the day.'; if (s.trick && people > 2) $('startNote').textContent = 'One of you will be a secret traitor who makes him fall on purpose. At the end you vote.';
    } else if (shown === 'game') {
      $('jobName').textContent = job?.name || '';
      if (s.ph === 'done') {
        const n = s.stars[s.job] || 0, counts = [0, 1, 2, 3].map(l => s.blame.filter(b => b[0] === l).length), worst = counts.indexOf(Math.max(...counts)), alone = on.length < 2;
        $('resTitle').textContent = n === 3 ? 'Flawless, somehow' : n === 2 ? 'Not bad, idiots' : n ? 'Technically done' : 'What was that?'; $('stars').replaceChildren(starRow(n));
        $('resText').textContent = !s.blame.length ? n ? 'Nobody to blame this time.' : 'Time ran out. At least nobody fell.' : `Mostly the fault of ${alone ? 'the ' + LIMBS[worst].name : list(ownersOf(worst).map(x => x === 'You' ? 'you' : x))} (${plural(counts[worst], 'disaster')}).`; if (fresh) $('resText').textContent += ` New for him: ${fresh}!`; $('next').hidden = !boss; $('next').textContent = s.job < s.plan.length - 1 ? 'Next job' : 'See the verdict';
      }
    } else if (old?.ph !== 'over' || old.v !== s.v) {
      const sum = s.stars.reduce((a, b) => a + (b || 0), 0), most = (k, low) => Math[low ? 'min' : 'max'](...on.map(p => p[k])), used = new Set();
      $('verdict').textContent = sum > 12 ? 'One whole human being' : sum > 8 ? 'Almost a person' : sum > 4 ? 'Idiots with potential' : 'Four complete idiots'; $('sum').textContent = `${sum} of 15 stars`; if (old?.ph !== 'over') sound.play(sum > (s.daily ? 0 : 8) ? 'win' : 'lose'); court(s, old, on);
      const c = s.daily && s.score; if (c) { // one job: compare with the best go so far today
        const was = keep.get('today'), better = !was || was.day !== c.day || c.stars > was.stars || c.stars === was.stars && (c.points > was.points || c.points === was.points && c.secs < was.secs); if (better) keep.set('today', c);
        $('verdict').textContent = c.stars === 3 ? 'Today: flawless' : c.stars ? 'Today: done' : 'Today: not yet';
        $('sum').textContent = `${'★'.repeat(c.stars)}${'☆'.repeat(3 - c.stars)} ${c.got}, ${plural(c.falls, 'fall')}.` + (better ? '' : ` Your best today: ${was.stars} stars, ${was.got}.`);
      }
      if (fresh) $('sum').textContent += ` New for him: ${fresh}!`;
      $('score').hidden = !c; $('score').textContent = 'Share your score'; $('again').textContent = s.daily ? 'Try again' : 'Another day';
      $('day').replaceChildren(...s.plan.map((j, i) => el('li', {}, FI.JOB[j].name, starRow(s.stars[i] || 0))));
      const award = p => { const t = [[p.falls > 0 && p.falls === most('falls'), 'Biggest idiot'], [p.spills > 0 && p.spills === most('spills'), 'Owes the chai stall money'], [p.falls === 0, 'Suspiciously innocent'], [p.moves === most('moves'), 'Did all the work'], [p.moves === most('moves', true), 'Was mostly watching']].find(([ok, t]) => ok && !used.has(t))?.[1] || 'Also present'; used.add(t); return t; };
      $('table').hidden = on.length < 2; $('table').replaceChildren(...[...on].sort((a, b) => b.falls - a.falls || b.spills - a.spills).map(p => el('li', {}, el('b', {}, p.id === me ? `${p.name} (you)` : p.name), el('span', {}, award(p)), el('small', {}, (p.falls ? `Dropped everyone ${p.falls === 1 ? 'once' : p.falls === 2 ? 'twice' : p.falls + ' times'}` : 'Never dropped anyone') + (p.spills ? `, spilled ${plural(p.spills, 'chai')}` : '')))));
      $('again').hidden = !boss; $('toLobby').hidden = !boss || solo; $('endNote').textContent = boss ? '' : 'The host starts another day.';
    }
    for (const b of document.querySelectorAll('.fit')) b.onclick = dress;
    for (const b of document.querySelectorAll('.trick')) { b.hidden = !boss || solo; b.disabled = people < 3; b.textContent = people < 3 ? 'Secret traitor: needs 3 friends' : `Secret traitor: ${s.trick ? 'on' : 'off'}`; b.setAttribute('aria-pressed', !!s.trick); b.onclick = () => { sound.play('tap'); toHost({ t: 'trick', on: !s.trick }); }; }
    if (old && old.host !== me && boss && on.length > 1) flash('You are the host now.');
    overlays(); offerVideo();
  }
  // The traitor: first everybody votes, then the truth.
  function court(s, old, on) {
    const v = s.vote, open = !!v?.open; $('judge').classList.toggle('voting', open); $('truth').hidden = !v || open; if (!v) return;
    if (open) {
      const done = v.done.includes(me), wait = on.filter(p => !p.bot && !v.done.includes(p.id)).map(p => nameOf(p.id));
      $('voteText').textContent = done ? `Waiting for ${list(wait)}.` : s.spy ? `It was you: ${plural(s.spy.bad, 'disaster')}. Quick, blame somebody else.` : 'One of you was a traitor. The replays may help.';
      $('suspects').replaceChildren(...(done ? [] : on.filter(p => !p.bot && p.id !== me).map(p => el('button', { type: 'button', className: 'big', onclick: () => { sound.play('tap'); toHost({ t: 'vote', id: p.id }); } }, p.name, el('small', {}, plural(p.falls + p.spills, 'disaster'))))));
      return;
    }
    const you = v.who === me, enough = v.bad >= v.need, wrong = v.blamed === me ? 'You were' : `${v.blamed ? nameOf(v.blamed) : 'Everybody else'} was`;
    $('truthName').textContent = you ? 'You were the traitor' : `${v.name} was the traitor`;
    $('truthText').textContent = v.ran ? 'And ran away before the vote.' : v.caught ? `Caught, after ${plural(v.bad, 'disaster')}.` : enough ? `${v.bad} disasters, and not caught. ${wrong} innocent. The traitor wins!` : `Not caught, but only ${plural(v.bad, 'disaster')} out of ${v.need}. A lazy traitor. Nobody wins.`;
    if (old?.vote?.open) { const m = $('stamp'); m.classList.remove('on'); void m.offsetWidth; m.style.background = '#ee4433'; m.style.color = '#fff'; m.replaceChildren(el('b', {}, you ? 'It was you!' : `It was ${v.name}!`), el('span', {}, v.caught ? 'Caught' : 'Not caught')); m.classList.add('on'); sound.play(v.caught ? 'win' : 'lose'); }
  }
  function overlays() {
    const ph = shown === 'game' ? info?.ph : '', c = $('card'); $('job').classList.toggle('on', ph === 'play' || ph === 'done'); $('result').classList.toggle('on', ph === 'done'); app.classList.toggle('talk', !solo && info?.players.filter(p => p.on).length > 1); $('shouts').classList.toggle('on', !solo && (shown === 'game' && ph !== 'done' && (ph !== 'intro' || innerWidth < innerHeight) || shown === 'lobby') && info?.players.filter(p => p.on).length > 1);
    $('secret').hidden = !(ph === 'play' && info?.spy); c.classList.toggle('full', !!info?.spies); if (info?.spy) $('secret').textContent = `Psst, traitor: ${info.spy.bad} of ${info.spy.need} disasters`;
    if (ph !== 'intro') { c.replaceChildren(); return; } const job = jobAt(info, info.job), mine = myLimbs(), you = el('p', { className: 'you', style: mine.length === 1 ? `background:${LIMBS[mine[0]].c};color:${mine[0] === 1 ? '#1b1842' : '#fff'}` : '' }, mine.length > 3 ? 'You are all four limbs' : `You are the ${list(mine.map(l => LIMBS[l].name))}`);
    c.replaceChildren(el('h2', {}, job.name), you, el('p', {}, job.tip)); const twist = FI.TWISTS[info.twists?.[info.job]]; if (twist) c.append(el('p', { className: 'twist' }, `Twist: ${twist}`)); const mates = mine.length === 1 ? info.own[mine[0]].filter(id => id !== me).map(nameOf) : []; if (mates.length) you.append(`, with ${list(mates)}`);
    if (info.spy) c.append(el('p', { className: 'psst' }, info.job ? 'Psst! Don’t get caught.' : `Psst! You are the traitor. Cause ${info.spy.need} disasters today with your limb, and don’t get caught.`)); else if (info.spies && !info.job) c.append(el('p', { className: 'psst' }, 'One of you is a traitor. Watch whose fault it is.'));
  }
  let flashT; function flash(t, ms = 3200) { const h = $('hint'); h.textContent = t; h.classList.add('on'); clearTimeout(flashT); flashT = setTimeout(() => h.classList.remove('on'), ms); }

  // ---------------- what you see and hear when things happen ----------------
  
  let cups = 5; view.broke = () => { if (me) sound.play('smash'); };
  const told2 = {}, once = (k, t, ms) => { told2[k] = (told2[k] || 0) + 1; if (told2[k] < 3) flash(t, ms); }; // the same tip twice is enough
  // again: a replay, which has the same bangs but no sound, no blame and no tips.
  function events(w, evs, again) {
    const at = l => [w.b[(l + 3) * 4], w.b[(l + 3) * 4 + 1]], loud = !!me && !again, play = (k, p) => loud && sound.play(k, p), chest = [w.b[4], w.b[5]];
    for (const [n, kind, a, b, c] of evs) {
      if (n <= (again ? film.ev : seenEv)) continue; if (again) film.ev = n; else seenEv = n;
      if (kind === 'step') { play('step', a); view.dust(...at(a), 4, 2); if (w.tw === 'ice') play('slide'); } if (kind === 'lift') play('lift', a);
      if (kind === 'grab') { play('grab'); view.burst(...at(a), 3, ['#fffaf0'], 2, 3); }
      if (kind === 'fall') { play('fall'); if (loud && w.ph === 'play') cut(a, b); if (b === 'pet') { play(w.job === 'chai' ? 'woof' : 'meow'); view.pet = view.time; } view.word(b === 'hit' ? ['', 'Dhishoom!', 'Peee!', 'Dhadaam!', 'Dhadaam!', 'Moooo!'][c] || 'Dhadaam!' : b === 'pet' ? w.job === 'chai' ? 'Woof!' : 'Meow!' : b === 'mummy' ? 'Chappal!' : b === 'sneeze' ? 'Aaachhoo!' : 'Arre!', chest[0], chest[1] - 80, '#fffaf0', 62); if (b === 'hit') { view.burst(...chest, 16, ['#fffaf0', '#ffb81c', '#ee4433'], 9, 8); view.shake = 24; view.punch = .16; } if (loud) { if (w.ph === 'play') blame(a, b); const tell = b === 'hit' ? c > 3 ? 'Buses and cows never stop. Wait until they have passed.' : 'Raise a hand above his head and the cars will stop.' : LESSON[b]; if (tell) flash(tell, 3800); try { navigator.vibrate?.(60); } catch { /* not allowed */ } } }
      if (kind === 'fall' && b === 'mummy') { play('slap'); view.toss('slipper', w.b[8], w.b[9] - 20, 5, -9); view.shake = 20; view.punch = .16; view.burst(w.b[8], w.b[9], 14, ['#3467ea', '#fffaf0', '#ffb81c'], 9, 8); }
      if (kind === 'splat') { // mostly it hurts him, not the mosquito
        const p = b > 5 ? { x: b === 6 ? -FI.PICTURE : FI.PICTURE, y: -222 } : FI.bugSpot(w, b); play('slap'); view.shake = Math.max(view.shake, b > 5 ? 8 : 15); if (!b) { view.print = view.time; view.punch = .1; } view.burst(p.x, p.y, 10, ['#ee4433', '#fffaf0'], 7, 6);
        view.word(b > 5 ? b === 6 ? 'Sorry, grandpa!' : 'Sorry, grandma!' : ['Thappad!', 'Dhupp!', 'Chatak!', 'Chatak!', 'Aao!', 'Aao!'][b], p.x, p.y - 62, '#fffaf0', b > 5 ? 38 : 56);
      }
      if (kind === 'bite') { play('bite'); const p = b > 5 ? { x: b === 6 ? -FI.PICTURE : FI.PICTURE, y: -222 } : FI.bugSpot(w, b); view.word(b > 5 ? 'Got away!' : 'Ouch!', p.x, p.y - 58, '#ee4433', 46); }
      if (kind === 'take') play('grab'); if (kind === 'soggy') { const z = a ? 1 : -1; view.word('Too slow!', z * 200, -250, '#fffaf0', 36); }
      if (kind === 'gup') { play(b > 1 ? 'hot' : 'gup'); view.word(b > 1 ? 'Tikha! +2' : 'Gup!', w.b[8] + (a % 2 ? 84 : -84), w.b[9] - 24, b > 1 ? '#ee4433' : '#ffb81c', b > 1 ? 58 : 46); view.burst(w.b[8], w.b[9] + 20, 6, ['#e8a33a', '#4f7a34'], 4, 5); }
      if (kind === 'drop') view.toss('puri', ...at(a), a % 2 ? 4 : -4, -9);
      if (kind === 'call') { play('phone'); if (loud) once('call', 'Mummy is calling! An arm has to take the phone and hold it to his ear.', 4200); } if (kind === 'pick') play('tap');
      if (kind === 'hello') { play('hello'); view.talk = { i: a, k: b, t: view.time }; } if (kind === 'angry') { play('whoosh'); view.word('No answer?!', w.b[8] - 130, w.b[9] + 10, '#ee4433', 44); }
      if (kind === 'tickle') { play('tickle'); if (loud) once('sneeze', w.job === 'climb' ? 'He has to sneeze! Everybody hold on to the wall.' : 'He has to sneeze! Both feet down, or a hand on his nose.', 3600); }
      if (kind === 'phew') { play('hello'); view.word('Phew', w.b[8], w.b[9] - 60, '#fffaf0', 46); }
      if (kind === 'sneeze') { play('sneeze'); view.shake = 22; view.word('Aaachhoo!', w.b[8], w.b[9] - 70, '#fffaf0', 64); view.burst(w.b[8], w.b[9] + 14, 16, ['#bff3c9', '#ffffff'], 10, 5); }
      if (kind === 'go' && loud && w.job === 'bite') once('bite', 'Hit the ring with a hand, wherever it is. On his foot: stamp on it with the other foot.', 5200);
      if (kind === 'go' && loud && w.job === 'puri') once('puri', 'Touch a golgappa, then bring that hand to his mouth. Red ones are hot and count double.', 5200);
      if (kind === 'thud') { play('thud'); view.shake = Math.max(view.shake, 14); view.dust(w.b[0], FI.ground(w, w.b[0]) - 6, 16, 7); }
      if (kind === 'smash') { // the whole tray, or one glass over the edge
        const side = a % 2 ? 1 : -1, hx = (w.b[12] + w.b[16]) / 2, hy = (w.b[13] + w.b[17]) / 2; if (b === 9) { view.toss('tray', hx, hy, 3, -11); for (let k = 0; k < Math.max(1, cups); k++) view.toss('glass', hx + (k - 2) * 24, hy - 10, (k - 2) * 2.2 + Math.random() * 2 - 1, -8 - Math.random() * 6); }
        else { view.toss('glass', hx + side * 84, hy, side * 2.4, -4); const who = (info?.own[a] || []).map(id => player(id)?.name); if (loud && w.ph === 'play') view.word(solo || who.length !== 1 ? 'Oops!' : `Oy, ${who[0]}!`, hx + side * 60, hy - 76, LIMBS[a].c, 40); }
      }
      if (kind === 'tray') { if (loud) flash(`The chaiwala gives you ${a === 1 ? 'one glass' : a + ' glasses'}.`); }
      if (kind === 'slap') { play('slap'); view.shake = 8; view.word(['Dhishoom!', 'Slap!', 'Quiet.'][b - 1] || '', ...FI.clocks(w)[b - 1], '#fffaf0', 54); view.burst(...FI.clocks(w)[b - 1], 12, ['#ffb81c', '#fffaf0'], 7, 6); }
      if (kind === 'kick') { play('kick'); view.dust(...at(a), 8, 4); view.shake = Math.max(view.shake, 4); } if (kind === 'bounce') play('bounce');
      if (kind === 'saved') { play('block'); view.word('Saved!', FI.GOAL.keeper, FI.keeperY(w) - 70, '#fffaf0', 46); } if (kind === 'over') view.word('Over!', FI.GOAL.x - 30, FI.GOAL.top - 40, '#fffaf0', 46);
      if (kind === 'goal') { play('goal'); view.word('Gooooal!', FI.GOAL.x - 120, FI.GOAL.top - 30, '#ffb81c', 70); view.burst(FI.GOAL.x - 20, -100, 26, LIMBS.map(l => l.c), 10, 8); view.shake = 10; }
      if (kind === 'block') { const s = w.s.order[c], y = s[1]; play('block'); view.toss('tennis', s[0], y, (s[0] > w.b[4] ? 1 : -1) * (4 + Math.random() * 4), -7); view.shake = Math.max(view.shake, b < 3 ? 14 : 5); view.word(b === 2 ? 'Thak!' : b === 0 ? 'Oof!' : b === 1 ? 'Dhupp!' : 'Saved!', s[0], y - 56, b < 3 ? '#ee4433' : '#fffaf0', 48); view.burst(s[0], y, 7, ['#cfe04a', '#ffffff'], 6, 5); if (!b && loud) once('oof', 'That works too.', 2200); }
      if (kind === 'smack') { // four or six: the ball leaves the street
        const s = w.s.order[c], six = b > 5, d = s[0] > w.b[4] ? 1 : -1; play(six ? 'six' : 'four'); view.toss('tennis', s[0], s[1], d * (six ? 13 : 9), six ? -21 : -12); view.shake = Math.max(view.shake, six ? 13 : 6); if (six) view.punch = .09; view.word(six ? 'SIX!' : 'Four!', s[0] * .7, s[1] - 66, '#ffb81c', six ? 92 : 58); view.burst(s[0], s[1], six ? 26 : 10, six ? LIMBS.map(l => l.c) : ['#cfe04a', '#ffffff'], six ? 11 : 7, six ? 8 : 5);
        if (six && Math.random() < .4) setTimeout(() => { if (view.w?.job !== 'ball') return; play('smash'); view.word(['Sharma ji’s window!', 'Somebody’s scooter!', 'Sorry, aunty!'][Math.floor(Math.random() * 3)], -d * 20, -330, '#fffaf0', 34); }, 750);
      }
      if (kind === 'bowled') { play('smack2'); view.word('Dhadaam!', FI.GOAL.keeper - 40, FI.GOAL.top + 10, '#ee4433', 58); view.shake = 18; view.punch = .1; view.burst(FI.GOAL.keeper, -100, 14, ['#fffaf0', '#e8a52a'], 9, 7); }
      if (kind === 'go' && loud && w.job === 'ball') once('ball', touch ? 'Stop the ball where the ring is. Flick into it at the last moment: six!' : 'Stop the ball where the ring is. Swing into it at the last moment: six!', 5200);
      if (kind === 'glass') { const s = w.s.order[b]; play('smash'); view.shake = 12; view.word('Crash!', s[0], s[1] - 40, '#fffaf0', 54); view.burst(s[0], s[1], 18, ['#e6f4ff', '#ffffff', '#b9d6ea'], 8, 8); const who = (info?.own[a] || []).map(id => player(id)?.name); if (loud && !solo && who.length === 1) view.word(`Oy, ${who[0]}!`, s[0], s[1] + 40, LIMBS[a].c, 36); }
      if (kind === 'brake!' || kind === 'gas') { play(kind === 'gas' ? 'gas' : 'brake'); if (loud) once('bus', 'The arrow shows which way he will be thrown. Hold a handle, or stand with the feet wide apart.', 4600); } if (kind === 'jolt') { play('thud'); view.shake = Math.max(view.shake, 12); }
      if (kind === 'ticket') { play('ticket'); view.word(b > 5 ? 'Full!' : 'Ticket!', ...at(a), '#ffb81c', 44); }
      if (kind === 'crackpot') { play(b > 4 ? 'smash' : 'crack'); const q = FI.pot(w); view.burst(q.x, q.y, b > 4 ? 40 : 10, ['#b5552f', '#fbf8ee', '#8f3d20'], b > 4 ? 11 : 6, 8); view.shake = b > 4 ? 18 : 8; view.word(b > 4 ? 'Govinda!' : ['Thak!', 'Dhum!', 'Harder!', 'Once more!'][b - 1], q.x, q.y - 50, b > 4 ? '#ffb81c' : '#fffaf0', b > 4 ? 76 : 48); }
      if (kind === 'quake') { play('quake'); if (loud) once('quake', w.job === 'chai' ? 'Earthquake! Both feet down, tray level.' : 'Earthquake! Both feet on the floor until it stops.', 3800); }
      if (kind === 'gust') { play('wind'); if (loud) once('gust', w.job === 'climb' ? 'Here comes the wind! Hold on to the wall.' : 'Here comes the wind! Stretch an arm out against it, or it blows him over.', 3800); }
      if (kind === 'itch') { play('tickle'); if (loud) once('itch', w.q?.p > 3 ? 'His foot itches! The other foot has to scratch it.' : 'It itches! Another hand has to scratch it, on the red ring.', 4200); }
      if (kind === 'aah') { play('hello'); view.word('Aaaah...', w.b[8], w.b[9] - 60, '#fffaf0', 46); }
      if (kind === 'dark') { play('dark'); view.word('Power cut!', w.b[8], w.b[9] - 80, '#fffaf0', 52); } if (kind === 'mix') { play('mix'); view.word('Switch!', w.b[4], w.b[5] - 130, '#ffb81c', 64); view.burst(w.b[4], w.b[5], 20, LIMBS.map(l => l.c), 9, 8); view.punch = .1; }
      if (kind === 'horn') play('horn', b % 10); if (kind === 'brake') play('brake');
      if (kind === 'crack') { play('crack'); view.burst(...at(a), 9, ['#fbe3d8', '#c97f7c'], 4, 6); if (loud) flash('That brick was loose. The cracked ones only hold for three seconds.'); }
      if (kind === 'slip') play('lift', a); if (kind === 'ledge') { play('go'); if (loud) flash('Halfway. If you fall now, you land here.'); }
      if (kind === 'pose') { play('pose', a); view.word(a > 7 ? 'Kya baat!' : a > 5 ? 'Nice!' : a > 3 ? 'Okay' : 'Oh no', 0, -336, a > 5 ? '#ffb81c' : '#fffaf0', a > 7 ? 66 : 48); if (a > 5) view.burst(0, -240, 16, LIMBS.map(l => l.c), 8, 6); }
      if (kind === 'go') play('go'); if (kind === 'win') play('win'); if (kind === 'late') play('lose');
      if (kind === 'say' && a >= 0) { view.says = view.says.filter(q => q.i !== a); view.says.push({ i: a, k: b, t: view.time }); play('say', a); }
    }
  }
  // ---------------- replays of the worst falls ----------------
  // Every browser keeps the last second or so, and when he falls also what comes after it. Nothing is sent.
  const clips = [], reel = [], film = { i: -1, at: 0, ev: 0, w: null }; let cutting = null, reelAt = 0;
  const FUN = { mummy: 6, hit: 5, pet: 5, split: 5, edge: 5, itch: 4, quake: 4, sneeze: 4, tip: 3, hands: 3 };
  const low = t => t.slice(0, 1).toLowerCase() + t.slice(1);
  function cut(l, why) { if (cutting) return; cutting = { frames: reel.slice(), more: 75, why, text: `${(info?.own[l] || []).map(id => player(id)?.name || '?').join(' + ')}: ${low(faultText(why, jobAt(info, info.job)?.id))}` }; if (info?.players.filter(p => p.on).length < 2) cutting.text = `The ${LIMBS[l].name}: ${low(faultText(why, jobAt(info, info.job)?.id))}`; }
  function record(w, now) {
    if (now - reelAt < 32) return; reelAt = now; if (w.ph !== 'play' && !cutting) { reel.length = 0; return; } const s = FI.pack(w); reel.push(s); if (reel.length > 42) reel.shift(); if (!cutting) return;
    cutting.frames.push(s); if (--cutting.more > 0) return; clips.push(cutting); cutting = null; if (clips.length < 5) return;
    const worth = c => (FUN[c.why] || 2) - clips.filter(o => o.why === c.why).length * 2; clips.splice(clips.indexOf([...clips].sort((a, b) => worth(a) - worth(b))[0]), 1); // keep the four best, all different if possible
  }
  function replay(dt) {
    let c = clips[film.i]; const old = Math.floor(film.at); film.at += dt * 22;
    if (!c || film.at > c.frames.length + 8) { film.i = (film.i + 1) % clips.length; film.at = 0; c = clips[film.i]; view.cam = null; film.w = null; $('film').textContent = c.text; }
    const k = Math.min(Math.floor(film.at), c.frames.length - 2); if (!film.w || k !== old) { film.w = FI.unpack(c.frames[k + 1]); film.b = FI.unpack(c.frames[k]).b; if (!k) film.ev = film.w.evn - 1; }
    view.draw(film.w, film.b, Math.min(1, film.at - k), null, { hole: findHole(), close: true, mine: [], pulling: [0, 1, 2, 3].filter(l => film.w.lim[l].on), hover: -1, coach: null, names: null }, dt); events(film.w, film.w.ev, true);
  }
  // ---------------- the worst fall, as a video to send to somebody ----------------
  // It is drawn again on a canvas of its own and recorded here, in this browser. Nothing is uploaded.
  let video = null, filming = false; const FILM = [720, 900];
  const filmType = () => window.MediaRecorder && ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
  const worst = () => [...clips].sort((a, b) => (FUN[b.why] || 2) - (FUN[a.why] || 2))[0];
  function offerVideo() { const b = $('video'); b.hidden = shown !== 'end' || !clips.length || !filmType() || !document.createElement('canvas').captureStream; if (!filming) b.textContent = !video ? 'Video of the worst fall' : canSend(video) ? 'Send the video' : 'Save the video'; }
  const canSend = f => !!navigator.canShare?.({ files: [f] });
  function send() {
    if (canSend(video)) return navigator.share({ files: [video], text: `Look what we did to him. ${location.href.split('#')[0]}` }).catch(() => {});
    const a = el('a', { href: URL.createObjectURL(video), download: video.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  async function makeVideo() {
    if (filming) return; if (video) return send(); const c = worst(), type = filmType(); if (!c || !type) return; filming = true; $('video').textContent = 'Making the video…';
    const cv2 = el('canvas', { 'aria-hidden': 'true', style: 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:.02;pointer-events:none' }); document.body.append(cv2);
    try {
      const v = new FI.View(cv2, FILM), g = cv2.getContext('2d'), [W, H] = FILM, site = document.querySelector('meta[property="og:site_name"]')?.content || '';
      v.fit = view.fit; let w = null, before = null, last = -1, seen = 0;
      const paint = at => {
        const k = Math.min(Math.floor(at), c.frames.length - 2); if (k !== last) { last = k; w = FI.unpack(c.frames[k + 1]); before = FI.unpack(c.frames[k]).b; if (!k) seen = w.evn - 1; }
        v.draw(w, before, Math.min(1, at - k), null, { hole: { x: 0, y: 120, w: W, h: H - 260 }, mine: [], pulling: [0, 1, 2, 3].filter(l => w.lim[l].on), hover: -1 }, 1 / 30);
        const main = view, mark = film.ev; view = v; film.ev = seen; events(w, w.ev, true); seen = film.ev; view = main; film.ev = mark; // the bangs and words of the fall
        g.setTransform(1, 0, 0, 1, 0, 0); g.textAlign = 'center'; g.lineJoin = 'round'; g.strokeStyle = '#1b1842'; g.fillStyle = '#fffaf0';
        const line = (t, y, size, font) => { g.font = `${size}px ${font}`; while (g.measureText(t).width > W - 40 && size > 18) g.font = `${--size}px ${font}`; g.lineWidth = size / 4; g.strokeText(t, W / 2, y); g.fillText(t, W / 2, y); };
        line(c.text, 84, 50, 'Modak, sans-serif'); line('Four Idiots, One Body', H - 66, 40, 'Modak, sans-serif'); line(`${site ? site + ' · ' : ''}${location.host}`, H - 26, 26, '700 Mukta, sans-serif'.replace('700 ', ''));
      };
      paint(0); const stream = cv2.captureStream(30), rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 2500000 }), parts = []; rec.ondataavailable = e => e.data.size && parts.push(e.data);
      const done = new Promise((ok, no) => { rec.onstop = ok; rec.onerror = no; }); rec.start(); const t0 = performance.now();
      await new Promise((ok, no) => { const next = () => { const at = (performance.now() - t0) / 1000 * 22; try { paint(Math.min(at, c.frames.length - 1.001)); } catch (e) { return no(e); } if (at > c.frames.length + 14) ok(); else setTimeout(next, 33); }; next(); });
      rec.stop(); await done; stream.getTracks().forEach(t => t.stop()); const kind = type.split(';')[0]; video = new File(parts, `four-idiots.${kind.split('/')[1]}`, { type: kind });
    } catch { flash('This browser could not make the video.'); }
    cv2.remove(); filming = false; offerVideo();
  }
  $('video').onclick = makeVideo;

  // A finger shows how to pull your limb: in the lobby, in the first job until you have done it a few times, and
  // later whenever you have done nothing for a while. In a job it shows what a computer player would do now.
  const minds = [{}, {}, {}, {}]; let tip = null; // [when, limb, dx, dy], shown long enough to follow with the eyes
  function coach(w, mine, now) {
    if (w.ph === 'play' && mine.length) for (const l of mine) { const q = FI.think(w, l, minds[l]); minds[l].tip = q.on ? [l, q.x, q.y] : null; }
    if (!mine.length || w.limp || fingers.size || keys.size || !['lobby', 'play'].includes(w.ph)) return null; const side = l => l % 2 ? 1 : -1, idle = now - pulledAt;
    if (w.ph === 'lobby') return didPull || idle < 700 ? null : [mine[0], side(mine[0]) * 46, FI.isLeg(mine[0]) ? 0 : -80];
    if (idle < (w.no || !mine.some(l => tried[l] < 2) ? 5000 : 700)) return tip = null; if (tip && now - tip[0] < 1600) return tip.slice(1);
    for (const l of [...mine].sort((a, b) => tried[a] - tried[b])) { const t = minds[l].tip; if (!t) continue; const j = FI.joint(w, l), p = FI.at(w, l + 3), dx = j.x + t[1] - p.x, dy = j.y + t[2] - p.y; if (Math.hypot(dx, dy) > 24) return (tip = [now, l, dx, FI.isLeg(l) && w.job !== 'climb' ? Math.min(0, dy + 24) : dy]).slice(1); } return null;
  }
  let beatWas = -1, secWas = -1, hinted = 0;
  function narrate(w) {
    if (w.job === 'dance' && ['intro', 'play'].includes(w.ph)) { const n = Math.floor(w.t / FI.BEAT); if (n !== beatWas) { beatWas = n; sound.play('dhol', n); } }
    if (w.job === 'alarm' && w.ph !== 'done' && w.s.hit < 3 && w.t % 40 < 2) sound.play('ring');
    if (w.ph === 'play' && w.job === 'bite' && w.s.from && w.t - w.s.from < FI.BUG_FLY && w.t % 12 < 2) sound.play('buzz');
    if (w.q?.k === 'call' && (w.t - w.q.t) % 50 < 2) sound.play('phone');
    const c = $('clock'); let t = ''; if (w.ph === 'play') { if (['dance', 'bite', 'ball'].includes(w.job)) t = `${Math.min(w.s.i + 1, w.s.order.length)}/${w.s.order.length}`; else { const s = Math.max(0, Math.ceil(FI.secs(w) - (w.t - w.t0) / 60)); t = String(s); c.classList.toggle('late', s <= 10); if (s <= 5 && s !== secWas) sound.play('count'); secWas = s; } } if (c.textContent !== t) c.textContent = t;
    if (w.ph === 'play' && w.no === 0 && hinted !== w.t0 && tried.every(n => n < 2) && w.t - w.t0 > 20) {
hinted = w.t0; const mine = myLimbs(), legs = mine.filter(FI.isLeg).length, walk = ['alarm', 'road', 'chai'].includes(w.job); flash((walk && legs > 1 ? 'Drag a foot forward and let go. Then the other foot.' : walk && legs ? 'Drag your foot forward and let go. Then let the other leg step.' : mine.length > 1 ? 'Drag any hand or foot. The white finger shows what helps.' : `Drag the ${LIMBS[mine[0]].name}. The white finger shows what helps.`) + (touch ? '' : mine.length > 1 ? ' Arrow keys work too, and Space changes the limb.' : ' Arrow keys work too.'), 6500);
    }
  }

  // ---------------- the frame loop ----------------
  let lastT = performance.now();
  function frame() {
    requestAnimationFrame(frame); const now = performance.now(), dt = Math.min(.05, (now - lastT) / 1000); lastT = now; readKeys(dt); let w, a = 1, before, evs;
    if (game) { runWorld(); if (!game) return; w = game.w; a = Math.min(1, carry); before = prev; evs = w.ev; } else if (guest) { guest.pulls = pulls; guest.shared = info?.own.map(o => o.length > 1); tellHost(now); guest.advance(now); guest.ease(dt); w = guest.w; a = guest.a; before = guest.prev; evs = guest.ev; }
    if (!w) return; view.fit = me && info ? info.fit : myFit(); if (me) record(w, now); const showing = shown === 'end' && clips.length > 0; $('film').hidden = !showing; if (showing) { seenEv = Math.max(seenEv, evs.at(-1)?.[0] || 0); return replay(dt); } film.i = -1; film.at = 1e9;
    const mine = myLimbs(), pulling = mine.filter(l => pulls[l]?.[0]); if (!pulling.length && now - chosen < 1200 && mine.length > 1) pulling.push(sel);
    view.draw(w, before, a, guest?.err, { hole: findHole(), close: shown !== 'game', mine, pulling, hover: pulling.length ? -1 : hover, coach: coach(w, mine, now), names: me && info?.players.length > 1 ? info.own.map(o => o.map(nameOf).join(' + ')) : null }, dt); if (seenEv >= 0) events(w, evs); if (w.job === 'chai' && !w.limp) cups = w.s.cups.filter(c => c.on).length; if (me) narrate(w);
  }

  // ---------------- home ----------------
  function startDemo() { const g = new FI.Game(() => {}); for (let i = 0; i < 4; i++) g.add({ bot: true }); boot(g); conns = null; g.start(); seenEv = g.w.evn - 1; const tick = g.tick; g.tick = () => { tick.call(g); if (g.w.ph === 'over') g.start(); }; }
  $('name').value = keep.get('name') || '';
  const tidy = s => String(s).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
  // A friend may tap the link while whoever sent it is still in another app and their room has gone quiet.
  // Then we open the room, and they join us when they are back.
  const joinLink = async c => { await open('join', c); if (!code && $('note').textContent === WHY.noroom) await open('host', c); };
  let asked = ''; function invited(c) { asked = c.length === 5 ? c : ''; $('join').hidden = !asked; $('join').textContent = `Join room ${asked}`; roomChoice.invited(asked); $('open').hidden = !!asked; hole = null; }
  $('enter').onsubmit = e => { e.preventDefault(); if (asked) joinLink(asked); else open('host'); };
  $('solo').onclick = e => { e.preventDefault(); open('solo'); }; $('daily').onclick = () => open('solo', null, FI.today()); $('dailyName').textContent = FI.JOB[FI.daily(FI.today()).id].name; fits(); for (const b of document.querySelectorAll('.fit')) b.onclick = dress; $('open').onclick = () => open('host'); $('join').onclick = () => joinLink(asked);
  $('go').onclick = () => { const c = tidy($('code').value); if (c.length === 5) open('join', c); else { $('note').textContent = 'A room code has five letters.'; $('code').focus(); } };
  $('name').onkeydown = e => { if (e.key === 'Enter' && !e.defaultPrevented) { e.preventDefault(); $('enter').onsubmit(e); } };
  addEventListener('hashchange', () => { const c = tidy(location.hash.slice(1)); if (c.length === 5 && c !== code) { if (me) quit(); invited(c); } });

  $('leave').onclick = () => quit(); $('start').onclick = () => { sound.unlock(); document.activeElement?.blur(); toHost({ t: 'start' }); }; $('startDaily').onclick = () => { sound.unlock(); document.activeElement?.blur(); toHost({ t: 'start', daily: 1 }); };
  $('again').onclick = () => { sound.unlock(); document.activeElement?.blur(); toHost({ t: 'start', daily: info?.daily ? 1 : 0 }); };
  $('score').onclick = () => {
    const c = info?.score; if (!c) return; const d = FI.daily(c.day), url = location.href.split('#')[0], text = `Four Idiots, today’s job: ${FI.JOB[d.id].name} (${FI.TWISTS[d.tw].toLowerCase()}). ${'★'.repeat(c.stars)}${'☆'.repeat(3 - c.stars)} ${c.got}, ${plural(c.falls, 'fall')}. Can you beat that?`;
    if (navigator.share) return navigator.share({ text, url }).catch(() => {}); navigator.clipboard?.writeText(`${text} ${url}`).then(() => { $('score').textContent = 'Copied. Paste it anywhere.'; }).catch(() => {});
  }; $('toLobby').onclick = () => toHost({ t: 'lobby' }); $('addBot').onclick = () => toHost({ t: 'bot' }); $('next').onclick = () => { document.activeElement?.blur(); toHost({ t: 'next' }); };
  $('shouts').append(...FI.SHOUTS.map((t, k) => el('button', { type: 'button', className: 'chip', onclick: () => { sound.unlock(); toHost({ t: 'say', k }); document.activeElement?.blur(); } }, t)));
  const muted = () => { const m = $('mute'); m.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 19V5L7.500 9.500z"/>${sound.off ? '<path d="M16 9.500l5 5m0-5l-5 5"/>' : '<path d="M15.500 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11"/>'}</svg>`; m.setAttribute('aria-label', 'Sound'); m.setAttribute('aria-pressed', !sound.off); m.title = sound.off ? 'Sound off' : 'Sound on'; }; $('mute').onclick = () => { sound.unlock(); sound.toggle(); muted(); }; muted();
  const link = () => location.href.split('#')[0] + '#' + code;
  $('copy').onclick = async () => { try { await navigator.clipboard.writeText(link()); $('copy').textContent = 'Link copied'; } catch { $('inviteText').textContent = link(); $('copy').textContent = 'Copy it from above'; } setTimeout(() => { $('copy').textContent = 'Copy the link'; }, 2500); };
  $('share').onclick = () => navigator.share({ title: 'Four Idiots, One Body', text: 'Be one arm or leg of the same man with me', url: link() }).catch(() => {});
  document.addEventListener('visibilitychange', () => { if (!document.hidden && code) navigator.wakeLock?.request('screen').catch(() => {}); });

  document.fonts?.load('20px Modak').catch(() => {}); document.fonts?.load('700 20px Mukta').catch(() => {});
  startDemo(); requestAnimationFrame(frame);
  // Refreshing the page puts you straight back in your room.
  const was = keep.get('last', 'sessionStorage'), h = tidy(location.hash.slice(1));
  if (h.length === 5) { invited(h); if (was?.code === h && was.info) { code = h; me = was.me; info = was.info; hop(); } } else keep.set('last', null, 'sessionStorage');
}
