// The player's side: screens, drawing, chat, and running the room when you are its host.
{
  const $ = id => document.getElementById(id), app = $('app');
  const clone = o => JSON.parse(JSON.stringify(o)), wait = ms => new Promise(r => setTimeout(r, ms));
  const keep = {
    get(k, s = localStorage) { try { return JSON.parse(s.getItem('dj-' + k)); } catch { return null; } },
    set(k, v, s = localStorage) { try { s.setItem('dj-' + k, JSON.stringify(v)); } catch { /* storage blocked */ } },
  };
  // All text from players goes in as text, never as markup.
  const el = (tag, props = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) if (k === 'pic') e.innerHTML = v; else if (k in e) e[k] = v; else e.setAttribute(k, v);
    e.append(...kids.flat().filter(k => k != null)); return e;
  };
  const pic = p => el('div', { className: p.bot && DJ.isPublic(code) ? 'pic cpu' : 'pic', pic: DJ.face(p.av) });
  const press = (b, on) => (b.setAttribute('aria-pressed', on), b);

  let face = keep.get('face') || DJ.anyone(), view = null, me = null, code = null, endAt = 0, prankEnd = 0, coolEnd = 0;
  let game = null, bots = null, port = null, conns = null, solo = false, stopLoop = null, missed = 0, eyeOpen = false, joinTok = null, hopping = false;
  const arch = new Map();       // drawings kept for the gallery, by number
  const ink = new DJ.Ink($('ink')); let did = 0;

  // ---------------- connecting ----------------
  const toHost = m => { if (game) queueMicrotask(() => game?.handle(me, clone(m))); else port?.send(m); };
  // A timer in a worker keeps its pace when the host looks at another tab.
  const every = (ms, fn) => {
    try {
      const url = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${ms})`], { type: 'text/javascript' })), w = new Worker(url);
      let plain; w.onmessage = fn; w.onerror = () => { plain ??= setInterval(fn, ms); };
      return () => { w.terminate(); clearInterval(plain); URL.revokeObjectURL(url); };
    } catch { const t = setInterval(fn, ms); return () => clearInterval(t); }
  };
  const token = () => joinTok ||= keep.get('tok', sessionStorage) || (t => (keep.set('tok', t, sessionStorage), t))(Math.random().toString(36).slice(2) + Date.now().toString(36));
  const myName = () => NAME($('name').value);
  // Lets a public room keep out somebody who was voted out, even from a new tab. Sent only to public rooms.
  const device = () => keep.get('dev') || (d => (keep.set('dev', d), d))(Math.random().toString(36).slice(2) + Date.now().toString(36));
  const OPEN_SEATS = 8, avoid = new Set(); // public rooms this player has been voted out of or has left over someone
  const thrownOut = () => { avoid.add(code); quit(WHY.voted); };
  const otherFace = () => { let av; do av = DJ.botFace(); while (String(av) === String(face)); return av; };
  const castName = () => DJ.CAST[(face[5] | 0) - 1]?.name || '';

  function runHost(p, from) {
    port = p; conns = new Map(); const seen = new Map(), banned = new Set(), open = DJ.isPublic(code);
    game = new DJ.Game({ max: DJ.config.maxPlayers, send: (id, m) => { if (id === me) { const c = clone(m); queueMicrotask(() => onMessage(c)); } else { const c = conns.get(id); if (c !== undefined) p?.send(c, m); } } });
    game.public = open; bots = new DJ.Bots(game);
    // Words this browser has already hosted come up again only when the rest run out.
    game.used = new Set(keep.get('used') || []); game.onword = used => keep.set('used', [...used].slice(-700));
    if (from) game.adopt(from, me, token()); else me = game.add({ name: myName(), av: face, tok: token() }).id;
    const who = c => { for (const [id, x] of conns || []) if (x === c) return id; };
    game.onkick = q => { if (q.id === me) return queueMicrotask(thrownOut); if (q.tok) banned.add(q.tok); if (q.dev) banned.add(q.dev); const c = conns.get(q.id); if (c !== undefined) p?.send(c, { t: 'no', why: 'removed' }); conns.delete(q.id); };
    if (p) {
      p.onmsg = (c, m) => {
        if (!game) return; // we have left; the connection is just closing
        seen.set(c, Date.now());
        if (m.t === 'hello') {
          if (who(c)) return;
          if (banned.has(m.tok) || banned.has(m.dev)) return p.send(c, { t: 'no', why: 'removed' });
          if (open && !game.players.some(q => q.tok === m.tok) && game.active().filter(q => !q.bot).length >= OPEN_SEATS) return p.send(c, { t: 'no', why: 'full' });
          let q = game.players.find(q => q.tok && q.tok === m.tok) || game.players.find(q => q.id === m.id && !q.tok && !q.bot && !q.on);
          if (q) q.tok = m.tok; else q = game.add({ name: m.name, av: m.av, tok: m.tok });
          if (!q) return p.send(c, { t: 'no', why: 'full' });
          q.dev = String(m.dev || '').slice(0, 40);
          conns.set(q.id, c); p.send(c, { t: 'welcome', id: q.id }); if (!q.on) game.back(q.id);
          game.flush(); p.send(c, { t: 'v', s: game.view(q.id) }); game.ops(q.id, 0); return;
        }
        const id = who(c); if (!id) return;
        if (m.t === 'bye') { conns.delete(id); game.leave(id); game.flush(); } else game.handle(id, m);
      };
      p.onleave = c => { const id = who(c); if (id) { conns.delete(id); game.leave(id); game.flush(); } };
      p.onlost = () => stepDown();
    }
    stopLoop = every(100, () => {
      if (!eyeOpen && game.players.some(p => p.bot)) { // only rooms with computer players need their eye
        eyeOpen = true; fetch('eye.bin').then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(DJ.openEye).catch(() => {}); // without it they go by the letters alone
      }
      bots.tick(); game.tick();
      for (const [id, c] of conns) if (Date.now() - (seen.get(c) || 0) > 75000) { conns.delete(id); game.leave(id); }
    });
    game.flush();
  }
  // Beat the clock: one player, no room. The computer's eye has to be open before it can guess.
  async function runAlone() {
    busy(true); $('note').textContent = 'Waking the computer up…';
    try { DJ.openEye(await (await fetch('eye.bin')).arrayBuffer()); } catch { busy(false); $('note').textContent = 'That did not load. Check your internet and try again.'; return; }
    busy(false); $('note').textContent = ''; DJ.sound.unlock(); keep.set('name', $('name').value.trim()); view = null; arch.clear(); $('chat').replaceChildren(); solo = true; code = null; conns = new Map(); me = 'p1';
    game = new DJ.Run({ name: myName(), av: face, eyeAv: otherFace(), best: keep.get('best') || 0, used: new Set(keep.get('ran') || []), send: (id, m) => { const c = clone(m); queueMicrotask(() => onMessage(c)); } });
    game.onword = used => keep.set('ran', [...used]); stopLoop = every(100, () => game.tick()); game.flush();
  }
  // Someone else holds this room now (or the relay dropped us): come back as a player.
  function stepDown() { stopHost(); hop(); }
  function stopHost() { stopLoop?.(); stopLoop = null; game = bots = conns = null; }

  async function connect() {
    const p = await DJ.net(code).join(code); port = p; missed = 0;
    await new Promise((ok, no) => {
      const t = setTimeout(() => { p.close(); no(Object.assign(new Error(), { code: 'offline' })); }, 9000);
      p.onmsg = m => {
        if (m.t === 'no') { clearTimeout(t); p.close(); no(Object.assign(new Error(), { code: m.why })); }
        if (m.t === 'welcome') { clearTimeout(t); me = m.id; p.onmsg = onMessage; ok(); }
      };
      p.onclose = () => { clearTimeout(t); no(Object.assign(new Error(), { code: 'offline' })); };
      p.send({ t: 'hello', name: myName(), av: face, tok: token(), id: me, dev: DJ.isPublic(code) ? device() : '' });
    });
    p.onclose = () => { if (port === p) hop(); };
  }
  // The host has gone. Everyone looks for a new one; the next player in line becomes it.
  async function hop() {
    if (hopping || solo || !code) return; hopping = true;
    const last = view, room = code; port?.close(); port = null;
    const line = (last?.players || []).filter(p => p.on && !p.bot && p.id !== last.host).map(p => p.id);
    const rank = Math.max(0, line.indexOf(me)), t0 = Date.now(), done = () => { hopping = false; $('lost').classList.remove('on'); };
    $('lostText').textContent = 'Finding the room again. This can take a few seconds.'; $('lost').classList.add('on');
    await wait(500); // let the old room finish closing
    while (Date.now() - t0 < 80000 && code === room) {
      try { await connect(); return done(); } catch (e) {
        if (['full', 'removed'].includes(e.code)) { done(); if (e.code === 'removed') avoid.add(room); return quit(WHY[e.code]); }
        if (e.code === 'noroom' && last && Date.now() - t0 > rank * 4000) {
          try { const p = await DJ.net(room).host(room); if (code !== room) { p.close(); return done(); } runHost(p, last); return done(); } catch { /* somebody was quicker: join them */ }
        }
      }
      await wait(1000);
    }
    done(); if (code === room) quit(WHY.offline);
  }
  const WHY = {
    noroom: 'That room is not open. Check the code, or create your own room.', full: 'That room is full.', removed: 'The host removed you from that room.',
    voted: 'The others voted you out of that room.', busy: 'Every public room is full right now. Try again in a minute, or create your own.',
    offline: 'Could not connect. Check your internet. If it works, we are very busy right now, so try again later.', blocked: 'Your network blocked the connection. Try mobile data or another Wi-Fi.',
  };
  const newCode = () => Array.from({ length: 5 }, () => 'BCDFGHJKLMNPQRSTVWXZ'[Math.floor(Math.random() * 20)]).join('');
  const busy = on => { for (const b of $('enter').querySelectorAll('button')) b.disabled = on; };

  async function open(kind, want) {
    DJ.sound.unlock(); keep.set('name', $('name').value.trim()); $('note').textContent = ''; view = null; me = null; arch.clear(); $('chat').replaceChildren();
    solo = kind === 'solo'; code = want || newCode();
    if (solo) { code = null; runHost(null); for (let i = 0; i < 3; i++) DJ.addBot(game); game.cfg.duel = game.cfg.faker = true; game.say(null, { k: 'sys', text: 'Type your guesses down here. Quick ones earn more points.' }); game.start(); game.flush(); return; }
    busy(true); $('note').textContent = kind === 'join' ? 'Joining…' : 'Opening your room…';
    try {
      if (kind === 'join') await connect();
      else for (let i = 0; ; i++) try { runHost(await DJ.net(code).host(code)); break; } catch (e) { if (e.code !== 'taken' || i > 3) throw e; if (want) { await connect(); break; } code = newCode(); }
      $('note').textContent = ''; keep.set('room', code, sessionStorage); setHash(code);
      navigator.wakeLock?.request('screen').catch(() => {});
    } catch (e) { port?.close(); port = null; code = null; $('note').textContent = WHY[e.code] || WHY.offline; if (e.code === 'noroom') { $('code').value = want; showJoin(true); } }
    busy(false);
  }
  // Play: join a public room that has people and a free seat, or else open one. No friends needed.
  async function playAnyone() {
    DJ.sound.unlock(); keep.set('name', $('name').value.trim()); view = null; me = null; arch.clear(); $('chat').replaceChildren(); solo = false;
    busy(true); $('note').textContent = 'Finding people…';
    const rooms = DJ.PUBLIC.filter(c => !avoid.has(c)); let in_ = false, last = 'busy';
    const enter = async c => { code = c; me = null; try { await connect(); in_ = true; } catch (e) { port?.close(); port = null; if (e.code === 'offline' || e.code === 'blocked') throw e; } };
    try {
      for (const c of rooms) { await enter(c); if (in_) break; }
      for (const c of rooms) {
        if (in_) break;
        code = c;
        try { const p = await DJ.net(c).host(c); runHost(p); in_ = true; } catch (e) { if (e.code !== 'taken') throw e; await enter(c); }
      }
    } catch (e) { last = e.code; }
    if (in_) { $('note').textContent = ''; keep.set('room', code, sessionStorage); setHash(code); navigator.wakeLock?.request('screen').catch(() => {}); }
    else { code = null; $('note').textContent = WHY[last] || WHY.offline; }
    busy(false);
  }
  const setHash = h => { try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch { /* not allowed here */ } };
  function quit(why = '') {
    if (game) for (const [, c] of conns) port?.send(c, { t: 'bye' }); else port?.send({ t: 'bye' });
    const p = port; port = null; code = null; muted.clear(); cv.classList.remove('reported'); stopHost(); setTimeout(() => p?.close(), 150);
    view = null; me = null; solo = false; keep.set('room', null, sessionStorage); keep.set('view', null, sessionStorage); setHash(''); label(); $('note').textContent = why; screen('home');
  }
  addEventListener('pagehide', () => { if (game && conns) for (const [, c] of conns) port?.send(c, { t: 'bye' }); else port?.send({ t: 'bye' }); });
  addEventListener('pageshow', e => { if (e.persisted && code) location.reload(); });

  setInterval(() => { // heartbeat: notices a lost host, and repairs anything missed
    if (!port || game || hopping || !me) return;
    if (++missed > 5) return hop();
    port.send({ t: 'ping', v: view?.v, d: did, n: ink.log.length });
  }, 2500);

  // ---------------- messages from the host ----------------
  function onMessage(m) {
    missed = 0;
    switch (m.t) {
      case 'v': onView(m.s); break;
      case 'op': if (m.d === did && m.n === ink.log.length) ink.push(m.o); break;
      case 'ops': if (m.d === did && view?.ph !== 'duel' && view?.ph !== 'gather' && (m.n === 0 ? m.log.length !== ink.log.length : m.n <= ink.log.length && m.n + m.log.length > ink.log.length)) ink.set(ink.log.slice(0, m.n).concat(m.log)); break;
      case 'need': if (m.d === did) ink.log.slice(m.n).forEach((o, i) => toHost({ t: 'op', d: did, n: m.n + i, o })); break;
      case 'chat': chat(m); break;
      case 'cheer': cheer(m); break;
      case 'gal': arch.set(m.d, m.log); if (view?.ph === 'over') gallery(); break;
      case 'wall': if (view?.did === m.d) { wall = m; hangWall(); } break;
      case 'hit': flash(`Yes! ${m.word}. ${m.secs} more seconds`, 'good'); DJ.sound.play('mine'); break;
      case 'bye': hop(); break;
      case 'no': if (m.why === 'removed' && DJ.isPublic(code)) { avoid.add(code); quit(WHY.voted); } else quit(WHY[m.why]); break;
    }
  }
  const player = id => view?.players.find(p => p.id === id), nameOf = id => id === me ? 'You' : player(id)?.name || 'Someone';
  let old = {};
  function onView(s) {
    if (DJ.isPublic(code)) for (const p of s.players) p.name = DJ.clean(p.name);
    old = shown === 'home' ? {} : view || {}; view = s; me = s.me; if (!solo) keep.set('view', s, sessionStorage);
    const t = performance.now(); endAt = t + s.left; prankEnd = s.prank ? t + s.prank.left : 0; coolEnd = s.cool ? t + s.cool : 0;
    if (s.did !== did) { did = s.did; ink.set([]); pen = null; buffer = []; sent = null; handed = false; wall = null; }
    if (s.ph === 'reveal' && ink.log.length === s.n) arch.set(did, ink.log);
    const fresh = old.ph !== s.ph || old.did !== s.did, now = s.players.find(p => p.id === me);
    if (fresh) {
      if (s.ph === 'choose' && s.turn === me || s.ph === 'vote' && s.fk.inIt || s.ph === 'steal' && s.fk.who === me) document.activeElement?.blur(); // the keyboard makes way for the buttons
      if (s.ph === 'choose' && s.turn === me) DJ.sound.play('turn');
      if (s.ph === 'brief') DJ.sound.play('faker'); if (s.ph === 'reveal') DJ.sound.play('reveal'); if (s.ph === 'over') DJ.sound.play('win');
      if (s.ph === 'draw' && s.turn !== me && !touch) $('msg').focus({ preventScroll: true });
      if (s.ph === 'draw' && s.turn === me) { document.activeElement?.blur(); if (!s.run || s.run.score + arch.size === 0) { color = 0; color2 = 1; width = 14; } tool = 'pen'; flash(`Draw: ${s.word}`); }
      if (s.ph === 'duel') { document.activeElement?.blur(); color = 0; color2 = 1; width = s.du.tw === 'fat' ? 90 : 14; tool = 'pen'; flash(`Draw: ${s.word}`); DJ.sound.play('turn'); }
      if (s.ph === 'ready') DJ.sound.play('reveal'); if (s.ph === 'judge') { pen = null; buffer = []; ink.set([]); }
    }
    if (s.ph === 'stroke' && s.turn === me && old.turn !== me) { DJ.sound.play('turn'); document.activeElement?.blur(); }
    if (s.ph === 'gather' && !handed) handIn();
    if (now?.got && !old.players?.find(p => p.id === me)?.got) DJ.sound.play('mine');
    if (s.prank && !old.prank) { DJ.sound.play('prank'); flash(`${nameOf(s.prank.by)} ${DJ.PRANKS[s.prank.k].did}!`); }
    screen({ lobby: 'lobby', over: 'end' }[s.ph] || 'game');
    if (s.ph === 'lobby') lobby(); else if (s.ph === 'over') { if (fresh) $('show').close(); finish(); } else play(fresh);
  }
  const touch = matchMedia('(pointer: coarse)').matches;
  let shown = 'home';
  function screen(s) {
    if (shown !== s) { shown = s; app.dataset.screen = document.documentElement.dataset.at = s; scrollTo(0, 0); if (s === 'home') startDemo(); else stopDemo(); }
    $('where').textContent = s === 'home' || s === 'lobby' ? '' : view?.run ? 'Beat the clock' : solo ? 'Practice game' : DJ.isPublic(code) ? 'Public room' : `Room ${code}`; $('where').disabled = solo; $('where').title = solo ? '' : 'Copy the link to this room';
    if (s !== 'game') $('bubbles').replaceChildren();
  }

  // ---------------- lobby ----------------
  const link = () => (DJ.config.shareBase || location.href.split('#')[0]) + '#' + code;
  function lobby() {
    const s = view, open = DJ.isPublic(code), boss = s.host === me && !open, people = s.players;
    document.querySelector('.invite').hidden = solo; document.querySelector('.setup').hidden = open; $('lobby').classList.toggle('open', open); $('codeBig').textContent = code || '';
    $('share').hidden = !navigator.share;
    $('crowdTitle').textContent = people.length === 1 ? 'Just you so far' : `${people.length} players`;
    $('crowd').replaceChildren(...people.map(p => el('li', {}, pic(p), p.name, el('small', {}, p.id === me ? 'You' : p.id === s.host ? 'Host' : p.bot ? 'Computer' : ''),
      boss && p.id !== me ? el('button', { type: 'button', onclick: () => toHost({ t: 'kick', who: p.id }) }, 'Remove') : null)));
    const real = people.filter(p => !p.bot).length, fill = people.length > real;
    $('inviteTitle').textContent = !open ? 'Invite your friends' : fill ? 'Computers are joining you' : real > 2 ? 'Everyone is here' : 'Looking for people';
    $('inviteText').textContent = !open ? 'Send them the link. It opens straight into this room, with no sign-up.'
      : fill ? `${real > 1 ? 'Only a few people are' : 'Nobody else is'} here yet, so computers will play with you. They have a robot badge, and real people take their places as they come.` : 'The game starts by itself in a few seconds.';
    $('addBot').hidden = !boss || people.length >= DJ.config.maxPlayers;
    options(s.cfg, boss, people.length);
    $('start').hidden = !boss; $('start').disabled = people.length < 2; $('start').textContent = people.length < 2 ? 'Waiting for one more player' : 'Start the game';
    $('startNote').textContent = !boss ? 'The host starts the game.' : people.length < 2 ? 'You need at least one more player.' : ''; $('startNote').hidden = !$('startNote').textContent;
  }
  // Built again only when something in it changed, so an open menu never closes under your finger.
  let explain = false;
  function options(c, boss, people) {
    const box = $('opts'), key = JSON.stringify([c, boss, people < 3]); // the line about rounds depends on `c` alone if (box.dataset.key === key) return; box.dataset.key = key;
    const send = (k, v) => toHost({ t: 'cfg', c: { ...view.cfg, [k]: v } }), at = document.activeElement?.dataset?.k;
    const pick = (title, k, text) => { const e = el('select', { disabled: !boss, onchange: () => send(k, +e.value) }, ...DJ.CHOICES[k].map(v => el('option', { value: v, selected: c[k] === v }, text(v)))); e.dataset.k = k; return el('label', { className: 'pick' }, el('span', {}, title), e); };
    const flip = (title, k, note) => { const e = el('input', { type: 'checkbox', checked: c[k], disabled: !boss, onchange: () => send(k, e.checked) }); e.dataset.k = k; e.setAttribute('role', 'switch'); return el('label', { className: 'flip' }, el('span', {}, el('b', {}, title), el('small', {}, note)), e); };
    const need = people < 3 ? ' Needs 3 players.' : '';
    // What "Letters shown" means, behind a small (i). The button stays outside the label, or a tap on it would open the menu.
    const about = el('p', { id: 'lettersNote', className: 'note', hidden: !explain }, 'While people guess, letters of the word appear one by one as a clue. This sets how many: none, up to 1 in 5, up to 2 in 5, or up to 2 in 3. Fewer letters make it harder.');
    const info = el('button', { type: 'button', className: 'info', 'aria-label': 'What does Letters shown mean?', 'aria-expanded': String(explain), 'aria-controls': 'lettersNote', onclick: () => { explain = !explain; about.hidden = !explain; info.setAttribute('aria-expanded', String(explain)); } }, 'i');
    const letters = el('div', { className: 'withInfo' }, pick('Letters shown', 'hints', v => ['None', 'A few', 'Some', 'Most'][v]), info);
    box.replaceChildren(
      el('p', { className: 'howlong' }, `${c.rounds} round${c.rounds > 1 ? 's' : ''}. In each, everyone draws once${c.faker || c.duel ? ', plus the extra turns switched on below' : ''}.`),
      el('div', { className: 'picks' }, pick('Rounds', 'rounds', v => v), pick('Drawing time', 'secs', v => v < 120 ? `${v} seconds` : `${v / 60} minutes`), pick('Words to choose from', 'pick', v => v), letters),
      about,
      flip('Pranks', 'pranks', 'Guess right to earn ink, then use it to flip, shake or hide the artist’s drawing.'),
      flip('Faker round', 'faker', 'Everyone adds one line to a shared drawing. One player doesn’t know the word: find them.' + need),
      flip('Draw-off', 'duel', 'Everyone draws the same word at once with a catch, like eyes shut. Vote for the best.' + need),
      flip('Desi words', 'desi', 'Mixes in jalebi, gully cricket, flying chappal and more.'),
      flip('Hidden word', 'hide', 'Nobody sees how long the word is, and no letters appear.'));
    if (at) box.querySelector(`[data-k=${at}]`)?.focus();
  }
  $('start').onclick = () => toHost({ t: 'start' });
  $('addBot').onclick = () => toHost({ t: 'bot' });
  $('copy').onclick = async () => {
    try { await navigator.clipboard.writeText(link()); $('copy').textContent = 'Link copied'; } catch { $('inviteText').textContent = link(); $('copy').textContent = 'Copy it from above'; }
    setTimeout(() => { $('copy').textContent = 'Copy the link'; }, 2500);
  };
  const copyRoom = async () => { try { await navigator.clipboard.writeText(link()); flash('Link copied', 'good'); } catch { flash(`Room code: ${code}`, 'good'); } };
  $('where').onclick = async () => { let ok = true; try { await navigator.clipboard.writeText(link()); } catch { ok = false; } $('where').textContent = ok ? 'Link copied' : `Room ${code}`; setTimeout(() => screen(shown), 1800); };
  $('share').onclick = () => navigator.share({ title: 'Doodlejack', text: 'Come and draw badly with me', url: link() }).catch(() => {});

  // ---------------- playing ----------------
  let color = 0, color2 = 1, width = 14, tool = 'pen', pen = null, buffer = [], sent = null;
  const myPen = () => 20 + (player(me)?.slot || 0);
  // The draw-off: my own sheet stays here until I hand it in, and then all the sheets go up on the wall.
  let handed = false, wall = null, askedWall = 0;
  const free = () => view?.ph === 'draw' || view?.ph === 'duel';
  function handIn() {
    if (handed) return; if (pen) { flushPen(); ink.rest(); pen = null; } handed = true; toHost({ t: 'sheet', d: did, log: DJ.compile(ink.log).flatMap(cut) }); cv.classList.remove('mine'); $('deck').dataset.key = ''; if (view.ph === 'duel') deck();
  }
  const cut = o => { if (!o.p || o.p.length <= 400) return [o]; const out = [{ ...o, p: o.p.slice(0, 400) }]; for (let i = 400; i < o.p.length; i += 400) out.push({ k: 'a', p: o.p.slice(i, i + 400) }); return out; };
  const canDraw = () => view && view.ph === 'duel' ? !handed : view && view.turn === me && (view.ph === 'draw' || (view.ph === 'stroke' && sent !== view.fk.step));

  function play(fresh) {
    const s = view, mine = s.turn === me, art = player(s.turn), fk = s.fk;
    const list = [...s.players].sort((a, b) => b.score - a.score), rank = p => 1 + list.filter(q => q.score > p.score).length;
    $('players').replaceChildren(...list.map(p => {
      const li = el('li', { className: [p.id === me && 'me', p.got && 'got', p.id === s.turn && 'turn', !p.on && 'off'].filter(Boolean).join(' ') },
        el('button', { type: 'button', onclick: () => person(p.id), 'aria-label': `${p.name}, ${p.score} points` }, el('span', { className: 'rank' }, '#' + rank(p)), pic(p),
          el('div', {}, el('b', {}, p.name, p.id === me ? el('em', {}, ' (you)') : null), el('small', {}, s.run ? p.bot ? 'Guessing' : `${p.score} word${p.score === 1 ? '' : 's'}` : DJ.isPublic(code) && p.bot ? [el('span', { className: 'unit' }, 'Computer, '), p.score] : p.score, s.run ? '' : el('span', { className: 'unit' }, DJ.isPublic(code) && p.bot ? '' : ` points${['vote', 'judge'].includes(s.ph) && p.voted ? ', voted' : s.ph === 'duel' && p.in ? ', done' : ''}`))),
          p.delta ? el('span', { className: 'plus' }, '+' + p.delta) : p.id === s.turn ? el('span', { className: 'busy', pic: DJ.icons.pen }) : null));
      li.dataset.id = p.id; return li;
    }));
    if (!solo && code && !DJ.isPublic(code)) $('players').append(el('li', { className: 'more' }, el('button', { type: 'button', onclick: copyRoom }, el('b', {}, 'Copy the link'), el('small', {}, `Room ${code}`))));
    if (!solo && DJ.isPublic(code) && s.players.some(p => p.bot && p.on)) $('players').append(el('li', { className: 'more' }, el('button', { type: 'button', onclick: () => flash('Not enough people are online right now, so computers fill the empty seats', 'good') }, el('b', {}, 'Why computers?'), el('small', {}, 'They fill empty seats'))));
    $('round').replaceChildren(...s.run ? [`Best ${Math.max(s.run.best, s.run.score)}`] : [`Round ${s.round}\u00a0of\u00a0${s.cfg.rounds}`, el('small', {}, `Turn ${s.turnNo}\u00a0of\u00a0${s.turns}`)]);

    // The one button that goes with the pen sits at the top corner of the board, where nothing else moves.
    if (s.run && mine) $('round').replaceChildren(el('button', { type: 'button', className: 'mid handIn', title: 'Costs 3 seconds', onclick: () => toHost({ t: 'skip' }) }, 'Skip −3s'));
    else if (s.ph === 'duel' && !handed && s.du.tw !== 'line') $('round').replaceChildren(el('button', { type: 'button', className: 'mid handIn', onclick: () => { handIn(); $('round').textContent = 'Handed in'; } }, 'Done'));

    const w = $('word'); w.replaceChildren();
    if (s.word) w.append(s.word); else if (s.mask) {
      const m = el('span', { className: 'mask', 'aria-label': `${s.mask.length} characters` });
      for (const ch of s.mask) m.append(ch === ' ' ? el('i', { className: 'gap' }) : el('i', { className: /\p{L}|\p{N}|_/u.test(ch) ? '' : 'gap' }, ch === '_' ? '' : ch));
      m.append(el('span', { className: 'long' }, s.mask.split(/[^\p{L}\p{N}_]+/u).filter(Boolean).map(t => t.length).join(' ')));
      w.append(m);
    } else if (s.hid) w.append('Hidden word');
    const sub = s.ph === 'draw' ? (mine ? s.run ? s.run.score ? `${s.run.score} so far. Make it say this` : 'Get the computer to say it' : 'Draw this' : s.word ? `You got it, ${player(me)?.delta || 0} points` : '') : s.du && s.ph !== 'reveal' ? DJ.TWISTS[s.du.tw].name : fk?.faker && s.ph !== 'reveal' ? `You are the faker. Clue: ${fk.cat}` : s.ph === 'vote' && fk.inIt ? 'Who was faking?' : fk && s.ph !== 'reveal' ? (fk.inIt ? 'Someone doesn’t know this word' : fk.cat) : '';
    const done = s.ph === 'reveal' && !s.du; $('bar').classList.toggle('done', done); if (done) w.append(el('small', {}, outcome(s))); else if (sub) w.append(el('small', {}, sub)); else if (s.ph === 'draw') w.append(el('small', { id: 'worth' }));
    worth();

    const c = $('ink'), pk = s.prank?.k;
    c.className = [canDraw() && 'mine', s.ph === 'duel' && !handed && s.du.tw === 'blind' && 'ghost', s.ph === 'draw' && mine && ['flip', 'ghost', 'quake'].includes(pk) && pk].filter(Boolean).join(' ');
    if (fresh || old.turn !== s.turn || s.ph === 'reveal') cover(mine, art); else if (s.ph === 'judge') hangWall();
    hide(); $('flag').hidden = !DJ.isPublic(code) || mine || !['draw', 'choose'].includes(s.ph) || !!player(s.turn)?.bot;
    deck(mine, art); pack(); if (fresh) $('chat').scrollTop = 1e6;
    app.classList.toggle('drawing', canDraw()); $('game').classList.toggle('run', !!s.run); $('game').classList.toggle('crowded', s.ph === 'vote' && s.fk.order.length > 5); $('game').style.setProperty('--row', s.ph === 'vote' ? 116 + 50 * Math.ceil((s.fk.order.length - 1) / 4) + 'px' : '166px'); $('say').hidden = !!s.run; $('msg').placeholder = s.ph === 'draw' && !mine && !s.word ? 'Type your guess' : 'Say something';
  }

  // Something to read while somebody else picks a word. It teaches the parts of the game that nothing else explains.
  let learnAt = Math.floor(Math.random() * 9);
  function learn(s) {
    const c = s.cfg, all = ['The sooner you guess, the more points you get.', 'Tap the heart or the laugh while somebody draws. Everyone sees it float up.', 'Harder words are worth more, up to double.', 'Almost right? The chat tells you, and only you.',
      ...c.pranks ? ['Guess right to earn 2 ink, then spend it on pranks under the board.', 'Only one prank can run at a time, so pick your moment.'] : [], ...c.faker && s.players.length > 2 ? ['In a faker round one of you doesn’t know the word. Watch for a line that makes no sense.'] : [], ...c.duel && s.players.length > 2 ? ['In a draw-off everyone draws the same word at once, and then you vote.'] : [], ...solo ? [] : ['Tap a player to mute them, or to ask for them to go.']];
    return all[learnAt++ % all.length];
  }
  // The end of a turn. The drawing stays in full view, so the bar above it turns yellow and says how it went. The points are next to the names.
  function outcome(s) {
    const got = s.players.filter(p => p.got).length, r = s.rev, mine = player(me)?.delta;
    const how = s.fk ? { escaped: `${nameOf(r.faker)} faked it and got away`, stole: 'The faker was caught, but knew the word', caught: 'The faker was caught' }[r.why] : r.why === 'all' ? 'Everyone got it' : r.why === 'left' ? 'The artist left' : r.why === 'idle' ? 'The artist never started' : got ? `${got} of ${s.players.filter(p => p.on && p.id !== s.turn).length} got it` : 'Nobody got it';
    return how + (mine ? `, +${mine} for you` : '');
  }
  const LEVELS = ['', 'Easy', 'Medium, 1.5× points', 'Hard, 2× points'];
  // What a right guess would earn at this moment.
  function worth() {
    const e = $('worth'); if (!e || view.ph !== 'draw') return;
    const kind = `${['', 'Easy word', 'Medium word', 'Hard word'][view.lv]}: `, text = `${DJ.worth((endAt - performance.now()) / view.span, view.lv)} points now`;
    if (e.textContent !== kind + text) e.replaceChildren(el('span', {}, kind), text);
  }
  function cover(mine, art) {
    const s = view, o = $('over'), fk = s.fk; o.className = ''; o.replaceChildren();
    const h = t => el('h2', {}, t), p = t => el('p', {}, t);
    if (s.ph === 'ready' && s.run) { o.className = 'role'; o.append(h('Beat the clock'), p('Draw the word and get the computer to say it. You start with 60 seconds, and every right answer adds more.'), p('Watch out: things go wrong on the way.')); }
    else if (s.ph === 'ready') { const t = DJ.TWISTS[s.du.tw]; o.className = 'role'; o.append(p('Draw-off! Everyone draws'), h(s.word), el('div', { className: 'twist' }, el('b', {}, t.name), t.how)); }
    else if (s.ph === 'judge') { o.className = 'wall'; hangWall(); }
    else if (s.ph === 'reveal' && s.du) { o.className = 'wall'; hangWall(); }
    else if (s.ph === 'choose') {
      o.append(el('p', { className: 'where' }, `Round ${s.round} of ${s.cfg.rounds}, turn ${s.turnNo} of ${s.turns}`));
      if (mine) o.append(h('Your turn. Pick a word to draw'), el('div', { className: 'cards' }, ...s.choices.map((t, i) => el('button', { type: 'button', onclick: () => toHost({ t: 'pick', i }) }, t, s.levels?.[i] ? el('small', {}, LEVELS[s.levels[i]]) : null))));
      else o.append(pic(art), h(`${art.name}${DJ.isPublic(code) && art.bot ? ', a computer,' : ''} is choosing a word`), el('p', { className: 'hintline' }, learn(s)));
    } else if (s.ph === 'brief') {
      o.className = 'role' + (fk.faker ? ' faker' : '');
      if (fk.faker) o.append(h('You are the faker'), p(`Everyone else knows the word. All you know is: ${fk.cat}. Add your line, blend in, and work out what it is.`));
      else if (fk.inIt) o.append(h(s.word), p('Take turns to add one line to the drawing. One of you is faking and doesn’t know the word. Don’t make it too easy for them.'));
      else o.append(h('Faker round'), p('Watch closely. One of the artists doesn’t know the word.'));
    } else if (s.ph === 'steal' && fk.who === me) {
      o.append(h('Caught! Name the word and you still win'), el('div', { className: 'cards' }, ...s.choices.map(t => el('button', { type: 'button', onclick: () => toHost({ t: 'steal', word: t }) }, t))));
    } else if (s.ph === 'pause') o.append(h('The host left'), p('Carrying on with the next turn in a moment.'));
  }

  // Everybody's drawing of the same word. While voting they have no names; after it they do.
  function hangWall() {
    const s = view, o = $('over'), du = s?.du; if (!du || !['judge', 'reveal'].includes(s.ph)) return;
    if (wall?.d !== s.did) { if (performance.now() - askedWall > 1500) { askedWall = performance.now(); toHost({ t: 'wall', d: s.did }); } o.replaceChildren(el('p', {}, 'Hanging up the drawings…')); return; }
    const open = s.ph === 'reveal', key = s.did + s.ph; scratch ??= new DJ.Ink(document.createElement('canvas'));
    if (o.dataset.wall !== key || !o.querySelector('.sheets')) {
      o.dataset.wall = key; const n = wall.list.length, top = open ? Math.max(...du.votes) : 0;
      const box = el('div', { className: 'sheets' }, ...wall.list.map((log, i) => {
        const c = el('canvas', { width: 480, height: 360 }); scratch.set(log); c.getContext('2d').drawImage(scratch.el, 0, 0, 480, 360);
        const who = open && player(du.who[i]), v = open && du.votes[i];
        return el('button', { type: 'button', className: open && top && v === top ? 'top' : '', disabled: open || i === du.mine, 'aria-label': i === du.mine ? 'Your drawing' : `Drawing ${i + 1}`, onclick: () => toHost({ t: 'fav', i }) }, c,
          open ? el('span', {}, who ? pic(who) : null, el('b', {}, who?.id === me ? 'You' : who?.name || 'Someone'), el('i', {}, v, el('span', {}, ` vote${v === 1 ? '' : 's'}`))) : i === du.mine ? el('span', {}, el('b', {}, 'Yours')) : null);
      }));
      box.style.setProperty('--n', n < 5 ? 2 : n < 10 ? 3 : 4); o.replaceChildren(box);
    }
    if (!open) [...o.querySelectorAll('.sheets button')].forEach((b, i) => press(b, du.my === i));
  }

  function deck(mine, art) {
    const s = view, d = $('deck'), key = [handed, s.du?.my, s.ph === 'duel' && s.players.filter(p => p.on && !p.in).map(p => p.id).join(), s.react, color2, s.ph, s.did, s.turn, s.word, s.fk?.my, s.rev?.react, s.prank?.k, s.cool > 0, player(me)?.ink, color, width, tool, sent, s.fk?.step].join('|');
    if (d.dataset.key === key) return; d.dataset.key = key; d.replaceChildren();
    const say = t => d.append(el('p', {}, t));
    if (s.ph === 'draw' && mine || s.ph === 'duel' && !handed) {
      const tw = s.du?.tw;
      const redo = () => { d.dataset.key = ''; deck(mine, art); };
      const swatch = ([c, name]) => { const b = el('button', { type: 'button', style: `background:${DJ.COLORS[c]}`, title: name, 'aria-label': name, onclick: () => { color = c; if (tool === 'rub') tool = 'pen'; redo(); }, oncontextmenu: e => { e.preventDefault(); color2 = c; redo(); } }); return press(b, color === c && tool !== 'rub'); };
      const btn = (label, icon, on, fn, key) => { const b = el('button', { type: 'button', title: key ? `${label} (${key})` : label, 'aria-label': label, onclick: fn, pic: icon }); return on == null ? b : press(b, on); };
      const use = t => () => { tool = t; redo(); };
      const all = [el('div', { className: 'both', title: 'Left button and right button' }, el('i', { style: `background:${DJ.COLORS[color2]}` }), el('i', { style: `background:${DJ.COLORS[color]}` })), el('div', { id: 'colors' }, ...DJ.PAINTS.map(swatch)),
        el('div', { className: 'tools' }, btn('Pen', DJ.icons.pen, tool === 'pen', use('pen'), 'B'), btn('Eraser', DJ.icons.rub, tool === 'rub', use('rub'), 'E'), btn('Fill', DJ.icons.fill, tool === 'fill', use('fill'), 'F'), btn('Undo', DJ.icons.undo, null, () => mark({ k: 'u' }), 'U'), btn('Clear everything', DJ.icons.wipe, null, () => mark({ k: 'x' }), 'C')),
        el('div', { className: 'tools sizes' }, ...SIZES.map((w, i) => btn(`Size ${i + 1}`, `<i style="width:${5 + i * 5}px;height:${5 + i * 5}px"></i>`, width === w, () => { width = w; if (tool === 'fill') tool = 'pen'; redo(); }, i + 1)))];
      if (tw === 'fat') all.pop(); if (tw === 'line') all[2].replaceChildren(all[2].firstChild);
      d.append(...all);
    } else if (s.ph === 'duel' || s.ph === 'gather') { const late = s.players.filter(p => p.on && !p.in && p.id !== me).map(p => p.name); say(late.length ? `Handed in. Still drawing: ${late.join(', ')}` : 'Handed in.');
    } else if (s.ph === 'judge') say(s.du.my == null ? 'Tap your favourite. The names come at the end.' : 'Vote counted. You can still change it.');
    else if (s.ph === 'ready') say(s.run ? '' : 'Get your pen ready.');
    else if (s.ph === 'reveal' && s.du) { const v = s.du.votes, top = Math.max(...v), won = s.du.who.filter((_, i) => top && v[i] === top); say(!won.length ? 'Nobody voted, so nobody wins.' : won.length > 1 ? `${won.sort((a, b) => (b === me) - (a === me)).map(nameOf).join(' and ')} share the win.` : `${nameOf(won[0])} win${won[0] === me ? '' : 's'} the draw-off!`);
    } else if (s.ph === 'draw' && !s.cfg.pranks) cheers(d);
    else if (s.ph === 'draw') {
      const inkLeft = player(me)?.ink || 0;
      d.append(...Object.entries(DJ.PRANKS).map(([k, p]) => el('button', { type: 'button', className: 'prank', disabled: p.cost > inkLeft || !!s.prank || s.cool > 0, onclick: () => toHost({ t: 'prank', k }), pic: DJ.icons[k] }, el('span', {}, p.name), el('small', {}, `${p.cost} ink`))));
      Object.values(DJ.PRANKS).forEach((p, i) => { if (p.cost > inkLeft) d.children[i].dataset.dear = 1; });
      d.append(el('div', { className: 'under' }, el('p', { id: 'inkNote' }))); cheers(d.lastChild); inkNote();
    } else if (s.ph === 'stroke') {
      say(mine ? (sent === s.fk.step ? 'Nice line.' : 'Your turn. Draw one line, then lift.') : `${art?.name || 'Someone'} is adding a line (${s.fk.step + 1} of ${s.fk.steps})`);
    } else if (s.ph === 'vote') {
      say(s.fk.inIt ? 'Tap the one you suspect.' : 'The artists are voting.');
      if (s.fk.inIt) d.append(...s.fk.order.filter(id => id !== me && player(id)).map(id => press(el('button', { type: 'button', className: 'vote', onclick: () => toHost({ t: 'vote', who: id }) }, pic(player(id)), player(id).name, el('i', { style: `background:${DJ.COLORS[20 + player(id).slot]}` })), s.fk.my === id)));
    } else if (s.ph === 'steal') say(s.fk.who === me ? '' : `It was ${nameOf(s.fk.who)}! They get one chance to name the word.`);
    else if (s.ph === 'reveal') {
      const r = s.rev, f = nameOf(r.faker), was = r.faker === me ? 'were' : 'was';
      if (r.faker) say(`${f} ${was} the faker.`); else say('What do you think of it?');
      if (s.n) d.append(...[['love', 'Masterpiece'], ['lol', 'Beautiful disaster']].map(([k, t]) => press(el('button', { type: 'button', className: 'react', onclick: () => toHost({ t: 'react', k }), pic: DJ.icons[k] }, t), r.react === k)));
    }
  }
  // How much ink you have, and while the pranks are resting, why they can't be used and for how long.
  function inkNote() {
    const e = $('inkNote'); if (!e || view.ph !== 'draw') return; const p = player(me), n = p?.ink || 0, wait = Math.ceil(((prankEnd ? prankEnd + DJ.REST : coolEnd) - performance.now()) / 1000);
    const text = wait > 0 ? ` Next prank in ${wait} s` : p?.got ? ` Prank ${player(view.turn)?.name || 'the artist'}` : ' Guess right for 2 more';
    if (e.textContent !== `${n} ink.${text}`) e.replaceChildren(el('b', {}, `${n} ink.`), text);
    for (const b of $('deck').querySelectorAll('.prank')) b.classList.toggle('rest', wait > 0 && !b.dataset.dear);
  }
  // On an upright phone the players share one column. Their rows shrink so that all of them stay in view.
  const tall = matchMedia('(max-width: 760px) and (orientation: portrait)');
  function pack() {
    const P = $('players'), n = view?.players.length + !solo, h = tall.matches && shown === 'game' ? P.clientHeight / n : 99; if (!P.clientHeight) return;
    P.classList.toggle('slim', h < 37); P.classList.toggle('tiny', h < 19);
  }
  // A quick word on the drawing while it is being made. It floats up over the canvas on every screen, and counts for the awards.
  function cheers(d) { d.append(el('div', { className: 'cheers' }, ...[['love', 'I love it'], ['lol', 'It’s hilarious']].map(([k, t]) => press(el('button', { type: 'button', title: t, 'aria-label': t, onclick: () => toHost({ t: 'react', k }), pic: DJ.icons[k] }), view.react === k)))); }
  function cheer(m) {
    if (shown !== 'game' || muted.has(m.by)) return; const e = el('span', { className: m.k, pic: DJ.icons[m.k] }); e.append(nameOf(m.by)); e.style.left = 8 + Math.random() * 70 + '%';
    $('floats').append(e); setTimeout(() => e.remove(), 2400); DJ.sound.play('pop');
  }
  // What somebody just said, next to their name.
  const talkT = new Map();
  function bubble(id, text, kind = '') {
    const li = shown === 'game' && !tall.matches && [...$('players').children].find(l => l.dataset.id === id); if (!li) return;
    const r = li.getBoundingClientRect(), side = getComputedStyle($('players')).display === 'grid'; if (r.right < 10 || r.left > innerWidth - 20) return;
    talkT.get(id)?.remove(); const b = el('div', { className: `bubble ${kind}${side ? ' side' : ''}` }, text); talkT.set(id, b);
    if (side) { b.style.left = r.right + 8 + 'px'; b.style.top = r.top + r.height / 2 + 'px'; } else { b.style.left = Math.max(6, Math.min(innerWidth - 150, r.left + 4)) + 'px'; b.style.top = Math.max(r.bottom + 7, $('board').getBoundingClientRect().top + ($('flash').classList.contains('on') ? 18 + $('flash').offsetHeight : 6)) + 'px'; }
    $('bubbles').append(b); setTimeout(() => b.remove(), 2600);
  }
  // Tap a player: mute them, or ask for them to go.
  const muted = new Set(); let about = null;
  function person(id) {
    const p = player(id); if (!p) return; about = id; const open = DJ.isPublic(code), boss = view.host === me && !open, self = id === me;
    $('cardFace').innerHTML = DJ.face(p.av); $('cardName').textContent = p.name; $('cardNote').textContent = self ? 'That’s you.' : id === view.host && !open ? 'Runs this room.' : p.bot ? 'A computer player.' : '';
    $('cardMute').hidden = self || p.bot; $('cardMute').textContent = muted.has(id) ? 'Hear them again' : 'Mute';
    $('cardGo').hidden = !open || self || p.bot;
    $('cardOut').hidden = self || id === view.host && !open || !boss && (p.bot || !open && view.players.filter(q => q.on && !q.bot).length < 3); $('cardOut').textContent = boss ? 'Remove from the room' : open ? 'Report' : 'Vote to remove';
    if (open && !self && !p.bot) $('cardNote').textContent = 'Reporting hides them for you. Two reports or more, from at least half the room, remove them.';
    $('card').showModal();
  }
  $('cardMute').onclick = () => { if (!muted.delete(about)) muted.add(about); $('card').close(); };
  $('cardOut').onclick = () => {
    if (DJ.isPublic(code)) { muted.add(about); hide(); flash('Reported. You won’t see or hear them.'); }
    toHost({ t: 'kick', who: about }); $('card').close();
  };
  // In a public room, leave this one and find another.
  $('cardGo').onclick = () => { $('card').close(); avoid.add(code); quit(); playAnyone(); };
  // A reported player's drawing is not shown.
  const hide = () => cv.classList.toggle('reported', !!view && muted.has(view.turn));
  $('cardShut').onclick = () => $('card').close();
  let flashT; function flash(t, kind = '') { $('flash').textContent = t; $('flash').dataset.kind = kind; $('flash').classList.add('on'); clearTimeout(flashT); flashT = setTimeout(() => $('flash').classList.remove('on'), 2600); }

  // ---------------- the pen ----------------
  const cv = $('ink'), SIZES = [7, 14, 28, 48, 90];
  const spot = e => {
    const r = $('board').getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * DJ.W, y = (e.clientY - r.top) / r.height * DJ.H;
    if (cv.classList.contains('flip')) { x = DJ.W - x; y = DJ.H - y; }
    if (view.prank?.k === 'quake' && view.ph === 'draw') { x += (Math.random() - .5) * 60; y += (Math.random() - .5) * 60; }
    return [Math.round(x), Math.round(y)];
  };
  function mark(o, drawn) { // add a step to the drawing: on screen now, and to everyone else
    if (!canDraw()) return; const n = ink.log.length, own = view.ph === 'duel';
    if (o.k === 'f') ink.redraw(); // so a fill meets exactly the same edges on every screen
    if (drawn) ink.log.push(o); else ink.push(o);
    if (!own) toHost({ t: 'op', d: did, n, o });
  }
  const flushPen = () => { if (buffer.length) { mark({ k: 'a', p: buffer }, true); buffer = []; } };
  setInterval(flushPen, 50);
  cv.addEventListener('pointerdown', e => {
    if (!canDraw() || pen || (e.button && e.button !== 2)) return; e.preventDefault(); cv.setPointerCapture(e.pointerId); DJ.sound.unlock();
    const p = spot(e), pk = view.ph === 'draw' && view.prank?.k, c = view.ph === 'stroke' ? myPen() : pk === 'colour' ? Math.floor(Math.random() * 14) : tool === 'rub' ? 1 : e.button === 2 ? color2 : color;
    if (tool === 'fill' && free()) return mark({ k: 'f', c, p });
    pen = { id: e.pointerId, x: p[0], y: p[1], len: 0 };
    mark({ k: 'b', c, w: view.ph === 'stroke' ? 14 : pk === 'marker' ? 120 : width, p });
  });
  cv.addEventListener('pointermove', e => {
    if (!pen || e.pointerId !== pen.id) return;
    if (!canDraw()) { pen = null; buffer = []; return; }
    for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
      const [x, y] = spot(q), step = Math.hypot(x - pen.x, y - pen.y); if (step < 4) continue;
      pen.len += step; pen.x = x; pen.y = y; ink.step({ k: 'a', p: [x, y] }); buffer.push(x, y);
      if (buffer.length >= 200) flushPen();
      if (view.ph === 'stroke' && pen.len > 2600) return lift(e);
    }
  });
  const lift = e => {
    if (!pen || e.pointerId !== pen.id) return; const len = pen.len; flushPen(); ink.rest();
    if (len < 4 && free()) mark({ k: 'a', p: [pen.x + 1, pen.y] }); // a single dot
    pen = null; if (view.ph === 'duel' && view.du.tw === 'line' && len > 60) return handIn();
    if (view.ph === 'stroke' && len > 40 && canDraw()) { toHost({ t: 'done', d: did, s: view.fk.step }); sent = view.fk.step; cv.classList.remove('mine'); deck(true); }
  };
  cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
  cv.addEventListener('contextmenu', e => e.preventDefault());
  const redeck = () => { deck(true, player(me)); tip(); };
  addEventListener('keydown', e => {
    if (!free() || !canDraw() || document.querySelector('dialog[open]')) return; const k = e.key.toLowerCase(), tw = view.du?.tw;
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); mark({ k: 'u' }); return; }
    if (e.ctrlKey || e.metaKey || e.altKey || document.activeElement?.id === 'msg') return;
    if (tw === 'line' && !SIZES[k - 1] || tw === 'fat' && SIZES[k - 1]) return;
    if (k === 'b') tool = 'pen'; else if (k === 'e') tool = 'rub'; else if (k === 'f') tool = 'fill'; else if (k === 'u') mark({ k: 'u' }); else if (k === 'c') mark({ k: 'x' });
    else if (SIZES[k - 1]) width = SIZES[k - 1]; else return;
    redeck();
  });
  // The wheel changes the pen size, and a ring shows how big it is.
  $('board').addEventListener('wheel', e => { if (!free() || !canDraw() || view.du?.tw === 'fat') return; e.preventDefault(); const i = SIZES.indexOf(width) + (e.deltaY < 0 ? 1 : -1); if (SIZES[i]) { width = SIZES[i]; redeck(); } }, { passive: false });
  let tipAt = null;
  function tip(e) {
    const t = $('tip'); if (e) tipAt = e.type === 'pointerleave' || e.pointerType !== 'mouse' ? null : [e.clientX, e.clientY];
    t.hidden = !tipAt || !canDraw() || !free() || tool === 'fill'; if (t.hidden) return;
    const r = $('board').getBoundingClientRect(), d = Math.max(4, (view.prank?.k === 'marker' ? 120 : width) / DJ.W * r.width);
    t.style.cssText = `left:${tipAt[0] - r.left}px;top:${tipAt[1] - r.top}px;width:${d}px;height:${d}px;background:${tool === 'rub' ? '#fff' : DJ.COLORS[color]}`;
  }
  for (const k of ['pointermove', 'pointerleave', 'pointerenter']) cv.addEventListener(k, tip);

  // ---------------- chat ----------------
  function chat(m) {
    if (muted.has(m.by) && ['say', 'secret'].includes(m.k)) return;
    if (DJ.isPublic(code) && m.text) m.text = DJ.clean(m.text);
    if (m.by !== me && ['say', 'secret', 'ok'].includes(m.k)) bubble(m.by, m.k === 'ok' ? 'Got it!' : m.text, m.k);
    const li = el('li', { className: m.k === 'prank' ? 'prank-line' : m.k });
    if (['sys', 'close', 'turn', 'word'].includes(m.k)) li.textContent = m.text; else li.append(el('b', {}, nameOf(m.by)), m.k === 'ok' || m.k === 'prank' ? ' ' + m.text : ': ' + m.text);
    if (m.k === 'ok' && m.by !== me) DJ.sound.play('good'); else if (m.k === 'say') DJ.sound.play('pop');
    const box = $('chat'), low = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
    box.append(li); while (box.children.length > 120) box.firstChild.remove(); if (low) box.scrollTop = box.scrollHeight;
  }
  $('say').onsubmit = e => { e.preventDefault(); const t = $('msg').value.trim(); if (t) toHost({ t: 'say', text: t }); $('msg').value = ''; };

  // ---------------- the end: podium, awards, gallery ----------------
  // The end of a run alone: how many, whether it is a record, and what it won.
  function finishRun() {
    $('nextNote').hidden = true;
    const s = view, n = s.run.score, old = keep.get('best') || 0, best = Math.max(old, n), won = DJ.CAST.filter(c => c.need && c.need > old && c.need <= n), next = DJ.CAST.find(c => c.need > best); keep.set('best', best);
    $('winner').textContent = `${n} word${n === 1 ? '' : 's'}`; $('rest').replaceChildren();
    const show = c => el('button', { type: 'button', className: 'prize', onclick: e => { face = [...c.av]; drawFace(); game.players[0].av = face; e.currentTarget.replaceChildren(pic(c), el('b', {}, `You are the ${c.name.toLowerCase()} now`)); } }, pic(c), el('b', {}, `You won the ${c.name.toLowerCase()}`), 'Tap to play as them');
    $('podium').replaceChildren(el('section', { className: 'ran' }, pic({ av: face }), el('p', {}, n > old && old ? `A new best! It was ${old}.` : n > old ? 'Your first score. Now beat it.' : `Your best is ${best}.`), ...won.map(show),
      next ? el('p', { className: 'next' }, el('span', { className: 'pic dim', pic: DJ.face(next.av) }), `Get ${next.need} words to win the ${next.name.toLowerCase()}`) : null));
    $('awards').hidden = !s.awards.length; $('awards').replaceChildren(...s.awards.map(a => el('div', {}, el('b', {}, a.name), `${a.who}, ${a.what}`)));
    gallery(); $('again').hidden = false; $('toLobby').hidden = false; $('toLobby').textContent = 'Start screen'; $('allGif').hidden = !s.gal.length; label();
  }
  function finish() {
    if (view.run) return finishRun(); $('allGif').hidden = false;
    const s = view, top = [...s.players].sort((a, b) => b.score - a.score), boss = s.host === me && !DJ.isPublic(code);
    $('nextNote').hidden = !DJ.isPublic(code);
    $('podium').replaceChildren(...[1, 0, 2].filter(i => top[i]).map(i => el('div', { className: 'p' + (i + 1) }, pic(top[i]), top[i].name, el('div', { className: 'step' }, String(top[i].score)))));
    $('rest').replaceChildren(...top.slice(3).map((p, i) => el('li', {}, `${i + 4}.`, pic(p), `${p.name}, ${p.score}`)));
    $('awards').hidden = !s.awards.length; $('awards').replaceChildren(...s.awards.map(a => el('div', {}, el('b', {}, a.name), `${a.who}, ${a.what}`)));
    const first = top[0], tie = top.filter(p => p.score === first.score).length > 1; $('winner').textContent = tie ? 'It’s a tie!' : first.id === me ? 'You win!' : `${first.name} wins!`;
    gallery(); $('again').hidden = !boss || top.filter(p => p.on).length < 2; $('toLobby').hidden = !boss; $('toLobby').textContent = solo ? 'Change the settings' : 'Back to the room';
  }
  let scratch, galKey = '';
  function gallery() {
    const key = view.gal.map(g => g.did + ':' + arch.has(g.did)).join(); if (key === galKey && $('gallery').children.length) return; galKey = key;
    scratch ??= new DJ.Ink(document.createElement('canvas'));
    $('gallery').replaceChildren(...view.gal.map(g => {
      const c = el('canvas', { width: 420, height: 315 }), log = arch.get(g.did);
      if (log) { scratch.set(log); c.getContext('2d').drawImage(scratch.el, 0, 0, 420, 315); } else toHost({ t: 'gal', d: g.did });
      return el('button', { type: 'button', disabled: !log, onclick: () => film(g, log) }, c, el('span', {}, g.word), el('small', {}, credit(g)));
    }));
  }
  const credit = g => g.fake ? 'by everyone, one line each' : `by ${g.by}`;
  let filmInk, stopFilm, gifFile;
  async function film(g, log) {
    $('film').hidden = false; $('filmAll').hidden = true;
    filmInk ??= new DJ.Ink($('film')); stopFilm?.(); stopFilm = DJ.replay(filmInk, log, 3200, true); gifFile = null;
    $('showWord').textContent = g.word; $('showBy').textContent = credit(g); $('gifNote').textContent = 'Making the GIF…'; $('gifSave').hidden = $('gifShare').hidden = true; $('show').showModal();
    const blob = await DJ.gif(log, g.word, credit(g)), file = new File([blob], `doodlejack-${g.word.replace(/[^\p{L}\p{N}]+/gu, '-')}.gif`, { type: 'image/gif' });
    if ($('showWord').textContent !== g.word || !$('show').open) return;
    gifFile = file;
    $('gifNote').textContent = ''; $('gifSave').hidden = false; $('gifShare').hidden = !navigator.canShare?.({ files: [file] });
  }
  $('allGif').onclick = async () => {
    const all = view.gal.filter(g => arch.has(g.did)); if (!all.length) return;
    // Nine fit. The ones people liked come first, then the latest.
    const list = [...all].sort((a, b) => (b.love + b.lol) - (a.love + a.lol) || b.did - a.did).slice(0, 9).sort((a, b) => a.did - b.did).map(g => ({ word: g.word, log: arch.get(g.did) }));
    stopFilm?.(); gifFile = null; const title = view.run ? 'My whole run' : 'Our whole game', img = $('filmAll'); $('film').hidden = true; img.hidden = false; img.removeAttribute('src');
    $('showWord').textContent = title; $('showBy').textContent = `${list.length} drawing${list.length > 1 ? 's' : ''}, one GIF for the group chat`; $('gifNote').textContent = 'Making the GIF…'; $('gifSave').hidden = $('gifShare').hidden = true; $('show').showModal();
    const file = new File([await DJ.gifAll(list, view.run ? `${view.run.score} words against the clock` : $('winner').textContent)], 'doodlejack-our-game.gif', { type: 'image/gif' });
    if ($('showWord').textContent !== title || !$('show').open) return;
    gifFile = file; const r = new FileReader(); r.onload = () => { img.src = r.result; }; r.readAsDataURL(file);
    $('gifNote').textContent = ''; $('gifSave').hidden = false; $('gifShare').hidden = !navigator.canShare?.({ files: [file] });
  };
  $('gifSave').onclick = async () => {
    if (!gifFile) return;
    const url = URL.createObjectURL(gifFile); el('a', { href: url, download: gifFile.name }).click(); setTimeout(() => URL.revokeObjectURL(url), 9000); $('gifNote').textContent = 'Saved to your downloads.';
  };
  $('gifShare').onclick = () => navigator.share({ files: [gifFile], title: 'Doodlejack' }).catch(() => {});
  $('shut').onclick = () => $('show').close(); $('show').onclose = () => { stopFilm?.(); stopFilm = null; };
  $('again').onclick = () => toHost({ t: 'start' }); $('toLobby').onclick = () => { if (view?.run) quit(); else toHost({ t: 'lobby' }); };

  // ---------------- clock ----------------
  let lastSec = -1;
  setInterval(() => {
    if (!view || shown !== 'game') return;
    const t = performance.now(), s = Math.max(0, Math.ceil((endAt - t) / 1000)), low = s <= 10 && ['duel', 'judge', 'draw', 'stroke', 'vote', 'steal'].includes(view.ph);
    if (s !== lastSec) { lastSec = s; worth(); $('clock').textContent = s; $('clock').classList.toggle('low', low); if (low && s <= 5 && s > 0) DJ.sound.play('tick'); }
    if (['judge', 'reveal'].includes(view.ph) && view.du && wall?.d !== view.did) hangWall();
    inkNote();
    if (coolEnd && t > coolEnd) { coolEnd = 0; view.cool = 0; deck(view.turn === me, player(view.turn)); }
  }, 100);

  // ---------------- home ----------------
  let stopReplay, demoT; const DEMO = ['cat', 'sailing boat', 'snail', 'rocket', 'penguin', 'house'];
  const demoLog = name => DJ.doodles[name].flatMap(s => s.k === 'f' ? [s] : [{ k: 'b', c: s.c, w: s.w, p: s.p.slice(0, 2) }, { k: 'a', p: DJ.hand(s).slice(2) }]);
  let demoInk, demoN = 0;
  function startDemo() {
    stopDemo(); demoInk ??= new DJ.Ink($('demo'));
    const name = DEMO[demoN++ % DEMO.length], c = $('demo'), cap = $('caption'); c.style.transform = ''; cap.textContent = 'Biscuit is drawing. What is it?';
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { demoInk.set(demoLog(name)); cap.textContent = `It’s a ${name}!`; return; }
    stopReplay = DJ.replay(demoInk, demoLog(name), 5200);
    demoT = [setTimeout(() => { c.style.transform = 'rotate(180deg)'; cap.textContent = 'Pickle turned the canvas upside down!'; }, 2400), setTimeout(() => { c.style.transform = ''; }, 6200),
      setTimeout(() => { cap.textContent = `Waffle got it: ${name}!`; }, 6900), setTimeout(startDemo, 9800)];
  }
  function stopDemo() { stopReplay?.(); demoT?.forEach(clearTimeout); demoT = null; }
  const hashCode = () => (location.hash.slice(1).toUpperCase().match(/^[A-Z]{5}$/) || [''])[0];
  function label() { const h = hashCode(); $('go').textContent = h ? `Join room ${h}` : 'Create a room'; $('go').parentElement.classList.toggle('linked', !!h); $('showJoin').textContent = h ? 'Join a different room' : 'Join a room'; showJoin(false); $('play').hidden = !!h; $('code').value = ''; $('code').placeholder = h ? 'Another room code' : 'Room code'; const b = keep.get('best'); $('runBest').textContent = b ? `Your best: ${b}` : 'The computer guesses'; }
  // The code box only appears for somebody who says they want to join.
  const showJoin = on => { $('joinBox').hidden = !on; $('showJoin').setAttribute('aria-expanded', on); };
  $('showJoin').onclick = () => { showJoin($('joinBox').hidden); $('note').textContent = ''; if (!$('joinBox').hidden) $('code').focus(); };
  // Enter joins when a code is being typed, and never opens a new room by mistake.
  for (const id of ['code', 'name']) $(id).addEventListener('keydown', e => { if (e.key !== 'Enter' || $('joinBox').hidden || id === 'name' && !$('code').value.trim()) return; e.preventDefault(); $('join').click(); });
  const drawFace = () => { $('face').innerHTML = DJ.face(face); keep.set('face', face); };
  const PART = ['Shape', 'Colour', 'Eyes', 'Mouth', 'Hat', 'Costume']; let own = false;
  function lookFace() {
    drawFace(); $('lookFace').innerHTML = DJ.face(face); $('lookName').textContent = castName() || 'Your own face';
    const best = keep.get('best') || 0, groups = [...new Set(DJ.CAST.map(c => c.group))];
    $('lookCast').hidden = own; $('lookParts').hidden = !own; press($('tabCast'), !own); press($('tabOwn'), own); $('lookNote').textContent = own ? 'Change any part. A costume goes over your face.' : 'Pick a film type. You can change its colours under “Make your own”.';
    if (!own) { const top = $('lookCast').scrollTop; $('lookCast').replaceChildren(...groups.flatMap(g => [el('h3', {}, g === 'Win these' ? 'Win these alone, in Beat the clock' : g), el('div', { className: 'cast' }, ...DJ.CAST.map((c, i) => c.group !== g ? null : press(el('button', { type: 'button', disabled: c.need > best, onclick: () => { DJ.sound.unlock(); DJ.sound.play('pop'); face = [...c.av]; lookFace(); } }, pic(c), el('span', {}, c.need > best ? `${c.need} words` : c.name)), face[5] === i + 1)).filter(Boolean))])); $('lookCast').scrollTop = top; }
    if (!$('lookParts').children.length) $('lookParts').append(...[5, 4, 2, 3, 1, 0].flatMap(i => {
      const turn = by => () => { DJ.sound.unlock(); DJ.sound.play('pop'); face = PART.map((_, j) => face[j] || 0); const top = keep.get('best') || 0, n = i === 5 ? DJ.CAST.length + 1 : DJ.PARTS[i]; do face[i] = (face[i] % n + by + n) % n; while (i === 5 && DJ.CAST[face[5] - 1]?.need > top); if (i === 4) face[5] = 0; lookFace(); };
      return [el('button', { type: 'button', 'aria-label': `Previous ${PART[i].toLowerCase()}`, onclick: turn(-1) }, '‹'), el('span', {}, PART[i]), el('button', { type: 'button', 'aria-label': `Next ${PART[i].toLowerCase()}`, onclick: turn(1) }, '›')];
    }));
  }
  $('tabCast').onclick = () => { own = false; lookFace(); }; $('tabOwn').onclick = () => { own = true; lookFace(); };
  $('face').onclick = () => { own = !face[5]; lookFace(); $('look').showModal(); };
  $('lookAny').onclick = () => { DJ.sound.unlock(); DJ.sound.play('pop'); face = own ? DJ.newFace() : DJ.anyone(); lookFace(); }; $('lookOk').onclick = () => $('look').close();
  $('enter').onsubmit = e => { e.preventDefault(); const h = hashCode(); if (h) joinLink(h); else open('host'); };
  // A link to a room that has closed opens it again, so old invites keep working.
  async function joinLink(h) { await open('join', h); if (!code && $('note').textContent === WHY.noroom) { $('code').value = ''; await open('host', h); } }
  $('join').onclick = () => { const c = $('code').value.trim().toUpperCase(); if (/^[A-Z]{5}$/.test(c)) open('join', c); else { $('note').textContent = 'A room code has five letters.'; $('code').focus(); } };
  $('play').onclick = playAnyone; $('flag').onclick = () => person(view.turn);
  $('solo').onclick = () => open('solo'); $('run').onclick = runAlone;
  $('leave').onclick = () => quit(); $('logo').onclick = () => { if (shown !== 'home' && (shown !== 'game')) quit(); };
  const muteText = () => { $('mute').textContent = DJ.sound.off ? 'Sound off' : 'Sound on'; press($('mute'), DJ.sound.off); };
  $('mute').onclick = () => { DJ.sound.unlock(); DJ.sound.toggle(); muteText(); };
  addEventListener('hashchange', () => { if (shown === 'home') label(); });
  addEventListener('pointerdown', () => DJ.sound.unlock(), { once: true });
  const fit = () => { const v = window.visualViewport, h = v ? v.height : innerHeight; document.documentElement.style.setProperty('--vh', h + 'px'); document.body.classList.toggle('kb', touch && document.activeElement?.id === 'msg' && h < screenMax() * .75); document.body.classList.toggle('upright', tallest > innerWidth); pack(); if (document.body.classList.contains('kb')) { scrollTo(0, 0); $('chat').scrollTop = 1e6; } };
  // The tallest this page has been at this width. Turning the phone changes the width; a keyboard never does.
  let tallest = 0, wide = 0; const screenMax = () => { if (wide !== innerWidth) { wide = innerWidth; tallest = 0; } return tallest = Math.max(tallest, window.visualViewport?.height || innerHeight); };
  // Some browsers tell the page about a new size before they have it, so look once more a moment later.
  let again; const refit = () => { fit(); clearTimeout(again); again = setTimeout(fit, 150); };
  window.visualViewport?.addEventListener('resize', refit); addEventListener('resize', refit); $('msg').addEventListener('focus', fit); $('msg').addEventListener('blur', () => setTimeout(fit, 200)); screenMax(); fit();

  $('name').value = keep.get('name') || ''; drawFace(); muteText(); label(); startDemo();
  // A refresh in the middle of a game goes straight back in.
  const was = keep.get('room', sessionStorage); if (was && was === hashCode()) {
    // The saved view lets us keep our seat, and carry the game on if we were its host.
    const last = keep.get('view', sessionStorage);
    if (last) { view = last; me = last.me; code = was; hop(); } else joinLink(was);
  }
  DJ.debug = { get view() { return view; }, get game() { return game; }, get log() { return ink.log; }, get port() { return port; }, hop };
}
