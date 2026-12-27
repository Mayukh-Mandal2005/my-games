// The player's side: screens, controls, and running the room when you are its host.
{
  const $ = id => document.getElementById(id), body = document.body;
  const clone = o => JSON.parse(JSON.stringify(o)), wait = ms => new Promise(r => setTimeout(r, ms));
  const keep = {
    get(k, s = localStorage) { try { return JSON.parse(s.getItem('wiy-' + k)); } catch { return null; } },
    set(k, v, s = localStorage) { try { s.setItem('wiy-' + k, JSON.stringify(v)); } catch { /* storage blocked */ } },
  };
  // All text from players goes in as text, never as markup.
  const el = (tag, props = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) if (k in e) e[k] = v; else e.setAttribute(k, v);
    e.append(...kids.filter(k => k != null && k !== false)); return e;
  };
  const pic = p => el('div', { className: 'pic' }, el('img', { src: WY.face(p.av), alt: '' }));
  const press = (b, on) => (b.setAttribute('aria-pressed', on), b);
  const { SPOTS, GATE, SPEED, REACH } = WY;

  let face = keep.get('face'); if (!Number.isInteger(face) || face < 0 || face >= WY.LOOKS) face = Math.floor(Math.random() * WY.LOOKS);
  let view = null, me = null, code = null, endAt = 0;
  let game = null, bots = null, port = null, conns = null, solo = false, stopLoop = null, missed = 0, joinTok = null, hopping = false;
  const scene = new WY.Scene($('view'));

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
  const myName = () => $('name').value.trim() || 'Player';

  function runHost(p, from) {
    port = p; conns = new Map(); const seen = new Map(), banned = new Set();
    game = new WY.Game({ max: WY.config.maxPlayers, rate: 100, cast: m => { onMessage(m); if (p && conns.size) p.send([...conns.values()], m); }, send: (id, m) => { if (id === me) { const c = clone(m); queueMicrotask(() => onMessage(c)); } else { const c = conns.get(id); if (c !== undefined) p?.send(c, m); } } });
    bots = new WY.Bots(game);
    if (from) game.adopt(from, me, token()); else me = game.add({ name: myName(), av: face, tok: token() }).id;
    const who = c => { for (const [id, x] of conns || []) if (x === c) return id; };
    game.onkick = q => { if (q.tok) banned.add(q.tok); const c = conns.get(q.id); if (c !== undefined) p?.send(c, { t: 'no', why: 'removed' }); conns.delete(q.id); };
    if (p) {
      p.onmsg = (c, m) => {
        if (!game) return; // we have just left
        seen.set(c, Date.now());
        if (m.t === 'hello') {
          if (who(c)) return;
          if (banned.has(m.tok)) return p.send(c, { t: 'no', why: 'removed' });
          let q = game.players.find(q => q.tok && q.tok === m.tok) || game.players.find(q => q.id === m.id && !q.tok && !q.bot && !q.on);
          if (q) q.tok = m.tok; else q = game.add({ name: m.name, av: m.av, tok: m.tok });
          if (!q) return p.send(c, { t: 'no', why: 'full' });
          conns.set(q.id, c); p.send(c, { t: 'welcome', id: q.id }); if (!q.on) game.back(q.id);
          game.flush(); p.send(c, { t: 'v', s: game.view(q.id) }); return;
        }
        const id = who(c); if (!id) return;
        if (m.t === 'bye') { conns.delete(id); game.leave(id); game.flush(); } else game.handle(id, m);
      };
      p.onleave = c => { const id = who(c); if (id) { conns.delete(id); game.leave(id); game.flush(); } };
      p.onlost = () => stepDown();
    }
    stopLoop = every(50, () => {
      bots.tick(); game.tick();
      for (const [id, c] of conns) if (Date.now() - (seen.get(c) || 0) > 75000) { conns.delete(id); game.leave(id); }
    });
    game.flush();
  }
  // Someone else holds this room now (or the relay dropped us): come back as a player.
  function stepDown() { stopHost(); hop(); }
  function stopHost() { stopLoop?.(); stopLoop = null; game = bots = conns = null; }

  async function connect() {
    const p = await WY.net().join(code); port = p; missed = 0;
    await new Promise((ok, no) => {
      const t = setTimeout(() => { p.close(); no(Object.assign(new Error(), { code: 'offline' })); }, 9000);
      p.onmsg = m => {
        if (m.t === 'no') { clearTimeout(t); p.close(); no(Object.assign(new Error(), { code: m.why })); }
        if (m.t === 'welcome') { clearTimeout(t); me = m.id; p.onmsg = onMessage; ok(); }
      };
      p.onclose = () => { clearTimeout(t); no(Object.assign(new Error(), { code: 'offline' })); };
      p.send({ t: 'hello', name: myName(), av: face, tok: token(), id: me });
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
    await wait(500); // let the old room close first
    while (Date.now() - t0 < 80000 && code === room) {
      try { await connect(); return done(); } catch (e) {
        if (['full', 'removed'].includes(e.code)) { done(); return quit(WHY[e.code]); }
        if (e.code === 'noroom' && last && Date.now() - t0 > rank * 4000) {
          try { const p = await WY.net().host(room); if (code !== room) { p.close(); return done(); } runHost(p, last); return done(); } catch { /* somebody was quicker: join them */ }
        }
      }
      await wait(1000);
    }
    done(); if (code === room) quit(WHY.offline);
  }
  const WHY = {
    noroom: 'That room is not open. Check the code, or start your own room.', full: 'That room is full.', removed: 'The host removed you from that room.',
    offline: 'Could not connect. Check your internet. If it works, we are very busy right now, so try again later.', blocked: 'Your network blocked the connection. Try mobile data or another Wi-Fi.',
  };
  const newCode = () => Array.from({ length: 5 }, () => 'BCDFGHJKLMNPQRSTVWXZ'[Math.floor(Math.random() * 20)]).join('');
  const busy = on => { for (const b of $('enter').querySelectorAll('button')) b.disabled = on; };

  async function open(kind, want, from) { // from: what this tab last saw of the room, after a refresh
    WY.sound.unlock(); keep.set('name', $('name').value.trim()); $('note').textContent = ''; view = null; me = from?.me || null;
    solo = kind === 'solo'; code = want || newCode();
    if (solo) { code = null; runHost(null); for (let i = 0; i < 4; i++) WY.addBot(game); game.start(); game.flush(); return; }
    busy(true); $('note').textContent = kind === 'join' ? 'Joining…' : 'Opening your room…';
    try {
      if (kind === 'join') await connect();
      else for (let i = 0; ; i++) try { runHost(await WY.net().host(code), from); break; } catch (e) { if (e.code !== 'taken' || i > 3) throw e; if (want) { await connect(); break; } code = newCode(); }
      $('note').textContent = ''; keep.set('room', code, sessionStorage); setHash(code);
      navigator.wakeLock?.request('screen').catch(() => {});
    } catch (e) { port?.close(); port = null; code = null; $('note').textContent = WHY[e.code] || WHY.offline; if (e.code === 'noroom') { $('code').value = want; } }
    busy(false);
  }
  const setHash = h => { try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch { /* not allowed here */ } };
  function quit(why = '') {
    if (game) for (const [, c] of conns) port?.send(c, { t: 'bye' }); else port?.send({ t: 'bye' });
    const p = port; port = null; code = null; stopHost(); setTimeout(() => p?.close(), 150);
    view = null; me = null; solo = false; keep.set('room', null, sessionStorage); keep.set('seen', null, sessionStorage); setHash(''); label(); $('note').textContent = why; screen('home'); startDemo();
  }
  addEventListener('pagehide', () => { if (game && conns) for (const [, c] of conns) port?.send(c, { t: 'bye' }); else port?.send({ t: 'bye' }); });
  addEventListener('pageshow', e => { if (e.persisted && code) location.reload(); });

  setInterval(() => { // heartbeat: notices a lost host, and repairs anything missed
    if (!port || game || hopping || !me) return;
    if (++missed > 5) return hop();
    port.send({ t: 'ping?', v: view?.v });
  }, 2500);

  // ---------------- messages from the host ----------------
  function onMessage(m) {
    missed = 0;
    switch (m.t) {
      case 'v': onView(m.s); break;
      case 's': if (view && !demo) scene.snap(m); break;
      case 'fx': if (view && !demo) effect(m); break;
      case 'do': doing = m.s < 0 ? null : { s: m.s, at: performance.now(), ms: m.ms }; break;
      case 'bye': hop(); break;
      case 'no': quit(WHY[m.why]); break;
    }
  }
  const player = id => view?.players.find(p => p.id === id), nameOf = id => id === me ? 'You' : player(id)?.name || 'Someone';
  let old = {}, doing = null, evEnd = 0;
  function onView(s) {
    old = view || {}; view = s; me = s.me; if (code) keep.set('seen', { code, s }, sessionStorage); endAt = performance.now() + s.left;
    const fresh = old.ph !== s.ph || old.round !== s.round, play = ['ready', 'play', 'reveal', 'pause'].includes(s.ph);
    if (fresh) { $('flash').classList.remove('on'); flashTill = 0; }
    if (play && demo) stopDemo(); if (!play && !demo) startDemo();
    screen({ lobby: 'lobby', over: 'end' }[s.ph] || 'game'); body.dataset.phase = s.ph;
    if (s.ph === 'lobby') return lobby(); if (s.ph === 'over') { if (fresh) WY.sound.play('win'); return finish(); }
    if (s.ph === 'pause') { if (fresh) flash('The host left. The round starts again in a moment.', false, 5500); return; }
    if (fresh && s.ph === 'ready') { scene.reset(); own = null; target = -1; doing = null; WY.sound.play('start'); }
    Object.assign(scene, { looks: s.looks, sp: s.sp, vip: s.vip, names: Object.fromEntries(s.players.map(p => [p.id, p.id === me ? 'You' : p.name])) });
    if (s.cid !== scene.me) { scene.me = s.cid; own = null; target = -1; hold = null; moveTo = null; }
    if (fresh && s.ph === 'ready') roleCard();
    if (fresh && s.ph === 'play') { scene.meTag = performance.now() + 6000; WY.sound.play('pop'); if (s.role === 'cousin') flash('The round has started. Help Aunty until the next one.', false, 4000); }
    if (s.ev && !old.ev) event(s.ev); evEnd = s.ev ? performance.now() + s.ev.left : 0; scene.ev = s.ev?.k || null;
    if (!s.ev && old.ev && s.ph === 'play') { $('act').classList.remove('now'); if (dancing) dance(false); }
    if (s.role === 'crasher' && s.tasks.length && s.tasks.every(t => t.done) && !old.tasks?.every(t => t.done)) flash('That’s everything! Now slip out of the gate.', true, 3500);
    if (fresh && s.ph === 'reveal') reveal(); hud(); buttons(); const box = $('side').getBoundingClientRect(); scene.block = [box.right, box.bottom]; $('flash').style.top = `max(21%, ${Math.round(box.bottom + 10)}px)`;
  }
  const touch = matchMedia('(pointer: coarse)').matches;
  let shown = 'home';
  function screen(s) { shown = s; body.dataset.screen = s; $('where').textContent = s === 'home' ? '' : solo ? '' : s === 'game' ? `Room ${code}` : ''; if (s === 'home') body.dataset.phase = ''; }

  // ---------------- the show behind the menus: a round played by the computer ----------------
  let demo = null;
  function startDemo() {
    if (demo) return; scene.reset(); own = null; WY.sound.mode('soft'); const g = new WY.Game({ send() {}, cast: m => { if (!demo) return; if (m.t === 's') scene.snap(m); else effect(m, true); } }), b = new WY.Bots(g);
    for (let i = 0; i < 5; i++) WY.addBot(g); let r = 0;
    demo = { g, t: setInterval(() => {
      if (document.hidden) { g.last = g.now(); return; } if (g.phase === 'lobby' || g.phase === 'over') { g.phase = 'lobby'; g.start(); } if (g.phase === 'ready' || g.phase === 'reveal') g.end = Math.min(g.end, g.now() + 2500);
      b.tick(); g.tick(); if (r !== g.round + g.phase) { r = g.round + g.phase; if (g.phase === 'ready') scene.reset(); }
      Object.assign(scene, { looks: g.looks, sp: g.sp, vip: g.vip, ev: g.ev?.k === 'dark' ? null : g.ev?.k, names: Object.fromEntries(g.players.map(p => [p.id, p.role === 'aunty' ? 'Aunty' : p.name])) });
    }, 50) };
  }
  function stopDemo() { clearInterval(demo?.t); demo = null; scene.reset(); }

  // ---------------- lobby ----------------
  const link = () => (WY.config.shareBase || location.href.split('#')[0]) + '#' + code;
  function lobby() {
    const s = view, boss = s.host === me, people = s.players;
    document.querySelector('.invite').hidden = solo; $('codeBig').textContent = code || '';
    $('share').hidden = !navigator.share;
    $('crowdTitle').textContent = people.length === 1 ? 'Just you so far' : `${people.length} players`;
    $('crowd').replaceChildren(...people.map(p => el('li', {}, pic(p), p.name, el('small', {}, p.id === me ? 'You' : p.id === s.host ? 'Host' : p.bot ? 'Computer' : ''),
      boss && p.id !== me ? el('button', { type: 'button', onclick: () => toHost({ t: 'kick', who: p.id }) }, 'Remove') : null)));
    $('addBot').hidden = !boss || people.length >= WY.config.maxPlayers;
    const c = s.cfg, opt = (title, k, list, note) => el('fieldset', { disabled: !boss }, el('legend', {}, title),
      el('div', { className: 'set' }, ...list.map(([v, text]) => press(el('button', { type: 'button', onclick: () => toHost({ t: 'cfg', c: { ...c, [k]: v } }) }, text), c[k] === v))), note ? el('p', {}, note) : null);
    $('opts').replaceChildren(opt('Guests to hide among', 'crowd', [[30, '30'], [45, '45'], [60, '60']], 'More guests make it harder for Aunty.'), opt('Time for each round', 'secs', [[90, '90 s'], [120, '2 min'], [180, '3 min']]),
      opt('Dances, photos and power cuts', 'events', [[true, 'On'], [false, 'Off']], 'When the DJ says dance, dance. Whoever doesn’t looks suspicious.'));
    $('start').hidden = !boss; $('start').disabled = people.length < 2;
    $('startNote').textContent = !boss ? 'The host starts the game.' : people.length < 2 ? 'You need at least one more player.' : people.length < 4 ? 'It’s best with four or more. Computer players can fill in.' : '';
  }
  $('start').onclick = () => toHost({ t: 'start' }); $('addBot').onclick = () => toHost({ t: 'bot' });
  $('copy').onclick = async () => {
    try { await navigator.clipboard.writeText(link()); $('copy').textContent = 'Link copied'; } catch { $('inviteText').textContent = link(); $('copy').textContent = 'Copy it from above'; }
    setTimeout(() => { $('copy').textContent = 'Copy the link'; }, 2500);
  };
  $('share').onclick = () => navigator.share({ title: 'Who Invited You?', text: 'Come and crash a wedding with me', url: link() }).catch(() => {});

  // ---------------- the start and end of a round ----------------
  const count = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
  function roleCard() {
    const s = view, r = s.role, k = { aunty: 'aunty', cousin: 'cousin' }[r] || '', look = s.looks[s.cid] ?? 0;
    WY.portrait($('who'), look, k); const boss = s.players.find(p => p.id === s.hunters[0]);
    $('roleName').textContent = r === 'aunty' ? 'You are Aunty' : r === 'cousin' ? 'You are helping Aunty' : 'You crashed this wedding';
    const lines = r === 'aunty' ? [`${count(s.mates, 'gatecrasher is', 'gatecrashers are')} hiding among the guests. Watch who acts odd.`, 'Walk up to somebody and ask “Who invited you?”', 'Get it wrong five times and you lose.']
      : r === 'cousin' ? ['Tap a guest to point them out.'] : [`This is you. ${boss?.name || 'Somebody'} is Aunty, so act like a guest.`, `Play the ${s.tasks.length} pranks on your list. Just stand at the spot for a few seconds.`, 'Then slip out of the gate.'];
    $('roleText').replaceChildren(...lines.map(t => el('li', {}, t)));
  }
  function reveal() {
    const s = view, crew = s.players.filter(p => p.crew), got = crew.filter(p => p.st === 'caught').length; WY.sound.play(s.why === 'patience' || !got ? 'away' : 'win'); hold = null; moveTo = null;
    $('revTitle').textContent = { patience: 'Aunty lost her patience!', time: 'The party is over!', nohunter: 'Aunty went home!' }[s.why] || (got === crew.length ? 'Every gatecrasher was caught!' : 'The gatecrashers are gone!');
    const say = { caught: 'was caught', away: 'got away', left: 'stayed hidden' };
    $('revList').replaceChildren(...[...s.players].sort((a, b) => b.delta - a.delta).map(p => el('li', {}, pic(p), el('span', {}, p.id === me ? 'You' : p.name, el('br'), el('small', {}, s.hunters.includes(p.id) ? `Aunty, ${got} caught` : p.crew ? `${p.id === me && p.st === 'caught' ? 'were caught' : say[p.st] || ''}, ${count(p.pranks, 'prank')}` : 'helped')), el('span', { className: 'plus' }, '+' + p.delta))));
    scene.tags = s.who.filter(w => player(w.p)?.st === 'left').map(w => ({ c: w.c, text: `${nameOf(w.p)}!` })); scene.marks = []; const t = scene.tags[0]; showing = t ? t.c : -1;
  }
  let showing = -1;
  function finish() {
    const s = view, top = [...s.players].sort((a, b) => b.score - a.score), boss = s.host === me;
    $('winner').textContent = top[0].id === me ? 'You win the wedding!' : `${top[0].name} wins the wedding!`;
    $('podium').replaceChildren(...top.map(p => el('li', {}, pic(p), p.id === me ? 'You' : p.name, el('span', { className: 'plus' }, String(p.score)))));
    $('awards').replaceChildren(...s.awards.map(a => el('li', {}, el('b', {}, a.name), `${a.who}, ${a.what}`)));
    $('again').hidden = $('toLobby').hidden = !boss; $('toLobby').textContent = solo ? 'Change the settings' : 'Back to the room';
  }
  $('again').onclick = () => toHost({ t: 'start' }); $('toLobby').onclick = () => toHost({ t: 'lobby' });

  // ---------------- what you see while playing ----------------
  let flashT, flashTill = 0, flashBig = false;
  function flash(t, loud = false, ms = 2600) { if (flashBig && !loud && performance.now() < flashTill) return; flashBig = loud; flashTill = performance.now() + ms; const f = $('flash'); f.textContent = t; f.className = loud ? 'on loud' : 'on'; clearTimeout(flashT); flashT = setTimeout(() => { f.classList.remove('on'); }, ms); }
  function event(e) {
    WY.sound.play(e.k); const a = view.role === 'aunty' || view.role === 'cousin';
    if (e.k === 'dance') flash(a ? 'Dance time! Who isn’t dancing?' : 'Dance time! Dance with everyone!', true, 3200); if (e.k === 'photo') flash(a ? 'Photo! Who is still moving?' : 'Photo! Stand still!', true, 3200); if (e.k === 'dark') flash(a ? 'Power cut! You can’t accuse in the dark' : 'Power cut! Now is your chance', true, 3000);
    if (e.k === 'dance' && view.role === 'crasher') $('act').classList.add('now');
  }
  function effect(m, quiet = false) {
    const t = performance.now(), spot = SPOTS[m.s];
    if (m.k === 'prank' && spot) { scene.mess[m.s] = t + 13500; scene.burst(spot.x, spot.y - 50, 18); if (!quiet) { flash(spot.done); WY.sound.play('prank'); if (spot.k === 'dj') { badSong = t + 6000; } news.push({ s: m.s, till: t + 7000 }); } }
    if (m.k === 'wrong') { scene.say(m.c, m.say, 3200); const by = Object.keys(scene.sp).find(i => scene.sp[i].p === m.by); if (by != null) scene.say(+by, 'Who invited you?', 1300, true); scene.shake = 5; if (!quiet) { WY.sound.play('wrong'); if (m.by === me) flash('That was a real guest. How embarrassing!'); } }
    if (m.k === 'caught') { scene.gone.push({ x: m.x, y: m.y, look: m.look, at: t }); scene.says.push({ at: { x: m.x, y: m.y }, text: m.say, till: t + 2400 }); scene.burst(m.x, m.y, 40); scene.shake = 9; if (!quiet) { WY.sound.play('caught'); flash(m.who === me ? 'Caught! Now you’re helping Aunty. Tap a guest to point at them.' : `${nameOf(m.by)} caught ${m.who === me ? 'you' : player(m.who)?.name || 'a gatecrasher'}!`, m.who === me || m.by === me, m.who === me ? 4500 : 3000); } }
    if (m.k === 'away' && !quiet) { WY.sound.play('away'); flash('A gatecrasher slipped out of the gate!'); }
    if (m.k === 'mine') { WY.sound.play('mine'); doing = null; } if (m.k === 'out') { flash('You got away! +200', true, 3500); scene.burst(GATE.x, GATE.y, 50); }
    if (m.k === 'point') { scene.say(m.c, 'Look at this one!', 2600, true); if (!quiet) WY.sound.play('point'); }
  }
  let news = [], badSong = 0;
  const CUP = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 11h19v7a9 9 0 0 1-9 9h-1a9 9 0 0 1-9-9z" fill="#fff1d6"/><path d="M23 13h2a4 4 0 0 1 0 8h-3" fill="none" stroke="#fff1d6" stroke-width="3"/><path d="M6 13h15v2H6z" fill="#b8652a"/><path d="M10 7q-2-2 0-4M16 7q-2-2 0-4" fill="none" stroke="#fff1d6" stroke-width="2" stroke-linecap="round"/></svg>';
  function hud() {
    const s = view, side = $('side'); side.replaceChildren(); $('round').textContent = `Round ${s.round} of ${s.rounds}`; const free = s.players.filter(p => p.crew && !p.st && p.on).length;
    if (s.role === 'crasher') { const all = s.tasks.every(t => t.done), list = el('ul'); for (const t of s.tasks) list.append(el('li', { className: t.done ? 'done' : '' }, SPOTS[t.s].task)); if (all) list.append(el('li', {}, 'Slip out of the gate')); side.append(el('b', {}, 'Your secret list'), list); }
    else { const cups = el('div', { className: 'cups', role: 'img', 'aria-label': `${s.patience} of 5 cups of patience left` }); for (let i = 0; i < 5; i++) { const c = el('span', { className: i < s.patience ? '' : 'out' }); c.innerHTML = CUP; cups.append(c); } side.append(el('b', {}, 'Aunty’s patience'), cups, el('span', {}, `${count(free, 'gatecrasher')} left`)); }
  }
  let dancing = false;
  // One line that always says what to do next.
  const near = list => list.reduce((a, b) => { const d = q => Math.hypot(SPOTS[q.s].x - own.x, (SPOTS[q.s].y - own.y) * 1.3); return !a || d(b) < d(a) ? b : a; }, null);
  let nextJob = null, lastJob = null;
  function coach(t) {
    const s = view, r = s.role, tap = touch ? 'Tap' : 'Click'; nextJob = null; if (!own) return '';
    if (r === 'cousin') return s.st === 'caught' ? `You were caught. ${tap} guests who act odd, to help Aunty` : s.st === 'away' ? `You got away! ${tap} guests who act odd, to help Aunty` : `${tap} guests who act odd, to help Aunty`;
    if (r === 'aunty') {
      if (scene.cs[scene.me]?.stun) return 'Oops, a real guest! One cup of patience gone';
      if (scene.aim >= 0 && target >= 0) return 'Is it this one? Ask, if you’re sure';
      if (news.length) return `Prank at the ${SPOTS[news[news.length - 1].s].name}! Who is walking away?`;
      return `${tap} a guest who acts odd, then ask them`;
    }
    const left = s.tasks.filter(x => !x.done); nextJob = !left.length ? null : own.moving && left.some(x => x.s === lastJob) ? lastJob : near(left).s; lastJob = nextJob;
    if (s.ev?.k === 'dance') return dancing ? 'Good, keep dancing' : 'Everyone is dancing! Press Dance';
    if (s.ev?.k === 'photo') return own.moving ? 'Stop! Stand still for the photo' : 'Good, stay still';
    const here = doing || (!own.moving && left.find(x => WY.at(own, SPOTS[x.s]))); // the host needs a moment to see us arrive
    if (here) return `Stay here… ${SPOTS[here.s]?.task.toLowerCase() || ''}`;
    const aunty = Object.entries(s.sp).some(([i, x]) => { const q = scene.cs[i]; return x.k === 'aunty' && q && Math.hypot(q.x - own.x, q.y - own.y) < 190; });
    if (aunty && dancing) return 'Aunty is close. Dancing guests look innocent';
    if (aunty) return 'Aunty is close! Stroll or dance like a guest';
    if (dancing) return `Next: ${tap.toLowerCase()} the yellow mark to walk there`;
    if (nextJob == null) return own.moving ? 'Walk, don’t panic. The gate is your way out' : `All done! ${tap} the yellow mark to leave by the gate`;
    return own.moving ? `${SPOTS[nextJob].name}: ${SPOTS[nextJob].task.toLowerCase()}` : `${tap} the yellow mark: ${SPOTS[nextJob].task.toLowerCase()}`;
  }
  function buttons() {
    const a = $('act'), r = view?.role; a.hidden = view?.ph !== 'play' || r === 'cousin'; a.textContent = r === 'aunty' ? 'Who invited you?' : dancing ? 'Stop dancing' : 'Dance'; a.classList.toggle('on', r === 'crasher' && dancing); if (r !== 'crasher') a.classList.remove('now');
    $('skip').hidden = !(view?.idle && view.host === me); $('skip').textContent = view?.round < view?.rounds ? 'Skip to the next round' : 'Skip to the end';
  }

  // ---------------- moving ----------------
  // You move at once on your own screen. The host is told each corner you turn and walks the same line.
  let own = null, target = -1, hold = null, moveTo = null, keys = new Set(), sentAt = 0, chaseAt = 0, idleAt = 0, wantDir = -1;
  const live = () => view?.ph === 'play' && own && !scene.cs[scene.me]?.stun;
  const tell = extra => { sentAt = performance.now(); toHost({ t: 'mv', p: [Math.round(own.x * 10) / 10, Math.round(own.y * 10) / 10], d: -1, ...extra }); };
  const stopDance = () => { if (dancing) { dancing = false; buttons(); } };
  function go(x, y) { if (!live()) return; stopDance(); own.q = WY.path(own.x, own.y, x, y); own.d = wantDir = -1; tell({ q: own.q.map(p => p.map(Math.round)) }); }
  function steer(d) { // d: one of 16 directions, or -1 to stop
    if (!live() || (d === own.d && !own.q.length)) return; const t = performance.now();
    if (d >= 0 && own.d >= 0 && t - sentAt < 95) return; stopDance(); own.q = []; own.d = d; tell({ d });
  }
  function dance(on) { if (!live() || view.role !== 'crasher') return; if (on) { hold = moveTo = null; own.q = []; if (own.d >= 0) steer(-1); } dancing = on; $('act').classList.remove('now'); toHost({ t: 'dance', on }); buttons(); }
  const guest = i => !view.sp[i] && !view.vip.includes(i) && i !== scene.me;
  function act() {
    if (!live()) return; if (view.role === 'crasher') return dance(!dancing);
    if (view.role === 'aunty' && scene.aim >= 0) { if (view.ev?.k === 'dark') return flash('You can’t see their face in the dark'); toHost({ t: 'acc', c: scene.aim }); target = -1; own.q = []; own.d = -1; hold = null; WY.sound.play('pop'); }
  }
  $('skip').onclick = () => toHost({ t: 'skip' });
  $('act').onclick = e => { act(); e.currentTarget.blur(); };
  const cv = $('view');
  cv.addEventListener('pointerdown', e => {
    WY.sound.unlock(); if (e.button || !live() || hold) return; e.preventDefault(); document.activeElement?.blur();
    const r = view.role, pin = r === 'crasher' && (scene.pins || []).find(p => Math.hypot(p.x - e.clientX, p.y - e.clientY) < 30);
    if (pin) { const to = pin.s < 0 ? GATE : SPOTS[pin.s], off = k => (Math.random() - .5) * to[k] * .8; target = -1; go(to.x + off('rx'), to.y + off('ry')); moveTo = own.q[own.q.length - 1]; lastJob = pin.s; return; }
    const hit = r === 'crasher' ? -1 : scene.hit(e.clientX, e.clientY, guest);
    if (hit >= 0 && r === 'cousin') { toHost({ t: 'point', c: hit }); return; }
    if (hit >= 0) { if (hit === scene.aim && target === hit) return act(); target = hit; chaseAt = 0; return; }
    target = -1; try { cv.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } hold = { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now(), drag: false }; const [x, y] = scene.at(e.clientX, e.clientY); go(x, y); moveTo = own.q[own.q.length - 1];
  });
  cv.addEventListener('pointermove', e => { if (hold?.id === e.pointerId) { hold.x = e.clientX; hold.y = e.clientY; } });
  const lift = e => { if (hold?.id !== e.pointerId) return; const h = hold; hold = null; if (h.drag) steer(-1); };
  cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift); cv.addEventListener('contextmenu', e => e.preventDefault());
  const KEY = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
  addEventListener('keydown', e => {
    if (shown !== 'game' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Space' || e.code === 'Enter') { if (document.activeElement?.tagName === 'BUTTON' && document.activeElement !== $('act')) return; e.preventDefault(); if (!e.repeat) act(); return; }
    const k = KEY[e.code]; if (k) { e.preventDefault(); keys.add(k); target = -1; }
  });
  addEventListener('keyup', e => { const k = KEY[e.code]; if (k) keys.delete(k); }); addEventListener('blur', () => keys.clear());
  const aimAt = (dx, dy) => (Math.round(Math.atan2(dy, dx) / (Math.PI / 8)) + 16) % 16;

  function control(t, dt) {
    const late = scene.late?.[scene.me]; if (!late || view.ph !== 'play') { own = null; scene.own = null; return; }
    if (!own) { own = { x: late.x, y: late.y, q: [], d: -1, left: late.left, moving: false }; idleAt = t; dancing = false; buttons(); }
    if (late.stun) { own.q = []; own.d = -1; hold = null; }
    const kx = keys.has('r') - keys.has('l'), ky = keys.has('d') - keys.has('u');
    if (kx || ky) { hold = null; moveTo = null; steer(aimAt(kx, ky)); wantDir = 1; } else if (wantDir === 1) { steer(-1); if (own.d < 0) wantDir = -1; }
    if (hold && t - hold.at > 240) { const [x, y] = scene.at(hold.x, hold.y), dx = x - own.x, dy = y - own.y; hold.drag = true; if (Math.hypot(dx, dy) > 26) steer(aimAt(dx, dy)); else if (own.d >= 0) steer(-1); moveTo = null; }
    if (target >= 0) { const g = scene.cs[target]; if (!g || g.gone || view.vip.includes(target)) target = -1; else if (t > chaseAt) { chaseAt = t + 350; const l = Math.hypot(g.x - own.x, g.y - own.y); if (l > 80) go(g.x, g.y); else if (own.q.length) steer(-1), own.q = []; } moveTo = null; }
    const k = view.sp[scene.me]?.k || 'guest', was = own.moving; WY.walk(own, SPEED[k] * dt); if (own.moving || was) idleAt = t; if (!own.q.length) moveTo = null;
    const gap = Math.hypot(late.x - own.x, late.y - own.y); // the host has the last word
    if (gap > 330) { own.x = late.x; own.y = late.y; own.q = []; own.d = -1; } else if (t - idleAt > 700 && gap > 2 && !late.moving) { const f = Math.min(1, dt * 5); own.x += (late.x - own.x) * f; own.y += (late.y - own.y) * f; }
    scene.own = { x: own.x, y: own.y, left: own.left, moving: own.moving, dance: dancing };
  }

  // ---------------- every frame ----------------
  let last = performance.now(), sec = -1, aunt = 0;
  function frame(t) {
    requestAnimationFrame(frame); const dt = Math.min(.25, Math.max(0, (t - last) / 1000)); last = t; t = performance.now();
    if (demo) {
      const wide = innerWidth > 760, a = +Object.keys(demo.g.sp)[0] || 0, q = scene.cs[a]; scene.shift = shown === 'home' ? wide ? [Math.min(260, innerWidth * .17), 0] : [0, -innerHeight * .24] : [0, 0]; scene.marks = []; scene.aim = -1; scene.reach = 0; scene.ring = 0; scene.goal = null; scene.delay = 170;
      if (q) scene.follow(q.x, q.y, dt * .3);
    } else if (view) {
      control(t, dt); const c = own || scene.cs[scene.me], s = view, on = s.ph === 'play'; scene.shift = [0, s.ph === 'reveal' ? -innerHeight * .2 : 0]; scene.delay = 170;
      const f = s.ph === 'reveal' && showing >= 0 ? scene.cs[showing] : c; if (f) scene.follow(f.x, f.y, dt, scene.fresh !== s.round + s.ph.slice(0, 1) && s.ph === 'ready'); scene.fresh = s.round + s.ph.slice(0, 1);
      scene.goal = on ? moveTo : null; scene.reach = on && s.role === 'aunty' ? REACH : 0; scene.padTop = innerWidth <= 760 ? 190 : 120; scene.padBottom = innerHeight <= 520 ? 70 : 170; news = news.filter(n => n.till > t);
      scene.marks = !on ? [] : s.role === 'crasher' ? (s.tasks.every(x => x.done) ? [{ s: -1, hot: true, x: GATE.x, y: GATE.y - 20, lift: 40, f: '#0c8f86', text: 'Way out' }] : s.tasks.filter(x => !x.done).sort((a, b) => (a.s === nextJob) - (b.s === nextJob)).map(({ s: i }) => ({ s: i, hot: i === nextJob, x: SPOTS[i].x, y: SPOTS[i].y - 10, lift: 50, f: '#3d0a2b', text: SPOTS[i].name }))) : news.map(({ s: i }) => ({ x: SPOTS[i].x, y: SPOTS[i].y - 10, lift: 50, f: '#3d0a2b', text: SPOTS[i].name }));
      if (on && s.role === 'aunty' && c) { let best = -1, bd = REACH; scene.cs.forEach((q, i) => { if (q.gone || !guest(i)) return; const l = Math.hypot(q.x - c.x, q.y - c.y); if (i === target ? l < REACH : target < 0 && l < bd) { bd = i === target ? -1 : l; best = i; } }); scene.aim = best; $('act').disabled = best < 0 || !!scene.cs[scene.me]?.stun; if (target >= 0 && best < 0) scene.aim = target, $('act').disabled = true; }
      else { scene.aim = -1; $('act').disabled = false; }
      if (on) { const say = coach(t); if (say !== $('tip').textContent) $('tip').textContent = say; }
      scene.ring = on && doing ? (t - doing.at) / doing.ms : 0;
      const left = Math.max(0, Math.ceil((endAt - t) / 1000)); if (left !== sec) { sec = left; $('clock').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; $('clock').classList.toggle('low', left <= 15); if (on && left <= 5 && left > 0) WY.sound.play('tick'); $('roleWait').textContent = s.ph === 'ready' ? `Starting in ${left}` : ''; }
      WY.sound.mode(s.ev?.k || (badSong > t ? 'bad' : 'soft'));
    }
    scene.draw(t, dt);
  }

  // ---------------- home ----------------
  const hashCode = () => (location.hash.slice(1).toUpperCase().match(/^[A-Z]{5}$/) || [''])[0];
  function label() { const h = hashCode(); $('go').textContent = h ? `Join room ${h}` : 'Start a room'; $('code').value = ''; $('code').placeholder = h ? 'Another room code' : 'Room code'; }
  const drawFace = () => { $('face').replaceChildren(el('img', { src: WY.face(face), alt: '' })); keep.set('face', face); };
  $('face').onclick = () => { WY.sound.unlock(); WY.sound.play('pop'); face = Math.floor(Math.random() * WY.LOOKS); drawFace(); };
  $('enter').onsubmit = e => { e.preventDefault(); const typed = $('code').value.trim().toUpperCase(), h = hashCode(); if (typed) open('join', typed); else if (h) joinLink(h); else open('host'); };
  // A link to a room that has closed opens it again, so old invites keep working.
  async function joinLink(h, from) { await open('join', h, from); if (!code && $('note').textContent === WHY.noroom) { $('code').value = ''; await open('host', h, from); } }
  $('join').onclick = () => { const c = $('code').value.trim().toUpperCase(); if (/^[A-Z]{5}$/.test(c)) open('join', c); else { $('note').textContent = 'A room code has five letters.'; $('code').focus(); } };
  $('solo').onclick = () => open('solo'); $('leave').onclick = () => quit();
  const muteText = () => {
    $('mute').innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 19V5L7.500 9.500z"/><path d="${WY.sound.off ? 'M16 9.500l5 5M21 9.500l-5 5' : 'M15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11'}"/></svg>`;
    $('mute').title = WY.sound.off ? 'Sound off' : 'Sound on'; $('mute').setAttribute('aria-label', $('mute').title); press($('mute'), WY.sound.off);
  };
  $('mute').onclick = () => { WY.sound.unlock(); WY.sound.toggle(); WY.sound.band(true); muteText(); };
  addEventListener('hashchange', () => { if (shown === 'home') label(); });
  addEventListener('pointerdown', () => { WY.sound.unlock(); WY.sound.band(true); }); addEventListener('keydown', () => { WY.sound.unlock(); WY.sound.band(true); });
  let sizeT; addEventListener('resize', () => { clearTimeout(sizeT); sizeT = setTimeout(() => scene.size(), 120); });

  $('name').value = keep.get('name') || ''; drawFace(); muteText(); label(); startDemo(); requestAnimationFrame(frame);
  // A refresh in the middle of a game goes straight back in.
  const was = keep.get('room', sessionStorage); if (was && was === hashCode()) { const seen = keep.get('seen', sessionStorage); joinLink(was, seen?.code === was ? seen.s : null); }
  WY.debug = { scene, get view() { return view; }, get game() { return game; }, get port() { return port; }, get own() { return own; }, hop };
}
