// The player's side: menus, controls, the frame loop, and running the room when you are its host.
{
  const $ = id => document.getElementById(id), app = $('app'), cv = $('view'), wait = ms => new Promise(r => setTimeout(r, ms));
  const keep = {
    get(k, s = 'localStorage') { try { return JSON.parse(window[s].getItem('ma-' + k)); } catch { return null; } },
    set(k, v, s = 'localStorage') { try { window[s].setItem('ma-' + k, JSON.stringify(v)); } catch { /* storage blocked */ } },
  };
  // Names go in as text, never as markup.
  const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in e ? e[k] = v : e.setAttribute(k, v); e.append(...kids.filter(k => k != null)); return e; };
  const view = new MA.View(cv), sound = MA.sound, touch = matchMedia('(pointer: coarse)').matches; app.classList.toggle('touch', touch);

  let k = keep.get('umbrella') ?? Math.floor(Math.random() * 8), info = null, me = null, code = null;
  let mode = ''; // '' on the home page, then 'now' (computer players), 'alone' (against yourself) or 'room'
  let game = null, guest = null, port = null, conns = null, stopLoop = null, clock = 0, carry = 0, seenEv = 0, joinTok = null, hopping = false, heard = 0, world = null;

  // ---------------- controls ----------------
  const keys = new Set(), ctl = { x: 0, y: 0, a: 0, f: 0, d: 0 }; let thumb = null, mouse = null, byMouse = false;
  // A button counts for at least a moment, so that even the quickest tap reaches the host.
  const button = () => ({ held: false, till: 0, press() { this.held = true; this.till = performance.now() + 110; }, lift() { this.held = false; }, on(now) { return this.held || now < this.till ? 1 : 0; } });
  const fire = button(), dash = button();
  const KEYS = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', Space: 'dash', ShiftLeft: 'dash', ShiftRight: 'dash', Enter: 'fire', KeyJ: 'fire', KeyF: 'fire', KeyX: 'fire' };
  addEventListener('keydown', e => {
    const q = KEYS[e.code]; if (e.target.closest?.('input') || !me || e.ctrlKey || e.metaKey) return;
    if (shown === 'end' && mode === 'alone' && e.code === 'KeyR') return $('again').click();
    if (!q || shown !== 'game' && (q === 'dash' || q === 'fire')) return; e.preventDefault(); if (e.repeat) return;
    sound.unlock(); if (q === 'fire') { byMouse = false; fire.press(); } else if (q === 'dash') dash.press(); else keys.add(q);
  });
  addEventListener('keyup', e => { const q = KEYS[e.code]; if (q === 'fire') fire.lift(); else if (q === 'dash') dash.lift(); else keys.delete(q); });
  const letGo = () => { keys.clear(); fire.lift(); dash.lift(); thumb = null; $('stick').classList.remove('on'); };
  addEventListener('blur', letGo);
  cv.addEventListener('pointerdown', e => {
    e.preventDefault(); document.activeElement?.blur(); if (!me) return; sound.unlock(); try { cv.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    if (e.pointerType === 'mouse') { mouse = [e.clientX, e.clientY]; byMouse = true; if (e.button === 2) dash.press(); else fire.press(); return; }
    if (thumb) return; thumb = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; const s = $('stick'); s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; s.firstChild.style.transform = ''; s.classList.add('on');
  });
  cv.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') { mouse = [e.clientX, e.clientY]; byMouse = true; return; }
    if (thumb?.id !== e.pointerId) return; const dx = e.clientX - thumb.x, dy = e.clientY - thumb.y, d = Math.hypot(dx, dy) || 1, f = Math.min(1, 42 / d);
    if (d > 76) { thumb.x += dx * (1 - 76 / d); thumb.y += dy * (1 - 76 / d); $('stick').style.left = thumb.x + 'px'; $('stick').style.top = thumb.y + 'px'; }
    thumb.dx = dx * f / 42; thumb.dy = dy * f / 42; $('stick').firstChild.style.transform = `translate(${dx * f}px,${dy * f}px)`;
  });
  const lift = e => { if (thumb?.id === e.pointerId) { thumb = null; $('stick').classList.remove('on'); } else if (e.pointerType === 'mouse') (e.button === 2 ? dash : fire).lift(); };
  cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift); cv.addEventListener('contextmenu', e => e.preventDefault());
  for (const [id, b] of [['shoot', fire], ['dash', dash]]) {
    $(id).addEventListener('pointerdown', e => { e.preventDefault(); sound.unlock(); byMouse = false; b.press(); $(id).classList.add('held'); try { $(id).setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } });
    for (const t of ['pointerup', 'pointercancel']) $(id).addEventListener(t, () => { b.lift(); $(id).classList.remove('held'); });
  }
  addEventListener('contextmenu', e => { if (touch) e.preventDefault(); });

  // Without a mouse the game picks the aim: somebody close, and rather someone in front of you.
  let face = 0;
  function autoAim(w, p) {
    const list = [...MA.targets(w, p), ...(w.solo ? w.lamps.filter(l => l.on).map(l => ({ ...l, vx: 0, vy: 0, lamp: 1 })) : [])]; let best = null, least = 1e9;
    for (const q of list) {
      const d = Math.hypot(q.x - p.x, q.y - p.y), off = Math.abs(MA.turnTo(face, Math.atan2(q.y - p.y, q.x - p.x))), score = d * (1 + off * .7) + (MA.clear(w, p.x, p.y, q.x, q.y) ? 0 : 900) + (d > 640 ? 900 : 0);
      if (score < least) { least = score; best = q; }
    }
    return best && least < 900 ? MA.leadTo(p, best) : face;
  }
  function readControls(now) {
    let x = keys.has('r') - keys.has('l'), y = keys.has('d') - keys.has('u'); if (thumb) { x = thumb.dx; y = thumb.dy; }
    const d = Math.hypot(x, y), p = me && world?.people.find(p => p.id === me); if (d > 1) { x /= d; y /= d; } if (d > .2) face = Math.atan2(y, x);
    if (p) { let a; if (byMouse && mouse) { const [mx, my] = view.spot(...mouse); a = Math.atan2(my + 21 - p.y, mx - p.x); } else a = autoAim(world, p); ctl.a = Math.round(a * 1000); }
    ctl.x = Math.round(x * 100); ctl.y = Math.round(y * 100); ctl.f = fire.on(now); ctl.d = dash.on(now);
  }
  let told = '', toldAt = 0;
  function tellHost(now) { // guests: at once when a key changes, 25 times a second while aiming, 10 times regardless
    if (!guest || !port) return; const s = `${ctl.x},${ctl.y},${ctl.f},${ctl.d}`, gap = now - toldAt; if (gap < (s !== told ? 16 : 40)) return;
    told = s; toldAt = now; port.fast({ t: 'i', n: Math.round(now), ...ctl });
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
    if (!game) return; const now = performance.now(); carry += Math.min(250, now - clock) * .06; clock = now;
    if (me) game.input(me, ctl);
    while (carry >= 1) {
      carry--; for (const p of game.w.people) { p.px = p.x; p.py = p.y; } game.tick(); if (!game) return;
      if (!me && game.w.ph === 'over') game.start(); // the match behind the home page goes on for ever
      if (port && conns?.size && game.w.t % 3 === 0) port.cast({ t: 's', s: MA.pack(game.w) });
    }
  }
  function boot(g) { game = g; guest = null; clock = performance.now(); carry = 0; g.hooks = fx; view.clean(); }

  function runHost(p, from) {
    port = p; conns = new Map(); const seen = new Map(), late = new Map(), banned = new Set(), old = guest;
    boot(new MA.Game((id, m) => { if (id === me) { if (m.t === 'v') onInfo(m.s); } else { const c = conns.get(id); if (c !== undefined) p?.send(c, m); } }));
    if (from) game.adopt(from, old?.w, old?.tapes, me, token()); else me = game.add({ name: myName(), k, tok: token() }).id;
    seenEv = game.w.n - 1; const who = c => { for (const [id, x] of conns) if (x === c) return id; }, lose = id => { conns.delete(id); game.leave(id); };
    const mine = game, over = () => game !== mine; // once we have left, late messages must not touch whatever runs next
    game.onkick = q => { if (q.tok) banned.add(q.tok); const c = conns.get(q.id); if (c !== undefined) p?.send(c, { t: 'no', why: 'removed' }); conns.delete(q.id); };
    if (p) {
      p.onmsg = (c, m) => {
        if (over()) return; seen.set(c, Date.now());
        if (m.t === 'hello') {
          if (who(c)) return; if (banned.has(m.tok)) return p.send(c, { t: 'no', why: 'removed' });
          let q = game.players.find(q => q.tok && q.tok === m.tok) || game.players.find(q => q.id === m.id && !q.tok && !q.bot && !q.on);
          if (q) q.tok = m.tok; else q = game.add({ name: m.name, k: m.k, tok: String(m.tok) });
          if (!q) return p.send(c, { t: 'no', why: 'full' });
          conns.set(q.id, c); if (!q.on) game.back(q.id); p.send(c, { t: 'welcome', id: q.id, s: game.view() }); p.send(c, game.allTapes()); game.dirty = true; return;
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
    const p = await MA.net().join(code), early = []; port = p; let s;
    await new Promise((ok, no) => {
      const bad = why => { clearTimeout(t); p.close(); no(Object.assign(new Error(), { code: why })); }, t = setTimeout(() => bad('offline'), 9000);
      p.onmsg = m => { if (m.t === 'no') bad(m.why); else if (m.t === 'welcome') { clearTimeout(t); me = m.id; s = m.s; ok(); } else early.push(m); };
      p.onclose = () => bad('offline'); p.send({ t: 'hello', name: myName(), k, tok: token(), id: me });
    });
    game = null; guest = new MA.Guest(me); seenEv = -1; heard = performance.now(); p.onmsg = onMessage; p.onclose = () => { if (port === p) hop(); }; info = null; onInfo(s); early.forEach(onMessage); ping();
  }
  function onMessage(m) {
    heard = performance.now();
    if (m.t === 's') { try { guest.news(m.s, heard); } catch { /* a garbled update: the next one is 50 ms away */ } if (seenEv < 0 && guest.w) seenEv = guest.w.ev.at(-1)?.[0] || 0; }
    else if (m.t === 'tapes') guest.addTapes(m); else if (m.t === 'v') onInfo(m.s); else if (m.t === 'pong') guest.pong(heard - m.at); else if (m.t === 'bye') hop(); else if (m.t === 'no') quit(WHY[m.why]);
  }
  const ping = () => { if (guest && port) port.send({ t: 'ping', at: performance.now() }); };
  setInterval(() => { if (!guest || !port || hopping) return; if (performance.now() - heard > 6500) return hop(); ping(); }, 1000);

  // The host has gone. Everyone looks for a new one; the next player in line becomes it.
  async function hop() {
    if (hopping || mode !== 'room' || !code) return; hopping = true;
    const last = info, room = code; port?.close(); port = null; if (!last) { hopping = false; return quit(WHY.offline); }
    const line = last.players.filter(p => p.on && !p.bot && p.id !== last.host).map(p => p.id), at = line.indexOf(me), rank = at < 0 ? line.length : at, t0 = Date.now(), done = () => { hopping = false; $('lost').classList.remove('on'); };
    $('lost').classList.add('on'); sound.hush(); await wait(500); // let the old host's connection close first
    while (Date.now() - t0 < 60000 && code === room) {
      try { await connect(); return done(); } catch (e) {
        if (['full', 'removed'].includes(e.code)) { done(); return quit(WHY[e.code]); }
        if (e.code === 'noroom' && Date.now() - t0 > rank * 4000) try { const p = await MA.net().host(room); if (code !== room) { p.close(); return done(); } runHost(p, last); return done(); } catch { /* somebody was quicker: join them */ }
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

  // Everyone in the world gets the same lamps and streets on the same day. A new day starts at midnight in India.
  const DAY = 864e5, FIRST = Date.UTC(2026, 11, 24) - 5.5 * 36e5; // when day 1 began
  const today = () => Math.floor((Date.now() - FIRST) / DAY) + 1;
  const dayName = day => new Date(FIRST + 5.5 * 36e5 + (day - 1) * DAY).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const timeLeft = () => { const m = Math.max(1, Math.ceil((FIRST + today() * DAY - Date.now()) / 6e4)); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; };
  const bestToday = () => { const b = keep.get('best'); return b?.day === today() ? b.won : 0; };
  let bestBefore = 0; // your best when this try began
  function lasted(s) { // called with every piece of news while you fight yourself
    if (s.round === 1 && s.ph === 'ready') bestBefore = bestToday();
    if (game.seed === today() && s.solo.won > bestToday()) keep.set('best', { day: game.seed, won: s.solo.won });
  }

  async function open(kind, want) {
    sound.unlock(); keep.set('name', $('name').value.trim()); keep.set('umbrella', k); $('note').textContent = ''; document.activeElement?.blur();
    mode = kind === 'now' || kind === 'alone' ? kind : 'room'; info = null; me = null; guest = null; drove = false;
    if (kind === 'now') { game = null; runHost(null); for (let i = 0; i < 3; i++) game.add({ bot: true }); game.start(); return; }
    if (kind === 'alone') { game = null; port = null; conns = new Map(); boot(new MA.Alone((id, m) => { if (m.t === 'v') onInfo(m.s); }, today())); me = game.add({ name: myName(), k }).id; seenEv = 0; game.start(); return; }
    code = want || newCode(); busy(true); $('note').textContent = kind === 'join' ? 'Joining…' : 'Opening your room…';
    try {
      if (kind === 'join') await connect();
      else for (let i = 0; ; i++) try { const p = await MA.net().host(code); runHost(p); game.add({ bot: true }); game.add({ bot: true }); break; } catch (e) { if (e.code !== 'taken' || i > 3) throw e; if (want) { await connect(); break; } code = newCode(); }
      $('note').textContent = ''; setHash(code); navigator.wakeLock?.request('screen').catch(() => {});
    } catch (e) { port?.close(); port = null; code = null; me = null; mode = ''; $('note').textContent = WHY[e.code] || WHY.offline; if (!game) startDemo(); }
    busy(false);
  }
  function quit(why = '') {
    if (conns) for (const [, c] of conns) port?.send(c, { t: 'bye' }); else port?.send({ t: 'bye' });
    const p = port; port = null; code = null; stopHost(); guest = null; setTimeout(() => p?.close(), 200);
    info = null; me = null; mode = ''; phase = ''; sound.hush(); letGo(); keep.set('last', null, 'sessionStorage'); setHash(''); invited(''); $('note').textContent = why; screen('home'); startDemo();
  }
  addEventListener('pagehide', () => { if (conns) for (const [, c] of conns) port?.send(c, { t: 'bye' }); else port?.send({ t: 'bye' }); });
  addEventListener('pageshow', e => { if (e.persisted && code) location.reload(); });

  // ---------------- screens ----------------
  let shown = 'home', hole = null, names = {};
  function screen(s) { if (shown !== s) { shown = s; app.dataset.screen = s; hole = null; } }
  const findHole = () => { if (hole) return hole; const r = document.querySelector(`#${shown} .hole`).getBoundingClientRect(); return hole = { x: r.left, y: r.top, w: Math.max(60, r.width), h: Math.max(60, r.height) }; };
  const player = id => info?.players.find(p => p.id === id), nameOf = id => id === me ? 'You' : player(id)?.name || 'Someone';
  new ResizeObserver(() => { hole = null; }).observe($('scores')); addEventListener('resize', () => { hole = null; view.resize(); });
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

  function onInfo(s) {
    if (!me || info && s.v < info.v) return; const old = info; info = s; if (s.solo) lasted(s); names = Object.fromEntries(s.players.map(p => [p.id, p.name]));
    if (code) keep.set('last', { code, me, info: s }, 'sessionStorage');
    screen({ lobby: 'lobby', over: 'end' }[s.ph] || 'game'); const boss = s.host === me, on = s.players.filter(p => p.on), mark = p => (p.id === me ? 'me' : '');
    if (shown === 'game') {
      if (!s.solo) $('scores').replaceChildren(...on.map(p => el('li', { className: mark(p), title: p.name, 'aria-label': `${p.name}, ${plural(p.pts, 'point')}` }, MA.badge(p.k, 36), String(p.pts), el('i', { className: 'now' })))); else $('scores').replaceChildren(); hole = null;
      $('round').textContent = s.solo ? `Round ${s.round}` : `Round ${s.round} of ${s.cfg.rounds}`;
    } else if (shown === 'lobby') {
      $('codeBig').textContent = code || ''; $('share').hidden = !navigator.share; const invite = mode === 'room';
      $('roomTitle').hidden = $('codeBig').hidden = $('inviteText').hidden = $('inviteRow').hidden = !invite;
      $('crowd').replaceChildren(...on.map(p => el('li', { className: mark(p) }, MA.badge(p.k, 38), p.id === me ? `${p.name} (you)` : p.name, p.id === s.host && p.id !== me ? el('small', {}, 'host') : null, boss && p.id !== me ? el('button', { type: 'button', 'aria-label': `Remove ${p.name}`, onclick: () => toHost({ t: 'kick', id: p.id }) }, 'Remove') : null)));
      $('addBot').hidden = !boss || on.length >= MA.config.maxPlayers; $('start').hidden = $('rounds').hidden = !boss; $('start').disabled = on.length < 2;
      $('rounds').replaceChildren('Rounds', ...[4, 6, 8].map(n => el('button', { type: 'button', className: 'chip', 'aria-pressed': n === s.cfg.rounds, onclick: () => toHost({ t: 'rounds', n }) }, String(n))));
      $('startNote').textContent = s.soon ? 'The host left. The next round starts in a moment.' : !boss ? 'The host starts the game. Try the controls while you wait.' : on.length < 2 ? 'You need at least one more player.' : '';
    } else if (s.solo) {
      const n = s.solo.won, best = Math.max(bestBefore, n), fresh = n > bestBefore; if (old?.ph !== 'over') sound.play(fresh && n ? 'win' : 'lose');
      $('winner').textContent = n ? `You lasted ${plural(n, 'round')}` : 'Round 1 beat you';
      $('why').textContent = (s.solo.over === 'late' ? 'You ran out of time with lamps still lit.' : `You from round ${s.solo.by} got you.`) + (n ? fresh ? ' That is your best today.' : ` Your best today is ${best}.` : '');
      $('table').replaceChildren(); $('again').hidden = false; $('again').textContent = 'Try again'; $('tell').hidden = !n; $('tell').textContent = 'Copy result'; $('toLobby').hidden = false; $('toLobby').textContent = 'Start screen';
      $('endNote').textContent = `Everyone gets the same street today. A new one opens in ${timeLeft()}.`;
    } else {
      const top = [...on].sort((a, b) => b.pts - a.pts || b.hits - a.hits), tie = top[1]?.pts === top[0].pts && top[1].hits === top[0].hits;
      if (old?.ph !== 'over') sound.play(top[0].id === me ? 'win' : 'lose');
      $('winner').textContent = tie ? 'It’s a draw' : top[0].id === me ? 'You win. So do you.' : `${top[0].name} wins`; $('why').textContent = '';
      $('table').replaceChildren(...top.map(p => el('li', { className: mark(p) }, MA.badge(p.k, 44), el('span', {}, p.name, el('small', {}, plural(p.hits, 'hit') + (p.saves ? `, saved a past self ${p.saves === 1 ? 'once' : p.saves + ' times'}` : ''))), el('b', {}, String(p.pts)))));
      $('again').hidden = !boss || on.length < 2; $('again').textContent = 'Play again'; $('tell').hidden = true; $('toLobby').hidden = !boss && mode === 'room'; $('toLobby').textContent = mode === 'room' ? 'Back to the room' : 'Start screen'; $('endNote').textContent = boss ? '' : 'The host starts the next game.';
    }
  }
  let saidAt = '';
  function say(t, sub) { const key = t + '|' + (sub || ''); if (key === saidAt) return; saidAt = key; const b = $('big'); b.classList.remove('pop'); void b.offsetWidth; b.replaceChildren(...t ? [el('span', {}, t)] : [], ...sub ? [el('small', {}, sub)] : []); b.classList.add('pop'); }
  const feed = t => { const li = el('li', {}, t); $('feed').append(li); while ($('feed').children.length > 3) $('feed').firstChild.remove(); setTimeout(() => li.remove(), 3200); };

  // ---------------- what you see and hear when things happen ----------------
  const loud = () => !!me;
  const fx = {
    shot(x, y, id) { if (loud()) sound.play('shot', id === me ? 1 : .35); }, dash(p) { if (p.id === me) sound.play('dash'); },
    spark(x, y, bounce) { view.burst(x, y, bounce ? 4 : 3, ['#fff', '#ffe08a'], 90, 3); if (loud() && bounce) sound.play('spark'); },
  };
  // "Ditto from round 2", or just "Ditto" for the one playing now.
  const self = (id, r, w) => nameOf(id) + (r === w.round ? '' : ` from round ${r}`);
  function events(w) {
    for (const [n, kind, a, r, by, from] of w.ev) {
      if (n <= seenEv) continue; seenEv = n; if (kind === 'out') fell.set(a + ':' + r, { by, from, age: w.age });
      if (kind === 'lamp') { const l = w.lamps[a]; if (!l) continue; view.burst(l.x, l.y, 22, ['#ffb627', '#ffe08a', '#ff8a1f'], 190, 5, 26); view.rings.push({ x: l.x, y: l.y, l: 1, c: '#ffb627' }); if (loud()) sound.play('lamp'); continue; }
      const live = r === w.round, g = live ? w.people.find(p => p.id === a) : w.past.find(g => g.tape.id === a && g.tape.r === r); if (!g) continue;
      const q = live ? g : MA.at(g.tape, g.out || w.age), kk = live ? g.k : g.tape.k; view.down(q.x, q.y, kk, live ? 0 : r); if (!loud()) continue;
      const mine = a === me && live; sound.play(mine ? 'hurt' : 'hit'); if (mine) try { navigator.vibrate?.(60); } catch { /* not allowed */ }
      if (w.solo) continue;
      if (mine) { say('You’re down', w.round === info?.cfg.rounds ? 'The rest of you fight on.' : 'Keep fighting. All of this comes back next round.'); sayTill = w.t + 100; }
      if (a === me || by === me) feed(`${self(by, from, w)} got ${self(a, r, w).replace(/^You/, 'you')}`);
    }
  }
  // Who shot your past selves last time, and will again unless somebody stops them: they get a red mark.
  let fell = new Map(), before = new Map(), saved = new Set();
  function marks(w) {
    const save = [], stop = []; if (!me || w.solo || w.round < 2 || w.ph !== 'ready' && w.ph !== 'play') return { save, stop };
    for (const g of w.past) {
      if (g.tape.id !== me || g.out) continue; const b = before.get(me + ':' + g.tape.r); if (!b) continue;
      if (w.ph === 'play' && w.age > b.age + 20) { if (!saved.has(g.tape.r)) { saved.add(g.tape.r); const q = MA.at(g.tape, w.age); view.word(q.x, q.y, 'Saved!', '#ffb627', 26); sound.play('point', 3); } continue; }
      const them = w.past.find(q => q.tape.id === b.by && q.tape.r === b.from); if (them && MA.here(w, them)) { save.push(g.tape); stop.push(them.tape); }
    }
    return { save, stop };
  }
  let sayTill = 0, count = 0, drove = false, phase = '', lastTick = 0;
  function narrate(w) {
    if (shown !== 'game') { if (saidAt) say(''); $('hint').classList.remove('on'); $('pad').classList.remove('on'); count = 0; if (phase) { phase = ''; sound.hush(); view.clean(); } return; }
    const at = w.ph + w.round, fresh = at !== phase; phase = at; const last = !w.solo && w.round === info?.cfg.rounds;
    if (w.ph === 'ready') {
      if (fresh) { view.clean(); sayTill = 0; before = w.round > 1 ? fell : new Map(); fell = new Map(); saved = new Set(); $('app').classList.toggle('first', w.round === 1); }
      const foe = marks(w).stop.at(-1);
      if (w.solo) { if (w.round === 1) say('Smash every lamp', 'Shoot them or run into them. You have ten seconds.'); else if (w.round === 2) say('Here you come again', 'Your last round repeats, shots and all. Don’t get hit.'); else say(`${w.round - 1} of you are back`, plural(w.lamps.length, 'lamp') + ' this time'); }
      else if (w.round === 1) say('Ten seconds', 'Shoot the others. Be standing when the clock hits zero.'); else {
        const title = w.round === 2 ? 'Round 1 is back' : last ? 'Last round' : `Round ${w.round}`;
        say(title, foe ? `The red mark shot you last time. Shoot ${nameOf(foe.id)} first and you both live.` : w.round === 2 ? 'Keep both of you standing: that is two points.' : `${w.round - 1} of you are back. Keep them alive.`);
      }
      const n = Math.ceil((w.end - w.t) / 40); if (n !== count) { count = n; if (n <= 3) sound.play('count'); } if (w.round === 1) $(touch ? 'pad' : 'hint').classList.add('on');
    } else if (w.ph === 'play') {
      if (fresh) { count = 0; sound.play('go'); sound.tune(w.round, w.age / 60); if (!sayTill) { say('Go'); sayTill = w.t + 30; } }
      if (w.t > sayTill && saidAt) say(''); const left = Math.ceil((MA.ROUND - w.age) / 60); if (left !== lastTick) { lastTick = left; if (left <= 3) sound.play('tick'); }
      if (ctl.x || ctl.y) drove ||= w.t; if (drove && w.t - drove > (touch ? 20 : 200) || w.round > 1) { $('hint').classList.remove('on'); $('pad').classList.remove('on'); }
    } else if (w.ph === 'done') {
      if (fresh) { sound.hush(); say(''); $('hint').classList.remove('on'); $('pad').classList.remove('on'); }
      if (w.solo) { if (info?.solo?.over) say(info.solo.over === 'late' ? 'Too slow' : 'Got you', info.solo.over === 'late' ? 'There is still a lamp lit.' : `That was you from round ${info.solo.by}.`); else say('Lights out'); }
      else if (info?.ph === 'done' && saidAt === '|') { const n = info.gains[me] || 0; say(n ? `+${n}` : 'None left', n ? n === 1 ? 'One of you is still standing' : `${n} of you are still standing` : 'None of you made it to the end'); for (let i = 0; i < Math.min(n, 8); i++) setTimeout(() => sound.play('point', i), 200 + i * 90); }
    } else if (w.ph === 'back' && fresh) { say(''); sound.play('rewind'); }
  }
  $('hint').append(el('span', {}, 'WASD or arrows to move. Aim with the mouse, click to shoot. Space dashes through shots.'));

  // ---------------- the frame loop ----------------
  let lastT = performance.now(), fullWas = '';
  function frame(now) {
    requestAnimationFrame(frame); now = performance.now(); const gap = now - lastT, dt = Math.min(.05, gap / 1000); lastT = now; view.pace(gap); readControls(now);
    let part = 1;
    if (game) { runWorld(); if (!game) return; world = game.w; part = Math.min(1, carry); } else if (guest) { guest.input = { ...ctl }; tellHost(now); guest.advance(now, fx); guest.ease(dt); world = guest.w; part = guest.part; }
    const w = world; if (!w || guest && !guest.w) return; if (seenEv >= 0) events(w); if (me) narrate(w);
    const kinds = {}; for (const g of w.past) kinds[g.tape.id] = g.tape.k; for (const p of w.people) kinds[p.id] = p.k; view.meId = me;
    view.draw(w, { part, err: guest?.err, hole: findHole(), me, names: me && !w.solo ? names : null, kinds, marks: marks(w), follow: shown === 'game', aim: byMouse || touch }, dt);
    const mine = me && w.people.find(p => p.id === me); if (mine && touch) { const f = Math.round(100 - mine.dashWait / MA.DASH_WAIT * 100) + '%'; if (f !== fullWas) $('dash').style.setProperty('--full', fullWas = f); }
    // On a small screen the clock on the wall is often out of sight, so it moves to the top.
    const time = shown === 'game' && view.camera ? w.ph === 'play' ? ((MA.ROUND - w.age) / 60).toFixed(w.age > 420 ? 1 : 0) : w.ph === 'back' || w.ph === 'done' ? '0' : '10' : ''; if ($('time').textContent !== time) { $('time').textContent = time; $('time').classList.toggle('late', w.ph === 'play' && w.age > 420); }
    if (shown === 'game' && !w.solo) { const on = info?.players.filter(p => p.on) || []; on.forEach((p, i) => $('scores').children[i]?.classList.toggle('out', !!w.people.find(q => q.id === p.id)?.out)); }
    // Next to each score: the points that player would get if the clock stopped now.
    if (shown === 'game' && !w.solo) (info?.players.filter(p => p.on) || []).forEach((p, i) => {
      const li = $('scores').children[i], n = w.ph === 'play' ? w.people.filter(q => q.id === p.id && !q.out).length + w.past.filter(g => g.tape.id === p.id && !g.out).length : 0, s = n ? '+' + n : ''; if (li && li.lastChild.textContent !== s) li.lastChild.textContent = s;
    });
  }

  // ---------------- home ----------------
  function startDemo() { const g = new MA.Game(() => {}); for (let i = 0; i < 4; i++) g.add({ bot: true }); seenEv = g.w.n - 1; boot(g); conns = null; g.start(); $('best').textContent = bestToday() ? `Your best today: ${plural(bestToday(), 'round')}` : 'Today’s street, alone'; }
  const pick = i => { k = i; [...$('umbrellas').children].forEach((b, j) => { b.setAttribute('aria-checked', j === k); b.tabIndex = j === k ? 0 : -1; }); };
  $('umbrellas').append(...MA.UMBRELLAS.map((u, i) => el('button', { type: 'button', role: 'radio', title: u.name, 'aria-label': u.name, onclick: () => { pick(i); sound.unlock(); sound.play('tap'); } }, MA.badge(i, 54)))); pick(MA.UMBRELLAS[k] ? k : 0);
  $('umbrellas').onkeydown = e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); pick((k + d + 8) % 8); $('umbrellas').children[k].focus(); } };
  $('name').value = keep.get('name') || '';
  const tidy = s => String(s).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
  // A friend may tap the link while whoever sent it is still in another app and their room has gone quiet.
  // Then we open the room, and they join us when they are back.
  const joinLink = async c => { await open('join', c); if (!code && $('note').textContent === WHY.noroom) await open('host', c); };
  let asked = ''; function invited(c) { asked = c.length === 5 ? c : ''; $('join').hidden = !asked; $('join').textContent = `Join room ${asked}`; $('now').classList.toggle('hot', !asked); document.querySelector('.or').hidden = document.querySelector('#enter .row').hidden = !!asked; hole = null; }
  $('enter').onsubmit = e => { e.preventDefault(); if (asked) joinLink(asked); else if (tidy($('code').value).length === 5 && document.activeElement === $('code')) open('join', tidy($('code').value)); else open('now'); };
  $('now').onclick = e => { e.preventDefault(); open('now'); }; $('alone').onclick = () => open('alone'); $('open').onclick = () => open('host'); $('join').onclick = () => joinLink(asked);
  $('go').onclick = () => { const c = tidy($('code').value); if (c.length === 5) open('join', c); else { $('note').textContent = 'A room code has five letters.'; $('code').focus(); } };
  $('code').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('go').click(); } };
  addEventListener('hashchange', () => { const c = tidy(location.hash.slice(1)); if (c.length === 5 && c !== code) { if (me) quit(); invited(c); } });

  $('leave').onclick = () => quit(); $('start').onclick = $('again').onclick = () => { sound.unlock(); document.activeElement?.blur(); toHost({ t: 'start' }); }; $('toLobby').onclick = () => mode === 'room' ? toHost({ t: 'lobby' }) : quit(); $('addBot').onclick = () => toHost({ t: 'bot' });
  const muted = () => {
    $('mute').innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 19V5L7.500 9.500z"/><path d="${sound.off ? 'M16 9.500l5 5M21 9.500l-5 5' : 'M15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11'}"/></svg>`;
    $('mute').title = sound.off ? 'Sound off' : 'Sound on'; $('mute').setAttribute('aria-label', $('mute').title); $('mute').setAttribute('aria-pressed', sound.off); }; $('mute').onclick = () => { sound.unlock(); sound.toggle(); muted(); }; muted();
  const link = () => location.href.split('#')[0] + '#' + code;
  $('copy').onclick = async () => { try { await navigator.clipboard.writeText(link()); $('copy').textContent = 'Link copied'; } catch { $('inviteText').textContent = link(); $('copy').textContent = 'Copy it from above'; } setTimeout(() => { $('copy').textContent = 'Copy the link'; }, 2500); };
  $('share').onclick = () => navigator.share({ title: 'Me Again', text: 'Ten seconds. Then you all come back.', url: link() }).catch(() => {});
  $('tell').onclick = async () => {
    const text = `Me Again, ${dayName(game?.seed ?? today())}: I lasted ${plural(info?.solo?.won, 'round')} against myself. Same street for everyone today.\n${location.href.split(/[?#]/)[0]}`;
    try { await navigator.clipboard.writeText(text); $('tell').textContent = 'Copied'; } catch { $('endNote').textContent = text; }
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && code) navigator.wakeLock?.request('screen').catch(() => {}); });

  Promise.all(['40px "Tilt Neon"', '700 20px "Barlow Semi Condensed"'].map(f => document.fonts?.load(f))).then(() => { MA.fontReady = 1; }).catch(() => {});
  startDemo(); requestAnimationFrame(frame);
  // Refreshing the page puts you straight back in your room.
  const was = keep.get('last', 'sessionStorage'), h = tidy(location.hash.slice(1));
  if (h.length === 5) { invited(h); if (was?.code === h && was.info) { mode = 'room'; code = h; me = was.me; info = was.info; hop(); } } else keep.set('last', null, 'sessionStorage');
}
