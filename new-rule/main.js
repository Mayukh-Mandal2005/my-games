// The screens: menus, the rule signs, messages, and the frame loop that ties everything together.
{
  const $ = id => document.getElementById(id), app = $('app'), sound = NR.sound, keep = NR.keep, touch = matchMedia('(pointer: coarse)').matches; app.classList.toggle('touch', touch);
  // Makes an element. Names go in as text, never as markup.
  const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in e ? e[k] = v : e.setAttribute(k, v); e.append(...kids.filter(k => k != null)); return e; };
  const view = new NR.View($('view')); let k = keep.get('look') ?? Math.floor(Math.random() * 8), names = {}, shown = 'home', hole = null;
  const me = () => room.me, player = id => room.info?.players.find(p => p.id === id), nameOf = id => id === me() ? 'You' : player(id)?.name || 'Someone';

  // ---------------- what you see and hear while the physics runs ----------------
  const loud = () => !!me(), near = c => c.id === me() ? 1 : .35;
  const fx = {
    shoot: c => { if (loud()) sound.play('shoot', near(c)); }, jump: c => { if (c.id === me()) sound.play('jump'); }, land: (c, v) => { if (c.id === me() && v > 600) sound.play('land'); if (v > 500) view.burst(c.x, c.y, 5, '#ffffffc0', 120, 4); },
    puff: c => { if (loud()) sound.play('puff'); }, splat: b => { view.splat(b); if (loud()) sound.play('splat', .4); },
    splash: (b, c) => { const col = NR.LOOKS[b.k]?.colour; view.burst(b.x, b.y, 14, col || '#fff', 330, 6); if (c.iv) return; view.stain(c.id, b.k); if (loud()) sound.play(c.id === me() ? 'ouch' : 'splat', 1); if (c.id === me()) buzz(30); },
    bang: (x, y) => { view.bang(x, y); if (loud()) sound.play('bang'); },
  };
  const buzz = ms => { try { navigator.vibrate?.(ms); } catch { /* not allowed */ } };
  function events(w) { // things only the host can decide arrive as numbered events
    for (const [n, kind, a, b] of w.ev) {
      if (n <= room.seenEvent) continue; room.seenEvent = n; if (kind === 'bang') { fx.bang(a, b); continue; }
      const c = w.folk.find(c => c.id === a); if (!c) continue; const mine = a === me(), at = NR.middle(c);
      if (kind === 'out') {
        view.burst(c.x, at, 30, NR.LOOKS[player(b)?.k ?? c.k].colour, 480, 8); if (!loud()) continue; sound.play('out');
        feed(b ? `${nameOf(b)} soaked ${mine ? 'you' : nameOf(a)}` : `${nameOf(a)} ${mine ? 'are' : 'is'} out`); if (b === me()) view.word(c.x, at - 60, '+1', '#ffd21f');
      }
      if (kind === 'warp') { view.burst(c.x, at, 12, '#ffffff', 260, 5); if (mine) sound.play('warp'); }
      if (kind === 'fell') { view.burst(c.x, at, 10, '#ffffff', 220, 5); if (mine) { view.word(c.x, at - 50, 'Mind the gap'); sound.play('ouch'); } }
      if (kind === 'heal') { view.word(c.x, at - 40, '+1', '#8dffb8'); if (mine) sound.play('heal'); }
      if (kind === 'hit' && !b) { view.burst(c.x, at, 8, '#ffffff', 240, 5); if (mine) { sound.play('ouch'); buzz(30); } }
      if (kind === 'pass' && loud()) { sound.play('pass'); if (mine) view.word(c.x, at - 70, 'Pass it on!', '#ffd21f'); }
    }
  }

  const room = new NR.Room({ profile: () => ({ name: $('name').value.trim(), k }), info: onInfo, fx, lost: yes => $('lost').classList.toggle('on', yes), left: why => { NR.controls.release(); setHash(''); invited(''); $('note').textContent = why; screen('home'); startDemo(); } });

  NR.room = room; // so you can look inside a running game from the browser's console

  // ---------------- the rule signs ----------------
  const sign = (l, tag = 'li', ...more) => el(tag, { className: 'sign' + (NR.isMove(l.r) ? ' move' : '') }, el('span', {}, NR.ruleText(l.r)), ...more);
  let signsFor = null, mineLit = [];
  function putUp(laws) {
    const key = laws.map(l => l.r).join(); if (key === signsFor) return; signsFor = key; mineLit = [];
    $('signs').replaceChildren(...laws.map(l => { const s = sign(l); s.title = `Added by ${l.by}`; return s; })); hole = null;
  }
  // When a rule catches you, its sign rattles, so you can see what just happened and why.
  function rattle(w) {
    const c = w.folk.find(c => c.id === me()); if (!c) return;
    c.rc.forEach((t, slot) => { if (t && t !== mineLit[slot]) { mineLit[slot] = t; const s = $('signs').children[slot]; if (s) { s.classList.remove('lit'); void s.offsetWidth; s.classList.add('lit'); } } });
  }
  let revealed = '';
  function reveal(s) { // a new sign goes up before the round starts
    const l = s.laws.at(-1), key = s.ph === 'ready' && l ? s.round + l.r : ''; if (key === revealed) return; revealed = key; $('reveal').replaceChildren(); if (!key) return;
    $('reveal').append(el('p', { className: 'over' }, `Rule ${s.laws.length}`), sign(l, 'div'), el('p', { className: 'by' }, NR.face(l.k, 34), `By order of ${l.by}`)); sound.play('nail');
  }

  // ---------------- writing a rule ----------------
  let cards = '';
  function picker(s) {
    const mine = s.loser === me() && !s.written && s.offer.length && ['play', 'done'].includes(s.ph), key = mine ? s.round + s.offer.join() : ''; if (key === cards) return; cards = key; $('pick').hidden = !mine; if (!mine) return;
    const taken = s.laws.map(l => l.r), write = r => { sound.play('tap'); room.send({ t: 'law', r }); $('pick').hidden = true; document.activeElement?.blur(); }, options = o => Object.entries(o).map(([v, t]) => el('option', { value: v }, t));
    const [w0, t0] = NR.randomMove([...taken, ...s.offer]).split('>'), when = el('select', { 'aria-label': 'When' }, ...options(NR.WHEN)), then = el('select', { 'aria-label': 'Then' }, ...options(NR.THEN)), put = el('button', { type: 'button', className: 'big hot' }, 'Put it up'); when.value = w0; then.value = t0;
    const own = () => `${when.value}>${then.value}`, check = () => { put.disabled = taken.includes(own()); put.textContent = put.disabled ? 'Already up' : 'Put it up'; }; when.onchange = then.onchange = check; put.onclick = () => write(own());
    $('cards').replaceChildren(...s.offer.map(r => { const b = sign({ r }, 'button'); b.type = 'button'; b.onclick = () => write(r); return b; }), el('div', { className: 'sign own' }, el('span', { className: 'half' }, when, 'and', then), put));
    pickKeys = [...s.offer.map(r => () => write(r)), () => put.click()];
  }
  let pickKeys = [];
  addEventListener('keydown', e => { const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code); if (i >= 0 && !$('pick').hidden && !e.target.closest?.('input, select')) pickKeys[i]?.(); });

  // ---------------- screens ----------------
  function screen(s) { if (shown !== s) { shown = s; app.dataset.screen = s; hole = null; } }
  const findHole = () => { if (hole) return hole; const r = document.querySelector(`#${shown} .hole`).getBoundingClientRect(); return hole = { x: r.left, y: r.top, w: Math.max(60, r.width), h: Math.max(60, r.height) }; };
  for (const id of ['scores', 'signs']) new ResizeObserver(() => { hole = null; }).observe($(id)); addEventListener('resize', () => { hole = null; view.resize(); });
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

  function onInfo(s, old) {
    names = Object.fromEntries(s.players.map(p => [p.id, p.id === me() ? 'You' : p.name])); screen({ lobby: 'lobby', over: 'end' }[s.ph] || 'game');
    const boss = s.host === me(), on = s.players.filter(p => p.on), mark = p => p.id === me() ? 'me' : ''; putUp(s.laws); reveal(s); picker(s);
    if (shown === 'game') {
      $('scores').replaceChildren(...on.map(p => el('li', { className: mark(p), title: p.name, 'aria-label': `${p.name}, ${plural(p.pts, 'point')}` }, NR.face(p.k, 32), String(p.pts)))); $('round').textContent = `Round ${s.round} of ${s.cfg.rounds}`;
      if (s.ph === 'done') {
        const w = player(s.win), writer = player(s.loser); if (w && old?.ph !== 'done') sound.play(s.win === me() ? 'win' : 'lose');
        say(!w ? 'Everybody is soaked' : s.win === me() ? 'You win!' : `${w.name} wins!`, s.round >= s.cfg.rounds || !writer ? '' : s.written ? `${nameOf(writer.id)} ${writer.id === me() ? 'have' : 'has'} written a new rule` : writer.id === me() ? '' : `${writer.name} is writing a new rule`);
      }
    } else if (shown === 'lobby') {
      const alone = room.solo; $('codeBig').textContent = room.code || ''; for (const id of ['roomTitle', 'codeBig', 'inviteText', 'inviteRow']) $(id).hidden = alone; $('share').hidden = !navigator.share;
      $('crowd').replaceChildren(...on.map(p => el('li', { className: mark(p) }, NR.face(p.k, 34), p.id === me() ? `${p.name} (you)` : p.name, p.id === s.host && p.id !== me() ? el('small', {}, 'host') : null, boss && p.id !== me() ? el('button', { type: 'button', 'aria-label': `Remove ${p.name}`, onclick: () => room.send({ t: 'kick', id: p.id }) }, 'Remove') : null)));
      $('addBot').hidden = !boss || on.length >= NR.config.maxPlayers; $('start').hidden = $('rounds').hidden = !boss; $('start').disabled = on.length < 2;
      $('rounds').replaceChildren('Rounds', ...[5, 8, 12].map(n => el('button', { type: 'button', className: 'chip', 'aria-pressed': n === s.cfg.rounds, onclick: () => room.send({ t: 'rounds', n }) }, String(n))));
      $('startNote').textContent = s.soon ? 'The host left. The next round starts in a moment.' : !boss ? 'Run around while you wait. The host starts the game.' : on.length < 2 ? 'You need at least one more player.' : 'You can run around while you wait.';
    } else {
      const top = [...on].sort((a, b) => b.pts - a.pts || b.wins - a.wins), tie = top[1] && top[1].pts === top[0].pts && top[1].wins === top[0].wins; if (old?.ph !== 'over') sound.play(top[0].id === me() ? 'win' : 'lose');
      $('winner').textContent = tie ? 'It’s a draw!' : top[0].id === me() ? 'You rule the terrace!' : `${top[0].name} rules the terrace!`;
      $('table').replaceChildren(...top.map(p => el('li', { className: mark(p) }, NR.face(p.k, 40), el('span', {}, p.name, el('small', {}, `${plural(p.wins, 'round')} won, ${p.outs} soaked, ${plural(s.laws.filter(l => l.id === p.id).length, 'rule')} written`)), el('b', {}, String(p.pts)))));
      $('again').hidden = !boss || on.length < 2; $('toLobby').hidden = !boss; $('toLobby').textContent = room.solo ? 'Settings' : 'Back to the room'; $('endNote').textContent = boss ? '' : 'The host starts the next game.';
    }
  }
  let said = '';
  function say(t, sub = '') { const key = t + '|' + sub; if (key === said) return; const same = said.split('|')[0] === t; said = key; const b = $('big'); b.replaceChildren(...t ? [el('span', {}, t)] : [], ...sub ? [el('small', {}, sub)] : []); if (!same) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); } }
  const feed = t => { const li = el('li', {}, t); $('feed').append(li); while ($('feed').children.length > 3) $('feed').firstChild.remove(); setTimeout(() => li.remove(), 3400); };

  let sayTill = 0, count = 0, moved = 0, phase = '';
  function narrate(w) {
    if (w.ph !== phase) { if (w.ph === 'ready') view.clean(); phase = w.ph; }
    if (!me()) return; if (shown !== 'game') { if (said) say(''); $('hint').classList.remove('on'); count = 0; return; }
    const s = room.info, body = w.folk.find(c => c.id === me());
    if (w.ph === 'ready') {
      const left = Math.ceil((w.end - w.t) / 45); if (left !== count) { count = left; if (left <= 3) sound.play('count'); }
      say(s.laws.length ? '' : 'No rules yet', s.laws.length ? '' : 'The first one out writes one for everybody.'); $('hint').classList.toggle('on', s.round === 1); moved = 0;
    } else if (w.ph === 'play') {
      if (count) { count = 0; sound.play('go'); say(s.round === s.cfg.rounds ? 'Last round!' : 'Go!'); sayTill = w.t + 45; } if (w.t > sayTill && said) say('');
      if (NR.input.x && !moved) moved = w.t; if (moved && w.t - moved > 200 || s.round > 1) $('hint').classList.remove('on');
      if (body && !body.out && !NR.input.a && body.am === 0) sound.play('empty');
    }
    if (!$('pick').hidden) { const left = s.pickBy ? Math.max(0, Math.ceil((s.pickBy - w.t) / 60)) : 0, t = left ? `Everyone is waiting. ${left} seconds left.` : touch ? 'Then fly your kite and blow at them.' : 'Then fly your kite: click to blow at them.'; if ($('pickNote').textContent !== t) $('pickNote').textContent = t; }
  }
  $('hint').append(el('span', {}, touch ? 'Left thumb to move. Right thumb: tap to shoot, drag to aim.' : 'A and D to run, W or Space to jump, S to drop down. Aim and click to shoot.'));

  // ---------------- the frame loop ----------------
  let lastT = performance.now();
  function frame() {
    requestAnimationFrame(frame); const now = performance.now(), gap = now - lastT, dt = Math.min(.05, gap / 1000); lastT = now; view.pace(gap);
    let w = room.game?.w || room.guest?.w, a = 1; NR.controls.read(w, me());
    if (room.game) { room.run(); if (!room.game) return; w = room.game.w; a = Math.min(1, room.carry); if (!me() && w.ph === 'over') return startDemo(); }
    else if (room.guest) { const g = room.guest; g.input = { ...NR.input }; room.tellHost(now); g.advance(now, fx); g.ease(dt); w = g.w; a = g.a; }
    if (!w) return; if (room.seenEvent >= 0) events(w); narrate(w); if (me()) rattle(w); else putUp(room.game.laws);
    view.draw(w, a, room.guest?.err, { hole: findHole(), me: me(), names: me() ? names : null }, dt);
    if (shown === 'game') room.info?.players.filter(p => p.on).forEach((p, i) => { const c = w.folk.find(c => c.id === p.id); $('scores').children[i]?.classList.toggle('out', !!c?.out); });
  }

  // ---------------- home ----------------
  // Computers play behind the menu, already a few rules in.
  function startDemo() {
    const g = new NR.Game(() => {}); for (let i = 0; i < 6; i++) g.add({ bot: true }); g.cfg.rounds = 7; g.start();
    g.laws = ['bounce', 'jump>grow'].map((r, i) => ({ r, by: g.players[i].name, k: i })); g.w.law = g.laws.map(l => l.r); room.boot(g); phase = '';
  }
  const pick = i => { k = i; [...$('looks').children].forEach((b, j) => { b.setAttribute('aria-checked', j === k); b.tabIndex = j === k ? 0 : -1; }); };
  $('looks').append(...NR.LOOKS.map((d, i) => el('button', { type: 'button', role: 'radio', title: d.name, 'aria-label': d.name, onclick: () => { pick(i); sound.unlock(); sound.play('tap'); } }, NR.face(i, 56)))); pick(NR.LOOKS[k] ? k : 0);
  $('looks').onkeydown = e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); pick((k + d + 8) % 8); $('looks').children[k].focus(); } };
  $('name').value = keep.get('name') || '';
  const tidy = s => String(s).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5), setHash = h => { try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch { /* not allowed here */ } };
  let asked = '';
  function invited(c) { asked = c.length === 5 ? c : ''; $('join').hidden = !asked; $('join').textContent = `Join room ${asked}`; $('solo').classList.toggle('hot', !asked); $('solo').textContent = asked ? 'Play alone' : 'Play now'; document.querySelector('.or').hidden = $('open').hidden = !!asked; hole = null; }
  const ready = () => { sound.unlock(); keep.set('name', $('name').value.trim()); keep.set('look', k); $('note').textContent = ''; document.activeElement?.blur(); };
  const alone = () => { ready(); room.playAlone(5); };
  async function together(code) {
    ready(); const buttons = $('enter').querySelectorAll('button'); for (const b of buttons) b.disabled = true; $('note').textContent = code ? 'Joining…' : 'Opening your room…';
    const why = await room.enter(code, code && code === asked); for (const b of buttons) b.disabled = false; $('note').textContent = why; if (why) { if (!room.game) startDemo(); return; }
    setHash(room.code); navigator.wakeLock?.request('screen').catch(() => {});
  }
  $('enter').onsubmit = e => { e.preventDefault(); if (asked) together(asked); else alone(); };
  $('solo').onclick = e => { e.preventDefault(); alone(); }; $('open').onclick = () => together(); $('join').onclick = () => together(asked);
  $('go').onclick = () => { const c = tidy($('code').value); if (c.length === 5) together(c); else { $('note').textContent = 'A room code has five letters.'; $('code').focus(); } };
  $('code').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('go').click(); } };
  addEventListener('hashchange', () => { const c = tidy(location.hash.slice(1)); if (c.length === 5 && c !== room.code) { if (me()) room.quit(); invited(c); } });

  $('leave').onclick = () => room.quit(); $('start').onclick = $('again').onclick = () => { sound.unlock(); document.activeElement?.blur(); room.send({ t: 'start' }); }; $('toLobby').onclick = () => room.send({ t: 'lobby' }); $('addBot').onclick = () => room.send({ t: 'bot' });
  const muted = () => { $('mute').textContent = sound.off ? 'Sound off' : 'Sound on'; $('mute').setAttribute('aria-pressed', sound.off); }; $('mute').onclick = () => { sound.unlock(); sound.toggle(); muted(); $('mute').blur(); }; muted();
  const link = () => location.href.split('#')[0] + '#' + room.code;
  $('copy').onclick = async () => { try { await navigator.clipboard.writeText(link()); $('copy').textContent = 'Link copied'; } catch { $('inviteText').textContent = link(); $('copy').textContent = 'Copy it from above'; } setTimeout(() => { $('copy').textContent = 'Copy the link'; }, 2500); };
  $('share').onclick = () => navigator.share({ title: 'New Rule', text: 'Come and play New Rule with me', url: link() }).catch(() => {});
  document.addEventListener('visibilitychange', () => { if (!document.hidden && room.code) navigator.wakeLock?.request('screen').catch(() => {}); });

  NR.controls.start({ canvas: $('view'), stickEl: $('stick'), jumpEl: $('jump'), v: view, on: () => !!me(), first: () => sound.unlock() });
  startDemo(); requestAnimationFrame(frame);
  const h = tidy(location.hash.slice(1)); if (h.length === 5) { invited(h); room.comeBack(h); } else keep.set('last', null, 'sessionStorage');
}
