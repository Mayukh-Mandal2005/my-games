// The player's side: screens, the drawing pad, the controls, and running the room when you are its host.
{
  const $ = id => document.getElementById(id), app = $('app');
  const clone = o => JSON.parse(JSON.stringify(o)), wait = ms => new Promise(r => setTimeout(r, ms));
  const keep = {
    get(k, s = localStorage) { try { return JSON.parse(s.getItem('pk-' + k)); } catch { return null; } },
    set(k, v, s = localStorage) { try { s.setItem('pk-' + k, JSON.stringify(v)); } catch { /* storage blocked */ } },
  };
  // All text from players goes in as text, never as markup.
  const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (k in e) e[k] = v; else e.setAttribute(k, v); e.append(...kids.filter(k => k != null)); return e; };
  const press = (b, on) => (b.setAttribute('aria-pressed', on), b), blob = p => el('i', { className: 'blob', style: `background:${PK.TINTS[p.tint]}` });
  PK.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; const touch = matchMedia('(pointer: coarse)').matches;

  let view = null, me = null, code = null, endAt = 0, designs = {}, dKey = -1;
  let game = null, bots = null, port = null, conns = null, solo = false, stopLoop = null, missed = 0, joinTok = null, hopping = false;
  const stage = new PK.Stage($('ring')), demo = new PK.Stage($('demo'));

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
    const local = m => { const c = clone(m); queueMicrotask(() => { if (game) onMessage(c); }); };
    game = new PK.Game({
      max: PK.config.maxPlayers, rate: 50, ladder: solo && !rival,
      send: (id, m) => { if (id === me) local(m); else { const c = conns.get(id); if (c !== undefined) p?.send(c, m); } },
      cast: m => { local(m); if (!p || !conns.size) return; p.send([...conns.values()], m); },
    });
    bots = new PK.Bots(game); if (solo) game.rival = rival;
    if (from) game.adopt(from, designs, me, token()); else me = game.add({ name: myName(), tok: token() }).id;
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
          if (q) q.tok = m.tok; else q = game.add({ name: m.name, tok: m.tok });
          if (!q) return p.send(c, { t: 'no', why: 'full' });
          conns.set(q.id, c); p.send(c, { t: 'welcome', id: q.id }); if (!q.on) game.back(q.id);
          game.flush(); p.send(c, { t: 'v', s: game.view(q.id) }); return;
        }
        const id = who(c); if (!id) return;
        if (m.t === 'bye') { conns.delete(id); game.leave(id); game.flush(); } else game.handle(id, m);
      };
      p.onleave = c => { const id = who(c); if (id) { conns.delete(id); game.leave(id); game.flush(); } };
      p.onlost = () => { stopHost(); hop(); };
    }
    stopLoop = every(16, () => {
      if (!game) return; bots.tick(); game.tick(); if (!conns) return;
      for (const [id, c] of conns) if (Date.now() - (seen.get(c) || 0) > 45000) { conns.delete(id); game.leave(id); }
    });
    game.flush();
  }
  function stopHost() { stopLoop?.(); stopLoop = null; game = bots = conns = null; }

  async function connect() {
    const p = await PK.net().join(code); port = p; missed = 0;
    await new Promise((ok, no) => {
      const bad = c => Object.assign(new Error(), { code: c }), t = setTimeout(() => { p.close(); no(bad('offline')); }, 9000);
      p.onmsg = m => { if (m.t === 'no') { clearTimeout(t); p.close(); no(bad(m.why)); } if (m.t === 'welcome') { clearTimeout(t); me = m.id; p.onmsg = onMessage; ok(); } };
      p.onclose = () => { clearTimeout(t); no(bad('offline')); };
      p.send({ t: 'hello', name: myName(), tok: token(), id: me });
    });
    p.onclose = () => { if (port === p) hop(); };
  }
  // The host has gone. Everyone looks for a new one; the next player in line becomes it.
  async function hop() {
    if (hopping || solo || !code) return; hopping = true;
    const last = view, room = code; port?.close(); port = null;
    const line = (last?.players || []).filter(p => p.on && !p.bot && p.id !== last.host).map(p => p.id), rank = Math.max(0, line.indexOf(me)), t0 = Date.now(), done = () => { hopping = false; $('lost').classList.remove('on'); };
    $('lost').classList.add('on'); await wait(500); // let the old host finish leaving
    while (Date.now() - t0 < 80000 && code === room) {
      try { await connect(); return done(); } catch (e) {
        if (['full', 'removed'].includes(e.code)) { done(); return quit(WHY[e.code]); }
        if (['noroom', 'blocked'].includes(e.code) && last && Date.now() - t0 > rank * 4000) {
          try { const p = await PK.net().host(room); if (code !== room) { p.close(); return done(); } runHost(p, last); return done(); } catch { /* somebody was quicker: join them */ }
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
  async function open(kind, want) {
    PK.sound.unlock(); keep.set('name', $('name').value.trim()); $('note').textContent = ''; view = null; me = null; designs = {}; dKey = -1; sketch = null;
    solo = kind === 'solo'; if (!solo) rival = null; code = want || newCode();
    const last = want && keep.get('last', sessionStorage), saved = last?.code === want ? last : null; if (saved) { me = saved.view.me; designs = saved.designs; } // back after a refresh
    if (solo) { code = null; runHost(null); if (!rival) PK.addBot(game); game.start(); game.flush(); return; }
    busy(true); $('note').textContent = kind === 'join' ? 'Joining…' : 'Opening your room…';
    try {
      if (kind === 'join') await connect();
      else for (let i = 0; ; i++) try { runHost(await PK.net().host(code), saved?.view); break; } catch (e) { if (e.code !== 'taken' || i > 3) throw e; if (want) { await connect(); break; } code = newCode(); }
      $('note').textContent = ''; keep.set('room', code, sessionStorage); setHash(code); navigator.wakeLock?.request('screen').catch(() => {});
    } catch (e) { port?.close(); port = null; code = null; $('note').textContent = WHY[e.code] || WHY.offline; if (e.code === 'noroom') { $('code').value = want; roomChoice.open(true); } }
    busy(false);
  }
  const setHash = h => { try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch { /* not allowed here */ } };
  const goodbye = () => { if (game && conns) for (const [, c] of conns) port?.send(c, { t: 'bye' }); else port?.send?.({ t: 'bye' }); };
  function quit(why = '') {
    if (port) goodbye(); const p = port; port = null; code = null; stopHost(); setTimeout(() => p?.close(), 150);
    view = null; me = null; solo = false; keep.set('room', null, sessionStorage); keep.set('last', null, sessionStorage); setHash(''); label(); $('note').textContent = why; screen('home');
  }
  addEventListener('pagehide', () => { if (port) goodbye(); });
  addEventListener('pageshow', e => { if (e.persisted && code) location.reload(); });
  setInterval(() => { // heartbeat: notices a lost host, and repairs anything missed
    if (!port || game || hopping || !me) return; if (++missed > 5) return hop(); port.send({ t: 'ping', v: view?.v });
  }, 2000);

  // ---------------- messages from the host ----------------
  function onMessage(m) {
    missed = 0;
    switch (m.t) {
      case 'v': onView(m.s); break;
      case 'd': if (m.k >= dKey) { dKey = m.k; designs = m.d; if (view) remember(); if (view?.key === dKey) { showCard(); setup(); if (view.ph === 'over') finish(); } } break;
      case 's': if (view?.ph === 'fight' && m.k === view.key) { setup(); if (loaded === m.k) { stage.feed(m, !!game); hud(); } } break;
      case 'bye': hop(); break;
      case 'no': quit(WHY[m.why]); break;
    }
  }
  const remember = () => { if (code) keep.set('last', { code, view, designs }, sessionStorage); };
  const player = id => view?.players.find(p => p.id === id), nameOf = id => id === me ? 'You' : player(id)?.name || 'Someone';
  let old = {}, loaded = -1;
  function onView(s) {
    old = view || {}; view = s; me = s.me; remember(); endAt = performance.now() + s.left;
    const fresh = old.ph !== s.ph || old.key !== s.key, S = PK.sound;
    screen({ lobby: 'lobby', draw: 'draw', over: 'end' }[s.ph] || 'fight');
    if (['intro', 'fight', 'result', 'over'].includes(s.ph) && dKey !== s.key) toHost({ t: 'need' });
    if (s.ph === 'lobby') return lobby();
    if (s.ph === 'draw') { if (fresh) startPad(); return padInfo(); }
    if (s.ph === 'over') { if (fresh) S.play('win'); return finish(); }
    if (fresh) { showCard(); setup(); if (s.ph === 'fight') { S.play('bell'); $('ring').focus({ preventScroll: true }); tip(); twistNews(); } if (s.ph === 'intro' || s.ph === 'result') S.play('done'); }
    hud();
  }
  // Gets the arena ready as soon as the drawings are here.
  function setup() {
    if (dKey !== view.key || loaded === view.key || !['intro', 'fight'].includes(view.ph)) return; loaded = view.key;
    stage.load(view.order.filter(id => designs[id]).map(id => ({ id, name: player(id)?.name || '', tint: PK.TINTS[player(id)?.tint || 0], design: designs[id] })), view.arena, me);
    stage.delay = 115; stage.live = game ? () => game?.sim?.snap() : null; held = null; koBy = {}; $('news').replaceChildren(); hudKey = '';
  }
  let shown = 'home';
  function screen(s) {
    if (shown !== s) { shown = s; app.dataset.screen = s; document.body.style.background = { lobby: '#19b5ad', draw: '#19b5ad', fight: '#2b2740' }[s] || ''; scrollTo(0, 0); if (s === 'home') startDemo(); }
    $('where').textContent = s === 'home' || s === 'lobby' ? '' : solo ? 'Vs computer' : `Room ${code}`;
  }

  // ---------------- lobby ----------------
  const link = () => (PK.config.shareBase || location.href.split('#')[0]) + '#' + code;
  function lobby() {
    const now = view.players.filter(p => p.on).map(p => p.id).join(); if (now !== crowd || scene !== party) { crowd = now; startDemo(); }
    const s = view, boss = s.host === me, people = s.players; document.querySelector('.invite').hidden = solo; $('codeBig').textContent = code || '';
    $('share').hidden = !navigator.share; $('crowdTitle').textContent = people.length === 1 ? 'Just you so far' : `${people.length} players`;
    $('crowd').className = people.length > 4 ? 'two' : ''; $('crowd').replaceChildren(...people.map(p => el('li', {}, blob(p), el('span', {}, p.name), el('small', { className: p.bot ? 'bot' : '' }, p.id === me ? 'You' : p.id === s.host ? 'Host' : p.bot ? 'Computer' : ''), boss && p.id !== me ? el('button', { type: 'button', className: 'quiet', 'aria-label': `Remove ${p.name}`, onclick: () => toHost({ t: 'kick', who: p.id }) }, '✕') : null)));
    $('addBot').hidden = !boss || people.length >= PK.config.maxPlayers;
    const opt = (title, k, list) => el('fieldset', { disabled: !boss }, el('legend', {}, title), el('div', { className: 'set' }, ...list.map(([v, t]) => press(el('button', { type: 'button', onclick: () => toHost({ t: 'cfg', c: { ...s.cfg, [k]: v } }) }, t), s.cfg[k] === v))));
    $('opts').replaceChildren(opt('Fights', 'rounds', [[1, '1'], [3, '3'], [5, '5']]), opt('Drawing time', 'secs', [[45, '45 s'], [75, '75 s'], [120, '2 min']]));
    $('start').hidden = !boss; $('start').disabled = people.length < 2; $('startNote').textContent = !boss ? 'The host starts the game.' : people.length < 2 ? 'You need at least one more player.' : ''; $('startNote').hidden = !$('startNote').textContent;
  }
  $('start').onclick = () => toHost({ t: 'start' }); $('addBot').onclick = () => toHost({ t: 'bot' });
  $('copy').onclick = async () => { try { await navigator.clipboard.writeText(link()); $('copy').textContent = 'Link copied'; } catch { $('inviteText').textContent = link(); $('copy').textContent = 'Copy it from above'; } setTimeout(() => { $('copy').textContent = 'Copy the link'; }, 2500); };
  $('share').onclick = () => navigator.share({ title: 'Paper Knuckles', text: 'Draw a fighter. Mine will flatten it.', url: link() }).catch(() => {});

  // ---------------- the drawing pad ----------------
  // One part at a time: body, legs, arms. Each part has its own ink, and starts to move as soon as it is drawn.
  const pad = $('pad'), pg = pad.getContext('2d'), Z = 1.5, STEPS = [
    { c: 0, title: 'Draw the body', hint: 'Go around the eyes. A bigger body has more life.' },
    { c: 2, title: 'Draw the legs', hint: 'Start on the body and go down. Legs walk and jump.' },
    { c: 1, title: 'Draw the arms', hint: 'Start on the body. A fist, a sword, anything. Arms do the hitting.' },
    { c: 3, title: 'Add healing ink', hint: 'Draw on the body. It slowly brings life back.' },
  ];
  let sketch = null, step = 0, max = [0, 0, 0, 0], used = [0, 0, 0, 0], stroke = null, eye = -1, look = [1, 0], isReady = false, rack = false, doll = null, showOff = 0, guide = null, warn = '';
  const fresh = () => ({ s: [], e: [270, 210, 345, 210], w: sketch?.w }), ink = () => STEPS[step].c, again = () => view.round > 1, tint = () => PK.TINTS[player(me)?.tint || 0];
  function startPad() {
    max = player(me)?.ink || PK.INK; const mine = designs[me]; sketch = view.round > 1 && mine ? clone(mine) : view.round > 1 && sketch || fresh();
    stroke = null; eye = -1; isReady = false; step = 0; rack = false; redo(); if (!touch) document.activeElement?.blur();
  }
  function padInfo() {
    const p = player(me); if (!p) return; max = p.ink; isReady = p.ready;
    const others = view.players.filter(q => q.on && q.id !== me), set = others.filter(q => q.ready).length; // a few by name, a crowd as a number
    $('waiting').replaceChildren(...others.length > (touch ? 2 : 4) ? [el('li', { className: set === others.length ? 'ok' : '' }, `${set} of ${others.length} others are ready`)] : others.map(q => el('li', { className: q.ready ? 'ok' : '' }, `${q.name} ${q.ready ? 'is ready' : 'is drawing'}`))); kit();
  }
  $('pens').append(...STEPS.map((q, i) => el('button', { type: 'button', onclick: () => { if (i && !used[0]) return; go(i); PK.sound.play('pop'); } }, el('i', { style: `background:${PK.INKS[q.c].hex}` }), el('span', {}, el('b', {}, PK.INKS[q.c].name), el('small', {}, PK.INKS[q.c].does)), el('u', {}, el('s', { style: `background:${PK.INKS[q.c].hex}` })))));
  // After the drawing: what it holds. The creature tries it out on the pad.
  // The weapon buttons hold pictures, not canvases: browsers may wipe a canvas that was drawn only once.
  $('rack').append(...[1, 2, 3, 4, 5, 6, 0].map(w => { const draw = el('canvas', { width: 96, height: 96 }), q = PK.WEAPONS[w]; PK.icon(draw, 'hit' + w); const c = el('img', { src: draw.toDataURL(), alt: '' }); return Object.assign(el('button', { type: 'button', onclick: () => { sketch.w = w; PK.sound.play('pop'); changed(); } }, c, el('b', {}, q.name), el('small', {}, q.does), el('small', {}, q.power)), { weapon: w }); }));
  function go(i) { step = i; rack = false; warn = ''; redo(); }
  function choose() { rack = true; warn = ''; if (!PK.WEAPONS[sketch.w]) sketch.w = 1; changed(); }
  $('back').onclick = () => { PK.sound.play('pop'); go(again() ? 0 : 2); };
  // Everything around the pad: which part you are on, how much ink each part has left, and what the big button does.
  function kit() {
    if (!sketch || !view) return; used = PK.inkUsed(sketch); const q = STEPS[step], left = Math.max(0, max[q.c] - used[q.c]), last = step >= 2 || again(), W = PK.WEAPONS[sketch.w];
    app.toggleAttribute('data-rack', rack); [...$('rack').children].forEach(b => { press(b, b.weapon === sketch.w); b.disabled = isReady; }); $('back').disabled = isReady;
    $('drawTitle').textContent = isReady ? 'Waiting for the others' : again() ? `Fight ${view.round} of ${view.cfg.rounds}. ${used[0] ? ['More body', 'More legs', 'More arms', 'Healing'][step] : q.title}` : q.title; if (rack && !isReady) $('drawTitle').textContent = again() ? 'Pick a weapon for this fight' : 'Pick a weapon'; if (!isReady && !again()) $('drawTitle').prepend(el('i', {}, `${rack ? 4 : step + 1} of 4. `));
    $('drawHint').textContent = isReady ? 'Your fighter is warming up.' : rack ? `${W.does}. Special move, ${W.power.toLowerCase()}: ${W.about.toLowerCase()}.` : warn || (again() && !stroke && step === 0 ? (player(me)?.extra ? 'More ink for every part, and extra because you were knocked out first.' : view.round === 2 ? 'More ink for every part, and a new one: healing.' : 'More ink for every part. Fix it up, or start over.') : q.hint);
    [...$('pens').children].forEach((b, i) => { const c = STEPS[i].c; press(b, i === step); b.hidden = !max[c]; b.disabled = isReady || i > 0 && !used[0]; b.querySelector('s').style.transform = `scaleX(${max[c] ? Math.max(0, 1 - used[c] / max[c]) : 0})`; });
    $('inkText').textContent = `${left || 'No'} ${['body', 'arm', 'leg', 'healing'][q.c]} ink left`;
    $('ready').textContent = isReady ? 'Waiting for the others' : rack ? 'Ready to fight' : last ? 'Next: weapon' : `Next: ${step ? 'arms' : 'legs'}`; $('ready').disabled = isReady || !used[0]; $('undo').disabled = $('wipe').disabled = $('auto').disabled = isReady;
  }
  function redo() { // after every change: a new living drawing, and the dotted line that shows what to draw next
    doll = sketch.s.length ? PK.doll({ ...clone(sketch), w: rack || isReady ? sketch.w : 0 }, tint()) : null; const c = ink(), has = { 0: () => used[0] > 0, 1: () => doll?.rig.limbs.some(l => l.k === 'arm'), 2: () => doll?.rig.limbs.some(l => l.k === 'leg'), 3: () => used[3] > 0 }[c];
    used = PK.inkUsed(sketch); const done = has(); guide = done || isReady || rack || (c && !used[0]) ? null : PK.suggest(sketch, c);
    warn = !done && used[c] > 2 && c === 1 ? 'Arms have to stick out of the body, or they can’t swing.' : !done && used[c] > 2 && c === 2 ? 'Legs have to go down from the body, or it can’t walk.' : ''; kit();
  }
  let sendT = 0;
  const sendSketch = done => { clearTimeout(sendT); const now = () => { if (view?.ph === 'draw') toHost({ t: 'design', k: view.key, d: sketch, done: !!done }); }; if (done) now(); else sendT = setTimeout(now, 250); };
  const changed = () => { showOff = performance.now(); redo(); sendSketch(false); };
  const padAt = e => { const r = pad.getBoundingClientRect(), f = (v, a, b) => Math.max(PK.R, Math.min(585, Math.round((v - a) / b * 600))); return [f(e.clientX, r.left, r.width), f(e.clientY, r.top, r.height)]; };
  pad.addEventListener('pointerdown', e => {
    if (view?.ph !== 'draw' || isReady || rack || stroke || eye >= 0 || e.button) return; e.preventDefault(); pad.setPointerCapture(e.pointerId); PK.sound.unlock(); const [x, y] = padAt(e), c = ink();
    const near = [0, 2].map(i => Math.hypot(sketch.e[i] - x, sketch.e[i + 1] - y)); if (Math.min(...near) < 34) { eye = near[0] < near[1] ? 0 : 2; return; }
    if (used[c] >= max[c]) { warn = again() || step >= 2 ? 'That ink is used up. Undo something to draw more.' : `That ink is used up. Now the ${step ? 'arms' : 'legs'}.`; kit(); $('ready').classList.remove('nudge'); void $('ready').offsetWidth; $('ready').classList.add('nudge'); return; }
    warn = ''; stroke = { c, p: [x, y], id: e.pointerId }; sketch.s.push({ c, p: stroke.p }); kit();
  });
  pad.addEventListener('pointermove', e => {
    for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
      const [x, y] = padAt(q); look = [x - 300, y - 250];
      if (eye >= 0) { sketch.e[eye] = x; sketch.e[eye + 1] = y; }
      else if (stroke && e.pointerId === stroke.id) { const p = stroke.p, n = p.length; if (Math.hypot(x - p[n - 2], y - p[n - 1]) < 5) continue; p.push(x, y); if (PK.inkUsed(sketch)[stroke.c] > max[stroke.c]) { p.length = n; kit(); return; } }
    }
    if (stroke) kit();
  });
  const lift = () => { if (!stroke && eye < 0) return; stroke = null; eye = -1; changed(); }; pad.addEventListener('pointerup', lift); pad.addEventListener('pointercancel', lift);
  $('undo').onclick = () => { const c = ink(), i = sketch.s.findLastIndex?.(q => q.c === c) ?? -1; sketch.s.splice(i < 0 ? sketch.s.length - 1 : i, 1); changed(); if (!used[0]) go(0); }; $('wipe').onclick = () => { sketch = fresh(); changed(); go(0); };
  let lastAuto; $('auto').onclick = () => { const n = PK.drawingNames.filter(n => n !== lastAuto); lastAuto = n[Math.floor(Math.random() * n.length)]; sketch = { ...PK.ready(lastAuto, max), w: sketch.w }; step = 2; PK.sound.play('pop'); changed(); };
  $('ready').onclick = () => { if (!rack) { PK.sound.play('pop'); return step < 2 && !again() ? go(step + 1) : choose(); } PK.sound.play('done'); isReady = true; redo(); sendSketch(true); };
  addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'z' && shown === 'draw' && !isReady && !rack && sketch?.s.length) { e.preventDefault(); $('undo').click(); } });
  // How the drawing shows off the part that was just drawn.
  function warmUp(now) {
    const t = now / 1000, since = now - showOff, c = ink(), A = PK.ACT, w = sketch.w || 0, hit = [A.SWING, A.SWING, A.SHOOT, A.STAB, A.SWING, A.SHOOT, A.SWING][w], special = [A.SPIN, A.CAST, A.SHOOT, A.STAB, A.CAST, A.CAST, A.SWING][w], swing = { ph: 0, run: 0, act: hit, p: t % 1.15 / .75, air: 0, t }, walk = { ph: t * 9, run: 1, act: 0, p: 0, air: 0, t };
    if (isReady) return t % 5 < 3 ? walk : swing.p < 1 ? swing : { ...walk, run: 0 }; if (rack && !PK.calm) { const u = since / 1000 % 3.4, act = u < 1.5 ? hit : special, p = u < 1.5 ? u / .8 : (u - 1.5) / 1; return p < 1 ? { ph: 0, run: 0, act, p, air: 0, t, special: u >= 1.5 } : { ph: 0, run: 0, act: 0, p: 0, air: 0, t }; }
    if (PK.calm || stroke || eye >= 0 || !showOff || since > 2300) return { still: true };
    return c === 2 ? walk : c === 1 ? { ...swing, act: 1, p: since / 1150 % 1 / .72, act: since / 1150 % 1 < .72 ? 1 : 0 } : { still: true };
  }
  function drawPad(now) {
    if (!sketch) return; pg.setTransform(1, 0, 0, 1, 0, 0); pg.fillStyle = '#fff'; pg.fillRect(0, 0, 900, 900); pg.fillStyle = '#d9d5e6'; for (let x = 45; x < 900; x += 45) for (let y = 45; y < 900; y += 45) pg.fillRect(x - 2, y - 2, 4, 4);
    pg.setTransform(Z, 0, 0, Z, 0, 0);
    if (doll && !stroke && eye < 0) { doll.look = look; if (rack) { const m = doll.rig.mid; pg.translate(265, 330); pg.scale(.68, .68); pg.translate(-m[0], -m[1]); } // step back so the weapon fits
      const st = warmUp(now), r = doll.rig, x = Math.min(500, r.mid[0] + r.hw + 90); PK.drawDoll(pg, doll, st, now); if (rack && st.act === PK.ACT.CAST && st.p > .5 && st.p < .72) PK.bolt(pg, x, -220, 560, 14); if (rack && st.act === PK.ACT.SHOOT && st.p > .32) { const [hx, hy] = PK.grip(r, () => true, PK.pose(r, { ...st, p: .29 }), { ...st, p: .29 }, 2), k = (st.p - .32) * 1100; pg.fillStyle = '#3a7bff'; pg.beginPath(); pg.arc(hx + 110 + k, hy, st.special ? 46 : 19, 0, 7); pg.fill(); } }
    else { PK.paint(pg, sketch, tint()); for (const i of [0, 2]) PK.eye(pg, sketch.e[i], sketch.e[i + 1], PK.EYE + (eye === i ? 5 : 0), look[0], look[1], now % 3400 < 110); }
    if (!guide || stroke || eye >= 0) return; const c = PK.INKS[ink()].hex; pg.save(); pg.strokeStyle = c; pg.globalAlpha = .5; pg.lineWidth = 9; pg.lineCap = pg.lineJoin = 'round'; pg.setLineDash([3, 19]); pg.lineDashOffset = PK.calm ? 0 : -now / 40;
    for (const { p } of guide) { pg.beginPath(); for (let i = 0; i < p.length; i += 2) pg.lineTo(p[i], p[i + 1]); pg.stroke(); } pg.restore();
    const list = guide[Math.floor(now / 2200) % guide.length].p, pts = PK.strokeBeads(list), k = Math.min(1, now % 2200 / 1700) * (pts.length - 1), i = Math.floor(k), a = pts[i], b = pts[Math.min(i + 1, pts.length - 1)]; PK.finger(pg, a[0] + (b[0] - a[0]) * (k - i), a[1] + (b[1] - a[1]) * (k - i), 1.15);
  }

  // ---------------- the fight ----------------
  // One control: tap somebody to go and hit them, tap anywhere else to go there. A tap high up is a jump.
  let held = null, hover = null, sent = 0, lastTo = [0, 0], koBy = {}, hits = +(keep.get('hits') || 0); const ring = $('ring');
  const mine = () => stage.f.find(f => f.id === me), ask = m => toHost({ t: 'go', k: view.key, ...m });
  function act(to, drag) {
    if (view?.ph !== 'fight' || !stage.css) return; const f = mine(), now = performance.now(); if (!f) return; sent = now; lastTo = to; const x = Math.round(to[0]), y = Math.round(to[1]);
    if (f.out) { if (!drag) ask({ x, y }); return; } const foe = drag ? null : stage.foeAt(...to);
    if (foe) { ask({ foe: foe.i }); stage.mark = { foe, until: now + 2400 }; if (++hits < 9) { keep.set('hits', hits); if (hits === 2) { stage.hint = false; say(touch ? 'The stick walks and jumps. Or tap where to go' : 'Click anywhere else to walk or jump there', 4500, movesTip); } } } else { ask({ x, y }); stage.mark = { x: to[0], y: to[1], until: now + 700 }; }
  }
  ring.addEventListener('pointerdown', e => { if (view?.ph !== 'fight' || e.button || !stage.css) return; e.preventDefault(); PK.sound.unlock(); held = [e.clientX, e.clientY]; try { ring.setPointerCapture(e.pointerId); } catch { /* fine without */ } act(stage.toWorld(...held)); });
  ring.addEventListener('pointermove', e => { const p = [e.clientX, e.clientY]; if (e.pointerType === 'mouse') hover = p; if (held) held = p; });
  const release = () => { held = null; }; ring.addEventListener('pointerup', release); ring.addEventListener('pointercancel', release); ring.addEventListener('pointerleave', () => { hover = null; });
  ring.addEventListener('contextmenu', e => e.preventDefault());
  // Keyboard: arrows or WASD to move and jump, space to hit.
  const down = new Set(), KEYS = { ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', ArrowUp: 'u', w: 'u', ArrowDown: 'd', s: 'd', ' ': 'hit', j: 'hit', z: 'hit', k: 'kick', x: 'kick', l: 'power', c: 'power' }, keyOf = e => KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key], way = () => down.has('r') - down.has('l');
  addEventListener('keydown', e => {
    const k = keyOf(e); if (!k || shown !== 'fight' || e.ctrlKey || e.metaKey || e.target.closest?.('dialog') || e.key === ' ' && e.target.closest?.('button')) return; e.preventDefault(); if (e.repeat || view?.ph !== 'fight') return; PK.sound.unlock(); const f = mine(); if (!f) return;
    if (f.out) { const foe = stage.f.filter(q => !q.out); if (k === 'hit' && foe.length) ask({ x: Math.round(foe[Math.floor(Math.random() * foe.length)].x), y: 40 }); return; }
    if (k === 'l' || k === 'r') { down.add(k); ask({ dir: way() }); } else if (k === 'u') ask({ up: 1 }); else if (k === 'd') ask({ x: Math.round(f.x), y: Math.round(f.y + 400) }); else { move(k); hits = Math.max(hits, 9); stage.hint = false; }
  });
  addEventListener('keyup', e => { const k = keyOf(e); if (down.delete(k) && view?.ph === 'fight') ask({ dir: way() }); }); addEventListener('blur', () => { if (down.size && view?.ph === 'fight') ask({ dir: 0 }); down.clear(); held = null; });
  // The thumb stick on phones and tablets: left and right walk, up jumps, down drops through a shelf.
  const stick = $('stick'), knob = stick.firstElementChild; let thumb = null; app.toggleAttribute('data-touch', touch);
  function lean(e) {
    const r = stick.getBoundingClientRect(), R = r.width / 2, dx = (e.clientX - r.left - R) / R, dy = (e.clientY - r.top - R) / R, d = Math.max(1, Math.hypot(dx, dy)), t = thumb; knob.style.transform = `translate(${dx / d * R * .55}px, ${dy / d * R * .55}px)`;
    const dir = Math.abs(dx) > .24 ? Math.sign(dx) : 0, up = dy < -.42, low = dy > .6 && Math.abs(dx) < .6, f = mine(); if (view?.ph !== 'fight' || !f || f.out) return;
    if (dir !== t.dir) { t.dir = dir; ask({ dir }); } if (up && !t.up) { ask({ up: 1 }); t.at = performance.now(); } if (low && !t.low && !dir) ask({ x: Math.round(f.x), y: Math.round(f.y + 400) }); t.up = up; t.low = low;
  }
  stick.addEventListener('pointerdown', e => { e.preventDefault(); PK.sound.unlock(); try { stick.setPointerCapture(e.pointerId); } catch { /* fine without */ } thumb = { id: e.pointerId, dir: 0, up: false, low: false, at: 0 }; stick.classList.add('on'); lean(e); });
  stick.addEventListener('pointermove', e => { if (thumb?.id === e.pointerId) lean(e); });
  const letGo = e => { if (thumb && (!e || thumb.id === e.pointerId)) { if (thumb.dir && view?.ph === 'fight') ask({ dir: 0 }); thumb = null; knob.style.transform = ''; stick.classList.remove('on'); } }; for (const n of ['pointerup', 'pointercancel']) stick.addEventListener(n, letGo); stick.addEventListener('contextmenu', e => e.preventDefault());
  // The three attacks, as buttons. On a computer they also show which key to press.
  const pads = Object.fromEntries(['hit', 'kick', 'power'].map((k, i) => { const c = el('canvas', { width: 128, height: 128 }), name = el('span', {}), b = el('button', { type: 'button' }, c, name, touch ? null : el('kbd', {}, 'JKL'[i])); b.addEventListener('pointerdown', e => { e.preventDefault(); PK.sound.unlock(); move(k, true); }); b.addEventListener('click', e => { if (!e.detail) move(k, true); }); $('moves').append(b); return [k, Object.assign(b, { pic: c, label: name })]; }));
  $('moves').classList.toggle('keys', !touch); $('moves').addEventListener('contextmenu', e => e.preventDefault());
  function move(k, button) {
    const f = mine(); if (view?.ph !== 'fight' || !f || f.out) return; const b = pads[k]; b.classList.remove('go'); void b.offsetWidth; b.classList.add('go');
    if (k === 'power' && f.full < 100) return PK.sound.play('tick'); if (k === 'hit' && button && !thumb) { const foe = stage.f.filter(q => q !== f && !q.out).sort((p, q) => Math.abs(p.x - f.x) - Math.abs(q.x - f.x))[0]; if (foe && Math.hypot(foe.x - f.x, foe.y - f.y) > 150) { ask({ foe: foe.i }); stage.mark = { foe, until: performance.now() + 2400 }; return; } } // too far away: walks up to them first
    if (button && stage.hint && (hits += 1) > 3) { stage.hint = false; keep.set('hits', hits); } ask({ [k]: 1 });
  }
  function arm() { const w = designs[me]?.w || 0; for (const [k, b] of Object.entries(pads)) { PK.icon(b.pic, k === 'kick' ? k : k + w); b.label.textContent = k === 'kick' ? 'Kick' : k === 'hit' ? ['Punch', 'Smash', 'Shoot', 'Stab', 'Whack', 'Loose', 'Slash'][w] : PK.WEAPONS[w].power; } }
  const movesTip = () => { const w = PK.WEAPONS[designs[me]?.w || 0].power.toLowerCase(); say(touch ? `The buttons kick, and do your special: ${w}` : `Press K to kick, and L for ${w}`, 5000); };
  let tipT, padsAt = 0;
  function say(t, ms, then) { $('tip').textContent = t; clearTimeout(tipT); if (ms) tipT = setTimeout(() => { $('tip').textContent = ''; if (then && view?.ph === 'fight' && !mine()?.out) then(); }, ms); }
  function tip() {
    if (!mine()) return say('You’re in from the next fight', 6000); down.clear(); arm(); const tap = touch ? 'Tap' : 'Click'; stage.hint = hits < 2 ? `${tap} them to attack` : false;
    if (view.round === 1) say(touch ? 'The yellow ring is you. Tap somebody to hit them' : 'The yellow ring is you. Click somebody to hit them, or use the arrows and J', 8000); else if (view.round === 2) movesTip();
  }
  stage.onout = (f, by) => { koBy[f.id] = by ? by.id : 0; if (f.id === me) { stage.hint = false; say(`You’re out. ${touch ? 'Tap' : 'Click'} to drop paper balls on them`, 7000); } };
  const twist = () => PK.TWISTS.find(t => t.key === view?.twist);
  function twistNews() { const t = twist(); if (!t) return; const li = el('li', { className: 'big' }, `${t.name}! ${t.about}`); $('news').prepend(li); setTimeout(() => li.remove(), 4000); }
  // What just happened, in words, at the top of the screen.
  stage.onnews = (kind, f, by, part) => {
    if (kind === 'cut' && part === 'arm' && f.id !== me || kind !== 'out' && stage.f.length > 3 && f.id !== me && by?.id !== me) return; // in a crowd, only what concerns you
    const who = q => el('b', { style: `background:${q.tint}` }, q.id === me ? 'You' : q.name), out = kind === 'out', li = el('li', { className: out ? 'big' : '' }, ...(out ? by ? [who(by), ' knocked out ', who(f), { 0: ' by landing on their head', 3: ' with a kick', 4: ' with ink', 5: ' with lightning' }[f.why] || ''] : [who(f), f.id === me ? ' are out' : ' is out'] : [who(f), kind === 'eye' ? ' lost an eye' : part === 'leg' ? ' lost a leg' : ' lost part of an arm']));
    $('news').prepend(li); while ($('news').children.length > 3) $('news').lastChild.remove(); setTimeout(() => li.remove(), out ? 5000 : 2600);
  };
  let hudKey = '', chips = [];
  function hud() {
    const key = view.key + stage.f.map(f => f.id + f.out).join(); if (key !== hudKey) { hudKey = key; $('hud').replaceChildren(...(chips = stage.f.map(f => el('li', { className: (f.out ? 'out' : '') + (f.id === me ? ' me' : ''), style: `--c:${f.tint}` }, f.face0 ||= PK.portrait(f.design, f.tint, 88), el('span', {}, f.id === me ? 'You' : f.name, el('i', {})))))); }
    const f = mine(), t = performance.now(); $('moves').hidden = !f || f.out; stick.hidden = !touch || $('moves').hidden; if (stick.hidden && thumb) letGo(); if (thumb?.up && t - thumb.at > 420) { thumb.at = t; ask({ up: 1 }); } // held up: keeps jumping
    if (t - padsAt > 500) { padsAt = t; const h = $('hud').offsetHeight; stage.pads = [$('moves').offsetWidth, Math.max($('moves').offsetHeight, stick.offsetHeight)]; stage.over = h ? h + 16 : 0; app.style.setProperty('--hud', `${h}px`); }
    if (touch && stage.css) for (const c of [stick, $('moves')]) if (!c.hidden) { const q = c.getBoundingClientRect(), z = stage.z * stage.css.width / stage.el.width; c.classList.toggle('see', stage.f.some(p => { if (p.out || !p.seen) return false; const x = (p.x - stage.left) * z, y = (p.y - stage.top0) * z; return x > q.left - 14 && x < q.right + 14 && y > q.top - 24 && y < q.bottom; })); } // somebody is behind the buttons: let them show through if (f) { pads.power.style.setProperty('--full', `${f.full ?? 0}%`); pads.power.classList.toggle('full', f.full >= 100); }
    stage.f.forEach((f, i) => chips[i]?.style.setProperty('--life', `${f.out ? 0 : f.hp}%`));
  }

  // Living pictures outside the arena: on the cards before and after a fight, and for the champion.
  let living = [];
  const alive = (id, size, how) => { const p = player(id), d = designs[id]; if (!d) return null; const c = el('canvas', { width: size, height: size }), f = PK.doll(d, PK.TINTS[p?.tint || 0]); f.how = how; living.push([c, f]); return c; };
  function animate(now) {
    living = living.filter(q => q[0].isConnected); const t = PK.calm ? 0 : now / 1000; living.forEach(([c, f], i) => PK.drawOn(c, f, f.how === 'cheer' ? { ph: 0, run: 0, act: 3, p: 0, air: 0, t } : (t + i * .7) % 3 < 2 ? { ph: t * 9, run: 1, act: 0, p: 0, air: 0, t } : { ph: 0, run: 0, act: 1, p: (t + i * .7) % 3 - 2, air: 0, t }, now));
  }
  const art = (id, size, on) => { const p = player(id), d = designs[id]; return d ? PK.portrait(d, PK.TINTS[p?.tint || 0], size, on) : null; }, scars = id => { const f = loaded === view.key && stage.f.find(f => f.id === id); return f ? f.fin || f.on : null; };
  // Nobody in a fight shares a word of their name with somebody else. Everyone counts in the same order, so all screens agree.
  const called = id => { if (rival?.boss != null && id !== me) return rival.name; const taken = []; for (const k of Object.keys(designs).sort()) { const n = PK.fighterName(designs[k], k, taken); if (k === id) return n; taken.push(...n.split(' ')); } return ''; };
  function showCard() {
    const c = $('card'), s = view; c.className = s.ph === 'fight' ? '' : 'on'; app.toggleAttribute('data-card', s.ph !== 'fight'); if (s.ph === 'fight') return; c.replaceChildren(); $('tip').textContent = ''; living = [];
    if (s.ph === 'pause') return c.append(el('h2', {}, 'The host left'), el('p', {}, 'Someone else is running the room now. Carrying on in a moment.'));
    if (dKey !== s.key) return; const list = s.order.filter(id => designs[id] && player(id)), res = s.ph === 'result';
    const plus = id => res && player(id).delta ? el('span', { className: 'plus' }, `+${player(id).delta}`) : null, out = id => res && koBy[id] ? el('small', {}, `out by ${koBy[id] === me ? 'you' : nameOf(koBy[id])}`) : null, by = id => id === me ? 'by you' : `by ${nameOf(id)}`;
    // Everybody has to fit on one screen, on any phone: try every number of columns and keep the largest pictures.
    const W = innerWidth - 28, H = innerHeight, tall = H > W, low = H < 520, rest = res ? list.slice(1) : list, win = res ? Math.min(W * .56, tall ? H * (rest.length > 3 ? .18 : .26) : H * .5, 300) : 0, room = [tall || !res ? W : W - win - 60, H - (low ? 118 : tall ? 210 : 190) - (res && tall ? win + 50 : 0)], text = res ? 40 : low ? 58 : 72, wide = low ? 80 : 92; let size = 0;
    for (let n = 1; n <= rest.length && (n === 1 || n * (wide + 10) <= room[0]); n++) { const rows = Math.ceil(rest.length / n); size = Math.max(size, Math.min((room[0] - n * 12) / n, room[1] / rows - text - 12, 230)); } size = Math.max(52, Math.floor(size));
    c.classList.toggle('res', res); c.classList.toggle('side', res && !tall);
    c.append(el('h2', {}, res ? `${called(list[0])} wins` : PK.ARENAS[s.arena].name), ...!res && twist() ? [el('p', { className: 'twist' }, el('b', {}, twist().name), ` ${twist().about}`)] : [], el('div', { className: 'pics' }, res ? el('div', { className: 'first', style: `width:${Math.floor(win)}px` }, alive(list[0], 480, 'cheer'), el('b', {}, by(list[0])), plus(list[0])) : null,
      el('ul', { className: 'line', style: `--size:${size}px;--wide:${wide}px` }, ...rest.map((id, i) => el('li', { style: `animation-delay:${i * .1}s` }, res ? art(id, 300, scars(id)) : alive(id, 300, ''), el('b', {}, res ? nameOf(id) : called(id)), res ? out(id) : rival?.boss != null && id !== me ? null : by(id), plus(id))))),
      el('p', {}, rival ? res ? '' : rival.boss != null ? PK.BOSSES[rival.boss].trick : `${rival.name} drew that one. Beat it.` : res ? 'Win for 3 points, 1 for each knockout.' : 'Lose both eyes and you’re out. Last one standing wins.'));
  }

  // ---------------- bosses, and fighters sent in a link ----------------
  let rival = null, dare = null; // who is being fought alone, and the fighter a friend sent
  function fight(who) { rival = who; open('solo'); }
  const beaten = () => +(keep.get('bosses') || 0);
  function bossList() {
    const n = beaten(), list = $('bossList'); $('bossBox').hidden = false; $('enter').hidden = true;
    list.replaceChildren(...PK.BOSSES.map((b, i) => { const open = i <= n, d = PK.bossRival(i).design; return el('li', {}, el('button', { type: 'button', disabled: !open, onclick: () => { closeBosses(); fight(PK.bossRival(i)); } }, open ? PK.portrait(d, PK.TINTS[(i + 1) % PK.TINTS.length], 96) : el('i', {}, '?'), el('span', {}, el('b', {}, open ? b.name : `Boss ${i + 1}`), el('small', {}, i < n ? 'Beaten. Fight again?' : open ? b.trick : 'Beat the one above first')))); }));
    $('bossBox').scrollIntoView({ block: 'nearest' });
  }
  const closeBosses = () => { $('bossBox').hidden = true; $('enter').hidden = false; };
  $('bosses').onclick = () => { PK.sound.unlock(); bossList(); }; $('bossBack').onclick = closeBosses;
  // An invite to fight somebody's drawing: #f=the drawing.their name
  function readDare() {
    const m = location.hash.match(/^#f=([\w-]+)\.?(.*)$/), d = m && PK.unpackFighter(m[1]); let name = ''; try { name = decodeURIComponent(m?.[2] || ''); } catch { /* cut short in the chat */ }
    dare = d ? { name: name.replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').slice(0, 14) || 'A friend', skill: .1, twist: null, design: d } : null;
    $('dare').hidden = !dare; if (m && !dare) $('note').textContent = 'That fighter link is broken. Ask for it again.';
    if (dare) { $('darePic').replaceChildren(PK.portrait(dare.design, PK.TINTS[1], 160)); $('dareText').textContent = `${dare.name} sent their fighter. Can yours beat it?`; }
  }
  $('dareGo').onclick = () => fight(dare);
  const mineLink = () => `${(PK.config.shareBase || location.href.split('#')[0])}#f=${PK.packFighter(designs[me])}.${encodeURIComponent(myName())}`;
  $('send').onclick = async () => {
    const url = mineLink(); if (touch && navigator.share) { try { await navigator.share({ title: 'Paper Knuckles', text: 'Beat my fighter.', url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(url); $('saveNote').textContent = 'Link copied. Send it to a friend.'; } catch { $('saveNote').textContent = url; }
  };
  function rivalEnd(won) {
    const boss = rival.boss, next = boss != null && won && boss + 1 < PK.BOSSES.length;
    if (boss != null && won) keep.set('bosses', Math.max(beaten(), boss + 1));
    $('again').textContent = next ? 'Next boss' : won ? 'Fight again' : 'Try again';
    $('again').onclick = () => { if (next) rival = PK.bossRival(boss + 1); if (game) game.rival = rival; toHost({ t: 'start' }); };
    return won ? boss != null ? next ? `You beat ${rival.name}` : boss + 1 === PK.BOSSES.length ? 'You beat every boss' : `You beat ${rival.name}` : `You beat ${rival.name}’s fighter` : boss != null ? `${rival.name} wins` : `${rival.name}’s fighter wins`;
  }

  // ---------------- the end ----------------
  function finish() {
    const s = view, boss = s.host === me, top = s.order.map(player).filter(Boolean); if (!top.length) return; const w = top[0];
    const head = rival ? rivalEnd(w.id === me) : ''; if (!rival) { $('again').textContent = 'Play again'; $('again').onclick = () => toHost({ t: 'start' }); }
    $('send').hidden = !designs[me];
    $('champ').replaceChildren(...[(living = [], alive(w.id, 640, 'cheer')), el('h2', {}, head || (designs[w.id] ? called(w.id) : w.name)), el('p', { className: 'lead', style: 'margin:6px auto' }, w.id === me ? 'Champion, drawn by you' : rival?.boss != null ? `Tip: ${PK.BOSSES[rival.boss].trick}` : `Champion, drawn by ${w.name}`)].filter(Boolean));
    $('table').replaceChildren(...top.map(p => el('li', {}, art(p.id, 108), el('span', {}, p.id === me ? 'You' : p.name, el('small', {}, `${p.wins} won, ${p.kos} knockout${p.kos === 1 ? '' : 's'}`)), el('b', {}, String(p.score)))));
    $('awards').replaceChildren(...s.awards.map(a => el('p', {}, el('b', {}, a.name), `${a.who === player(me)?.name ? 'You' : a.who}, ${a.what}`)));
    $('again').hidden = !boss; $('toLobby').hidden = !boss || !!rival; $('table').hidden = $('awards').hidden = !!rival; $('toLobby').textContent = solo ? 'Change the settings' : 'Back to the room'; $('saveNote').textContent = boss ? '' : 'The host can start another game.';
  }
  $('toLobby').onclick = () => toHost({ t: 'lobby' });
  $('save').onclick = async () => {
    await document.fonts?.ready; const list = view.order.filter(id => designs[id] && player(id)).map(id => ({ by: player(id).name, tint: PK.TINTS[player(id).tint], design: designs[id], fighter: called(id) }));
    const data = await new Promise(r => PK.poster(list).toBlob(r, 'image/png')), filename = 'paper-knuckles-poster.png', file = new File([data], filename, { type: 'image/png' });
    if (touch && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const url = URL.createObjectURL(file); el('a', { href: url, download: filename }).click(); setTimeout(() => URL.revokeObjectURL(url), 9000); $('saveNote').textContent = 'Saved to your downloads.';
  };

  // ---------------- every frame ----------------
  let show = null, lastSec = -1;
  // The home page shows four ready-made fighters. The waiting room shows one for everybody in it, in their own colour.
  const party = new PK.Stage($('party')); let scene = demo, crowd = '';
  function startDemo() {
    const room = shown === 'lobby' && view, names = [...PK.drawingNames].sort(() => Math.random() - .5), arena = room ? 0 : Math.floor(Math.random() * 4); scene = room ? party : demo;
    const list = room ? view.players.filter(p => p.on).map((p, i) => ({ id: p.id, name: p.name, tint: PK.TINTS[p.tint], design: PK.ready(names[i], PK.INK, (i + 1) % 4) })) : names.slice(0, 4).map((n, i) => ({ id: n, name: '', tint: PK.TINTS[i], design: PK.ready(n, PK.INK, (i + 1) % 4) }));
    show = { sim: new PK.Sim(list, arena, { shrink: 1e9 }), at: {}, mind: {}, was: 0, end: 0 }; scene.load(list, arena, room ? me : null); scene.live = () => show.sim.snap(); if (list.length === 1) show.sim.order(list[0].id, { x: 420, y: 790 });
  }
  function playDemo(now) {
    const s = show.sim; if (now - show.was < 1000) s.step((now - show.was) / 1000); show.was = now;
    for (const f of s.left()) { show.at[f.id] ??= now + 700 + Math.random() * 900; if (now > show.at[f.id]) { const c = PK.think(s, f.id, show.mind[f.id] ??= {}, .3); show.at[f.id] = now + c.wait * 1000; if (c.go) s.order(f.id, c.go); } }
    PK.sound.hush = true; if (s.events.length) { scene.feed({ s: {}, e: s.events }, true); s.events = []; } scene.draw(now); PK.sound.hush = false;
    if (s.f.length > 1 && s.left().length < 2) { show.end ||= now + 2200; if (now > show.end) startDemo(); }
  }
  function frame(now) {
    requestAnimationFrame(frame);
    if (shown === 'home' || shown === 'lobby' && $('party').offsetWidth) playDemo(now); else if (shown === 'draw') drawPad(now);
    else if (shown === 'fight' && loaded >= 0) {
      const p = held || hover, to = p && view?.ph === 'fight' && stage.css && stage.z ? stage.toWorld(...p) : null; if (held && to && now - sent > 140 && Math.hypot(to[0] - lastTo[0], to[1] - lastTo[1]) > 45) act(to, true); // hold and drag to lead it around
      if (view.ph !== 'fight' || mine()?.out) stage.hint = false; stage.draw(now, to); if (view.ph === 'fight') hud();
    }
    if (living.length && (shown === 'end' || shown === 'fight')) animate(now);
    if (shown === 'draw' && view) { const s = Math.max(0, Math.ceil((endAt - now) / 1000)); if (s !== lastSec) { lastSec = s; $('clock').textContent = s; $('clock').classList.toggle('low', s <= 10); if (s <= 5 && s > 0 && !isReady) PK.sound.play('tick'); if (s === 0 && view.ph === 'draw' && !isReady) { stroke = null; sendSketch(true); } } }
  }
  addEventListener('resize', () => { stage.css = demo.css = party.css = null; });

  // ---------------- home ----------------
  const hashCode = () => { const h = location.hash.slice(1).toUpperCase(); return /^[A-Z]{5}$/.test(h) ? h : null; };
  function label() { closeBosses(); readDare(); const h = hashCode(); $('go').textContent = h ? `Join room ${h}` : 'Create a room'; roomChoice.invited(h); }
  async function joinLink(h) { await open('join', h); if (!code && $('note').textContent === WHY.noroom) { $('code').value = ''; await open('host', h); } } // an old invite opens its room again
  $('enter').onsubmit = e => { e.preventDefault(); const h = hashCode(); if (h) joinLink(h); else open('host'); };
  $('join').onclick = () => { const c = $('code').value.trim().toUpperCase(); if (/^[A-Z]{5}$/.test(c)) open('join', c); else { $('note').textContent = 'A room code has five letters.'; $('code').focus(); } };
  $('solo').onclick = () => fight(null); $('leave').onclick = () => quit(); $('logo').onclick = () => { if (['lobby', 'end'].includes(shown)) quit(); };
  const muteText = () => { $('mute').querySelector('span').textContent = PK.sound.off ? 'Sound off' : 'Sound on'; $('mute').setAttribute('aria-label', 'Sound'); press($('mute'), PK.sound.off); }; $('mute').onclick = () => { PK.sound.unlock(); PK.sound.toggle(); muteText(); };
  addEventListener('hashchange', () => { if (shown === 'home') label(); }); addEventListener('pointerdown', () => PK.sound.unlock(), { once: true });

  $('name').value = keep.get('name') || ''; muteText(); label(); startDemo(); requestAnimationFrame(frame);
  document.fonts?.load('20px "Gasoek One"').then(() => { if (shown === 'home') startDemo(); }).catch(() => {}); // the scenery has lettering on it
  // A refresh in the middle of a game goes straight back in.
  const was = keep.get('room', sessionStorage); if (was && was === hashCode()) joinLink(was);
  PK.debug = { get view() { return view; }, get game() { return game; }, get port() { return port; }, stage, demo, get designs() { return designs; }, hop };
}
