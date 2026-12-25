// The player's side: menus, controls, the frame loop, and running the room when you are its host.
{
  const $ = id => document.getElementById(id), app = $('app'), cv = $('view'), wait = ms => new Promise(r => setTimeout(r, ms));
  const keep = {
    get(k, s = 'localStorage') { try { return JSON.parse(window[s].getItem('dk-' + k)); } catch { return null; } },
    set(k, v, s = 'localStorage') { try { window[s].setItem('dk-' + k, JSON.stringify(v)); } catch { /* storage blocked */ } },
  };
  // Names go in as text, never as markup.
  const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in e ? e[k] = v : e.setAttribute(k, v); e.append(...kids.filter(k => k != null)); return e; };
  const view = new DK.View(cv), sound = DK.sound, touch = matchMedia('(pointer: coarse)').matches; app.classList.toggle('touch', touch);

  let k = keep.get('driver') ?? Math.floor(Math.random() * 8), info = null, me = null, mate = 0, code = null, solo = false;
  let game = null, guest = null, port = null, conns = null, stopLoop = null, clock = 0, carry = 0, seenEv = 0, joinTok = null, hopping = false, heard = 0;

  // ---------------- controls ----------------
  // Two people on one device: `me` is the first and the room's host, `mate` is the second. Everyone else has no mate.
  const hands = new DK.Hands(cv, [{ stick: $('stick'), ram: $('ram') }, { stick: $('stick2'), ram: $('ram2') }], { playing: () => me, racing: () => shown === 'game', touched: () => sound.unlock() });
  const ctl = hands.all[0].ctl, letGo = () => hands.letGo(), ours = id => !!id && (id === me || id === mate);
  addEventListener('contextmenu', e => { if (touch) e.preventDefault(); });
  const aim = mouse => { const c = view.cars?.find(v => v.c.id === me); if (!c) return; const [mx, my] = view.spot(...mouse); return [(mx - c.x) / 60, (my - c.y) / 60]; };
  function share(id) { mate = id; hands.share(!!id); app.classList.toggle('duo', !!id); }
  let told = '', toldAt = 0;
  function tellHost(now) { // guests: at once when something changes, and ten times a second regardless
    if (!guest || !port) return; const s = `${ctl.x},${ctl.y},${ctl.r}`, gap = now - toldAt; if (gap < (s === told ? 100 : 28)) return;
    told = s; toldAt = now; port.fast({ t: 'i', n: Math.round(now), x: ctl.x, y: ctl.y, r: ctl.r });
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
    if (me) game.input(me, ctl); if (mate) game.input(mate, hands.all[1].ctl);
    while (carry >= 1) { carry--; for (const c of game.w.cars) { c.px = c.x; c.py = c.y; c.pa = c.a; } game.tick(); if (!game) return; if (port && conns?.size && game.w.t % 3 === 0) port.cast({ t: 's', s: DK.pack(game.w) }); }
  }
  function boot(g) { game = g; guest = null; clock = performance.now(); carry = 0; g.stepOn = fx; }

  function runHost(p, from) {
    port = p; conns = new Map(); const seen = new Map(), late = new Map(), banned = new Set(), world = guest?.w;
    boot(new DK.Game((id, m) => { if (id === me) onInfo(m.s); else { const c = conns.get(id); if (c !== undefined) p?.send(c, m); } }));
    if (from) game.adopt(from, world, me, token()); else me = game.add({ name: myName(), k, tok: token() }).id;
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
    const p = await DK.net().join(code); port = p; let s;
    await new Promise((ok, no) => {
      const bad = why => { clearTimeout(t); p.close(); no(Object.assign(new Error(), { code: why })); }, t = setTimeout(() => bad('offline'), 9000);
      p.onmsg = m => { if (m.t === 'no') bad(m.why); if (m.t === 'welcome') { clearTimeout(t); me = m.id; s = m.s; ok(); } };
      p.onclose = () => bad('offline'); p.send({ t: 'hello', name: myName(), k, tok: token(), id: me });
    });
    game = null; guest = new DK.Guest(me); seenEv = -1; heard = performance.now(); p.onmsg = onMessage; p.onclose = () => { if (port === p) hop(); }; info = null; onInfo(s); ping();
  }
  function onMessage(m) {
    heard = performance.now();
    if (m.t === 's') { try { guest.news(m.s, heard); } catch { /* a garbled update: the next one is 50 ms away */ } if (seenEv < 0 && guest.w) seenEv = guest.w.ev.at(-1)?.[0] || 0; }
    else if (m.t === 'v') onInfo(m.s); else if (m.t === 'pong') guest.pong(heard - m.at); else if (m.t === 'bye') hop(); else if (m.t === 'no') quit(WHY[m.why]);
  }
  const ping = () => { if (guest && port) port.send({ t: 'ping', at: performance.now() }); };
  setInterval(() => { if (!guest || !port || hopping) return; if (performance.now() - heard > 6500) return hop(); ping(); }, 1000);

  // The host has gone. Everyone looks for a new one; the next player in line becomes it.
  async function hop() {
    if (hopping || solo || !code) return; hopping = true;
    const last = info, room = code; port?.close(); port = null; if (!last) { hopping = false; return quit(WHY.offline); }
    const line = last.players.filter(p => p.on && !p.bot && p.id !== last.host).map(p => p.id), at = line.indexOf(me), rank = at < 0 ? line.length : at, t0 = Date.now(), done = () => { hopping = false; $('lost').classList.remove('on'); };
    $('lost').classList.add('on'); await wait(500); // let the old host's connection close first
    while (Date.now() - t0 < 60000 && code === room) {
      try { await connect(); return done(); } catch (e) {
        if (['full', 'removed'].includes(e.code)) { done(); return quit(WHY[e.code]); }
        if (e.code === 'noroom' && Date.now() - t0 > rank * 4000) try { const p = await DK.net().host(room); if (code !== room) { p.close(); return done(); } runHost(p, last); return done(); } catch { /* somebody was quicker: join them */ }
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
    sound.unlock(); keep.set('name', $('name').value.trim()); keep.set('driver', k); $('note').textContent = ''; document.activeElement?.blur();
    solo = kind === 'solo'; info = null; me = null; guest = null;
    if (kind === 'duo') { // everything happens in this browser, so it needs no internet
      solo = true; game = null; runHost(null); const p = game.get(me); p.name = driverName(p.k); share(game.add({}).id); for (let i = 0; i < 3; i++) game.add({ bot: true });
      navigator.wakeLock?.request('screen').catch(() => {}); return;
    }
    if (solo) { game = null; runHost(null); for (let i = 0; i < 5; i++) game.add({ bot: true }); game.start(); return; }
    code = want || newCode(); busy(true); $('note').textContent = kind === 'join' ? 'Joining…' : 'Opening your room…';
    try {
      if (kind === 'join') await connect();
      else for (let i = 0; ; i++) try { const p = await DK.net().host(code); runHost(p); game.add({ bot: true }); game.add({ bot: true }); break; } catch (e) { if (e.code !== 'taken' || i > 3) throw e; if (want) { await connect(); break; } code = newCode(); }
      $('note').textContent = ''; setHash(code); navigator.wakeLock?.request('screen').catch(() => {});
    } catch (e) { port?.close(); port = null; code = null; me = null; $('note').textContent = WHY[e.code] || WHY.offline; if (!game) startDemo(); }
    busy(false);
  }
  function quit(why = '') {
    if (conns) for (const [, c] of conns) port?.send(c, { t: 'bye' }); else port?.send({ t: 'bye' });
    const p = port; port = null; code = null; stopHost(); guest = null; setTimeout(() => p?.close(), 200);
    info = null; me = null; solo = false; share(0); keep.set('last', null, 'sessionStorage'); setHash(''); invited(''); $('note').textContent = why; screen('home'); startDemo();
  }
  addEventListener('pagehide', () => { if (conns) for (const [, c] of conns) port?.send(c, { t: 'bye' }); else port?.send({ t: 'bye' }); });
  addEventListener('pageshow', e => { if (e.persisted && code) location.reload(); });

  // ---------------- screens ----------------
  let shown = 'home', hole = null, names = {};
  function screen(s) { if (shown !== s) { shown = s; app.dataset.screen = s; hole = null; } }
  const findHole = () => { if (hole) return hole; const r = document.querySelector(`#${shown} .hole`).getBoundingClientRect(); return hole = { x: r.left, y: r.top, w: Math.max(60, r.width), h: Math.max(60, r.height) }; };
  const player = id => info?.players.find(p => p.id === id), nameOf = id => id === me && !mate ? 'You' : player(id)?.name || 'Someone', driverName = k => DK.DRIVERS[k][0];
  new ResizeObserver(() => { hole = null; }).observe($('scores')); addEventListener('resize', () => { hole = null; view.resize(); });

  function onInfo(s) {
    if (!me || info && s.v < info.v) return; const old = info; info = s; names = Object.fromEntries(s.players.map(p => [p.id, p.id === me && !mate ? 'You' : p.name]));
    if (code) keep.set('last', { code, me, info: s }, 'sessionStorage');
    screen({ lobby: 'lobby', over: 'end' }[s.ph] || 'game'); const boss = s.host === me, on = s.players.filter(p => p.on);
    const mark = p => (p.id === me ? 'me' : p.id === mate ? 'mate' : '');
    if (shown === 'game') {
      $('scores').replaceChildren(...on.map(p => el('li', { className: mark(p), title: p.name, 'aria-label': `${p.name}, ${p.pts} points` }, DK.face(p.k, 32), String(p.pts)))); hole = null;
      $('round').textContent = `Round ${s.round} of ${s.cfg.rounds}`;
      if (s.ph === 'done' && old?.ph !== 'done') { const w = player(s.win); if (w) sound.play(ours(s.win) ? 'win' : 'lose'); say(!w ? 'Everybody sank' : s.win === me && !mate ? 'You win!' : `${w.name} wins!`, w ? `${s.round === s.cfg.rounds ? 5 : 3} points for staying dry` : 'No points for anyone'); }
    } else if (shown === 'lobby') {
      $('codeBig').textContent = code || '';
      $('roomTitle').hidden = solo && !mate; $('roomTitle').textContent = mate ? 'Two on one screen' : 'Invite your friends'; $('codeBig').hidden = $('inviteText').hidden = $('inviteRow').hidden = solo; $('pair').hidden = !mate; if (mate) showPair(); $('share').hidden = !navigator.share;
      $('crowd').replaceChildren(...on.filter(p => !mate || !ours(p.id)).map(p => el('li', { className: mark(p) }, DK.face(p.k, 34), p.id === me ? `${p.name} (you)` : p.name, p.id === s.host && p.id !== me ? el('small', {}, 'host') : null, boss && p.id !== me ? el('button', { type: 'button', 'aria-label': `Remove ${p.name}`, onclick: () => toHost({ t: 'kick', id: p.id }) }, 'Remove') : null)));
      $('addBot').hidden = !boss || on.length >= DK.config.maxPlayers; $('start').hidden = $('rounds').hidden = !boss; $('start').disabled = on.length < 2;
      $('rounds').replaceChildren('Rounds', ...[3, 5, 10].map(n => el('button', { type: 'button', className: 'chip', 'aria-pressed': n === s.cfg.rounds, onclick: () => toHost({ t: 'rounds', n }) }, String(n))));
      $('startNote').textContent = s.soon ? 'The host left. The next round starts in a moment.' : !boss ? 'Drive around while you wait. The host starts the game.' : on.length < 2 ? 'You need at least one more player.' : mate ? '' : 'You can drive around while you wait.';
    } else {
      const top = [...on].sort((a, b) => b.pts - a.pts || b.wins - a.wins), tie = top[1]?.pts === top[0].pts && top[1].wins === top[0].wins;
      if (old?.ph !== 'over') sound.play(ours(top[0].id) ? 'win' : 'lose');
      $('winner').textContent = tie ? 'It’s a draw!' : top[0].id === me && !mate ? 'You are the top biscuit!' : `${top[0].name} is the top biscuit!`;
      const n = (c, w) => `${c} ${w}${c === 1 ? '' : 's'}`; $('table').replaceChildren(...top.map(p => el('li', { className: mark(p) }, DK.face(p.k, 40), el('span', {}, p.name, el('small', {}, `${n(p.wins, 'round')} won, ${n(p.dunks, 'dunk')}`)), el('b', {}, String(p.pts)))));
      $('again').hidden = !boss || on.length < 2; $('toLobby').hidden = !boss; $('toLobby').textContent = solo ? 'Settings' : 'Back to the room'; $('endNote').textContent = boss ? '' : 'The host starts the next game.';
    }
  }
  // The two people sharing this screen: tap a face for the next free driver.
  const KEYS = touch ? ['', ''] : ['WASD, Space to ram', 'Arrows, Enter to ram'];
  function showPair() {
    $('pair').replaceChildren(...[me, mate].map((id, i) => {
      const p = player(id), side = touch ? el('small', { className: 'where' }) : el('small', {}, KEYS[i]);
      return el('button', { type: 'button', className: i ? 'mate' : 'me', 'aria-label': `Player ${i + 1}, ${p.name}. Change driver`, onclick: () => nextDriver(id) }, DK.face(p.k, 72), el('b', {}, p.name), side);
    }));
  }
  function nextDriver(id) {
    const p = game.get(id), other = game.get(id === me ? mate : me); let n = p.k; do n = (n + 1) % DK.DRIVERS.length; while (n === other.k);
    game.handle(id, { t: 'k', k: n }); p.name = driverName(p.k); if (id === me) { pick(p.k); keep.set('driver', p.k); }
    game.flush(); sound.unlock(); sound.play('tap'); $('pair').children[id === me ? 0 : 1].focus();
  }
  // A line for one of the two, beside their own controls.
  function tip(i, t) { if ($(TIPS[i]).textContent !== t) $(TIPS[i]).textContent = t; }
  const TIPS = ['tip', 'tip2'], HOW = touch ? ['Drag to drive, tap to ram', 'Drag to drive, tap to ram'] : ['WASD to drive, Space to ram', 'Arrows to drive, Enter to ram'];
  const SUGAR = touch ? ['Dunked! Tap to flick sugar', 'Dunked! Tap to flick sugar'] : ['Dunked! Space flicks sugar', 'Dunked! Enter flicks sugar'], drives = [0, 0];
  function tips(w) {
    [me, mate].forEach((id, i) => {
      const c = w.cars.find(c => c.id === id), h = hands.all[i].ctl; if (w.ph === 'play' && (h.x || h.y)) drives[i]++;
      tip(i, !c || shown !== 'game' || w.ph === 'done' ? '' : c.out ? (w.t - c.out < 300 ? SUGAR[i] : '') : info?.round === 1 && drives[i] < 90 ? HOW[i] : '');
    });
  }
  let saidAt = '';
  function say(t, sub) { const key = t + '|' + (sub || ''); if (key === saidAt) return; saidAt = key; for (const b of [$('big'), $('big2')]) { b.classList.remove('pop'); void b.offsetWidth; b.replaceChildren(...t ? [el('span', {}, t)] : [], ...sub ? [el('small', {}, sub)] : []); b.classList.add('pop'); } }
  const feed = t => { const li = el('li', {}, t); $('feed').append(li); while ($('feed').children.length > 3) $('feed').firstChild.remove(); setTimeout(() => li.remove(), 3400); };

  // ---------------- what you see and hear when things happen ----------------
  const loud = () => !!me;
  const fx = {
    hit(x, y, p, a, b, sugar) { view.hit(x, y, p, sugar); if (loud()) sound.play('bonk', p); if (ours(a?.id) || ours(b?.id)) { if (p > 250) try { navigator.vibrate?.(p > 450 ? 40 : 18); } catch { /* not allowed */ } } },
    ram(c) { if (ours(c.id)) sound.play('ram'); }, flick(c) { if (ours(c.id)) sound.play('flick'); },
  };
  function events(w) {
    for (const [n, kind, a, b] of w.ev) {
      if (n <= seenEv) continue; seenEv = n; const c = w.cars.find(c => c.id === a); if (!c) continue;
      if (kind === 'out') { view.splash(c.x, c.y); if (loud()) { sound.play('splash'); if (!DK.free(w)) { feed(b ? `${nameOf(b)} dunked ${a === me ? 'you' : nameOf(a)}` : `${nameOf(a)} fell in`); if (mate) continue; if (a === me) say('Dunked!', touch ? 'Float around the cup. Tap Flick to throw sugar at them.' : 'Float around the cup. Press Space to flick sugar at them.'); if (b === me) say(a === crowned ? 'Crown dunked! +2' : 'Dunk! +1', ''); if (a === me || b === me) sayTill = w.t + 110; } } }
      if (kind === 'get') { view.word(c.x, c.y, DK.ITEMS[b] || '', 1); if (b === 'blast') { view.burst(c.x, c.y, 34, ['#ff7a00', '#ffe45e', '#fff'], 420, 9); view.rings.push({ x: c.x, y: c.y, l: 1 }); if (!view.calm) view.shake = 10; if (loud()) sound.play('blast'); } else if (loud() && ours(a)) sound.play('get'); }
      if (kind === 'save') { view.word(c.x, c.y, 'Boing!', 1.1); if (loud()) sound.play('save'); }
    }
  }
  let sayTill = 0, count = 0, drove = false, crowned = 0; // crowned: who began this round with the crown
  function narrate(w) {
    if (shown !== 'game') { if (saidAt) say(''); for (const h of ['hint', 'pad']) $(h).classList.remove('on'); count = 0; return; }
    if (w.ph === 'ready') {
      const left = Math.ceil((w.end - w.t) / 50); if (left !== count) { count = left; if (left <= 3) sound.play('count'); } const [t, sub] = DK.TWISTS[w.tw] || DK.TWISTS.plain; crowned = info?.crown || 0;
      say(t, info?.round === info?.cfg.rounds ? `Last round. The winner gets 5 points. ${sub}` : crowned && !DK.free(w) ? (ours(crowned) && !mate ? 'You wear the crown now. They all want you out.' : `${nameOf(crowned)} wears the crown. Dunk them for 2 points.`) : sub);
      sayTill = 0; if (info?.round === 1 && !mate) $(touch ? 'pad' : 'hint').classList.add('on');
    } else if (w.ph === 'play') {
      if (count) { count = 0; sound.play('go'); say('Go!'); sayTill = w.t + 45; } if (w.t > sayTill && saidAt) say('');
      if (ctl.x || ctl.y) drove ||= w.t; if (drove && w.t - drove > (touch ? 10 : 90) || info?.round > 1) for (const h of ['hint', 'pad']) $(h).classList.remove('on');
    }
  }
  $('hint').append(el('span', {}, 'Arrow keys or WASD to drive. Space to ram.'));

  // ---------------- the frame loop ----------------
  let lastT = performance.now();
  function frame(now) {
    requestAnimationFrame(frame); now = performance.now(); const gap = now - lastT, dt = Math.min(.05, gap / 1000); lastT = now; view.pace(gap); hands.read(now, aim);
    let w, a = 1;
    if (game) { runWorld(); if (!game) return; w = game.w; a = Math.min(1, carry); } else if (guest) { guest.input = { x: ctl.x, y: ctl.y, r: ctl.r }; tellHost(now); guest.advance(now, fx); guest.ease(dt); w = guest.w; a = guest.a; }
    if (!w) return; if (seenEv >= 0) events(w); if (me) narrate(w); if (mate) tips(w);
    view.draw(w, a, guest?.err, { hole: findHole(), rings: mate ? { [me]: ['#ffe45e', '#ffe45e'], [mate]: ['#8be9ff', '#8be9ff'] } : { [me]: ['#fff', '#ffe45e'] }, names: me ? names : null, crown: shown === 'game' ? info?.crown : 0, sound: q => loud() && sound.play(q) }, dt);
    if (touch) [me, mate].forEach((id, i) => { // each ram button fills up again, and turns into Flick once you are out
      const c = id && w.cars.find(c => c.id === id), b = hands.all[i].ram; if (!c) return;
      const f = c.cd ? Math.round(100 - c.cd / 1.3) + '%' : '100%', t = c.out && !DK.free(w) ? 'Flick' : 'Ram';
      if (b.full !== f) b.style.setProperty('--full', b.full = f); if (b.textContent !== t) b.firstElementChild.textContent = t;
    });
    if (shown === 'game') w.cars.forEach(c => { const i = info?.players.filter(p => p.on).findIndex(p => p.id === c.id), li = $('scores').children[i]; li?.classList.toggle('out', !!c.out); });
  }

  // ---------------- home ----------------
  function startDemo() { const g = new DK.Game(() => {}); for (let i = 0; i < 6; i++) g.add({ bot: true }); g.cfg.rounds = 999; seenEv = g.w.n - 1; boot(g); conns = null; g.start(); }
  const pick = i => { k = i; [...$('drivers').children].forEach((b, j) => { b.setAttribute('aria-checked', j === k); b.tabIndex = j === k ? 0 : -1; }); };
  $('drivers').append(...DK.DRIVERS.map((d, i) => el('button', { type: 'button', role: 'radio', title: d[0], 'aria-label': d[0], onclick: () => { pick(i); sound.unlock(); sound.play('tap'); } }, DK.face(i, 56)))); pick(DK.DRIVERS[k] ? k : 0);
  $('drivers').onkeydown = e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); pick((k + d + 8) % 8); $('drivers').children[k].focus(); } };
  $('name').value = keep.get('name') || '';
  const tidy = s => String(s).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
  // A friend may tap the link while whoever sent it is still in another app and their room has gone quiet.
  // Then we open the room, and they join us when they are back.
  const joinLink = async c => { await open('join', c); if (!code && $('note').textContent === WHY.noroom) await open('host', c); };
  let asked = ''; function invited(c) { asked = c.length === 5 ? c : ''; $('join').hidden = !asked; $('join').textContent = `Join room ${asked}`; $('solo').classList.toggle('hot', !asked); $('solo').textContent = asked ? 'Play alone' : 'Play now'; document.querySelector('.or').hidden = $('ways').hidden = !!asked; hole = null; }
  $('enter').onsubmit = e => { e.preventDefault(); if (asked) joinLink(asked); else if (tidy($('code').value).length === 5 && document.activeElement === $('code')) open('join', tidy($('code').value)); else open('solo'); };
  $('solo').onclick = e => { e.preventDefault(); open('solo'); }; $('open').onclick = () => open('host'); $('duo').onclick = () => open('duo'); $('join').onclick = () => joinLink(asked);
  $('go').onclick = () => { const c = tidy($('code').value); if (c.length === 5) open('join', c); else { $('note').textContent = 'A room code has five letters.'; $('code').focus(); } };
  $('code').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('go').click(); } };
  addEventListener('hashchange', () => { const c = tidy(location.hash.slice(1)); if (c.length === 5 && c !== code) { if (me) quit(); invited(c); } });

  $('leave').onclick = () => quit(); $('start').onclick = $('again').onclick = () => { sound.unlock(); document.activeElement?.blur(); toHost({ t: 'start' }); }; $('toLobby').onclick = () => toHost({ t: 'lobby' }); $('addBot').onclick = () => toHost({ t: 'bot' });
  const muted = () => {
    $('mute').innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 19V5L7.500 9.500z"/><path d="${sound.off ? 'M16 9.500l5 5M21 9.500l-5 5' : 'M15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11'}"/></svg>`;
    $('mute').title = sound.off ? 'Sound off' : 'Sound on'; $('mute').setAttribute('aria-label', $('mute').title); $('mute').setAttribute('aria-pressed', sound.off); }; $('mute').onclick = () => { sound.unlock(); sound.toggle(); muted(); }; muted();
  const link = () => (DK.config.shareBase || location.href.split('#')[0]) + '#' + code;
  $('copy').onclick = async () => { try { await navigator.clipboard.writeText(link()); $('copy').textContent = 'Link copied'; } catch { $('inviteText').textContent = link(); $('copy').textContent = 'Copy it from above'; } setTimeout(() => { $('copy').textContent = 'Copy the link'; }, 2500); };
  $('share').onclick = () => navigator.share({ title: 'Dunkem', text: 'Come and get dunked in my chai', url: link() }).catch(() => {});
  document.addEventListener('visibilitychange', () => { if (!document.hidden && (code || mate)) navigator.wakeLock?.request('screen').catch(() => {}); });

  document.fonts?.load('20px Chango').then(() => { DK.fontReady = 1; }).catch(() => {});
  startDemo(); requestAnimationFrame(frame);
  // Refreshing the page puts you straight back in your room.
  const was = keep.get('last', 'sessionStorage'), h = tidy(location.hash.slice(1));
  if (h.length === 5) { invited(h); if (was?.code === h && was.info) { code = h; me = was.me; info = was.info; hop(); } } else keep.set('last', null, 'sessionStorage');
}
