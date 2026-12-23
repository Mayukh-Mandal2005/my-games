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
  const myName = () => $('name').value.trim() || 'Player';

  function runHost(p, from) {
    port = p; conns = new Map(); const seen = new Map(), banned = new Set();
    const local = m => { const c = clone(m); queueMicrotask(() => { if (game) onMessage(c); }); };
    game = new PK.Game({
      max: PK.config.maxPlayers, rate: PK.inClaude() ? 100 : 50,
      send: (id, m) => { if (id === me) local(m); else { const c = conns.get(id); if (c !== undefined) p?.send(c, m); } },
      cast: m => { local(m); if (!p || !conns.size) return; if (p.all) p.all(m); else for (const c of conns.values()) p.send(c, m); },
    });
    bots = new PK.Bots(game);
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
    noroom: 'That room is not open. Check the code, or start your own room.', full: 'That room is full.', removed: 'The host removed you from that room.',
    offline: 'Could not reach the game service. Check your internet and try again.', blocked: 'Your network blocked the connection. Try mobile data or another Wi-Fi.',
  };
  const newCode = () => Array.from({ length: 5 }, () => 'BCDFGHJKLMNPQRSTVWXZ'[Math.floor(Math.random() * 20)]).join('');
  const busy = on => { for (const b of $('enter').querySelectorAll('button')) b.disabled = on; };
  async function open(kind, want) {
    PK.sound.unlock(); keep.set('name', $('name').value.trim()); $('note').textContent = ''; view = null; me = null; designs = {}; dKey = -1; sketch = null;
    solo = kind === 'solo'; code = want || newCode();
    const last = want && keep.get('last', sessionStorage), saved = last?.code === want ? last : null; if (saved) { me = saved.view.me; designs = saved.designs; } // back after a refresh
    if (solo) { code = null; runHost(null); for (let i = 0; i < 3; i++) PK.addBot(game); game.start(); game.flush(); return; }
    busy(true); $('note').textContent = kind === 'join' ? 'Joining…' : 'Opening your room…';
    try {
      if (kind === 'join') await connect();
      else for (let i = 0; ; i++) try { runHost(await PK.net().host(code), saved?.view); break; } catch (e) { if (e.code !== 'taken' || i > 3) throw e; if (want) { await connect(); break; } code = newCode(); }
      $('note').textContent = ''; keep.set('room', code, sessionStorage); setHash(code); navigator.wakeLock?.request('screen').catch(() => {});
    } catch (e) { port?.close(); port = null; code = null; $('note').textContent = WHY[e.code] || WHY.offline; if (e.code === 'noroom') $('code').value = want; }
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
    if (fresh) { showCard(); setup(); if (s.ph === 'fight') { S.play('bell'); $('ring').focus({ preventScroll: true }); tip(); } if (s.ph === 'intro' || s.ph === 'result') S.play('done'); }
    hud();
  }
  // Gets the arena ready as soon as the drawings are here.
  function setup() {
    if (dKey !== view.key || loaded === view.key || !['intro', 'fight'].includes(view.ph)) return; loaded = view.key;
    stage.load(view.order.filter(id => designs[id]).map(id => ({ id, name: player(id)?.name || '', tint: PK.TINTS[player(id)?.tint || 0], design: designs[id] })), view.arena, me);
    stage.delay = PK.inClaude() ? 240 : 115; stage.live = game ? () => game?.sim?.snap() : null; held = null; queued = null;
  }
  let shown = 'home';
  function screen(s) {
    if (shown !== s) { shown = s; app.dataset.screen = s; document.body.style.background = { lobby: '#19b5ad', draw: '#19b5ad', fight: '#2b2740' }[s] || ''; scrollTo(0, 0); if (s === 'home') startDemo(); }
    $('where').textContent = s === 'home' || s === 'lobby' ? '' : solo ? 'Practice' : `Room ${code}`;
  }

  // ---------------- lobby ----------------
  const link = () => (PK.config.shareBase || location.href.split('#')[0]) + '#' + code;
  function lobby() {
    const s = view, boss = s.host === me, people = s.players; document.querySelector('.invite').hidden = solo; $('codeBig').textContent = code || '';
    if (PK.inClaude()) $('inviteText').textContent = 'Open this same page on another device and type the code. Friends need access to this page and a Claude account.';
    $('share').hidden = !navigator.share || PK.inClaude(); $('crowdTitle').textContent = people.length === 1 ? 'Just you so far' : `${people.length} players`;
    $('crowd').replaceChildren(...people.map(p => el('li', {}, blob(p), p.name, el('small', {}, p.id === me ? 'You' : p.id === s.host ? 'Host' : p.bot ? 'Computer' : ''), boss && p.id !== me ? el('button', { type: 'button', className: 'quiet', onclick: () => toHost({ t: 'kick', who: p.id }) }, 'Remove') : null)));
    $('addBot').hidden = !boss || people.length >= PK.config.maxPlayers;
    const opt = (title, k, list) => el('fieldset', { disabled: !boss }, el('legend', {}, title), el('div', { className: 'set' }, ...list.map(([v, t]) => press(el('button', { type: 'button', onclick: () => toHost({ t: 'cfg', c: { ...s.cfg, [k]: v } }) }, t), s.cfg[k] === v))));
    $('opts').replaceChildren(opt('Fights', 'rounds', [[1, '1'], [3, '3'], [5, '5']]), opt('Drawing time', 'secs', [[45, '45 s'], [75, '75 s'], [120, '2 min']]));
    $('start').hidden = !boss; $('start').disabled = people.length < 2; $('startNote').textContent = !boss ? 'The host starts the game.' : people.length < 2 ? 'You need at least one more player.' : ''; $('startNote').hidden = !$('startNote').textContent;
  }
  $('start').onclick = () => toHost({ t: 'start' }); $('addBot').onclick = () => toHost({ t: 'bot' });
  $('copy').onclick = async () => { try { await navigator.clipboard.writeText(link()); $('copy').textContent = 'Link copied'; } catch { $('inviteText').textContent = link(); $('copy').textContent = 'Copy it from above'; } setTimeout(() => { $('copy').textContent = 'Copy the link'; }, 2500); };
  $('share').onclick = () => navigator.share({ title: 'Paper Knuckles', text: 'Draw something. I will flatten it.', url: link() }).catch(() => {});

  // ---------------- the drawing pad ----------------
  const pad = $('pad'), pg = pad.getContext('2d'), Z = 1.5; let sketch = null, ink = 0, max = 100, used = 0, stroke = null, eye = -1, padDirty = true, look = [1, 0], isReady = false, shownArt = null;
  const fresh = () => ({ s: [], e: [270, 210, 345, 210] });
  function startPad() {
    max = player(me)?.ink || 100; const mine = designs[me]; if (view.round === 1 || !sketch) sketch = view.round > 1 && mine ? clone(mine) : fresh();
    stroke = null; eye = -1; isReady = false; padDirty = true; count(); if (!touch) document.activeElement?.blur();
  }
  function padInfo() {
    const p = player(me); if (!p) return; max = p.ink; isReady = p.ready; const again = view.round > 1;
    $('drawTitle').textContent = again ? `Fight ${view.round} of ${view.cfg.rounds}. Add more ink` : 'Draw your fighter';
    $('drawHint').textContent = again ? (p.extra && player(me).place === 0 && view.players.some(q => q.extra < p.extra) ? 'You were knocked out first, so you get extra ink.' : 'Patch it up, or start over with a new idea.') : 'It fights facing right. Drag the eyes where you want them. Lose both and you’re out.';
    $('ready').textContent = isReady ? 'Waiting for the others' : 'Ready to fight'; $('waiting').replaceChildren(...view.players.filter(q => q.on && q.id !== me).map(q => el('li', { className: q.ready ? 'ok' : '' }, `${q.name} ${q.ready ? 'is ready' : 'is drawing'}`))); count();
  }
  $('pens').append(...PK.INKS.map((q, i) => el('button', { type: 'button', onclick: () => { ink = i; pens(); PK.sound.play('pop'); } }, el('i', { style: `background:${q.hex}` }), el('span', {}, el('b', {}, q.name), ' ' + q.does))));
  const pens = () => [...$('pens').children].forEach((b, i) => press(b, i === ink)); pens();
  function count() { if (!sketch) return; used = PK.inkUsed(sketch); const left = Math.max(0, max - used); $('inkLeft').style.transform = `scaleX(${left / max})`; $('inkText').textContent = left ? `${left} ink left` : 'Out of ink'; $('ready').disabled = isReady || !used; }
  let sendT = 0;
  const sendSketch = done => { clearTimeout(sendT); const go = () => { if (view?.ph === 'draw') toHost({ t: 'design', k: view.key, d: sketch, done: !!done }); }; if (done) go(); else sendT = setTimeout(go, 250); };
  const changed = () => { padDirty = true; count(); sendSketch(false); };
  const padAt = e => { const r = pad.getBoundingClientRect(), f = (v, a, b) => Math.max(PK.R, Math.min(585, Math.round((v - a) / b * 600))); return [f(e.clientX, r.left, r.width), f(e.clientY, r.top, r.height)]; };
  pad.addEventListener('pointerdown', e => {
    if (view?.ph !== 'draw' || stroke || eye >= 0 || e.button) return; e.preventDefault(); pad.setPointerCapture(e.pointerId); PK.sound.unlock(); const [x, y] = padAt(e);
    const near = [0, 2].map(i => Math.hypot(sketch.e[i] - x, sketch.e[i + 1] - y)); if (Math.min(...near) < 34) { eye = near[0] < near[1] ? 0 : 2; return; }
    if (used >= max) { $('inkText').textContent = 'Out of ink. Undo something to draw more'; return; }
    stroke = { c: ink, p: [x, y], id: e.pointerId }; sketch.s.push({ c: ink, p: stroke.p }); padDirty = true; count();
  });
  pad.addEventListener('pointermove', e => {
    for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
      const [x, y] = padAt(q); look = [x - 300, y - 250];
      if (eye >= 0) { sketch.e[eye] = x; sketch.e[eye + 1] = y; padDirty = true; }
      else if (stroke && e.pointerId === stroke.id) { const p = stroke.p, n = p.length; if (Math.hypot(x - p[n - 2], y - p[n - 1]) < 5) continue; p.push(x, y); if (PK.inkUsed(sketch) > max) { p.length = n; count(); return; } padDirty = true; }
    }
    if (stroke) count();
  });
  const lift = () => { if (!stroke && eye < 0) return; stroke = null; eye = -1; changed(); }; pad.addEventListener('pointerup', lift); pad.addEventListener('pointercancel', lift);
  $('undo').onclick = () => { sketch.s.pop(); changed(); }; $('wipe').onclick = () => { sketch = fresh(); changed(); };
  let lastAuto; $('auto').onclick = () => { const n = PK.drawingNames.filter(n => n !== lastAuto); lastAuto = n[Math.floor(Math.random() * n.length)]; sketch = PK.ready(lastAuto, max); PK.sound.play('pop'); changed(); };
  $('ready').onclick = () => { PK.sound.play('done'); isReady = true; $('ready').disabled = true; sendSketch(true); };
  addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'z' && shown === 'draw' && sketch?.s.length) { e.preventDefault(); $('undo').click(); } });
  function drawPad(now) {
    if (!sketch) return; shownArt ||= Object.assign(document.createElement('canvas'), { width: 900, height: 900 });
    if (padDirty) { padDirty = false; const g = shownArt.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 900, 900); g.setTransform(Z, 0, 0, Z, 0, 0); PK.paint(g, sketch, PK.TINTS[player(me)?.tint || 0]); }
    pg.setTransform(1, 0, 0, 1, 0, 0); pg.fillStyle = '#fff'; pg.fillRect(0, 0, 900, 900); pg.fillStyle = '#d9d5e6'; for (let x = 45; x < 900; x += 45) for (let y = 45; y < 900; y += 45) pg.fillRect(x - 2, y - 2, 4, 4);
    const b = PK.calm || stroke || eye >= 0 ? 0 : Math.sin(now / 260) * .008; pg.setTransform(1 + b, 0, 0, 1 - b, -450 * b, 700 * b); pg.drawImage(shownArt, 0, 0); pg.scale(Z, Z); for (const i of [0, 2]) PK.eye(pg, sketch.e[i], sketch.e[i + 1], PK.EYE + (eye === i ? 5 : 0), look[0], look[1], now % 3400 < 110);
  }

  // ---------------- the fight ----------------
  let held = null, hover = null, queued = null; const ring = $('ring');
  const mine = () => stage.f.find(f => f.id === me);
  const leap = to => { if (view?.ph !== 'fight') return; const f = mine(); if (!f) return; if (!f.out && f.cd > 30) { queued = { to, until: performance.now() + 500 }; return; } queued = null; toHost({ t: 'leap', k: view.key, x: Math.round(to[0]), y: Math.round(to[1]) }); f.sq = -.2; leaps++; };
  let leaps = 0;
  ring.addEventListener('pointerdown', e => { if (view?.ph !== 'fight' || e.button) return; e.preventDefault(); PK.sound.unlock(); const p = [e.clientX, e.clientY]; if (e.pointerType === 'mouse') leap(stage.toWorld(...p)); else { held = p; try { ring.setPointerCapture(e.pointerId); } catch { /* fine without */ } } });
  ring.addEventListener('pointermove', e => { const p = [e.clientX, e.clientY]; if (e.pointerType === 'mouse') hover = p; else if (held) held = p; });
  ring.addEventListener('pointerup', e => { if (held) leap(stage.toWorld(e.clientX, e.clientY)); held = null; }); ring.addEventListener('pointercancel', () => { held = null; }); ring.addEventListener('pointerleave', () => { hover = null; });
  ring.addEventListener('contextmenu', e => e.preventDefault());
  const KEYS = { ArrowLeft: [-430, -120], a: [-430, -120], ArrowRight: [430, -120], d: [430, -120], ArrowUp: [0, -330], w: [0, -330], ArrowDown: [0, 330], s: [0, 330] };
  addEventListener('keydown', e => { const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (!k || shown !== 'fight' || e.repeat || e.ctrlKey || e.metaKey) return; e.preventDefault(); PK.sound.unlock(); const f = mine(); if (f) leap(f.out ? [800 + k[0], 0] : [f.x + k[0], f.y + k[1]]); });
  let tipT;
  function say(t, ms) { $('tip').textContent = t; clearTimeout(tipT); if (ms) tipT = setTimeout(() => { $('tip').textContent = ''; }, ms); }
  function tip() { if (!mine()) say('You’re in from the next fight', 6000); else say(touch ? 'Tap where you want to leap. Hit them with your red bits' : 'Click where you want to leap. Hit them with your red bits', view.round === 1 ? 9000 : 3500); }
  stage.onout = (f, by) => { if (f.id === me) say('You’re out. Tap to drop paper balls on them', 7000); else if (by?.id === me) say(`You knocked out ${f.name}`, 2500); else if (by) say(`${by.name} knocked out ${f.name}`, 2500); };
  let hudKey = '';
  function hud() { const key = view.key + stage.f.map(f => f.id + f.out).join(); if (key === hudKey) return; hudKey = key; $('hud').replaceChildren(...stage.f.map(f => el('li', { className: f.out ? 'out' : '', style: `background:${f.tint}` }, f.id === me ? 'You' : f.name))); }

  const art = (id, size) => { const p = player(id), d = designs[id]; return d ? PK.portrait(d, PK.TINTS[p?.tint || 0], size) : null; };
  function showCard() {
    const c = $('card'), s = view; c.className = s.ph === 'fight' ? '' : 'on'; app.toggleAttribute('data-card', s.ph !== 'fight'); if (s.ph === 'fight') return; c.replaceChildren(); $('tip').textContent = '';
    if (s.ph === 'pause') return c.append(el('h2', {}, 'The host left'), el('p', {}, 'Someone else is running the room now. Carrying on in a moment.'));
    if (dKey !== s.key) return; const list = s.order.filter(id => designs[id] && player(id)), res = s.ph === 'result';
    c.append(el('h2', {}, res ? `${PK.fighterName(designs[list[0]])} wins` : PK.ARENAS[s.arena].name),
      el('ul', { className: 'line' + (list.length > 4 ? ' many' : '') }, ...list.map((id, i) => el('li', { className: res && !i ? 'first' : '', style: `animation-delay:${i * .13}s` }, art(id, 300), el('b', {}, PK.fighterName(designs[id])), id === me ? 'by you' : `by ${nameOf(id)}`, res && player(id).delta ? el('div', {}, el('span', { className: 'plus' }, `+${player(id).delta}`)) : null))),
      el('p', {}, res ? 'Win for 3 points, 1 for each knockout.' : 'Red hurts. Lose both eyes and you’re out.'));
  }

  // ---------------- the end ----------------
  function finish() {
    const s = view, boss = s.host === me, top = s.order.map(player).filter(Boolean); if (!top.length) return; const w = top[0];
    $('champ').replaceChildren(...[art(w.id, 640), el('h2', {}, designs[w.id] ? PK.fighterName(designs[w.id]) : w.name), el('p', { className: 'lead', style: 'margin:6px auto' }, w.id === me ? 'Champion, drawn by you' : `Champion, drawn by ${w.name}`)].filter(Boolean));
    $('table').replaceChildren(...top.map(p => el('li', {}, art(p.id, 108), el('span', {}, p.id === me ? 'You' : p.name, el('small', {}, `${p.wins} won, ${p.kos} knockout${p.kos === 1 ? '' : 's'}`)), el('b', {}, String(p.score)))));
    $('awards').replaceChildren(...s.awards.map(a => el('p', {}, el('b', {}, a.name), `${a.who}, ${a.what}`)));
    $('again').hidden = !boss; $('toLobby').hidden = !boss; $('toLobby').textContent = solo ? 'Change the settings' : 'Back to the room'; $('saveNote').textContent = boss ? '' : 'The host can start another game.';
  }
  $('again').onclick = () => toHost({ t: 'start' }); $('toLobby').onclick = () => toHost({ t: 'lobby' });
  const saver = PK.inClaude() ? globalThis.claude.use('downloads').catch(() => null) : null; saver?.then(s => { $('save').hidden = !s; });
  $('save').onclick = async () => {
    await document.fonts?.ready; const list = view.order.filter(id => designs[id] && player(id)).map(id => ({ by: player(id).name, tint: PK.TINTS[player(id).tint], design: designs[id], fighter: PK.fighterName(designs[id]) }));
    const data = await new Promise(r => PK.poster(list).toBlob(r, 'image/png')), filename = 'paper-knuckles-poster.png', file = new File([data], filename, { type: 'image/png' });
    if (PK.inClaude()) { try { await (await saver).save({ filename, data: file }); $('saveNote').textContent = 'Saved.'; } catch { $('saveNote').textContent = 'The poster was not saved.'; } return; }
    if (touch && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const url = URL.createObjectURL(file); el('a', { href: url, download: filename }).click(); setTimeout(() => URL.revokeObjectURL(url), 9000); $('saveNote').textContent = 'Saved to your downloads.';
  };

  // ---------------- every frame ----------------
  let show = null, lastSec = -1;
  function startDemo() {
    const names = [...PK.drawingNames].sort(() => Math.random() - .5).slice(0, 4), list = names.map((n, i) => ({ id: n, name: '', tint: PK.TINTS[i], design: PK.ready(n, 150) }));
    show = { sim: new PK.Sim(list, Math.floor(Math.random() * 4), { shrink: 1e9 }), at: {}, was: 0, end: 0 }; demo.load(list, show.sim.arena, null); demo.label = () => {}; demo.live = () => show.sim.snap();
  }
  function playDemo(now) {
    const s = show.sim; if (now - show.was < 1000) s.step((now - show.was) / 1000); show.was = now;
    for (const f of s.left()) { show.at[f.id] ??= now + 700 + Math.random() * 900; if (now > show.at[f.id]) { show.at[f.id] = now + 900 + Math.random() * 1200; const to = PK.botAim(s, f.id); if (to) s.leap(f.id, ...to); } }
    PK.sound.hush = true; if (s.events.length) { demo.feed({ s: {}, e: s.events }, true); s.events = []; } demo.draw(now); PK.sound.hush = false;
    if (s.left().length < 2) { show.end ||= now + 2200; if (now > show.end) startDemo(); }
  }
  function frame(now) {
    requestAnimationFrame(frame);
    if (shown === 'home') playDemo(now); else if (shown === 'draw') drawPad(now);
    else if (shown === 'fight' && loaded >= 0) {
      const f = mine(); if (queued && f) { if (now > queued.until || view.ph !== 'fight') queued = null; else if (f.cd <= 30 || f.out) { const q = queued; queued = null; leap(q.to); } }
      const p = held || hover; stage.draw(now, p && view?.ph === 'fight' && stage.css ? stage.toWorld(...p) : null);
    }
    if (shown === 'draw' && view) { const s = Math.max(0, Math.ceil((endAt - now) / 1000)); if (s !== lastSec) { lastSec = s; $('clock').textContent = s; $('clock').classList.toggle('low', s <= 10); if (s <= 5 && s > 0 && !isReady) PK.sound.play('tick'); if (s === 0 && view.ph === 'draw' && !isReady) { stroke = null; sendSketch(true); } } }
  }
  addEventListener('resize', () => { stage.css = demo.css = null; });

  // ---------------- home ----------------
  const hashCode = () => { const h = location.hash.slice(1).toUpperCase(); return /^[A-Z]{5}$/.test(h) ? h : null; };
  function label() { const h = hashCode(); $('go').textContent = h ? `Join room ${h}` : 'Play with friends'; $('go').classList.toggle('red', !!h); $('solo').classList.toggle('red', !h); $('enter').insertBefore(h ? $('go') : $('solo'), h ? $('solo') : $('go')); $('code').value = ''; }
  async function joinLink(h) { await open('join', h); if (!code && $('note').textContent === WHY.noroom) { $('code').value = ''; await open('host', h); } } // an old invite opens its room again
  $('enter').onsubmit = e => { e.preventDefault(); const typed = $('code').value.trim().toUpperCase(), h = hashCode(); if (typed) open('join', typed); else if (h) joinLink(h); else open('host'); };
  $('join').onclick = () => { const c = $('code').value.trim().toUpperCase(); if (/^[A-Z]{5}$/.test(c)) open('join', c); else { $('note').textContent = 'A room code has five letters.'; $('code').focus(); } };
  $('solo').onclick = () => open('solo'); $('leave').onclick = () => quit(); $('logo').onclick = () => { if (['lobby', 'end'].includes(shown)) quit(); };
  const muteText = () => { $('mute').textContent = PK.sound.off ? 'Sound off' : 'Sound on'; press($('mute'), PK.sound.off); }; $('mute').onclick = () => { PK.sound.unlock(); PK.sound.toggle(); muteText(); };
  addEventListener('hashchange', () => { if (shown === 'home') label(); }); addEventListener('pointerdown', () => PK.sound.unlock(), { once: true });

  $('name').value = keep.get('name') || ''; muteText(); label(); startDemo(); requestAnimationFrame(frame);
  document.fonts?.load('20px "Gasoek One"').then(() => { if (shown === 'home') startDemo(); }).catch(() => {}); // the scenery has lettering on it
  // A refresh in the middle of a game goes straight back in.
  const was = keep.get('room', sessionStorage); if (was && was === hashCode()) joinLink(was);
  PK.debug = { get view() { return view; }, get game() { return game; }, get port() { return port; }, stage, demo, get designs() { return designs; }, hop };
}
