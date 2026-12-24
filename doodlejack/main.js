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
    e.append(...kids.filter(k => k != null)); return e;
  };
  const pic = p => el('div', { className: 'pic', pic: DJ.face(p.av) });
  const press = (b, on) => (b.setAttribute('aria-pressed', on), b);

  let face = keep.get('face') || DJ.newFace(), view = null, me = null, code = null, endAt = 0, prankEnd = 0, coolEnd = 0;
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
  const myName = () => $('name').value.trim() || 'Player';

  function runHost(p, from) {
    port = p; conns = new Map(); const seen = new Map(), banned = new Set();
    game = new DJ.Game({ max: DJ.config.maxPlayers, send: (id, m) => { if (id === me) { const c = clone(m); queueMicrotask(() => onMessage(c)); } else { const c = conns.get(id); if (c !== undefined) p?.send(c, m); } } });
    bots = new DJ.Bots(game);
    // Words this browser has already hosted come up again only when the rest run out.
    game.used = new Set(keep.get('used') || []); game.onword = used => keep.set('used', [...used].slice(-700));
    if (from) game.adopt(from, me, token()); else me = game.add({ name: myName(), av: face, tok: token() }).id;
    const who = c => { for (const [id, x] of conns || []) if (x === c) return id; };
    game.onkick = q => { if (q.tok) banned.add(q.tok); const c = conns.get(q.id); if (c !== undefined) p?.send(c, { t: 'no', why: 'removed' }); conns.delete(q.id); };
    if (p) {
      p.onmsg = (c, m) => {
        if (!game) return; // we have left; the connection is just closing
        seen.set(c, Date.now());
        if (m.t === 'hello') {
          if (who(c)) return;
          if (banned.has(m.tok)) return p.send(c, { t: 'no', why: 'removed' });
          let q = game.players.find(q => q.tok && q.tok === m.tok) || game.players.find(q => q.id === m.id && !q.tok && !q.bot && !q.on);
          if (q) q.tok = m.tok; else q = game.add({ name: m.name, av: m.av, tok: m.tok });
          if (!q) return p.send(c, { t: 'no', why: 'full' });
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
  // Someone else holds this room now (or the relay dropped us): come back as a player.
  function stepDown() { stopHost(); hop(); }
  function stopHost() { stopLoop?.(); stopLoop = null; game = bots = conns = null; }

  async function connect() {
    const p = await DJ.net().join(code); port = p; missed = 0;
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
    await wait(500); // let the old room finish closing
    while (Date.now() - t0 < 80000 && code === room) {
      try { await connect(); return done(); } catch (e) {
        if (['full', 'removed'].includes(e.code)) { done(); return quit(WHY[e.code]); }
        if (e.code === 'noroom' && last && Date.now() - t0 > rank * 4000) {
          try { const p = await DJ.net().host(room); if (code !== room) { p.close(); return done(); } runHost(p, last); return done(); } catch { /* somebody was quicker: join them */ }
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

  async function open(kind, want) {
    DJ.sound.unlock(); keep.set('name', $('name').value.trim()); $('note').textContent = ''; view = null; me = null; arch.clear(); $('chat').replaceChildren();
    solo = kind === 'solo'; code = want || newCode();
    if (solo) { code = null; runHost(null); for (let i = 0; i < 3; i++) DJ.addBot(game); game.start(); game.flush(); return; }
    busy(true); $('note').textContent = kind === 'join' ? 'Joining…' : 'Opening your room…';
    try {
      if (kind === 'join') await connect();
      else for (let i = 0; ; i++) try { runHost(await DJ.net().host(code)); break; } catch (e) { if (e.code !== 'taken' || i > 3) throw e; if (want) { await connect(); break; } code = newCode(); }
      $('note').textContent = ''; keep.set('room', code, sessionStorage); setHash(code);
      navigator.wakeLock?.request('screen').catch(() => {});
    } catch (e) { port?.close(); port = null; code = null; $('note').textContent = WHY[e.code] || WHY.offline; if (e.code === 'noroom') { $('code').value = want; } }
    busy(false);
  }
  const setHash = h => { try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch { /* not allowed here */ } };
  function quit(why = '') {
    if (game) for (const [, c] of conns) port?.send(c, { t: 'bye' }); else port?.send({ t: 'bye' });
    const p = port; port = null; code = null; stopHost(); setTimeout(() => p?.close(), 150);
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
      case 'ops': if (m.d === did && (m.n === 0 ? m.log.length !== ink.log.length : m.n <= ink.log.length && m.n + m.log.length > ink.log.length)) ink.set(ink.log.slice(0, m.n).concat(m.log)); break;
      case 'need': if (m.d === did) ink.log.slice(m.n).forEach((o, i) => toHost({ t: 'op', d: did, n: m.n + i, o })); break;
      case 'chat': chat(m); break;
      case 'gal': arch.set(m.d, m.log); if (view?.ph === 'over') gallery(); break;
      case 'bye': hop(); break;
      case 'no': quit(WHY[m.why]); break;
    }
  }
  const player = id => view?.players.find(p => p.id === id), nameOf = id => id === me ? 'You' : player(id)?.name || 'Someone';
  let old = {};
  function onView(s) {
    old = shown === 'home' ? {} : view || {}; view = s; me = s.me; if (!solo) keep.set('view', s, sessionStorage);
    const t = performance.now(); endAt = t + s.left; prankEnd = s.prank ? t + s.prank.left : 0; coolEnd = s.cool ? t + s.cool : 0;
    if (s.did !== did) { did = s.did; ink.set([]); pen = null; buffer = []; sent = null; }
    if (s.ph === 'reveal' && ink.log.length === s.n) arch.set(did, ink.log);
    const fresh = old.ph !== s.ph || old.did !== s.did, now = s.players.find(p => p.id === me);
    if (fresh) {
      if (s.ph === 'choose' && s.turn === me) DJ.sound.play('turn');
      if (s.ph === 'brief') DJ.sound.play('faker'); if (s.ph === 'reveal') DJ.sound.play('reveal'); if (s.ph === 'over') DJ.sound.play('win');
      if (s.ph === 'draw' && s.turn !== me && !touch) $('msg').focus({ preventScroll: true });
      if (s.ph === 'draw' && s.turn === me) { document.activeElement?.blur(); color = 0; width = 14; tool = 'pen'; }
    }
    if (s.ph === 'stroke' && s.turn === me && old.turn !== me) { DJ.sound.play('turn'); document.activeElement?.blur(); }
    if (now?.got && !old.players?.find(p => p.id === me)?.got) DJ.sound.play('mine');
    if (s.prank && !old.prank) { DJ.sound.play('prank'); flash(`${nameOf(s.prank.by)} ${DJ.PRANKS[s.prank.k].did}!`); }
    screen({ lobby: 'lobby', over: 'end' }[s.ph] || 'game');
    if (s.ph === 'lobby') lobby(); else if (s.ph === 'over') { if (fresh) $('show').close(); finish(); } else play(fresh);
  }
  const touch = matchMedia('(pointer: coarse)').matches;
  let shown = 'home';
  function screen(s) {
    if (shown !== s) { shown = s; app.dataset.screen = s; scrollTo(0, 0); if (s === 'home') startDemo(); else stopDemo(); }
    $('where').textContent = s === 'home' ? '' : solo ? 'Practice game' : s === 'lobby' ? '' : `Room ${code}`;
  }

  // ---------------- lobby ----------------
  const link = () => (DJ.config.shareBase || location.href.split('#')[0]) + '#' + code;
  function lobby() {
    const s = view, boss = s.host === me, people = s.players;
    document.querySelector('.invite').hidden = solo; $('codeBig').textContent = code || '';
    if (DJ.inClaude()) $('inviteText').textContent = 'Open this same page on another device and type the code. Friends need access to this page and a Claude account.';
    $('share').hidden = !navigator.share || DJ.inClaude();
    $('crowdTitle').textContent = people.length === 1 ? 'Just you so far' : `${people.length} players`;
    $('crowd').replaceChildren(...people.map(p => el('li', {}, pic(p), p.name, el('small', {}, p.id === me ? 'You' : p.id === s.host ? 'Host' : p.bot ? 'Computer' : ''),
      boss && p.id !== me ? el('button', { type: 'button', onclick: () => toHost({ t: 'kick', who: p.id }) }, 'Remove') : null)));
    $('addBot').hidden = !boss || people.length >= DJ.config.maxPlayers;
    const c = s.cfg, set = (k, v) => () => { toHost({ t: 'cfg', c: { ...c, custom: $('own').value, [k]: v } }); };
    const opt = (title, k, list, note) => el('fieldset', { disabled: !boss }, el('legend', {}, title),
      el('div', { className: 'set' }, ...list.map(([v, text]) => press(el('button', { type: 'button', onclick: set(k, v) }, text), c[k] === v))), note ? el('p', {}, note) : null);
    $('opts').replaceChildren(
      opt('Rounds', 'rounds', [[1, '1'], [2, '2'], [3, '3'], [4, '4']]), opt('Time to draw', 'secs', [[50, '50 s'], [80, '80 s'], [120, '2 min']]),
      opt('Pranks', 'pranks', [[true, 'On'], [false, 'Off']], 'Guess right to earn ink, then spend it on wrecking the drawing.'),
      opt('Faker round', 'faker', [[true, 'On'], [false, 'Off']], people.length < 3 ? 'Needs three players. Add a computer player to try it.' : 'Everyone adds one line to a drawing. One of you doesn’t know the word.'));
    $('ownBox').hidden = !boss; $('start').hidden = !boss; $('start').disabled = people.length < 2;
    $('startNote').textContent = !boss ? 'The host starts the game.' : people.length < 2 ? 'You need at least one more player.' : ''; $('startNote').hidden = !$('startNote').textContent;
  }
  $('own').onchange = () => toHost({ t: 'cfg', c: { ...view.cfg, custom: $('own').value } });
  $('start').onclick = () => { if (view.host === me) toHost({ t: 'cfg', c: { ...view.cfg, custom: $('own').value } }); toHost({ t: 'start' }); };
  $('addBot').onclick = () => toHost({ t: 'bot' });
  $('copy').onclick = async () => {
    try { await navigator.clipboard.writeText(link()); $('copy').textContent = 'Link copied'; } catch { $('inviteText').textContent = link(); $('copy').textContent = 'Copy it from above'; }
    setTimeout(() => { $('copy').textContent = 'Copy the link'; }, 2500);
  };
  $('share').onclick = () => navigator.share({ title: 'Doodlejack', text: 'Come and draw badly with me', url: link() }).catch(() => {});

  // ---------------- playing ----------------
  let color = 0, width = 14, tool = 'pen', pen = null, buffer = [], sent = null;
  const myPen = () => 20 + (player(me)?.slot || 0);
  const canDraw = () => view && view.turn === me && (view.ph === 'draw' || (view.ph === 'stroke' && sent !== view.fk.step));

  function play(fresh) {
    const s = view, mine = s.turn === me, art = player(s.turn), fk = s.fk;
    const list = [...s.players].sort((a, b) => b.score - a.score);
    $('players').replaceChildren(...list.map(p => el('li', { className: [p.id === me && 'me', p.got && 'got', p.id === s.turn && 'turn', !p.on && 'off'].filter(Boolean).join(' ') }, pic(p),
      el('div', {}, el('b', {}, p.name), el('small', {}, `${p.score}${s.ph === 'vote' && p.voted ? ', voted' : ''}`)), s.ph === 'reveal' && p.delta ? el('span', { className: 'plus' }, '+' + p.delta) : null)));
    $('round').textContent = fk ? 'Faker round' : `Round ${s.round}\u00a0of\u00a0${s.cfg.rounds}`;

    const w = $('word'); w.replaceChildren();
    if (s.word) w.append(s.word); else if (s.mask) {
      const m = el('span', { className: 'mask', 'aria-label': `${s.mask.length} characters` });
      for (const ch of s.mask) m.append(ch === ' ' ? el('i', { className: 'gap' }) : el('i', { className: /\p{L}|\p{N}|_/u.test(ch) ? '' : 'gap' }, ch === '_' ? '' : ch)); w.append(m);
    }
    const sub = s.ph === 'draw' ? (mine ? 'Draw this' : s.word ? 'You got it' : '') : fk?.faker && s.ph !== 'reveal' ? `You are the faker. Clue: ${fk.cat}` : fk && s.ph !== 'reveal' ? (fk.inIt ? 'Someone doesn’t know this word' : fk.cat) : '';
    if (sub) w.append(el('small', {}, sub)); else if (s.ph === 'draw') w.append(el('small', { id: 'worth' }));
    worth();

    const c = $('ink'), pk = s.prank?.k;
    c.className = [canDraw() && 'mine', s.ph === 'draw' && mine && ['flip', 'ghost', 'quake'].includes(pk) && pk].filter(Boolean).join(' ');
    if (fresh || old.turn !== s.turn || s.ph === 'reveal') cover(mine, art);
    deck(mine, art); if (fresh) $('chat').scrollTop = 1e6;
    $('msg').placeholder = s.ph === 'draw' && !mine && !s.word ? 'Type your guess' : 'Say something';
  }

  const LEVELS = ['', 'Easy', 'Medium, points ×1.5', 'Hard, points ×2'];
  // What a right guess would earn at this moment.
  function worth() {
    const e = $('worth'); if (!e || view.ph !== 'draw') return;
    const text = `${['A right guess', 'Easy word', 'Medium word', 'Hard word'][view.lv || 0]}: ${DJ.worth((endAt - performance.now()) / view.span, view.lv)} points now`;
    if (e.textContent !== text) e.textContent = text;
  }
  function cover(mine, art) {
    const s = view, o = $('over'), fk = s.fk; o.className = ''; o.replaceChildren();
    const h = t => el('h2', {}, t), p = t => el('p', {}, t);
    if (s.ph === 'choose') {
      if (mine) o.append(h('Your turn. Pick a word to draw'), el('div', { className: 'cards' }, ...s.choices.map((t, i) => el('button', { type: 'button', onclick: () => toHost({ t: 'pick', i }) }, t, s.levels?.[i] ? el('small', {}, LEVELS[s.levels[i]]) : null))));
      else o.append(pic(art), h(`${art.name} is picking a word`));
    } else if (s.ph === 'brief') {
      o.className = 'role' + (fk.faker ? ' faker' : '');
      if (fk.faker) o.append(h('You are the faker'), p(`Everyone else knows the word. All you know is: ${fk.cat}. Add your line, blend in, and work out what it is.`));
      else if (fk.inIt) o.append(h(s.word), p('Take turns to add one line to the drawing. One of you is faking and doesn’t know the word. Don’t make it too easy for them.'));
      else o.append(h('Faker round'), p('Watch closely. One of the artists doesn’t know the word.'));
    } else if (s.ph === 'steal' && fk.who === me) {
      o.append(h('Caught! Name the word and you still win'), el('div', { className: 'cards' }, ...s.choices.map(t => el('button', { type: 'button', onclick: () => toHost({ t: 'steal', word: t }) }, t))));
    } else if (s.ph === 'pause') o.append(h('The host left'), p('Carrying on with the next turn in a moment.'));
  }

  function deck(mine, art) {
    const s = view, d = $('deck'), key = [s.ph, s.did, s.turn, s.word, s.fk?.my, s.rev?.react, s.prank?.k, s.cool > 0, player(me)?.ink, color, width, tool, sent, s.fk?.step].join('|');
    if (d.dataset.key === key) return; d.dataset.key = key; d.replaceChildren();
    const say = t => d.append(el('p', {}, t));
    if (s.ph === 'draw' && mine) {
      const redo = () => { d.dataset.key = ''; deck(mine, art); };
      d.append(el('div', { id: 'colors' }, ...DJ.COLORS.slice(0, 14).map((c, i) => press(el('button', { type: 'button', style: `background:${c}`, 'aria-label': ['Black', 'White', 'Grey', 'Red', 'Orange', 'Yellow', 'Green', 'Light green', 'Blue', 'Sky blue', 'Purple', 'Pink', 'Brown', 'Peach'][i], onclick: () => { color = i; redo(); } }), color === i))));
      const btn = (label, icon, on, fn) => { const b = el('button', { type: 'button', title: label, 'aria-label': label, onclick: fn, pic: icon }); return on == null ? b : press(b, on); };
      d.append(el('div', { className: 'tools' }, ...[[7, 6], [14, 11], [36, 18], [80, 26]].map(([w, px]) => btn(`Pen size ${w}`, `<i style="width:${px}px;height:${px}px"></i>`, tool === 'pen' && width === w, () => { width = w; tool = 'pen'; redo(); }))),
        el('div', { className: 'tools' }, btn('Fill', DJ.icons.fill, tool === 'fill', () => { tool = tool === 'fill' ? 'pen' : 'fill'; redo(); }), btn('Undo', DJ.icons.undo, null, () => mark({ k: 'u' })), btn('Wipe the canvas', DJ.icons.wipe, null, () => mark({ k: 'x' }))));
    } else if (s.ph === 'draw' && s.cfg.pranks) {
      const inkLeft = player(me)?.ink || 0;
      d.append(...Object.entries(DJ.PRANKS).map(([k, p]) => el('button', { type: 'button', className: 'prank', disabled: p.cost > inkLeft || !!s.prank || s.cool > 0, onclick: () => toHost({ t: 'prank', k }), pic: DJ.icons[k] }, p.name, el('small', {}, `${p.cost} ink`))));
      say(`You have ${inkLeft} ink. Prank ${art?.name || 'the artist'}, or guess right to earn 2 more.`);
    } else if (s.ph === 'stroke') {
      say(mine ? (sent === s.fk.step ? 'Nice line.' : 'Your turn. Draw one line, then lift.') : `${art?.name || 'Someone'} is adding a line (${s.fk.step + 1} of ${s.fk.steps})`);
    } else if (s.ph === 'vote') {
      say(s.fk.inIt ? 'Who was faking?' : 'The artists are voting.');
      if (s.fk.inIt) d.append(...s.fk.order.filter(id => id !== me && player(id)).map(id => press(el('button', { type: 'button', className: 'vote', onclick: () => toHost({ t: 'vote', who: id }) }, pic(player(id)), player(id).name, el('i', { style: `background:${DJ.COLORS[20 + player(id).slot]}` })), s.fk.my === id)));
    } else if (s.ph === 'steal') say(s.fk.who === me ? '' : `It was ${nameOf(s.fk.who)}! They get one chance to name the word.`);
    else if (s.ph === 'reveal') {
      const r = s.rev, f = nameOf(r.faker), n = s.players.filter(p => p.got).length, was = r.faker === me ? 'were' : 'was';
      say({ escaped: `${f} ${was} the faker, and got away with it.`, stole: `${f} ${was} the faker. Caught, but guessed the word!`, caught: `${f} ${was} the faker. Caught!` }[r.why] ||
        (n === 0 ? 'Nobody got it.' : r.why === 'all' ? 'Everyone got it!' : `${n} of you got it.`));
      if (s.n) d.append(...[['love', 'Masterpiece'], ['lol', 'Beautiful disaster']].map(([k, t]) => press(el('button', { type: 'button', className: 'react', onclick: () => toHost({ t: 'react', k }), pic: DJ.icons[k] }, t), r.react === k)));
    }
  }
  let flashT; function flash(t) { $('flash').textContent = t; $('flash').classList.add('on'); clearTimeout(flashT); flashT = setTimeout(() => $('flash').classList.remove('on'), 2600); }

  // ---------------- the pen ----------------
  const cv = $('ink');
  const spot = e => {
    const r = $('board').getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * DJ.W, y = (e.clientY - r.top) / r.height * DJ.H;
    if (cv.classList.contains('flip')) { x = DJ.W - x; y = DJ.H - y; }
    if (view.prank?.k === 'quake' && view.ph === 'draw') { x += (Math.random() - .5) * 60; y += (Math.random() - .5) * 60; }
    return [Math.round(x), Math.round(y)];
  };
  function mark(o, drawn) { // add a step to the drawing: on screen now, and to everyone else
    if (!canDraw()) return; const n = ink.log.length;
    if (o.k === 'f') ink.redraw(); // so a fill meets exactly the same edges on every screen
    if (drawn) ink.log.push(o); else ink.push(o);
    toHost({ t: 'op', d: did, n, o });
  }
  const flushPen = () => { if (buffer.length) { mark({ k: 'a', p: buffer }, true); buffer = []; } };
  setInterval(flushPen, DJ.inClaude() ? 110 : 50);
  cv.addEventListener('pointerdown', e => {
    if (!canDraw() || pen || e.button) return; e.preventDefault(); cv.setPointerCapture(e.pointerId); DJ.sound.unlock();
    const p = spot(e), pk = view.ph === 'draw' && view.prank?.k, c = view.ph === 'stroke' ? myPen() : pk === 'colour' ? Math.floor(Math.random() * 14) : color;
    if (tool === 'fill' && view.ph === 'draw') return mark({ k: 'f', c, p });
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
    if (!pen || e.pointerId !== pen.id) return; const len = pen.len; flushPen();
    if (len < 4 && view.ph === 'draw') mark({ k: 'a', p: [pen.x + 1, pen.y] }); // a single dot
    pen = null;
    if (view.ph === 'stroke' && len > 40 && canDraw()) { toHost({ t: 'done', d: did, s: view.fk.step }); sent = view.fk.step; cv.classList.remove('mine'); deck(true); }
  };
  cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
  addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'z' && view?.ph === 'draw' && canDraw()) { e.preventDefault(); mark({ k: 'u' }); } });

  // ---------------- chat ----------------
  function chat(m) {
    const li = el('li', { className: m.k === 'prank' ? 'prank-line' : m.k });
    if (m.k === 'sys' || m.k === 'close') li.textContent = m.text; else li.append(el('b', {}, nameOf(m.by)), m.k === 'ok' || m.k === 'prank' ? ' ' + m.text : ': ' + m.text);
    if (m.k === 'ok' && m.by !== me) DJ.sound.play('good'); else if (m.k === 'say') DJ.sound.play('pop');
    const box = $('chat'), low = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
    box.append(li); while (box.children.length > 120) box.firstChild.remove(); if (low) box.scrollTop = box.scrollHeight;
  }
  $('say').onsubmit = e => { e.preventDefault(); const t = $('msg').value.trim(); if (t) toHost({ t: 'say', text: t }); $('msg').value = ''; };

  // ---------------- the end: podium, awards, gallery ----------------
  function finish() {
    const s = view, top = [...s.players].sort((a, b) => b.score - a.score), boss = s.host === me;
    $('podium').replaceChildren(...[1, 0, 2].filter(i => top[i]).map(i => el('div', { className: 'p' + (i + 1) }, pic(top[i]), top[i].name, el('div', { className: 'step' }, String(top[i].score)))));
    $('rest').replaceChildren(...top.slice(3).map((p, i) => el('li', {}, `${i + 4}.`, pic(p), `${p.name}, ${p.score}`)));
    $('awards').hidden = !s.awards.length; $('awards').replaceChildren(...s.awards.map(a => el('div', {}, el('b', {}, a.name), `${a.who}, ${a.what}`)));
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
    filmInk ??= new DJ.Ink($('film')); stopFilm?.(); stopFilm = DJ.replay(filmInk, log, 3200, true); gifFile = null;
    $('showWord').textContent = g.word; $('showBy').textContent = credit(g); $('gifNote').textContent = 'Making the GIF…'; $('gifSave').hidden = $('gifShare').hidden = true; $('show').showModal();
    const blob = await DJ.gif(log, g.word, credit(g)), file = new File([blob], `doodlejack-${g.word.replace(/[^\p{L}\p{N}]+/gu, '-')}.gif`, { type: 'image/gif' });
    if ($('showWord').textContent !== g.word || !$('show').open) return;
    gifFile = file; const inside = DJ.inClaude() ? await saver : true;
    $('gifNote').textContent = inside ? '' : 'Saving isn’t available in this view.'; $('gifSave').hidden = !inside; $('gifShare').hidden = DJ.inClaude() || !navigator.canShare?.({ files: [file] });
  }
  const saver = DJ.inClaude() ? globalThis.claude.use('downloads').catch(() => null) : null;
  $('gifSave').onclick = async () => {
    if (!gifFile) return;
    if (DJ.inClaude()) { try { await (await saver).save({ filename: gifFile.name, data: gifFile }); $('gifNote').textContent = 'Saved.'; } catch { $('gifNote').textContent = 'The GIF was not saved.'; } return; }
    const url = URL.createObjectURL(gifFile); el('a', { href: url, download: gifFile.name }).click(); setTimeout(() => URL.revokeObjectURL(url), 9000); $('gifNote').textContent = 'Saved to your downloads.';
  };
  $('gifShare').onclick = () => navigator.share({ files: [gifFile], title: 'Doodlejack' }).catch(() => {});
  $('shut').onclick = () => $('show').close(); $('show').onclose = () => { stopFilm?.(); stopFilm = null; };
  $('again').onclick = () => toHost({ t: 'start' }); $('toLobby').onclick = () => { toHost({ t: 'lobby' }); };

  // ---------------- clock ----------------
  let lastSec = -1;
  setInterval(() => {
    if (!view || shown !== 'game') return;
    const t = performance.now(), s = Math.max(0, Math.ceil((endAt - t) / 1000)), low = s <= 10 && ['draw', 'stroke', 'vote', 'steal'].includes(view.ph);
    if (s !== lastSec) { lastSec = s; worth(); $('clock').textContent = s; $('clock').classList.toggle('low', low); if (low && s <= 5 && s > 0) DJ.sound.play('tick'); }
    if (coolEnd && t > coolEnd) { coolEnd = 0; view.cool = 0; deck(view.turn === me, player(view.turn)); }
  }, 100);

  // ---------------- home ----------------
  let stopReplay, demoT; const DEMO = ['cat', 'sailing boat', 'snail', 'rocket', 'penguin', 'house'];
  const demoLog = name => DJ.doodles[name].flatMap(s => s.k === 'f' ? [s] : [{ k: 'b', c: s.c, w: s.w, p: s.p.slice(0, 2) }, { k: 'a', p: s.p.slice(2) }]);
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
  function label() { const h = hashCode(); $('go').textContent = h ? `Join room ${h}` : 'Start a room'; $('code').value = ''; $('code').placeholder = h ? 'Another room code' : 'Room code'; }
  const drawFace = () => { $('face').innerHTML = DJ.face(face); keep.set('face', face); };
  $('face').onclick = () => { DJ.sound.unlock(); DJ.sound.play('pop'); face = DJ.newFace(); drawFace(); };
  $('enter').onsubmit = e => { e.preventDefault(); const typed = $('code').value.trim().toUpperCase(), h = hashCode(); if (typed) open('join', typed); else if (h) joinLink(h); else open('host'); };
  // A link to a room that has closed opens it again, so old invites keep working.
  async function joinLink(h) { await open('join', h); if (!code && $('note').textContent === WHY.noroom) { $('code').value = ''; await open('host', h); } }
  $('join').onclick = () => { const c = $('code').value.trim().toUpperCase(); if (/^[A-Z]{5}$/.test(c)) open('join', c); else { $('note').textContent = 'A room code has five letters.'; $('code').focus(); } };
  $('solo').onclick = () => open('solo');
  $('leave').onclick = () => quit(); $('logo').onclick = () => { if (shown !== 'home' && (shown !== 'game')) quit(); };
  const muteText = () => { $('mute').textContent = DJ.sound.off ? 'Sound off' : 'Sound on'; press($('mute'), DJ.sound.off); };
  $('mute').onclick = () => { DJ.sound.unlock(); DJ.sound.toggle(); muteText(); };
  addEventListener('hashchange', () => { if (shown === 'home') label(); });
  addEventListener('pointerdown', () => DJ.sound.unlock(), { once: true });
  const fit = () => { const v = window.visualViewport, h = v ? v.height : innerHeight; document.documentElement.style.setProperty('--vh', h + 'px'); document.body.classList.toggle('kb', touch && document.activeElement?.id === 'msg' && h < screenMax() * .75); if (document.body.classList.contains('kb')) { scrollTo(0, 0); $('chat').scrollTop = 1e6; } };
  let tallest = 0; const screenMax = () => (tallest = Math.max(tallest, window.visualViewport?.height || innerHeight));
  window.visualViewport?.addEventListener('resize', fit); addEventListener('orientationchange', () => { tallest = 0; }); $('msg').addEventListener('blur', () => setTimeout(fit, 200)); screenMax(); fit();

  $('name').value = keep.get('name') || ''; drawFace(); muteText(); label(); startDemo();
  // A refresh in the middle of a game goes straight back in.
  const was = keep.get('room', sessionStorage); if (was && was === hashCode()) {
    // The saved view lets us keep our seat, and carry the game on if we were its host.
    const last = keep.get('view', sessionStorage);
    if (last) { view = last; me = last.me; code = was; hop(); } else joinLink(was);
  }
  DJ.debug = { get view() { return view; }, get game() { return game; }, get log() { return ink.log; }, get port() { return port; }, hop };
}
