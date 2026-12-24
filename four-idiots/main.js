// The player's side: menus, pulling limbs, the frame loop, and running the room when you are its host.
{
  const $ = id => document.getElementById(id), app = $('app'), cv = $('view'), wait = ms => new Promise(r => setTimeout(r, ms));
  const keep = {
    get(k, s = 'localStorage') { try { return JSON.parse(window[s].getItem('fi-' + k)); } catch { return null; } },
    set(k, v, s = 'localStorage') { try { window[s].setItem('fi-' + k, JSON.stringify(v)); } catch { /* storage blocked */ } },
  };
  // Names go in as text, never as markup.
  const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in e && k !== 'style' ? e[k] = v : e.setAttribute(k, v); e.append(...kids.filter(k => k != null)); return e; };
  const view = new FI.View(cv), sound = FI.sound, touch = matchMedia('(pointer: coarse)').matches, LIMBS = FI.LIMBS;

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
    fingers.set(e.pointerId, { l, ox, oy, x: e.clientX, y: e.clientY, cx: e.clientX, cy: e.clientY, j: FI.joint(w, l) }); sel = l; hover = -1; hold(l, ox, oy); pulled(l);
  });
  cv.addEventListener('pointermove', e => {
    const f = fingers.get(e.pointerId); if (f) { f.cx = e.clientX; f.cy = e.clientY; follow(f); } else if (e.pointerType === 'mouse') { const mine = me && world() ? myLimbs() : []; hover = mine.length > 1 ? nearest(mine, e.clientX, e.clientY) : -1; }
  });
  function follow(f) {
    const w = world(); if (!w) return; const k = (touch ? 1.25 : 1) / view.scale, j = FI.isLeg(f.l) || w.job === 'climb' || w.job === 'dance' ? FI.joint(w, f.l) : f.j;
    const x = f.ox + f.j.x - j.x + (f.cx - f.x) * k, y = f.oy + f.j.y - j.y + (f.cy - f.y) * k, d = hold(f.l, x, y), R = FI.reach(f.l) + 12;
    if (d > R) { f.ox = x * R / d; f.oy = y * R / d; f.x = f.cx; f.y = f.cy; f.j = j; } // past the limb's length: turning back answers at once
  }
  for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, e => { const f = fingers.get(e.pointerId); if (f) { fingers.delete(e.pointerId); release(f.l); } });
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
  const myName = () => $('name').value.trim();

  // The host's clock. Called every frame, and by the timer when the tab is hidden.
  function runWorld() {
    if (!game) return; const now = performance.now(); carry += Math.min(250, now - clock) * .06; clock = now; if (me) game.input(me, pulls);
    while (carry >= 1) { carry--; prev = game.w.b.slice(); game.tick(); if (!game) return; if (port && conns?.size && game.w.t % 3 === 0) port.cast({ t: 's', s: FI.pack(game.w) }); }
  }
  function boot(g) { game = g; guest = null; clock = performance.now(); carry = 0; prev = null; }

  function runHost(p, from) {
    port = p; conns = new Map(); const seen = new Map(), late = new Map(), banned = new Set(), old = guest?.w;
    boot(new FI.Game((id, m) => { if (id === me) onInfo(m.s); else { const c = conns.get(id); if (c !== undefined) p?.send(c, m); } }));
    if (from) game.adopt(from, old, me, token()); else me = game.add({ name: myName(), tok: token() }).id;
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
    noroom: 'That room is not open. Check the code, or start your own.', full: 'That room is full.', removed: 'The host removed you from that room.',
    offline: 'Could not connect. Check your internet. If it works, we are very busy right now, so try again later.', blocked: 'Your network blocked the connection. Try mobile data or another Wi-Fi.',
  };
  const newCode = () => Array.from({ length: 5 }, () => 'BCDFGHJKLMNPQRSTVWXZ'[Math.floor(Math.random() * 20)]).join('');
  const busy = on => { for (const b of $('enter').querySelectorAll('button')) b.disabled = on; };
  const setHash = h => { try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch { /* not allowed here */ } };

  async function open(kind, want) {
    sound.unlock(); keep.set('name', $('name').value.trim()); $('note').textContent = ''; document.activeElement?.blur();
    solo = kind === 'solo'; info = null; me = null; guest = null;
    if (solo) { game = null; runHost(null); game.start(); return; }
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
    info = null; me = null; solo = false; letGo(); keep.set('last', null, 'sessionStorage'); setHash(''); invited(''); $('note').textContent = why; screen('home'); overlays(); startDemo();
  }
  addEventListener('pagehide', () => { if (conns) for (const [, c] of conns) port?.send(c, { t: 'bye' }); else port?.send({ t: 'bye' }); });
  addEventListener('pageshow', e => { if (e.persisted && code) location.reload(); });

  // ---------------- screens ----------------
  let shown = 'home', hole = null;
  function screen(s) { if (shown !== s) { shown = s; app.dataset.screen = s; hole = null; } }
  const findHole = () => { if (hole) return hole; const r = document.querySelector(`#${shown} .hole`).getBoundingClientRect(); return hole = { x: r.left, y: r.top, w: Math.max(60, r.width), h: Math.max(60, r.height) }; };
  const player = id => info?.players.find(p => p.id === id), nameOf = id => id === me ? 'You' : player(id)?.name || 'Somebody', plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
  const ownersOf = l => (info?.own[l] || []).map(nameOf), dots = ls => ls.map(l => el('i', { className: 'dot', style: `background:${LIMBS[l].c}` })), limbsOf = id => [0, 1, 2, 3].filter(l => info.own[l].includes(id));
  const star = on => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'star'); s.innerHTML = `<path d="M12 2l3 6.6 7 .8-5.200 4.900 1.400 7L12 17.800 5.800 21.300l1.400-7L2 9.400l7-.8z" fill="${on ? '#ffb81c' : 'none'}" stroke="#1b1842" stroke-width="2" stroke-linejoin="round"/>`; return s; };
  const starRow = n => el('span', { role: 'img', 'aria-label': `${n} of 3 stars` }, star(n > 0), star(n > 1), star(n > 2));
  new ResizeObserver(() => { hole = null; }).observe(app); addEventListener('resize', () => { hole = null; view.resize(); });

  const FAULT = { air: 'Both feet in the air', tip: 'Lost the balance', hit: 'Too slow for the traffic', grip: 'One limb is not enough', hands: 'Nobody had a hand on the wall', spill: 'Spilled a chai' };
  const faultText = (why, job) => why === 'pet' ? FI.JOBS[job]?.id === 'chai' ? 'Stepped on the dog' : 'Stepped on the cat' : FAULT[why] || '';
  // What to do differently, said right after it went wrong.
  const LESSON = { air: 'One foot down before the other goes up.', tip: 'Tipping over? Stretch an arm out to the other side.', hands: 'One hand holds the wall while the other reaches.', grip: 'On the wall, move one limb at a time.', pet: 'Lift the foot over it and land on the other side.' };
  // The one word everybody waits for.
  function blame(l, why) {
    const s = $('stamp'), names = (info?.own[l] || []).map(id => player(id)?.name || '?'), alone = info?.players.filter(p => p.on).length < 2; s.classList.remove('on'); void s.offsetWidth; s.style.background = LIMBS[l].c; s.style.color = l === 1 ? '#1b1842' : '#fff';
    s.replaceChildren(el('b', {}, alone ? `Blame the ${LIMBS[l].name}` : `Blame ${list(names)}!`), el('span', {}, faultText(why, info?.job))); s.classList.add('on');
  }

  function onInfo(s) {
    if (!me || info && s.v < info.v) return; const old = info; info = s; hole = null; if (code) keep.set('last', { code, me, info: s }, 'sessionStorage');
    screen({ lobby: 'lobby', over: 'end' }[s.ph] || 'game'); const boss = s.host === me, on = s.players.filter(p => p.on), job = FI.JOBS[s.job];
    if (shown === 'lobby') {
      $('codeBig').textContent = code || ''; $('share').hidden = !navigator.share;
      $('crowd').replaceChildren(...on.map(p => el('li', {}, ...dots(limbsOf(p.id)), el('span', {}, p.id === me ? `${p.name} (you) ` : p.name + ' ', el('small', {}, limbsOf(p.id).length > 3 ? 'everything' : list(limbsOf(p.id).map(l => LIMBS[l].name)))), boss && p.id !== me ? el('button', { type: 'button', 'aria-label': `Remove ${p.name}`, onclick: () => toHost({ t: 'kick', id: p.id }) }, 'Remove') : null)));
      $('addBot').hidden = !boss || on.length >= FI.config.maxPlayers; $('start').hidden = !boss; $('startNote').textContent = s.soon ? 'The host left. The job starts again in a moment.' : boss ? 'Drag your limb around while you wait.' : 'Drag your limb around while you wait. The host starts the day.';
    } else if (shown === 'game') {
      $('jobName').textContent = job?.name || '';
      if (s.ph === 'done') {
        const n = s.stars[s.job] || 0, counts = [0, 1, 2, 3].map(l => s.blame.filter(b => b[0] === l).length), worst = counts.indexOf(Math.max(...counts)), alone = on.length < 2;
        $('resTitle').textContent = n === 3 ? 'Flawless, somehow' : n === 2 ? 'Not bad, idiots' : n ? 'Technically done' : 'What was that?'; $('stars').replaceChildren(starRow(n));
        $('resText').textContent = !s.blame.length ? 'Nobody to blame this time.' : `Mostly the fault of ${alone ? 'the ' + LIMBS[worst].name : list(ownersOf(worst).map(x => x === 'You' ? 'you' : x))} (${plural(counts[worst], 'disaster')}).`; $('next').hidden = !boss; $('next').textContent = s.job < FI.JOBS.length - 1 ? 'Next job' : 'See the verdict';
      }
    } else if (old?.ph !== 'over' || old.v !== s.v) {
      const sum = s.stars.reduce((a, b) => a + (b || 0), 0), most = (k, low) => Math[low ? 'min' : 'max'](...on.map(p => p[k])), used = new Set();
      $('verdict').textContent = sum > 12 ? 'One whole human being' : sum > 8 ? 'Almost a person' : sum > 4 ? 'Idiots with potential' : 'Four complete idiots'; $('sum').textContent = `${sum} of 15 stars`; if (old?.ph !== 'over') sound.play(sum > 8 ? 'win' : 'lose');
      $('day').replaceChildren(...FI.JOBS.map((j, i) => el('li', {}, j.name, starRow(s.stars[i] || 0))));
      const award = p => { const t = [[p.falls > 0 && p.falls === most('falls'), 'Biggest idiot'], [p.spills > 0 && p.spills === most('spills'), 'Owes the chai stall money'], [p.falls === 0, 'Suspiciously innocent'], [p.moves === most('moves'), 'Did all the work'], [p.moves === most('moves', true), 'Was mostly watching']].find(([ok, t]) => ok && !used.has(t))?.[1] || 'Also present'; used.add(t); return t; };
      $('table').hidden = on.length < 2; $('table').replaceChildren(...[...on].sort((a, b) => b.falls - a.falls || b.spills - a.spills).map(p => el('li', {}, el('b', {}, p.id === me ? `${p.name} (you)` : p.name), el('span', {}, award(p)), el('small', {}, (p.falls ? `Dropped everyone ${p.falls === 1 ? 'once' : p.falls === 2 ? 'twice' : p.falls + ' times'}` : 'Never dropped anyone') + (p.spills ? `, spilled ${plural(p.spills, 'chai')}` : '')))));
      $('again').hidden = !boss; $('toLobby').hidden = !boss || solo; $('endNote').textContent = boss ? '' : 'The host starts another day.';
    }
    if (old && old.host !== me && boss && on.length > 1) flash('You are the host now.');
    overlays();
  }
  function overlays() {
    const ph = shown === 'game' ? info?.ph : '', c = $('card'); $('job').classList.toggle('on', ph === 'play' || ph === 'done'); $('result').classList.toggle('on', ph === 'done'); app.classList.toggle('talk', !solo && info?.players.filter(p => p.on).length > 1); $('shouts').classList.toggle('on', !solo && (shown === 'game' && ph !== 'done' || shown === 'lobby') && info?.players.filter(p => p.on).length > 1);
    if (ph !== 'intro') { c.replaceChildren(); return; } const job = FI.JOBS[info.job], mine = myLimbs(), you = el('p', { className: 'you', style: mine.length === 1 ? `background:${LIMBS[mine[0]].c};color:${mine[0] === 1 ? '#1b1842' : '#fff'}` : '' }, mine.length > 3 ? 'You are all four limbs' : `You are the ${list(mine.map(l => LIMBS[l].name))}`);
    c.replaceChildren(el('h2', {}, job.name), you, el('p', {}, job.tip)); const mates = mine.length === 1 ? info.own[mine[0]].filter(id => id !== me).map(nameOf) : []; if (mates.length) you.append(`, with ${list(mates)}`);
  }
  let flashT; function flash(t, ms = 3200) { const h = $('hint'); h.textContent = t; h.classList.add('on'); clearTimeout(flashT); flashT = setTimeout(() => h.classList.remove('on'), ms); }

  // ---------------- what you see and hear when things happen ----------------
  
  let cups = 5; view.broke = () => { if (me) sound.play('smash'); };
  function events(w, evs) {
    const at = l => [w.b[(l + 3) * 4], w.b[(l + 3) * 4 + 1]], loud = !!me, play = (k, p) => loud && sound.play(k, p), chest = [w.b[4], w.b[5]];
    for (const [n, kind, a, b, c] of evs) {
      if (n <= seenEv) continue; seenEv = n;
      if (kind === 'step') { play('step', a); view.burst(...at(a), 3, ['#ffffff'], 2, 4); } if (kind === 'lift') play('lift', a);
      if (kind === 'grab') { play('grab'); view.burst(...at(a), 3, ['#fffaf0'], 2, 3); }
      if (kind === 'fall') { play('fall'); if (b === 'pet') { play(w.job === 'chai' ? 'woof' : 'meow'); view.pet = view.time; } view.word(b === 'hit' ? ['', 'Dhishoom!', 'Peee!', 'Dhadaam!', 'Dhadaam!', 'Moooo!'][c] || 'Dhadaam!' : b === 'pet' ? w.job === 'chai' ? 'Woof!' : 'Meow!' : 'Arre!', chest[0], chest[1] - 80, '#fffaf0', 62); if (b === 'hit') { view.burst(...chest, 16, ['#fffaf0', '#ffb81c', '#ee4433'], 9, 8); view.shake = 24; view.punch = .16; } if (loud) { if (w.ph === 'play') blame(a, b); const tell = b === 'hit' ? c > 3 ? 'Buses and cows never stop. Wait until they have passed.' : 'Raise a hand above his head and the cars will stop.' : LESSON[b]; if (tell) flash(tell, 3800); try { navigator.vibrate?.(60); } catch { /* not allowed */ } } }
      if (kind === 'thud') { play('thud'); view.shake = Math.max(view.shake, 14); view.burst(w.b[0], FI.ground(w, w.b[0]) - 6, 12, ['#fffaf0', '#ffffff'], 6, 7); }
      if (kind === 'smash') { // the whole tray, or one glass over the edge
        const side = a % 2 ? 1 : -1, hx = (w.b[12] + w.b[16]) / 2, hy = (w.b[13] + w.b[17]) / 2; if (b === 9) { view.toss('tray', hx, hy, 3, -11); for (let k = 0; k < Math.max(1, cups); k++) view.toss('glass', hx + (k - 2) * 24, hy - 10, (k - 2) * 2.2 + Math.random() * 2 - 1, -8 - Math.random() * 6); }
        else { view.toss('glass', hx + side * 84, hy, side * 2.4, -4); const who = (info?.own[a] || []).map(id => player(id)?.name); if (loud && w.ph === 'play') view.word(solo || who.length !== 1 ? 'Oops!' : `Oy, ${who[0]}!`, hx + side * 60, hy - 76, LIMBS[a].c, 40); }
      }
      if (kind === 'tray') { if (loud) flash(`The chaiwala gives you ${a === 1 ? 'one glass' : a + ' glasses'}.`); }
      if (kind === 'slap') { play('slap'); view.shake = 8; view.word(['Dhishoom!', 'Slap!', 'Quiet.'][b - 1] || '', ...FI.CLOCKS[b - 1], '#fffaf0', 54); view.burst(...FI.CLOCKS[b - 1], 12, ['#ffb81c', '#fffaf0'], 7, 6); }
      if (kind === 'horn') play('horn', b % 10); if (kind === 'brake') play('brake');
      if (kind === 'crack') { play('crack'); view.burst(...at(a), 9, ['#fbe3d8', '#c97f7c'], 4, 6); if (loud) flash('That brick was loose. The cracked ones only hold for three seconds.'); }
      if (kind === 'slip') play('lift', a); if (kind === 'ledge') { play('go'); if (loud) flash('Halfway. If you fall now, you land here.'); }
      if (kind === 'pose') { play('pose', a); view.word(a > 7 ? 'Kya baat!' : a > 5 ? 'Nice!' : a > 3 ? 'Okay' : 'Oh no', 0, -330, a > 5 ? '#ffb81c' : '#fffaf0', a > 7 ? 66 : 48); if (a > 5) view.burst(0, -240, 16, LIMBS.map(l => l.c), 8, 6); }
      if (kind === 'go') play('go'); if (kind === 'win') play('win'); if (kind === 'late') play('lose');
      if (kind === 'say' && a >= 0) { view.says = view.says.filter(q => q.i !== a); view.says.push({ i: a, k: b, t: view.time }); play('say', a); }
    }
  }
  // In the lobby and the first job, a finger shows how to pull your limb, until you have done it.
  function coach(w, mine, now) {
    if (!mine.length || w.limp || w.ph === 'done' || w.no > 0 || w.ph === 'over' || fingers.size || keys.size || now - pulledAt < 700) return null; const x = l => FI.at(w, l + 3).x, side = l => l % 2 ? 1 : -1;
    if (w.ph === 'lobby') return didPull ? null : [mine[0], side(mine[0]) * 46, FI.isLeg(mine[0]) ? 0 : -80];
    const [cx, cy] = FI.CLOCKS[Math.min(2, w.s.hit || 0)], arm = mine.filter(l => !FI.isLeg(l)).sort((a, b) => b - a)[0];
    if (arm !== undefined && w.s.hit < 1 && Math.abs(cx - w.b[4]) < 120) { const h = FI.at(w, arm + 3); return [arm, cx - h.x, cy - h.y]; }
    const turn = x(3) - x(2) < 62 ? 3 : 2; if (mine.includes(turn) && tried[turn] < 2 && w.lim[2].at && w.lim[3].at) { let far = 66; while (far < 150 && [-8, 0, 8].some(d => FI.petAt(w, x(turn) + far + d))) far += 8; return [turn, far, 0]; } // over the cat, not onto it
    return arm !== undefined && mine.length < 3 && !tried[arm] && !mine.some(FI.isLeg) ? [arm, side(arm) * 50, -90] : null;
  }
  let beatWas = -1, secWas = -1, hinted = 0;
  function narrate(w) {
    if (w.job === 'dance' && ['intro', 'play'].includes(w.ph)) { const n = Math.floor(w.t / FI.BEAT); if (n !== beatWas) { beatWas = n; sound.play('dhol', n); } }
    if (w.job === 'alarm' && w.ph !== 'done' && w.s.hit < 3 && w.t % 40 < 2) sound.play('ring');
    const c = $('clock'); let t = ''; if (w.ph === 'play') { if (w.job === 'dance') t = `${Math.min(w.s.i + 1, w.s.order.length)}/${w.s.order.length}`; else { const s = Math.max(0, Math.ceil(FI.JOBS[w.no].secs - (w.t - w.t0) / 60)); t = String(s); c.classList.toggle('late', s <= 10); if (s <= 5 && s !== secWas) sound.play('count'); secWas = s; } } if (c.textContent !== t) c.textContent = t;
    if (w.ph === 'play' && w.no === 0 && hinted !== w.t0 && tried.every(n => n < 2) && w.t - w.t0 > 20) {
      hinted = w.t0; const mine = myLimbs(), legs = mine.filter(FI.isLeg).length; flash((legs > 1 ? 'Drag a foot forward and let go. Then the other foot.' : legs ? 'Drag your foot forward and let go. Then let the other leg step.' : 'Drag to reach. Slap the clock when the legs get you there.') + (touch ? '' : mine.length > 1 ? ' Arrow keys work too, and Space changes the limb.' : ' Arrow keys work too.'), 6500);
    }
  }

  // ---------------- the frame loop ----------------
  let lastT = performance.now();
  function frame() {
    requestAnimationFrame(frame); const now = performance.now(), dt = Math.min(.05, (now - lastT) / 1000); lastT = now; readKeys(dt); let w, a = 1, before, evs;
    if (game) { runWorld(); if (!game) return; w = game.w; a = Math.min(1, carry); before = prev; evs = w.ev; } else if (guest) { guest.pulls = pulls; guest.shared = info?.own.map(o => o.length > 1); tellHost(now); guest.advance(now); guest.ease(dt); w = guest.w; a = guest.a; before = guest.prev; evs = guest.ev; }
    if (!w) return; const mine = myLimbs(), pulling = mine.filter(l => pulls[l]?.[0]); if (!pulling.length && now - chosen < 1200 && mine.length > 1) pulling.push(sel);
    view.draw(w, before, a, guest?.err, { hole: findHole(), mine, pulling, hover: pulling.length ? -1 : hover, coach: coach(w, mine, now), names: me && info?.players.length > 1 ? info.own.map(o => o.map(nameOf).join(' + ')) : null }, dt); if (seenEv >= 0) events(w, evs); if (w.job === 'chai' && !w.limp) cups = w.s.cups.filter(c => c.on).length; if (me) narrate(w);
  }

  // ---------------- home ----------------
  function startDemo() { const g = new FI.Game(() => {}); for (let i = 0; i < 4; i++) g.add({ bot: true }); boot(g); conns = null; g.start(); seenEv = g.w.evn - 1; const tick = g.tick; g.tick = () => { tick.call(g); if (g.w.ph === 'over') g.start(); }; }
  $('name').value = keep.get('name') || '';
  const tidy = s => String(s).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
  // A friend may tap the link while whoever sent it is still in another app and their room has gone quiet.
  // Then we open the room, and they join us when they are back.
  const joinLink = async c => { await open('join', c); if (!code && $('note').textContent === WHY.noroom) await open('host', c); };
  let asked = ''; function invited(c) { asked = c.length === 5 ? c : ''; $('join').hidden = !asked; $('join').textContent = `Join room ${asked}`; document.querySelector('.or').hidden = $('open').hidden = !!asked; hole = null; }
  $('enter').onsubmit = e => { e.preventDefault(); if (asked) joinLink(asked); else if (tidy($('code').value).length === 5) open('join', tidy($('code').value)); else open('host'); };
  $('solo').onclick = e => { e.preventDefault(); open('solo'); }; $('open').onclick = () => open('host'); $('join').onclick = () => joinLink(asked);
  $('go').onclick = () => { const c = tidy($('code').value); if (c.length === 5) open('join', c); else { $('note').textContent = 'A room code has five letters.'; $('code').focus(); } };
  for (const id of ['name', 'code']) $(id).onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); if (id === 'code') $('go').click(); else $('enter').onsubmit(e); } };
  addEventListener('hashchange', () => { const c = tidy(location.hash.slice(1)); if (c.length === 5 && c !== code) { if (me) quit(); invited(c); } });

  $('leave').onclick = () => quit(); $('start').onclick = $('again').onclick = () => { sound.unlock(); document.activeElement?.blur(); toHost({ t: 'start' }); }; $('toLobby').onclick = () => toHost({ t: 'lobby' }); $('addBot').onclick = () => toHost({ t: 'bot' }); $('next').onclick = () => { document.activeElement?.blur(); toHost({ t: 'next' }); };
  $('shouts').append(...FI.SHOUTS.map((t, k) => el('button', { type: 'button', className: 'chip', onclick: () => { sound.unlock(); toHost({ t: 'say', k }); document.activeElement?.blur(); } }, t)));
  const muted = () => { $('mute').textContent = sound.off ? 'Sound off' : 'Sound on'; $('mute').setAttribute('aria-pressed', sound.off); }; $('mute').onclick = () => { sound.unlock(); sound.toggle(); muted(); }; muted();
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
