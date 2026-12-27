// The player's side: the carton, the menus, and running the room when you are its host.
{
  const $ = id => document.getElementById(id), app = $('app');
  const clone = o => JSON.parse(JSON.stringify(o)), wait = ms => new Promise(r => setTimeout(r, ms));
  const keep = {
    get(k, s = localStorage) { try { return JSON.parse(s.getItem('re-' + k)); } catch { return null; } },
    set(k, v, s = localStorage) { try { s.setItem('re-' + k, JSON.stringify(v)); } catch { /* storage blocked */ } },
  };
  // All text from players goes in as text, never as markup.
  const el = (tag, props = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) if (k === 'pic') e.innerHTML = v; else if (k in e) e[k] = v; else e.setAttribute(k, v);
    e.append(...kids.filter(k => k != null)); return e;
  };
  EGG.closet.keep(keep.get('face'));
  let face = keep.get('face') || EGG.closet.random(), view = null, me = null, code = null, endAt = 0, started = '';
  let game = null, bots = null, port = null, conns = null, solo = false, stopLoop = null, missed = 0, joinTok = null, hopping = false, saved = null; // saved: the match this tab was in before a refresh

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

  function runHost(p, from) {
    port = p; conns = new Map(); const seen = new Map(), banned = new Set();
    game = new EGG.Game({ max: EGG.config.maxPlayers, send: (id, m) => { if (id === me) { const c = clone(m); queueMicrotask(() => onMessage(c)); } else { const c = conns.get(id); if (c !== undefined) p?.send(c, m); } } });
    bots = new EGG.Bots(game);
    if (from) game.adopt(from, me, token()); else me = game.add({ name: myName(), av: face, tok: token(), matches: matches() }).id;
    const who = c => { for (const [id, x] of conns || []) if (x === c) return id; };
    game.onkick = q => { if (q.tok) banned.add(q.tok); const c = conns.get(q.id); if (c !== undefined) p?.send(c, { t: 'no', why: 'removed' }); conns.delete(q.id); };
    if (p) {
      p.onmsg = (c, m) => {
        if (!game) return;
        seen.set(c, Date.now());
        if (m.t === 'hello') {
          if (who(c)) return;
          if (banned.has(m.tok)) return p.send(c, { t: 'no', why: 'removed' });
          let q = game.players.find(q => q.tok && q.tok === m.tok) || game.players.find(q => q.id === m.id && !q.tok && !q.bot && !q.on);
          if (q) q.tok = m.tok; else q = game.add({ name: m.name, av: m.av, tok: m.tok, matches: m.n });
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
    stopLoop = every(100, () => {
      bots.tick(); game.tick();
      for (const [id, c] of conns) if (Date.now() - (seen.get(c) || 0) > 75000) { conns.delete(id); game.leave(id); }
    });
    game.flush();
  }
  // Someone else holds this room now (or the relay dropped us): come back as a player.
  function stepDown() { stopHost(); hop(); }
  function stopHost() { stopLoop?.(); stopLoop = null; game = bots = conns = null; }

  async function connect() {
    const p = await EGG.net().join(code); port = p; missed = 0;
    await new Promise((ok, no) => {
      const t = setTimeout(() => { p.close(); no(Object.assign(new Error(), { code: 'offline' })); }, 9000);
      p.onmsg = m => {
        if (m.t === 'no') { clearTimeout(t); p.close(); no(Object.assign(new Error(), { code: m.why })); }
        if (m.t === 'welcome') { clearTimeout(t); me = m.id; p.onmsg = onMessage; ok(); }
      };
      p.onclose = () => { clearTimeout(t); no(Object.assign(new Error(), { code: 'offline' })); };
      p.send({ t: 'hello', name: myName(), av: face, tok: token(), id: me, n: matches() });
    });
    p.onclose = () => { if (port === p) hop(); };
  }
  // The host has gone. Everyone looks for a new one; the next player in line becomes it.
  async function hop() {
    if (hopping || solo || !code) return; hopping = true;
    const last = view, room = code; port?.close(); port = null; await wait(500); // time for the old host to let go of the room
    const line = (last?.players || []).filter(p => p.on && !p.bot && p.id !== last.host).map(p => p.id);
    const rank = Math.max(0, line.indexOf(me)), t0 = Date.now(), done = () => { hopping = false; $('lost').classList.remove('on'); };
    $('lostText').textContent = 'Finding the room again. This can take a few seconds.'; $('lost').classList.add('on');
    while (Date.now() - t0 < 80000 && code === room) {
      try { await connect(); return done(); } catch (e) {
        if (['full', 'removed'].includes(e.code)) { done(); return quit(WHY[e.code]); }
        if (e.code === 'noroom' && last && Date.now() - t0 > rank * 4000) {
          try { const p = await EGG.net().host(room); if (code !== room) { p.close(); return done(); } runHost(p, last); return done(); } catch { /* somebody was quicker: join them */ }
        }
      }
      await wait(1000);
    }
    done(); if (code === room) quit(WHY.offline);
  }
  const WHY = {
    noroom: 'That room is not open. Check the code, or create your own room.', full: 'That room is full.', removed: 'The host removed you from that room.',
    offline: 'Could not connect. Check your internet. If it works, we are very busy right now, so try again later.', blocked: 'Your network blocked the connection. Try mobile data or another Wi-Fi.',
  };
  const newCode = () => Array.from({ length: 5 }, () => 'BCDFGHJKLMNPQRSTVWXZ'[Math.floor(Math.random() * 20)]).join('');
  const busy = on => { for (const b of $('enter').querySelectorAll('button')) b.disabled = on; };

  // ---------------- what a player keeps between visits: level, matches played, best results ----------------
  const level = () => Math.max(1, keep.get('level') | 0), matches = () => location.search === '?all' ? 99 : Math.max(0, keep.get('matches') | 0), bests = () => keep.get('bests') || {};
  let counted = false, opened = null, fame = null; // this match is in the count; the mini-game it opened; the best result it beat
  function closeMatch(won) { // once a match
    if (counted) return; counted = true; EGG.closet.give(); const had = EGG.unlocked(matches()); keep.set('matches', (keep.get('matches') | 0) + 1);
    opened = EGG.unlocked(matches()).find(k => !had.includes(k)) || null; if (solo && won) keep.set('level', level() + 1);
  }
  function record(k, v) {
    const all = bests(), old = all[k]; fame = null; if (!EGG.counts(k, v) || v >= (old ?? Infinity)) return;
    if (old !== undefined && EGG.show(k, old) !== EGG.show(k, v)) fame = EGG.show(k, old); keep.set('bests', { ...all, [k]: v });
  }
  // The next level, or the same one again.
  function climb(t) { game.players.find(p => !p.bot).matches = matches(); EGG.climb(game, level()); toHost({ t }); }

  async function open(kind, want) {
    EGG.sound.unlock(); keep.set('name', $('name').value.trim()); $('note').textContent = ''; view = null; me = saved?.me || null; started = '';
    solo = kind === 'solo'; code = want || newCode();
    if (solo) { code = null; runHost(null); game.seen = new Set(keep.get('seen')); climb('start'); return; }
    busy(true); $('note').textContent = kind === 'join' ? 'Joining…' : 'Opening your room…';
    try {
      if (kind === 'join') await connect();
      else for (let i = 0; ; i++) try { runHost(await EGG.net().host(code), saved?.view); break; } catch (e) { if (e.code !== 'taken' || i > 3) throw e; if (want) { await connect(); break; } code = newCode(); }
      $('note').textContent = ''; keep.set('room', code, sessionStorage); setHash(code);
      navigator.wakeLock?.request('screen').catch(() => {});
    } catch (e) { port?.close(); port = null; code = null; $('note').textContent = WHY[e.code] || WHY.offline; if (e.code === 'noroom') { $('code').value = want; roomChoice.open(true); } }
    busy(false);
  }
  const setHash = h => { try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch { /* not allowed here */ } };
  function quit(why = '') {
    if (game) for (const [, c] of conns) port?.send(c, { t: 'bye' }); else port?.send({ t: 'bye' });
    const p = port; port = null; code = null; stopHost(); setTimeout(() => p?.close(), 150);
    view = null; me = null; solo = false; started = ''; EGG.stage.stop(); keep.set('room', null, sessionStorage); setHash(''); label(); $('note').textContent = why; screen('home');
  }
  addEventListener('pagehide', () => { if (game && conns) for (const [, c] of conns) port?.send(c, { t: 'bye' }); else port?.send({ t: 'bye' }); });
  addEventListener('pageshow', e => { if (e.persisted && code) location.reload(); });

  setInterval(() => { // heartbeat: notices a lost host, and repairs anything missed
    if (!port || game || hopping || !me) return;
    if (++missed > 5) return hop();
    port.send({ t: 'ping', v: view?.v });
  }, 2500);

  // ---------------- messages from the host ----------------
  function onMessage(m) {
    missed = 0;
    if (m.t === 'v') onView(m.s); else if (m.t === 'bye') hop(); else if (m.t === 'no') quit(WHY[m.why]);
  }
  const player = id => view?.players.find(p => p.id === id), nameOf = id => id === me ? 'You' : player(id)?.name || 'Somebody', mine = () => player(me);
  const list = ids => { const n = [...ids].sort((a, b) => (b === me) - (a === me)).map(nameOf); return n.length < 2 ? n[0] || '' : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1]; };
  let shown = 'home', cracked = false, crackT = 0, myResult = null;

  function onView(s) {
    const old = view || {}; view = s; me = s.me; if (code) keep.set('save', { code, me, view: s, at: Date.now() }, sessionStorage); endAt = performance.now() + s.left; const key = s.ph + s.round, fresh = key !== started;
    if (fresh) {
      started = key; clearTimeout(crackT);
      if (s.ph === 'intro') { EGG.closet.shut(); myResult = null; $('champ').replaceChildren();
        keep.set('seen', [...new Set([...keep.get('seen') || [], s.k])]); if (s.round === 1) { counted = false; opened = null; } fame = null; // remembered between visits, so nobody is taught twice
        EGG.stage.run({ k: s.k, seed: 4242, idle: true, intro: true, me: picture(mine()) }); }
      if (s.ph === 'play') {
        const r = s.round; if (mine().done) EGG.stage.run({ k: s.k, seed: 4242, idle: true, me: picture(mine()) });
        else {
          screen('stage'); EGG.sound.play('go'); if (s.splats[me]) EGG.sound.play('splat');
          EGG.stage.run({ k: s.k, seed: s.seed, limit: Math.max(500, Math.min(EGG.GAMES[s.k].secs * 1000, s.left - 1200)), splats: s.splats[me] || [], me: picture(mine()), done: v => { v = Math.round(v * 10) / 10; myResult = v; record(s.k, v); if (fame) EGG.sound.play('best'); toHost({ t: 'score', r, v }); setTimeout(hud, 0); } });
        }
      }
      if (s.ph === 'result') { // everybody's result first, then the crack
        const late = s.left < s.span - 2500; cracked = late || !s.res.hit.length; if (!cracked) { EGG.sound.play('drum'); crackT = setTimeout(() => { cracked = true; EGG.sound.play('crack'); if (view?.ph === 'result') carton(); if (s.res.win === me) setTimeout(() => EGG.sound.play('good'), 300); }, 1900); }
      }
      if (s.ph === 'hatch') EGG.sound.play('hatch'); if (s.ph === 'over') { closeMatch(s.winner === me); EGG.sound.play(s.winner ? 'win' : 'bad'); if (opened) setTimeout(() => EGG.sound.play('hatch'), 1500); if (matches() === 1) setTimeout(() => { if (view?.ph === 'over' && EGG.closet.eggs()) hatch(s.winner === me); }, 2200); }
    }
    if (s.ph === 'play' && !fresh && old.ph === 'play' && s.left < 2600) EGG.stage.hurry(Math.max(0, s.left - 900));
    if (s.ph === 'result' && !fresh && Object.keys(s.thrown).length > Object.keys(old.thrown || {}).length) EGG.sound.play('splat');
    if (s.ph === 'lobby' && old.ph === 'lobby' && s.players.length > old.players.length) EGG.sound.play('pop');
    const onStage = s.ph === 'intro' || s.ph === 'play'; if (!onStage) EGG.stage.stop();
    screen(onStage ? 'stage' : 'carton'); if (onStage) { hud(); EGG.stage.fit(); } else carton();
  }
  function screen(s) {
    if (shown !== s) { shown = s; app.dataset.screen = s; scrollTo(0, 0); if (s === 'home') { demo(); progress(); } else clearTimeout(demoT); }
    const g = s === 'stage' && EGG.GAMES[view.k]; document.documentElement.style.setProperty('--fg', g ? g.fg : 'var(--ink)');
    $('where').textContent = s === 'home' || view?.ph === 'lobby' ? '' : code ? `Room ${code}` : solo && view ? `Level ${view.cfg.level}` : '';
  }

  // ---------------- during a game ----------------
  const picture = p => p.alive ? EGG.face(p.av, { cracks: cracks(p, p.lives), ...worn(p) }) : EGG.fried(p.av, p.stink);
  const cracks = (p, lives) => Math.max(0, Math.min(2, (p.full || view.full) - lives)), worn = p => ({ crown: p.king, stink: p.stink, boss: p.boss });
  function hud() {
    if (!view?.k || shown !== 'stage') return; const s = view, g = EGG.GAMES[s.k], intro = s.ph === 'intro', m = mine();
    app.classList.toggle('intro', intro); $('gname').textContent = g.name; $('how').textContent = g.how; $('keys').textContent = !g.tap && !['spoon', 'drop'].includes(s.k) ? '' : !g.tap ? 'Move the mouse, or use the arrow keys' : g.hold ? 'Hold the mouse button, or Space' : 'Click, or press Space'; readyButton($('begin'), 'Start now');
    $('row').replaceChildren(...s.players.filter(p => p.on || p.alive).sort((a, b) => b.alive - a.alive || a.slot - b.slot).map(p => el('li', { className: [p.done && 'done', p.id === me && 'me', !p.alive && 'pan'].filter(Boolean).join(' '), title: p.name, pic: picture(p) })));
    const slow = s.players.filter(p => p.on && p.alive && !p.done && p.id !== me), wait = slow.length;
    const boss = s.players.find(p => p.boss), best = bests()[s.k];
    // What is at stake, every single round.
    $('stake').replaceChildren(...!intro ? [] : m.alive ? [boss && s.round === 1 ? `Boss level! You have ` : `Worst of ${s.players.filter(p => p.alive).length} loses a life. You have `, lifeDots(m.lives, m.full || s.full), ...best !== undefined ? [el('b', { className: 'mybest' }, `Your best: ${EGG.show(s.k, best)}`)] : []] : [s.usedHatch ? 'You are out, but play on and annoy them.' : 'You are out for now. Beat the others to come back in.']);
    $('mine').textContent = intro ? '' : myResult !== null || m.done ? (myResult !== null ? EGG.show(s.k, myResult) + (fame ? '. New best!' : '') : 'Your result is in') + (wait ? `. Waiting for ${wait > 1 ? wait + ' more' : slow[0].name}` : '') : '';
  }
  // The same button on the card before a game and under the results: the next thing starts once every person has pressed it.
  function readyButton(b, word) {
    const left = view.players.filter(p => p.on && !p.bot && !p.ready), done = mine().ready;
    b.disabled = done; b.textContent = !done ? word : left.length === 1 ? `Waiting for ${left[0].name}` : left.length ? `Waiting for ${left.length}` : 'Here we go';
  }
  // What somebody says pops up over them for a few seconds. The screen is redrawn often, so it carries on from where it was.
  const heard = new Map(), bubble = p => {
    if (!p.say) return null; const key = started + p.id + p.say.n; if (!heard.has(key)) heard.set(key, performance.now());
    const age = performance.now() - heard.get(key); return age > 3600 ? null : el('q', { className: 'say', style: `animation-delay:${-Math.round(age)}ms` }, p.say.text);
  };
  const lifeDots = (n, of) => el('span', { className: 'lives', role: 'img', 'aria-label': `${n} of ${of} lives` }, ...Array.from({ length: of }, (_, i) => el('i', { className: i < n ? '' : 'lost' })));
  const place = n => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
  let lastN = '';
  setInterval(() => {
    if (!view || shown !== 'stage') return; const left = endAt - performance.now() - (view.ph === 'play' ? view.grace : 0), n = Math.max(0, Math.ceil(left / 1000));
    if (view.ph === 'intro') { // the hand and the coloured slice move in quarter-second ticks
      const gone = Math.max(0, Math.min(view.span, view.span - left)); $('clock').style.setProperty('--gone', `${Math.floor(gone / 250) * 250 / view.span * 360}deg`);
    }
    if (view.ph + n === lastN) return; lastN = view.ph + n; const soon = view.ph === 'intro' && n > 0; $('clock').textContent = view.ph === 'play' || soon ? n : ''; $('clock').classList.toggle('soon', soon); $('clock').classList.toggle('last', soon && n <= 3); if (view.ph === 'intro' && n <= 3 && n > 0) EGG.sound.play('tick');
  }, 60);

  // ---------------- the carton: lobby, results and the end ----------------
  function cups(ul, eggs, make) {
    const top = eggs.reduce((a, p) => Math.max(a, p.slot + 1), 0), n = top <= 6 ? 6 : 12;
    ul.replaceChildren(...Array.from({ length: n }, (_, i) => { const p = eggs.find(p => p.slot === i); return p ? make(p) : el('li', { className: 'cup empty' }, el('div', { className: 'lip' })); }));
  }
  const cup = (cls, svg, name, note, extra) => el('li', { className: 'cup ' + cls.filter(Boolean).join(' ') }, el('div', { className: 'egg', pic: svg }), el('div', { className: 'lip' }, el('b', {}, name), el('small', {}, note)), extra);

  function carton() {
    if (!view) return; const s = view, m = mine(), ph = s.ph, res = s.res, boss = s.host === me, before = ph === 'result' && !cracked;
    // Until the crack is shown, everyone still looks the way they did during the game.
    const lives = p => p.lives + (before && res.hit.includes(p.id) ? 1 : 0), up = p => p.alive || (before && res.out.includes(p.id));
    const inCarton = p => ph === 'lobby' || up(p);
    // Alone with the computer and knocked out: the match ends here (engine.js).
    const done = !m.alive && ph !== 'lobby' && s.players.filter(p => !p.bot).length === 1, aim = ph === 'result' && !done && s.players.filter(p => p.alive).length > 1 && !m.alive && !before && !s.thrown[me], hits = id => Object.values(s.thrown).filter(x => x === id).length;
    cups($('eggs'), s.players.filter(inCarton), p => {
      const note = ph === 'lobby' ? (p.id === me ? 'You' : p.id === s.host ? 'Host' : p.bot ? 'Computer' : p.wins ? '' : 'Ready') : res && p.id in res.v ? EGG.show(s.k, res.v[p.id]) : ph === 'hatch' && p.id === s.hatched ? 'Back in!' : !p.on ? 'Lost connection' : '';
      const svg = EGG.face(p.av, { cracks: ph === 'lobby' ? 0 : cracks(p, lives(p)), ...worn(p) });
      const c = cup([p.id === me && 'me', before && res.hit.includes(p.id) && 'shake', !before && res?.hit.includes(p.id) && 'hit', res?.win === p.id && 'best', p.id === s.hatched && 'hatched', aim && 'aim'], svg, p.name, ph === 'lobby' && p.wins ? `${p.wins} ${p.wins > 1 ? 'wins' : 'win'}` : note);
      if (ph === 'result' && hits(p.id)) c.querySelector('.egg').append(...Array.from({ length: hits(p.id) }, () => el('i', { className: 'yolk' })));
      if (aim) c.append(el('button', { type: 'button', className: 'throw', 'aria-label': `Throw yolk at ${p.name}`, onclick: () => toHost({ t: 'yolk', who: p.id }) }));
      if (ph === 'lobby' && boss && p.id !== me) c.append(el('button', { type: 'button', className: 'kick', 'aria-label': `Remove ${p.name}`, onclick: () => toHost({ t: 'kick', who: p.id }) }, '×'));
      return c;
    });
    if (ph === 'over') { $('champ').querySelector('.say')?.remove(); const w = player(s.winner), said = w && bubble(w); if (said) $('champ').append(said); }
    // Results read from best to worst, and the worst one is always at the bottom.
    const show = ph === 'result'; $('eggBox').hidden = show || ph === 'over'; $('rank').hidden = !show;
    // The end: one big egg. The winner under a shower of shell, or you in the pan if you were alone and are out.
    app.classList.toggle('over', ph === 'over'); $('champ').hidden = ph !== 'over';
    if (ph !== 'over') $('champ').replaceChildren();
    else if (!$('champ').firstChild) { const w = player(s.winner); $('champ').append(el('div', { className: w ? 'crowned' : '', pic: w ? EGG.face(w.av, { crown: true }) : EGG.fried(m.av, m.stink) }), ...!w ? [] : Array.from({ length: 26 }, (_, i) => el('i', { style: `left:${(i * 37 + 5) % 100}%;animation-delay:${(i * 0.19 % 2.4).toFixed(2)}s;background:${['#fffaf2', '#ffb300', '#e2402f', '#ff9db5', '#8b6be0'][i % 5]}` }))); }
    if (show) {
      const list = s.players.filter(up).filter(p => p.id in res.v).sort((a, b) => res.v[a.id] - res.v[b.id] || res.hit.includes(a.id) - res.hit.includes(b.id));
      $('rank').replaceChildren(...list.map(p => {
        const bad = res.hit.includes(p.id), n = 1 + list.filter(q => res.v[q.id] < res.v[p.id]).length;
        const li = el('li', { className: [p.id === me && 'me', bad && (before ? 'shake' : 'bad'), res.win === p.id && 'top'].filter(Boolean).join(' ') }, el('b', { className: 'place' }, String(n)), el('div', { className: 'pic', pic: !p.alive && !before ? EGG.fried(p.av, p.stink) : EGG.face(p.av, { cracks: cracks(p, lives(p)), ...worn(p) }) }),
          el('div', { className: 'who' }, el('b', {}, p.id === me ? 'You' : p.name), lifeDots(lives(p), p.full || s.full)), el('span', { className: 'got' }, EGG.show(s.k, res.v[p.id])));
        li.append(bubble(p) || ''); if (bad && !before) li.append(el('em', {}, p.alive ? '−1 life' : 'Out!'));
        for (let i = hits(p.id); i--;) li.querySelector('.pic').append(el('i', { className: 'yolk' }));
        if (aim && p.alive) li.append(el('button', { type: 'button', className: 'mid', 'aria-label': `Throw yolk at ${p.name}`, onclick: () => toHost({ t: 'yolk', who: p.id }) }, 'Throw yolk'));
        return li;
      }));
    }
    const live = s.players.filter(p => p.on && !p.bot).length === 1 && boss; $('solobar').hidden = !(show || ph === 'hatch'); $('solobar').classList.toggle('later', before); $('fresh').hidden = m.alive || !live; $('fresh').textContent = solo ? 'Try again' : done ? 'Play again' : 'New game'; $('fresh').classList.toggle('pale', !done); $('skip').hidden = done; readyButton($('skip'), s.players.filter(p => p.alive).length < 2 ? 'And the winner is…' : m.alive ? 'Next round' : 'Play on');
    const fried = ph === 'lobby' ? [] : s.players.filter(p => !up(p)).sort((a, b) => b.pan - a.pan);
    $('pan').hidden = !fried.length || ph === 'over' && !s.winner; $('fried').replaceChildren(...fried.map(p => el('li', { className: (p.id === me ? 'me ' : '') + (res?.out.includes(p.id) ? 'new' : '') }, el('div', { pic: EGG.fried(p.av, p.stink) }), bubble(p), el('b', {}, p.name), el('small', {}, done || s.usedHatch || ph === 'over' ? '' : `beat ${p.pan}`))));
    const myPlace = res && me in res.v ? 1 + s.players.filter(p => up(p) && p.id in res.v && res.v[p.id] < res.v[me]).length : 0;
    // How close it was: between you and the worst one, or between you and the last safe one if the worst was you.
    const rivals = !res || before || !(me in res.v) ? [] : s.players.filter(p => p.id !== me && p.id in res.v && (p.alive || res.hit.includes(p.id)) && res.hit.includes(p.id) !== res.hit.includes(me)).map(p => res.v[p.id]), gap = rivals.length ? EGG.gap(s.k, res.v[me], Math.max(...rivals)) : '';
    $('panTitle').textContent = !fried.length || ph === 'over' ? '' : done || s.usedHatch ? 'Out' : 'Out for now. The best one comes back in';
    $('panNote').textContent = ph !== 'result' || before || done || !m.alive && s.players.filter(p => p.alive).length < 2 ? '' : m.alive ? (!res.hit.length ? '' : res.hit.includes(me) ? (gap ? `You missed safety by ${gap}.` : 'Beat just one of them next time.') : myPlace === 1 ? 'You won the round!' : myPlace ? `You came ${place(myPlace)}. Safe${gap ? ` by ${gap}` : ''}!` : '') + (fame && me in res.v ? ` New best! It was ${fame} before.` : '') : s.thrown[me] ? `Yolk on the way to ${player(s.thrown[me])?.name}` : 'You still play. Pick somebody to blind with yolk next round'; $('panNote').classList.toggle('loud', aim);
    const n = s.players.length, left = s.players.filter(p => p.alive).length, hit = res?.hit || [], out = res?.out || [];
    const verb = (ids, one, many) => ids.length > 1 || ids[0] === me ? many : one;
    $('head').textContent = ph === 'lobby' ? (n < 2 ? 'Fill the carton' : `${n} eggs in the carton`) : ph === 'hatch' ? `${nameOf(s.hatched)} hatched back in!` : ph === 'pause' ? 'The host left. Carrying on in a moment' : ph === 'over' ? (solo && s.winner === me ? `Level ${s.cfg.level} cleared!` : !s.winner ? `You are out! You came ${place(left + 1)}` : s.winner === me ? 'You are the last egg standing!' : `${nameOf(s.winner)} is the last egg standing!`)
      : before ? 'And the rotten egg is…' : !hit.length ? 'All the same. Nobody loses a life!' : out.length ? `${out.some(id => player(id).king) ? 'The crown falls! ' : ''}${list(out)} ${verb(out, 'is', 'are')} out!${left > 1 ? ` ${left} left` : ''}` : `${list(hit)} ${verb(hit, 'was', 'were')} worst`;
    $('side').hidden = !['lobby', 'over'].includes(ph); $('invite').hidden = ph !== 'lobby' || solo; $('setup').hidden = ph !== 'lobby'; $('ending').hidden = ph !== 'over';
    if (ph === 'lobby') {
      $('codeBig').textContent = code || ''; $('share').hidden = !navigator.share;
      $('lives').disabled = !boss; for (const b of $('lives').querySelectorAll('button')) b.setAttribute('aria-pressed', +b.value === s.cfg.lives);
      $('addBot').hidden = !boss || n >= EGG.config.maxPlayers; $('start').hidden = !boss; $('start').disabled = n < 2; $('startNote').textContent = !boss ? 'The host starts the game.' : n < 2 ? 'Add a computer player or invite somebody.' : '';
    }
    if (ph === 'over') { $('hist').replaceChildren(...s.hist.map(h => el('li', {}, el('b', {}, EGG.GAMES[h.k].name), el('span', {}, h.win ? `${h.win} won` : 'Dead heat', h.out.length ? el('em', {}, `${h.out.join(', ')} fried`) : null)))); $('again').hidden = $('toLobby').hidden = !boss; $('overNote').hidden = boss; $('toLobby').textContent = solo ? 'Main screen' : 'Back to the room'; $('again').textContent = !solo ? 'Play again' : s.winner === me ? `Level ${level()}` : 'Try again'; goal(); }
  }
  // What there is to play for next. Shown when a match ends.
  function goal() {
    const s = view, eggs = EGG.closet.eggs(), up = s.players.filter(p => p.alive), smelly = s.players.find(p => p.stink), next = EGG.level(level()), p = [];
    if (solo) p.push(path(), el('p', {}, s.winner !== me ? (up.length === 1 ? `Only ${up[0].name} was left!` : `${up.length} were left.`) : next.boss ? `Next is a boss: ${next.boss}!` : `The boss waits at level ${Math.ceil(next.n / 5) * 5}.`));
    else if (smelly) p.push(el('p', {}, `${smelly.id === me ? 'You were first out and stink' : `${smelly.name} was first out and stinks`} until the next match is over.`));
    const locked = Object.values(EGG.GAMES).filter(g => (g.after || 0) > matches()).sort((a, b) => a.after - b.after)[0], left = locked && locked.after - matches();
    if (opened) p.push(el('p', { className: 'news' }, `New mini-game open: ${EGG.GAMES[opened].name}!`)); else if (left) p.push(el('p', {}, `${left} more ${left > 1 ? 'matches open' : 'match opens'} a new mini-game.`));
    if (eggs) p.unshift(el('button', { type: 'button', className: 'big gift', onclick: () => hatch(s.winner === me) }, el('span', { pic: EGG.mystery(1) }), eggs > 1 ? `Open your ${eggs} eggs` : 'Open your egg'));
    $('goal').replaceChildren(...p);
  }
  const dress = f => { face = f; drawFace(); if (view) toHost({ t: 'look', av: f }); else progress(); };
  const hatch = won => EGG.closet.hatch(face, won, f => { dress(f); if (view?.ph === 'over') $('champ').replaceChildren(); });
  $('hatchBox').addEventListener('close', () => { if (view?.ph === 'over') carton(); else if (!view) progress(); });
  // Five eggs in a row: the levels up to the next boss.
  function path() {
    const n = level(), from = Math.floor((n - 1) / 5) * 5;
    return el('ol', { className: 'path', role: 'img', 'aria-label': `You are on level ${n}` }, ...[1, 2, 3, 4, 5].map(i => el('li', { className: [from + i < n && 'past', from + i === n && 'now', i === 5 && 'boss'].filter(Boolean).join(' ') }, String(from + i))));
  }
  const link = () => (EGG.config.shareBase || location.href.split('#')[0]) + '#' + code;
  for (const b of $('lives').querySelectorAll('button')) b.onclick = () => toHost({ t: 'cfg', lives: +b.value });
  $('skip').onclick = $('begin').onclick = () => toHost({ t: 'ready', at: view.ph + view.round }); $('fresh').onclick = () => { if (!solo) return toHost({ t: 'fresh' }); closeMatch(false); climb('fresh'); };
  $('start').onclick = () => toHost({ t: 'start' }); $('again').onclick = () => solo ? climb('start') : toHost({ t: 'start' }); $('toLobby').onclick = () => solo ? quit() : toHost({ t: 'lobby' }); $('addBot').onclick = () => toHost({ t: 'bot' });
  $('copy').onclick = async () => { try { await navigator.clipboard.writeText(link()); $('copy').textContent = 'Link copied'; } catch { $('inviteText').textContent = link(); $('copy').textContent = 'Copy it from above'; } setTimeout(() => { $('copy').textContent = 'Copy the link'; }, 2500); };
  $('share').onclick = () => navigator.share({ title: 'Rotten Egg', text: 'Last one in is a rotten egg', url: link() }).catch(() => {});

  // ---------------- home: a carton that plays itself down to one ----------------
  let demoT = 0; const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function demo() {
    clearTimeout(demoT); const eggs = Array.from({ length: 12 }, (_, i) => ({ slot: i, av: [i, i * 5 % 6, i * 3 % 8, i * 2 % 7, i * 7 % 8], up: true }));
    const paint = (hot, crown) => cups($('demo'), eggs, p => cup([p === hot && 'shake', !p.up && 'gone'], p.up ? EGG.face(p.av, { crown }) : EGG.fried(p.av), '', ''));
    let hot = null; const step = () => {
      if (shown !== 'home') return; const up = eggs.filter(e => e.up); if (up.length === 1) { paint(null, true); demoT = setTimeout(demo, 3500); return; }
      if (hot) { hot.up = false; hot = null; paint(); demoT = setTimeout(step, 700); } else { hot = up[Math.floor(Math.random() * up.length)]; paint(hot); demoT = setTimeout(step, 800); }
    };
    if (calm) for (const i of [1, 4, 6, 9]) eggs[i].up = false; paint(); if (!calm) demoT = setTimeout(step, 1200);
  }
  // A returning player sees where they left off, and every mini-game with their best result.
  function progress() {
    const played = matches() || level() > 1; $('solo').replaceChildren('Play the computer', ...played ? [el('small', {}, `Level ${level()}${level() % 5 ? '' : ': the boss'}`)] : []); $('showBests').hidden = !played; $('face').classList.toggle('gift', EGG.closet.eggs() > 0); $('faceWord').textContent = EGG.closet.eggs() ? 'Open egg' : 'Change';
  }
  $('showBests').onclick = () => {
    const all = bests(); $('bestList').replaceChildren(...Object.entries(EGG.GAMES).map(([k, g]) => { const left = (g.after || 0) - matches(); return el('li', { className: left > 0 ? 'locked' : '' }, el('b', {}, g.name), el('span', {}, left > 0 ? `Opens in ${left} ${left > 1 ? 'matches' : 'match'}` : k in all ? EGG.show(k, all[k]) : 'Not yet')); }));
    $('bestBox').showModal();
  };
  $('closeBests').onclick = () => $('bestBox').close(); $('bestBox').onclick = e => { if (e.target === $('bestBox')) $('bestBox').close(); };
  const hashCode = () => (location.hash.slice(1).toUpperCase().match(/^[A-Z]{5}$/) || [])[0];
  function label() { const h = hashCode(); $('go').textContent = h ? `Join room ${h}` : 'Create a room'; roomChoice.invited(h); }
  const drawFace = () => { $('face').innerHTML = EGG.face(face); keep.set('face', face); };
  $('face').onclick = () => { EGG.sound.unlock(); if (EGG.closet.eggs()) hatch(false); else EGG.closet.choose(face, dress); };
  $('enter').onsubmit = e => { e.preventDefault(); const h = hashCode(); if (h) joinLink(h); else open('host'); };
  // A link to a room that has closed opens it again, so old invites keep working.
  async function joinLink(h) { await tryLink(h); saved = null; }
  async function tryLink(h) { await open('join', h); if (!code && $('note').textContent === WHY.noroom) { $('code').value = ''; await open('host', h); } }
  $('join').onclick = () => { const c = $('code').value.trim().toUpperCase(); if (/^[A-Z]{5}$/.test(c)) open('join', c); else { $('note').textContent = 'A room code has five letters.'; $('code').focus(); } };
  $('solo').onclick = () => open('solo'); $('leave').onclick = () => quit();
  const muteText = () => { 
    $('mute').innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 19V5L7.500 9.500z"/><path d="${EGG.sound.off ? 'M16 9.500l5 5M21 9.500l-5 5' : 'M15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11'}"/></svg>`;
    $('mute').title = EGG.sound.off ? 'Sound off' : 'Sound on'; $('mute').setAttribute('aria-label', $('mute').title); $('mute').setAttribute('aria-pressed', EGG.sound.off); };
  $('mute').onclick = () => { EGG.sound.unlock(); EGG.sound.toggle(); muteText(); };
  addEventListener('hashchange', () => { if (shown === 'home') label(); }); addEventListener('pointerdown', () => EGG.sound.unlock(), { once: true });

  $('name').value = keep.get('name') || ''; drawFace(); muteText(); label(); demo(); progress();
  // A refresh in the middle of a match goes straight back in.
  const was = keep.get('room', sessionStorage); if (was && was === hashCode()) { const s = keep.get('save', sessionStorage); if (s?.code === was && Date.now() - s.at < 6e5 && s.view.players.some(p => p.id === s.me)) saved = s; joinLink(was); }
  EGG.debug = { get view() { return view; }, get game() { return game; }, get port() { return port; }, hop };
}
