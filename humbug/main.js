// The player's side: screens, writing, voting, and running the room when you are its host.
{
  const $ = id => document.getElementById(id), app = $('app');
  const clone = o => JSON.parse(JSON.stringify(o)), wait = ms => new Promise(r => setTimeout(r, ms));
  const keep = {
    get(k, s = localStorage) { try { return JSON.parse(s.getItem('hb-' + k)); } catch { return null; } },
    set(k, v, s = localStorage) { try { s.setItem('hb-' + k, JSON.stringify(v)); } catch { /* storage blocked */ } },
  };
  // All text from players goes in as text, never as markup.
  const el = (tag, props = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) if (k === 'pic') e.innerHTML = v; else if (k in e) e[k] = v; else e.setAttribute(k, v);
    e.append(...kids.filter(k => k != null)); return e;
  };
  const pic = p => el('div', { className: 'pic', pic: HB.face(p?.av) });
  const press = (b, on) => (b.setAttribute('aria-pressed', on), b);

  let face = keep.get('face') || HB.newFace(), view = null, me = null, code = null, endAt = 0, old = {}, step = -1, usedN = 0;
  let game = null, bots = null, port = null, conns = null, solo = false, stopLoop = null, missed = 0, joinTok = null, hopping = false;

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
    game = new HB.Game({ max: HB.config.maxPlayers, used: keep.get('used') || [], send: (id, m) => { if (id === me) { const c = clone(m); queueMicrotask(() => onMessage(c)); } else { const c = conns.get(id); if (c !== undefined) p?.send(c, m); } } });
    bots = new HB.Bots(game);
    if (from) game.adopt(from, me, token()); else me = game.add({ name: myName(), av: face, tok: token(), fresh: !keep.get('played') }).id;
    const who = c => { for (const [id, x] of conns || []) if (x === c) return id; };
    game.onkick = q => { if (q.tok) banned.add(q.tok); const c = conns.get(q.id); if (c !== undefined) p?.send(c, { t: 'no', why: 'removed' }); conns.delete(q.id); };
    if (p) {
      p.onmsg = (c, m) => {
        if (!game) return; seen.set(c, Date.now());
        if (m.t === 'hello') {
          if (who(c)) return;
          if (banned.has(m.tok)) return p.send(c, { t: 'no', why: 'removed' });
          let q = game.players.find(q => q.tok && q.tok === m.tok) || game.players.find(q => q.id === m.id && !q.tok && !q.bot && !q.on);
          if (q) q.tok = m.tok; else q = game.add({ name: m.name, av: m.av, tok: m.tok, fresh: m.fresh });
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
      bots.tick(); game.tick(); if (game.used.size !== usedN) { usedN = game.used.size; keep.set('used', [...game.used]); }
      for (const [id, c] of conns) if (Date.now() - (seen.get(c) || 0) > 75000) { conns.delete(id); game.leave(id); }
    });
    game.flush();
  }
  // Someone else holds this room now (or the relay dropped us): come back as a player.
  function stepDown() { stopHost(); hop(); }
  function stopHost() { stopLoop?.(); stopLoop = null; game = bots = conns = null; }

  async function connect() {
    const p = await HB.net().join(code); port = p; missed = 0;
    await new Promise((ok, no) => {
      const t = setTimeout(() => { p.close(); no(Object.assign(new Error(), { code: 'offline' })); }, 9000);
      p.onmsg = m => {
        if (m.t === 'no') { clearTimeout(t); p.close(); no(Object.assign(new Error(), { code: m.why })); }
        if (m.t === 'welcome') { clearTimeout(t); me = m.id; p.onmsg = onMessage; ok(); }
      };
      p.onclose = () => { clearTimeout(t); no(Object.assign(new Error(), { code: 'offline' })); };
      p.send({ t: 'hello', name: myName(), av: face, tok: token(), fresh: !keep.get('played'), id: me || (keep.get('room', sessionStorage) === code ? keep.get('me', sessionStorage) : null) });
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
    await wait(500); // let the old host finish closing
    while (Date.now() - t0 < 80000 && code === room) {
      try { await connect(); return done(); } catch (e) {
        if (['full', 'removed'].includes(e.code)) { done(); return quit(WHY[e.code]); }
        if (e.code === 'noroom' && last && Date.now() - t0 > rank * 4000) {
          try { const p = await HB.net().host(room); if (code !== room) { p.close(); return done(); } runHost(p, last); return done(); } catch { /* somebody was quicker: join them */ }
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

  async function open(kind, want, from) {
    HB.sound.unlock(); keep.set('name', $('name').value.trim()); $('note').textContent = ''; view = null; me = null; old = {};
    solo = kind === 'solo'; code = want || newCode();
    if (solo) { code = null; runHost(null); for (let i = 0; i < 3; i++) HB.addBot(game); game.start(); game.flush(); return; }
    busy(true); $('note').textContent = kind === 'join' ? 'Joining…' : 'Opening your room…';
    try {
      if (kind === 'join') await connect();
      else for (let i = 0; ; i++) try { const p = await HB.net().host(code); if (from) me = from.me; runHost(p, from); break; } catch (e) { if (e.code !== 'taken' || i > 3) throw e; if (want) { await connect(); break; } code = newCode(); }
      $('note').textContent = ''; keep.set('room', code, sessionStorage); setHash(code);
      navigator.wakeLock?.request('screen').catch(() => {});
    } catch (e) { port?.close(); port = null; code = null; $('note').textContent = WHY[e.code] || WHY.offline; if (e.code === 'noroom') { $('code').value = want; } }
    busy(false);
  }
  const setHash = h => { try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch { /* not allowed here */ } };
  function quit(why = '') {
    if (game) for (const [, c] of conns) port?.send(c, { t: 'bye' }); else port?.send({ t: 'bye' });
    const p = port; port = null; code = null; stopHost(); setTimeout(() => p?.close(), 150);
    view = null; me = null; solo = false; step = -1; keep.set('room', null, sessionStorage); keep.set('view', null, sessionStorage); setHash(''); label(); $('note').textContent = why; screen('home');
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
    switch (m.t) {
      case 'v': onView(m.s); break;
      case 'nope': nope(); break;
      case 'bye': hop(); break;
      case 'no': quit(WHY[m.why]); break;
    }
  }
  const player = id => view?.players.find(p => p.id === id), nameOf = id => id === me ? 'You' : player(id)?.name || 'Someone';
  const list = ids => { const n = ids.map(nameOf).sort((a, b) => (b === 'You') - (a === 'You')); return n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' + n.at(-1) : n[0] || ''; };
  function onView(s) {
    old = view || {}; view = s; if (me !== s.me || !old.me) keep.set('me', s.me, sessionStorage); me = s.me; if (!solo) keep.set('view', s, sessionStorage); endAt = performance.now() + s.left;
    const fresh = old.ph !== s.ph || old.n !== s.n || old.q !== s.q;
    screen({ lobby: 'lobby', over: 'end' }[s.ph] || 'game');
    if (fresh) {
      step = -1; picked = null;
      if (s.ph === 'write' || s.spot && s.ph === 'vote') splash();
      if (s.ph === 'write') { $('lie').value = ''; $('nope').textContent = ''; HB.sound.play('ask'); scrollTo(0, 0); }
      if (s.ph === 'reveal') { scrollTo(0, 0); keep.set('played', true); }
      if (s.ph === 'vote') { document.activeElement?.blur(); HB.sound.play('done'); scrollTo(0, 0); }
      if (s.ph === 'over') HB.sound.play('win');
    }
    if (s.ph === 'lobby') lobby(); else if (s.ph === 'over') finish(); else play();
    if (fresh && s.ph === 'write' && !touch) $('lie').focus({ preventScroll: true });
  }
  const touch = matchMedia('(pointer: coarse)').matches;
  let shown = 'home';
  function screen(s) {
    if (shown !== s) { shown = s; app.dataset.screen = s; scrollTo(0, 0); }
    if (s !== 'game') night(false);
    $('where').textContent = s === 'home' || s === 'lobby' ? '' : solo ? 'Practice game' : `Room ${code}`;
  }

  // ---------------- lobby ----------------
  const link = () => (HB.config.shareBase || location.href.split('#')[0]) + '#' + code;
  function lobby() {
    const s = view, boss = s.host === me, people = s.players, humans = people.filter(p => !p.bot).length;
    document.querySelector('.invite').hidden = solo; $('codeBig').textContent = code || '';
    $('share').hidden = !navigator.share;
    $('crowdTitle').textContent = people.length === 1 ? 'Just you so far' : `${people.length} players`;
    $('crowd').replaceChildren(...people.map(p => el('li', {}, pic(p), p.name, el('small', {}, p.id === me ? 'You' : p.id === s.host ? 'Host' : p.bot ? 'Computer' : ''),
      boss && p.id !== me ? el('button', { type: 'button', onclick: () => toHost({ t: 'kick', who: p.id }) }, 'Remove') : null)));
    $('addBot').hidden = !boss || people.length >= HB.config.maxPlayers;
    const c = s.cfg, set = (k, v) => () => toHost({ t: 'cfg', c: { ...c, [k]: v } });
    const opt = (title, k, choices, note) => el('fieldset', { disabled: !boss }, el('legend', {}, title),
      el('div', { className: 'set' }, ...choices.map(([v, text]) => press(el('button', { type: 'button', onclick: set(k, v) }, text), c[k] === v))), note ? el('p', {}, note) : null);
    $('opts').replaceChildren(
      opt('Questions', 'count', [[5, '5'], [7, '7'], [10, '10']]), opt('Time to write', 'secs', [[30, '30 s'], [45, '45 s'], [75, '75 s']]),
      opt('Questions about you', 'about', [[true, 'On'], [false, 'Off']], humans < 2 || people.length < 3 ? 'Needs three players, at least two of them people.' : 'Now and then the question is about one of you. They answer truthfully and the rest invent.'));
    $('start').hidden = !boss; $('start').disabled = people.length < 2;
    $('startNote').textContent = !boss ? 'The host starts the game.' : people.length < 2 ? 'You need at least one more player.' : ''; $('startNote').hidden = !$('startNote').textContent;
  }
  $('start').onclick = () => toHost({ t: 'start' }); $('addBot').onclick = () => toHost({ t: 'bot' });
  $('copy').onclick = async () => {
    try { await navigator.clipboard.writeText(link()); $('copy').textContent = 'Link copied'; } catch { $('inviteText').textContent = link(); $('copy').textContent = 'Copy it from above'; }
    setTimeout(() => { $('copy').textContent = 'Copy the link'; }, 2500);
  };
  $('share').onclick = () => navigator.share({ title: 'Humbug', text: 'Come and lie to me', url: link() }).catch(() => {});

  // ---------------- the sweets ----------------
  // A question with something in its gap: nothing yet, a lie, or the truth.
  const fill = (node, q, text = '', cls = '') => { const [a, b] = q.split('_'); node.replaceChildren(a, el('span', { className: 'gap ' + cls, ariaLabel: text || 'blank' }, text), b); };
  const sweet = (text, onclick) => el('button', { type: 'button', className: 'sweet', onclick }, el('i'), el('span', {}, el('b', {}, text)), el('i'));
  const unwrap = (b, kind, fresh) => { b.classList.remove('pick'); b.classList.add(kind); b.disabled = true; if (fresh) b.classList.add('now'); };

  // ---------------- playing ----------------
  let picked = null, slots = [], slotKey = '';
  const elapsed = () => view.span - Math.max(0, endAt - performance.now());
  // Where are we in the reveal? Two beats for each lie that fooled somebody (0 and 1, 2 and 3, ...), then two for the truth.
  const stepNow = () => {
    const r = view.rev, t = elapsed() - r.lead, n = r.seq.length; if (t < 0) return -1;
    const i = Math.min(n, Math.floor(t / r.step)); return i * 2 + (t - i * r.step >= (i < n ? r.beat : r.truth) ? 1 : 0);
  };
  const night = on => document.body.classList.toggle('night', on);
  const names = ids => list(ids).replace('You', 'you');

  // A card across the screen before each question: which one it is, and how things stand.
  let splashT;
  function splash() {
    const s = view, top = [...s.players].sort((a, b) => b.score - a.score), mine = player(me).score, gap = top[0].score - mine, lead = mine - (top.find(p => p.id !== me)?.score || 0);
    const how = s.spot ? 'Just find the truth' : s.num === 1 ? 'Now you tell the lies' : gap > 0 ? `${top[0].name} leads. You are ${gap} behind.` : lead > 0 ? `You lead by ${lead}. Everyone is after you.` : 'It’s a tie at the top.';
    $('splash').replaceChildren(el('b', {}, s.spot ? 'Warm-up' : s.last ? 'Last question' : s.about ? s.about === me ? 'This one is about you' : `All about ${nameOf(s.about)}` : `Question ${s.num}`), el('span', {}, s.last ? `Double points! ${how}` : how));
    $('splash').className = s.last ? 'on last' : 'on'; clearTimeout(splashT); splashT = setTimeout(() => { $('splash').className = ''; }, 2100);
    if (s.last) HB.sound.play('slam');
  }

  function play() {
    const s = view, w = s.ph === 'write', about = s.about && s.about === me, rev = s.ph === 'reveal', truth = rev && step > s.rev.seq.length * 2, who = s.about && nameOf(s.about);
    night(rev && !truth); $('stage').className = rev ? truth ? 'truth' : 'show' : s.ph;
    $('round').textContent = s.spot ? 'Warm-up' : s.last ? 'Last question, double points' : s.n ? `Question ${s.num} of ${s.total}` : '';
    $('write').hidden = !w || !!s.mine; $('answers').hidden = !s.opts || rev && !truth; $('spot').hidden = !rev || truth; $('deck').hidden = $('players').hidden = rev && !truth;
    if (s.ph === 'pause') { $('todo').textContent = 'The host left'; $('q').replaceChildren(); $('hint').textContent = 'Carrying on with this game in a moment.'; $('deck').replaceChildren(); return people(); }
    if (w) fill($('q'), s.q, s.mine || $('lie').value); else if (truth) fill($('q'), s.q, s.rev.a, 'true'); else if (!rev) fill($('q'), s.q);
    $('lie').placeholder = about ? 'The honest answer' : 'Type your lie';
    $('hand').textContent = about ? 'That’s the truth' : 'Set the trap';
    if (w) ideas(about);
    const foes = s.players.some(p => !p.bot && p.id !== me) ? 'your friends' : 'the computer players';
    const [todo, hint] = w ? s.mine ? [about ? 'Answer sealed' : 'Your trap is set', about ? 'Now the others try to sound like you.' : 'Next, everyone picks the answer they believe.']
        : about ? ['Tell the truth', 'The others will write fakes. You score for everyone who still finds your real answer.']
        : s.about ? ['Write a lie', `Make up an answer that sounds just like ${who}. You score when someone believes it.`]
        : ['Write a lie', 'Fill the gap with something false that sounds true. You score when someone believes it.']
      : s.ph === 'vote' ? about ? ['Keep a straight face', 'The others are hunting for your real answer.'] : s.vote ? ['Locked in', 'No way back now.']
        : ['Find the truth', s.about ? `Tap what ${who} really wrote. The rest are fakes.` : s.spot ? 'Tap the answer you believe. Only one is real.' : `Tap the real answer. The others are traps set by ${foes}.`]
      : truth ? verdict() : ['', ''];
    $('todo').textContent = todo; $('hint').textContent = hint; $('todo').hidden = !todo; $('hint').hidden = !hint;
    if (rev && !truth) return spot();
    if (s.opts) answers(); deck(truth); people(truth);
  }

  // Ready-made lies to tap, so nobody has to face an empty box.
  function ideas(about) {
    const list = about ? [] : view.ideas;
    $('ideas').replaceChildren(...list.length ? [el('p', {}, 'No idea? Use a ready-made lie for half points:'), ...list.map(t => el('button', { type: 'button', className: 'mid pale', onclick: () => { $('lie').value = t; $('lie').oninput(); HB.sound.play('pop'); } }, t))] : []);
  }

  // The reveal, one answer at a time: who believed it, then what it was.
  const TAUNTS = ['Got you!', 'Too easy.', 'I am so sorry. No, I’m not.', 'Works every time.', 'You believed THAT?', 'Mmm, delicious.'];
  let spotKey = '';
  function spot() {
    const s = view, r = s.rev, box = $('spot'), key = s.n + s.q + step; if (key === spotKey && box.children.length) return; spotKey = key;
    const i = r.seq[step >> 1], open = step % 2 === 1;
    if (step < 0) { fill($('q'), s.q); return box.replaceChildren(el('p', { className: 'say' }, 'The votes are in…')); }
    if (i === undefined) { // all that is left is the truth
      fill($('q'), s.q, '?'); const b = sweet('?'); b.disabled = true; b.classList.add('shake');
      return box.replaceChildren(b, el('p', { className: 'say' }, r.seq.length ? 'So the truth is…' : 'Nobody was fooled! The truth is…'));
    }
    const o = s.opts[i], voters = Object.keys(r.votes).filter(id => r.votes[id].i === i), sure = voters.filter(id => r.votes[id].sure), b = sweet(o.text); b.disabled = true; fill($('q'), s.q, o.text);
    const faces = el('div', { className: 'faces' }, ...voters.map(id => el('div', { className: r.votes[id].sure ? 'sure' : '' }, pic(player(id)), id === me ? 'You' : player(id)?.name)));
    if (!open) { b.classList.add('shake'); return box.replaceChildren(b, faces, el('p', { className: 'say' }, `${list(voters)} believed this${sure.length ? sure.length === voters.length ? ', and felt certain' : `, and ${names(sure)} felt certain` : ''}…`)); }
    unwrap(b, 'lie', true); const bot = o.by.map(player).find(p => p?.bot);
    box.replaceChildren(el('div', { className: 'hit' }, b, el('strong', { className: 'stamp' }, 'Humbug!')), faces,
      el('p', { className: 'say' }, o.house ? 'It was a trap by the shopkeeper.' : `${list(o.by)} made that up!`), ...bot ? [el('p', { className: 'taunt' }, pic(bot), `“${TAUNTS[(o.text.length + s.n) % TAUNTS.length]}”`)] : []);
  }

  // What the question meant for this player, in one headline.
  function verdict() {
    const s = view, r = s.rev, v = r.votes[me], o = v && s.opts[v.i], d = player(me).delta, got = Object.values(r.votes).filter(v => s.opts[v.i].true).length;
    const own = s.opts.findIndex(o => !o.true && o.by.includes(me)), fooled = Object.keys(r.votes).filter(id => r.votes[id].i === own);
    const head = s.about === me ? got ? `${got} saw through the fakes` : 'Nobody knows you!' : !v ? 'You didn’t vote' : o.true ? v.sure ? 'You knew it!' : 'You found the truth!' : o.house ? 'You fell for a trap!' : `${list(o.by)} fooled you!`;
    return [head, [fooled.length ? `You fooled ${names(fooled)}.` : own >= 0 ? 'Nobody believed your lie.' : '', d ? `${d > 0 ? '+' : '−'}${Math.abs(d)} points for you.` : 'No points this time.'].filter(Boolean).join(' ')];
  }
  function confetti() {
    const box = el('div', { className: 'confetti' }, ...Array.from({ length: 36 }, (_, i) => el('i', { style: `left:${Math.random() * 100}%;animation-delay:${Math.random() * .5}s;background:${['#ffe14a', '#8fe8cb', '#fff', '#2b0b1e'][i % 4]}` })));
    app.append(box); setTimeout(() => box.remove(), 3200);
  }

  function answers() {
    const s = view, key = s.n + s.q + s.opts.map(o => o.text).join('|');
    if (key !== slotKey) {
      slotKey = key; slots = s.opts.map((o, i) => { const b = sweet(o.text, () => { picked = i; HB.sound.play('pop'); play(); }), under = el('div', { className: 'under', hidden: true }); return { b, under, box: el('div', {}, b, under) }; });
      $('answers').replaceChildren(...slots.map(x => x.box));
    }
    const voting = s.ph === 'vote' && s.about !== me && !s.vote;
    slots.forEach(({ b, under }, i) => {
      const o = s.opts[i], mine = s.vote ? s.vote.i === i : picked === i;
      b.classList.toggle('mine', o.mine); b.disabled = !voting || o.mine;
      if (s.ph === 'vote') { b.classList.toggle('pick', mine); press(b, mine); under.hidden = !o.mine; if (o.mine) under.replaceChildren(s.about === me ? 'Your real answer' : 'Your own lie'); return; }
      if (s.ph !== 'reveal') return;
      const already = b.classList.contains('lie') || b.classList.contains('true'); unwrap(b, o.true ? 'true' : 'lie', !already && o.true);
      if (o.true) b.querySelector('b').textContent = s.rev.a;
      const voters = Object.keys(s.rev.votes).filter(id => s.rev.votes[id].i === i), sure = voters.filter(id => s.rev.votes[id].sure);
      const author = o.house ? s.spot ? 'Made up.' : 'A trap by the shopkeeper.' : `${list(o.by)} made this up.`;
      const all = sure.length && sure.length === voters.length ? ', and felt certain' : '';
      const some = sure.length && !all ? ` ${list(sure)} ${sure.length > 1 || sure[0] === me ? 'were' : 'was'} certain!` : '';
      const text = o.true ? voters.length ? `${list(voters)} found the truth${all}.${some}` : 'Nobody found the truth.' : voters.length ? `${list(voters)} fell for it${all}.${some} ${author}` : author;
      under.hidden = false; under.replaceChildren(...[voters.length ? el('div', { className: 'faces' }, ...voters.map(id => pic(player(id)))) : null,
        el('p', {}, text),
        !o.true && !o.house ? press(el('button', { type: 'button', className: 'laugh', disabled: o.mine, ariaLabel: `Funny: ${o.text}`, onclick: () => { HB.sound.play('pop'); toHost({ t: 'heart', i }); }, pic: HB.laugh }, o.hearts ? String(o.hearts) : ''), s.rev.heart === i) : null].filter(Boolean));
    });
  }

  function deck(truth) {
    const s = view, d = $('deck'), waiting = s.players.filter(p => p.on && !p.done && p.id !== me).map(p => p.id), out = [];
    const say = t => out.push(el('p', {}, t)), hold = () => say(waiting.length ? `Waiting for ${list(waiting)}.` : 'Everyone is ready.');
    if (s.ph === 'write' && s.mine) {
      out.push(el('button', { type: 'button', className: 'mid pale', onclick: () => { $('lie').value = s.mine; toHost({ t: 'edit' }); } }, 'Change my answer')); hold();
    } else if (s.ph === 'vote') {
      if (s.vote || s.about === me) { if (s.vote && !s.knew) say(`You picked “${s.opts[s.vote.i].text}”${s.vote.sure ? ', and you are certain' : ''}.`); if (s.knew) say('You guessed the real answer, so you score already.'); hold(); }
      else if (picked != null) {
        const go = sure => () => { HB.sound.play('done'); toHost({ t: 'vote', i: picked, sure }); }, x = s.last ? 2 : 1;
        out.push(el('button', { type: 'button', className: 'big', onclick: go(false) }, 'I think so', el('small', {}, `${100 * x} points if it’s true`)),
          el('button', { type: 'button', className: 'big gold', onclick: go(true) }, 'I’m certain', el('small', {}, `${200 * x} if it’s true, lose ${50 * x} if not`)));
      }
    } else if (truth) {
      if (s.rev.knew.length) say(`${list(s.rev.knew)} wrote the real answer without knowing it!`);
      if (s.rev.note) out.push(el('p', { className: 'sheet' }, el('b', {}, 'True story. '), s.rev.note + ' ', el('a', { href: s.rev.src, target: '_blank', rel: 'noopener' }, 'Read more')));
      const done = player(me)?.done, left = waiting.filter(id => !player(id).bot);
      out.push(done ? el('p', {}, left.length ? `Waiting for ${list(left)}.` : 'Here we go.') : el('button', { type: 'button', className: 'big', onclick: () => toHost({ t: 'ready' }) }, s.last ? 'See the results' : 'Next question'));
      if (!done && s.opts.some(o => !o.true && !o.house && !o.mine)) say('Tap the laughing face on the funniest lie.');
    }
    d.replaceChildren(...out); d.className = s.ph === 'vote' && !s.vote && picked != null ? 'choose' : '';
  }

  function people(truth) {
    const s = view, hide = s.ph === 'reveal' && !truth;
    $('players').className = ['write', 'vote'].includes(s.ph) ? '' : 'all';
    $('players').replaceChildren(...[...s.players].map(p => ({ ...p, score: hide ? p.score - p.delta : p.score })).sort((a, b) => b.score - a.score).map(p => el('li', { className: `${p.done ? 'done' : ''} ${p.on ? '' : 'off'}` }, pic(p),
      el('span', {}, p.id === me ? 'You' : p.name), el('b', {}, String(p.score)), truth && p.delta ? el('em', { className: p.delta < 0 ? 'down' : '' }, (p.delta > 0 ? '+' : '−') + Math.abs(p.delta)) : null)));
  }

  $('lie').oninput = () => { $('nope').textContent = ''; if (view?.ph === 'write') fill($('q'), view.q, $('lie').value); };
  $('write').onsubmit = e => { e.preventDefault(); const text = $('lie').value.trim(); if (!text) return $('lie').focus(); HB.sound.play('done'); toHost({ t: 'write', text }); if (touch) $('lie').blur(); };
  const nope = () => { $('nope').textContent = 'That’s too close to the real answer! Keep it to yourself and invent something false.'; $('lie').select(); };

  // ---------------- clock, and the steps of the reveal ----------------
  let lastSec = -1;
  setInterval(() => {
    if (!view || shown !== 'game') return;
    const left = Math.max(0, endAt - performance.now()), s = Math.ceil(left / 1000), timed = ['write', 'vote'].includes(view.ph);
    $('rock').style.width = `${view.span ? left / view.span * 100 : 0}%`; $('rock').parentElement.style.visibility = $('clock').style.visibility = timed ? '' : 'hidden';
    // Out of time with an answer already tapped: it counts, without the bet.
    if (view.ph === 'vote' && left < 700 && picked != null && !view.vote && view.about !== me && !view.opts[picked]?.mine) { const i = picked; picked = null; toHost({ t: 'vote', i, sure: false }); }
    if (s !== lastSec) { lastSec = s; $('clock').textContent = s; const tense = timed && s <= 10 && s > 0 && !player(me)?.done; $('time').classList.toggle('tense', tense); if (tense) HB.sound.play(s <= 5 ? 'tick' : 'heart'); if (tense && s <= 5) HB.sound.play('heart'); }
    if (view.ph === 'reveal') { const n = stepNow(); if (n > step) {
      step = n; const end = n > view.rev.seq.length * 2, open = n % 2 === 1; HB.sound.play(open ? end ? 'truth' : 'slam' : 'drum'); if (open) HB.sound.play('crinkle'); if (open && !end) HB.sound.play('humbug');
      if (open && !HB.sound.off) try { navigator.vibrate?.(end ? [40, 60, 40] : 70); } catch { /* not allowed */ }
      play(); if (end) { scrollTo(0, 0); const v = view.rev.votes[me]; if (v && view.opts[v.i].true) confetti(); }
    } }
  }, 100);

  // ---------------- the end ----------------
  function finish() {
    const s = view, top = [...s.players].sort((a, b) => b.score - a.score), boss = s.host === me, max = Math.max(1, top[0].score), won = top.filter(p => p.score === top[0].score).map(p => p.id);
    $('winner').textContent = won.length > 1 ? `${list(won)} share the win` : won[0] === me ? 'You win!' : `${nameOf(won[0])} wins!`;
    if (old.ph !== 'over') $('jars').replaceChildren(...top.map(p => el('div', { className: 'jar' + (won.includes(p.id) ? ' first' : '') }, pic(p), el('div', { className: 'glass' }, el('i', { style: `height:${p.score / max * 88}%` })), el('b', {}, String(p.score)), p.id === me ? 'You' : p.name)));
    $('awards').hidden = !s.awards.length; $('awards').replaceChildren(...s.awards.map(a => el('div', {}, pic(player(a.who)), el('span', {}, el('b', {}, a.name), el('br'), `${nameOf(a.who)}, ${a.what}`))));
    $('bestBox').hidden = !s.best.length; $('saved').textContent = '';
    $('best').replaceChildren(...s.best.map(b => { const q = el('p'); fill(q, b.q, b.text); return el('li', {}, q, el('p', {}, `${credit(b)} The truth: ${b.a}.`), el('button', { type: 'button', className: 'mid pale', onclick: () => picture(b) }, 'Save as a picture')); }));
    $('again').hidden = !boss || top.filter(p => p.on).length < 2; $('toLobby').hidden = !boss; $('toLobby').textContent = solo ? 'Change the settings' : 'Back to the room';
  }
  const credit = b => `By ${b.by}. ${b.fooled ? `Fooled ${b.fooled}` : 'Fooled nobody'}${b.hearts ? `, ${b.hearts} laugh${b.hearts > 1 ? 's' : ''}` : ''}.`;
  $('again').onclick = () => toHost({ t: 'start' }); $('toLobby').onclick = () => toHost({ t: 'lobby' });

  async function picture(b) { // one lie as a square picture for sharing
    const c = el('canvas', { width: 1080, height: 1080 }), g = c.getContext('2d'), W = 1080;
    g.fillStyle = '#ff8dbd'; g.fillRect(0, 0, W, W);
    g.save(); g.beginPath(); g.rect(0, 930, W, 150); g.clip(); g.fillStyle = '#fff'; g.fillRect(0, 930, W, 150); g.fillStyle = '#2b0b1e';
    for (let x = -200; x < W + 200; x += 96) { g.beginPath(); g.moveTo(x, 1080); g.lineTo(x + 70, 930); g.lineTo(x + 118, 930); g.lineTo(x + 48, 1080); g.fill(); } g.restore();
    g.fillStyle = '#2b0b1e'; g.font = '104px Modak'; g.fillText('Humbug', 70, 160);
    const [a, z] = b.q.split('_'), words = [...a.split(/(?<=\s)/).map(t => [t, 0]), ...b.text.split(/(?<=\s)/).map(t => [t, 1]), ...z.split(/(?<=\s)/).map(t => [t, 0])].filter(t => t[0]);
    let size = 76, lines;
    do { size -= 4; g.font = `800 ${size}px "Baloo 2"`; lines = [[]]; let x = 0; for (const [t, lie] of words) { const w = g.measureText(t).width; if (x + g.measureText(t.trimEnd()).width > 940 && x) { lines.push([]); x = 0; } lines.at(-1).push([t, lie, x, w]); x += w; } } while (lines.length * size * 1.25 > 560 && size > 30);
    lines.forEach((l, i) => { const y = 280 + i * size * 1.25; for (const [, lie, x, w] of l) if (lie) { g.fillStyle = '#fff'; g.fillRect(64 + x, y - size * .84, w + 10, size * 1.12); } g.fillStyle = '#2b0b1e'; for (const [t, , x] of l) g.fillText(t, 70 + x, y); });
    g.font = '700 38px "Baloo 2"'; g.fillText(`A lie by ${b.by}. ${b.fooled ? `It fooled ${b.fooled}.` : ''}`, 70, 880, 940);
    const file = new File([await new Promise(r => c.toBlob(r, 'image/png'))], 'humbug.png', { type: 'image/png' });
    if (touch && navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file], title: 'Humbug' }).catch(() => {});
    const url = URL.createObjectURL(file); el('a', { href: url, download: file.name }).click(); setTimeout(() => URL.revokeObjectURL(url), 9000); $('saved').textContent = 'Picture saved to your downloads.';
  }

  // ---------------- home ----------------
  const DEMO = [['1932', 0, 1], ['Bubble wrap', 1, 0], ['Scotland', 4, 0], ['candyfloss', 1, 2]].map(([find, x, y]) => { const q = HB.questions.find(q => q.q.includes(find)); return { ...q, fakes: [q.fakes[x], q.fakes[y]] }; });
  let demoN = 0;
  function demo() {
    const q = DEMO[demoN % DEMO.length], k = demoN++ % 3 ? 0 : 2, text = [...q.fakes]; text.splice(k, 0, q.a); fill($('demoQ'), q.q); $('demoSay').replaceChildren(el('p', {}, 'In a real game, your friends write the lies.'));
    const bs = text.map((t, i) => sweet(t, () => {
      HB.sound.unlock(); HB.sound.play('crinkle'); HB.sound.play(i === k ? 'truth' : 'humbug'); bs.forEach((b, j) => unwrap(b, j === k ? 'true' : 'lie', j === i || j === k)); fill($('demoQ'), q.q, q.a, 'true');
      $('demoSay').replaceChildren(el('p', {}, el('strong', {}, i === k ? 'You found the truth! ' : 'Humbug! That one was made up. '), q.note), el('button', { type: 'button', className: 'mid', onclick: demo }, 'Try another'));
    })); $('demoOpts').replaceChildren(...bs);
  }
  const hashCode = () => (location.hash.slice(1).toUpperCase().match(/^[A-Z]{5}$/) || [''])[0];
  function label() { const h = hashCode(); $('go').textContent = h ? `Join room ${h}` : 'Start a room'; $('code').value = ''; $('code').placeholder = h ? 'Another room code' : 'Room code'; }
  const drawFace = () => { $('face').innerHTML = HB.face(face); keep.set('face', face); };
  $('face').onclick = () => { HB.sound.unlock(); HB.sound.play('pop'); face = HB.newFace(); drawFace(); };
  $('enter').onsubmit = e => { e.preventDefault(); const typed = $('code').value.trim().toUpperCase(), h = hashCode(); if (typed) open('join', typed); else if (h) joinLink(h); else open('host'); };
  // A link to a room that has closed opens it again, so old invites keep working.
  async function joinLink(h, from) { await open('join', h); if (!code && $('note').textContent === WHY.noroom) { $('code').value = ''; await open('host', h, from); } }
  $('join').onclick = () => { const c = $('code').value.trim().toUpperCase(); if (/^[A-Z]{5}$/.test(c)) open('join', c); else { $('note').textContent = 'A room code has five letters.'; $('code').focus(); } };
  $('solo').onclick = () => open('solo');
  $('leave').onclick = () => quit(); $('logo').onclick = () => { if (shown === 'lobby' || shown === 'end') quit(); };
  const muteText = () => { $('mute').textContent = HB.sound.off ? 'Sound off' : 'Sound on'; press($('mute'), HB.sound.off); };
  $('mute').onclick = () => { HB.sound.unlock(); HB.sound.toggle(); muteText(); };
  addEventListener('hashchange', () => { if (shown === 'home') label(); });
  addEventListener('pointerdown', () => HB.sound.unlock(), { once: true });

  $('name').value = keep.get('name') || ''; drawFace(); muteText(); label(); demo();
  // A refresh in the middle of a game goes straight back in.
  const was = keep.get('room', sessionStorage); if (was && was === hashCode()) joinLink(was, keep.get('view', sessionStorage));
  HB.debug = { get view() { return view; }, get game() { return game; }, get port() { return port; }, hop };
}
