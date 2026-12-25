/* The Drowned Bells: menus, turns and input. */
{
  const E = Engine, $ = id => document.getElementById(id), show = (id, on) => { $(id).hidden = !on; };
  const store = { get(k) { try { return JSON.parse(localStorage.getItem('bells.' + k)); } catch (e) { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem('bells.' + k) : localStorage.setItem('bells.' + k, JSON.stringify(v)); } catch (e) {} } };
  const GROUND = ['Deep water', 'Sand', 'Marsh', 'Grass', 'Chalk'];
  const DRY = ['Never dry.', 'Dry only at low tide.', 'Floods only at high tide.', 'Always dry.', 'Always dry. Takes 1 off damage; climbing it costs 2 moves.'];
  const LEVELS = { calm: ['Calm', 'A careless rival'], choppy: ['Choppy', 'A steady rival'], storm: ['Storm', 'A rival that plans for your reply'] };
  let S = null, sel = null, busy = false, undo = [], tray = null, rite = null, musterAt = null, armed = null, endArmed = false, peek = null, school = null, gameNo = 0, hoverHex = null, R = null, room = null, inbox = [], pumping = false;
  let opt = Object.assign({ house: 'vey', foe: '1', level: 'calm', len: 'short', view: 'third' }, store.get('opt'));
  const lordName = p => E.HOUSES[S.P[p].house].name, human = p => room ? p === room.duel.seat : !S.P[p].ai, mine = () => human(S.cur) && !busy && S.winner == null;
  const hotseat = () => !room && S.P.filter(p => !p.ai).length > 1;
  // With a friend on another device it is "you" and "your friend". The names of the houses would only confuse.
  const caller = p => room ? human(p) ? 'You' : 'Your friend' : lordName(p);

  // ---------- Computer turns run in a worker so the sea keeps moving ----------
  let worker = null, jobs = {}, jn = 0;
  try {
    // A published page carries engine.js inside it (see pack.mjs), so the worker always matches the page.
    const inside = document.querySelector('script[data-src="engine.js"]');
    worker = new Worker(inside ? URL.createObjectURL(new Blob([inside.textContent], { type: 'text/javascript' })) : 'engine.js'); worker.onmessage = e => { const j = jobs[e.data.id]; delete jobs[e.data.id]; if (j) j(e.data.plan); }; worker.onerror = e => { if (e.preventDefault) e.preventDefault(); worker = null; for (const k in jobs) { jobs[k](null); delete jobs[k]; } }; } catch (e) { worker = null; }
  const think = state => state.P[state.cur].ai === 'sleep' ? Promise.resolve([]) : ask(state, state.P[state.cur].ai, 1500);
  async function ask(state, level, budget) {
    if (worker) { const plan = await new Promise(ok => { const id = ++jn; jobs[id] = ok; setTimeout(() => { if (jobs[id]) { delete jobs[id]; worker = null; ok(null); } }, 15000); worker.postMessage({ id, S: state, level, budget }); }); if (plan) return plan; }
    await new Promise(r => setTimeout(r, 30)); return E.think(state, level, 0, 700);
  }

  // ---------- Starting and saving ----------
  function begin(state, ui) {
    if (!ui) school = null; $('game').className = ui ? ['school', ...ui.map(k => 's-' + k)].join(' ') : '';
    gameNo++; S = state; undo = []; busy = false; inbox = []; pumping = false; sel = null; tray = null; rite = null; endArmed = false; peek = null; hero = null; done = new Set(); asking = false; shopped = 0; View.ride(null);
    show('title', false); show('finish', false); show('help', false); show('game', true); View.setSpeed(1);
    drawLords(); drawTide(); drawActs(); drawInfo(); measure(); View.load(S); View.setMode(school ? 'map' : opt.view); if (onFoot()) { const k = S.settle.find(s => s.owner === S.cur) || S.settle[0]; View.watch(k.h, 6); View.faceTo(S.bells[0].h); } View.attract(false); View.fit(true); refresh();
    if (school) return; hint(); if (room) { save(); aside(); if (S.winner != null) return finish(); toast(human(S.cur) ? 'Your turn' : 'Your friend goes first'); }
    if (!human(S.cur)) rivals(); else if (!room) toast(hotseat() ? lordName(S.cur) + ' to move' : 'Your turn');
  }
  function fresh(seed) {
    const other = Object.keys(E.HOUSES).filter(h => h !== opt.house); seed = seed || 1 + Math.floor(Math.random() * 1e6); if (seed % 2) other.reverse();
    const players = [{ house: opt.house }]; if (opt.foe === 'friend') players.push({ house: other[0] }); else for (let i = 0; i < +opt.foe; i++) players.push({ house: other[i], ai: opt.level });
    store.set('opt', opt); begin(E.newGame({ seed, players, target: opt.len === 'short' ? 5 : 0 }));
  }
  function save() { if (room) { $('bquit').dataset.note = 'Your friend keeps the game. Open the link again to come back.'; return; } $('bquit').dataset.note = S && !S.school && S.winner == null ? 'Your game is saved. Continue is on the start screen.' : ''; if (S && S.school) return; store.set('save', S && S.winner == null ? S : null); }
  function title() { leaveRoom(); gameNo++; S = null; school = null; $('game').className = ''; show('coach', false); $('hand').hidden = true;
    show('game', false); show('finish', false); show('title', true); lobby(); const sv = store.get('save'); show('resume', !!sv); const demo = E.newGame({ seed: 12, players: [{ house: 'vey' }, { house: 'ondry' }] }); demo.bells[0].owner = 0; demo.bells[2].owner = 1; View.load(demo); View.clearMarks(); View.attract(true); }

  // ---------- Doing things ----------
  async function run(a, theirs) {
    if (room && !theirs && !room.duel.mine(a)) { inbox.push({ S: E.clone(room.duel.S) }); return []; }
    const n = gameNo, ev = E.apply(S, a); await playAll(ev, n); return ev;
  }
  async function playAll(ev, n) {
    for (const e of ev) {
      if (n !== gameNo) return;
      if (e.e === 'tide') { peek = null; drawTide(); toast(E.PHASES[e.to]); }
      if (e.e === 'held') { toast('The tide holds'); await View.wait(900); }
      if (e.e === 'toll') toast(e.gain ? `${caller(e.p)}: the bells toll for ${e.gain}` : `${caller(e.p)} ${room && human(e.p) ? 'have' : 'has'} no bells to toll`);
      if (e.e === 'fall') toast(`${lordName(e.p)} has fallen`);
      if (e.e === 'siege') toast(e.p === S.cur && human(e.p) ? 'Hold the keep until your next turn' : `${caller(e.p)} is at the gates of ${room ? 'your keep' : lordName(e.of)}`);
      if (e.e === 'rite' && !human(e.p)) toast(`${caller(e.p)}: ${E.RITES[e.r].name.toLowerCase()}`);
      const at = e.h != null ? e.h : e.path && e.path[e.path.length - 1]; if (at != null && !human(S.cur) && e.e !== 'heal') View.focus(at);
      await View.play(e, Sound); if (e.e === 'toll' || e.e === 'fall') drawLords();
    }
    if (n === gameNo) View.sync(S);
  }
  async function act(list) {
    if (!mine()) return; endArmed = false; const n = gameNo; undo.push({ S: E.clone(S), at: room ? room.duel.past.length : 0 }); busy = true; if (hero) { View.letGo(); hero = null; } View.setGoal(null); View.clearMarks(); hideTip();
    for (const a of list) { await run(a); if (n !== gameNo) return; }
    busy = false; if (sel != null) { const u = E.byId(S, sel); if (!u || u.in != null || u.act || (u.mvd && !E.targets(S, u).length)) sel = null; }
    refresh(); save(); if (S.winner != null) finish(); else pump();
  }
  async function endTurn() {
    if (busy && !human(S.cur)) { if (!room) View.setSpeed(6); return; } if (!mine()) return;
    if (!may('end')) return nudge(); const c = school ? 0 : caught(); if (c && !endArmed) { endArmed = true; drawActs(); return; }
    endArmed = false; undo = []; sel = null; if (hero) dropHero(); done = new Set(); closeTray(); busy = true; View.clearMarks(); hideTip(); const n = gameNo; drawActs();
    await run({ k: 'end' }); if (n !== gameNo) return; after(n);
  }
  function after(n) {
    if (S.winner != null) { busy = false; refresh(); return finish(); }
    if (human(S.cur)) { busy = false; View.setSpeed(1); if (onFoot() && hotseat()) View.faceTo(S.bells[0].h); View.fit(false); refresh(); save(); Sound('turn'); if (hotseat()) toast(lordName(S.cur) + ' to move'); else if (room || !$('toast').classList.contains('on')) toast('Your turn'); hint(); aside(); } else rivals();
  }
  async function rivals() {
    if (room) return friendsTurn();
    const n = gameNo; busy = true; refresh(); const t = performance.now(), plan = await think(S); if (n !== gameNo) return;
    await View.wait(Math.max(0, 450 - (performance.now() - t)));
    for (const a of plan) { if (n !== gameNo || S.winner != null) break; await run(a); refresh(); await View.wait(170); }
    if (n !== gameNo) return; if (S.winner == null) await run({ k: 'end' }); if (n === gameNo) after(n);
  }
  function back() { if (busy || school || !undo.length) return; const u = undo.pop(); S = u.S; if (room) room.duel.undo(u.at); if (hero) dropHero(); done = new Set(); sel = null; rite = null; endArmed = false; View.sync(S); View.setSea(E.stage(S), 1); refresh(); save(); }
  function doomed(p) { const s = E.TIDE[E.nextPhase(S)]; return S.units.filter(u => u.in == null && (p == null || u.p === p) && E.UNITS[u.t].cls !== 'boat' && !E.safe(E.UNITS[u.t].cls, S.elev[u.h], s)); }
  const caught = () => doomed(S.cur).length;

  // ---------- Playing on foot: you walk each figure yourself ----------
  // The computer's own planner suggests a move for each figure, so there is always somewhere to go.
  let hero = null, done = new Set(), asking = false, shopped = 0;
  const onFoot = () => S && !school && opt.view !== 'map';
  const WHY = ['The sand stays dry this turn and next.', 'The sea covers the sand after this turn.', 'High tide is next. Every bell with your flag scores.', 'High tide. Stay on grass or chalk.', 'High tide. Stay on grass or chalk.', 'The water is leaving. The sand is back next turn.'];
  const mayAct = u => u.p === S.cur && !u.act && !done.has(u.id) && (E.reach(S, u).size > 0 || E.targets(S, u).length > 0);
  function dropHero() { hero = null; View.ride(null); View.setGoal(null); }
  function drive() {
    const on = onFoot(); $('game').classList.toggle('third', !!on); if (!on) { if (hero) dropHero(); View.setGoal(null); return; }
    if (!mine()) { if (hero) dropHero(); View.setGoal(null); drawFoot(); return; }
    if (hero) { drawFoot(); return; } if (!asking) nextHero();
  }
  async function nextHero(want) {
    const n = gameNo, live = S.units.filter(mayAct); hero = null;
    if (!live.length) { View.ride(null); View.setGoal(null); const k = S.settle.find(s => s.owner === S.cur && s.type === 'keep'); if (k) View.watch(k.h, 7); if (shopped !== S.round && canShop()) { shopped = S.round; tray = 'muster'; } if (canShop()) suggest(); drawFoot(); drawTray(); drawMarks(); drawActs(); drawInfo(); return; }
    asking = true; let plan = null; try { plan = await Promise.race([advise(), new Promise(r => setTimeout(r, 1100))]); } catch (e) {} asking = false;
    if (n !== gameNo || !mine() || !onFoot()) return;
    const at = (plan || []).find(a => a.u != null && live.some(u => u.id === a.u) && (want == null || a.u === want)), u = live.find(u => u.id === (want != null ? want : at ? at.u : live[0].id)) || live[0]; let tip = null;
    if (at && at.u === u.id) { const i = plan.indexOf(at); tip = [at]; if (at.k === 'move' && plan[i + 1] && plan[i + 1].k === 'hit' && plan[i + 1].u === u.id) tip.push(plan[i + 1]); }
    const r = E.reach(S, u), ok = new Set([u.h, ...r.keys(), ...(r.cost ? r.cost.keys() : [])]); hero = { id: u.id, r, ok, tip }; sel = u.id; tray = null;
    View.ride(u.id, ok, onHex); const g = tipHex(); View.faceTo(g != null ? g : S.bells[0].h); drawFoot(); drawTray(); drawMarks(); drawInfo(); drawActs();
  }
  // Which soldier the computer would buy now. It gets a "Good buy" label.
  let buy = null;
  async function suggest() { const n = gameNo, plan = await advise().catch(() => null); if (n !== gameNo || !mine()) return; buy = (plan || []).find(a => a.k === 'recruit') || null; if (tray === 'muster') { if (buy) musterAt = buy.s; drawTray(); } }
  const canShop = () => S.settle.some(st => st.owner === S.cur && Object.keys(E.UNITS).some(t => E.canRecruit(S, st, t) != null));
  const advise = () => ask(E.clone(S), 'choppy', 700);
  function tipHex() { if (!hero || !hero.tip) return null; const a = hero.tip[0]; return a.k === 'move' ? a.h : a.k === 'hit' ? (E.byId(S, a.v) || {}).h : null; }
  function foesFrom(h) { const u = E.byId(S, hero.id), was = u.in; if (was != null && h === u.h || h !== u.h && !hero.r.has(h)) return []; if (E.unitAt(S, h) && E.unitAt(S, h) !== u) return []; u.in = null; const l = E.targets(S, u, h, h !== u.h || u.mvd).map(v => ({ v, f: E.forecast(S, u, v, h) })); u.in = was; return l.sort((a, b) => b.f.kills - a.f.kills || (b.f.dealt - b.f.back) - (a.f.dealt - a.f.back)); }
  function goalText() {
    if (!hero) return [canShop() ? 'Buy soldiers, or end your turn' : 'Everyone has moved. End your turn', WHY[S.phase]]; const u = E.byId(S, hero.id), t = hero.tip, h = View.here(), next = E.TIDE[E.nextPhase(S)], cls = E.UNITS[u.t].cls;
    if (cls !== 'boat' && h != null && !(u.in != null && h === u.h) && !E.safe(cls, S.elev[h], next) && (!t || t[0].h !== h)) return ['This spot floods next. Move to dry ground', 'Blue ground will be under water, and it costs 5 health.'];
    if (!t) return [E.reach(S, u).size ? 'Stay here, or walk where you like' : 'Strike, or stay here', WHY[S.phase]];
    if (t[0].k === 'hit') return ['Strike the ' + E.UNITS[E.byId(S, t[0].v).t].name, 'They are close enough already.']; const g = t[0].h, b = E.bellAt(S, g), st = E.settleAt(S, g), x = E.unitAt(S, g);
    if (b && b.owner !== u.p && cls !== 'boat') return [b.great ? 'Walk to the Great Bell and claim it' : b.owner < 0 ? 'Walk to the bell and claim it' : 'Take that bell from ' + lordName(b.owner), WHY[S.phase]];
    if (st && st.owner !== u.p && cls !== 'boat') return st.type === 'keep' ? ['Storm the enemy keep', 'Hold it until your next turn to knock them out.'] : ['Take the village', 'It pays you salt every turn, to buy soldiers.'];
    if (x && x.id !== u.id) return ['Board the Cog', 'It can carry you across the water.']; if (t[1]) return ['Go and strike the ' + E.UNITS[E.byId(S, t[1].v).t].name, 'Walk to the light, then strike.'];
    if (!E.safe(cls, S.elev[u.h], next) && cls !== 'boat') return ['Get back to dry ground', WHY[S.phase]]; return ['Walk to the light', 'A good spot for your next turn. ' + WHY[S.phase]];
  }
  function drawFoot() {
    if (!onFoot()) return; $('game').classList.toggle('still', !hero || !!tray); const my = mine(), [a, b] = my ? goalText() : [S.winner != null ? 'Game over' : gone ? 'Waiting for your friend' : caller(S.cur) + ' is moving', room && S.winner == null ? WATCH[(S.round - 1) % WATCH.length] : '']; $('goal').innerHTML = `<b>${a}</b>${b ? `<span>${b}</span>` : ''}`; if (hero && View.here() == null) return;
    const h = hero && View.here(), g = tipHex(), l = hero ? foesFrom(h) : [], u = hero && E.byId(S, hero.id); View.setGoal(hero && g != null && g !== h ? { h: g } : null); if (hero) { View.marks('sel', [h]); View.marks('hit', l.map(x => x.v.h)); }
    const c = hero && E.cargoOf(S, u); show('fstrike', !!l.length); if (l.length) $('fstrike').innerHTML = `Strike ${E.UNITS[l[0].v.t].name}<small>${l[0].f.kills ? 'Destroys it' : `Deals ${l[0].f.dealt}, takes ${l[0].f.back}`}</small>`;
    show('fauto', !!hero && !!hero.tip); show('fdone', !!hero); $('fdone').firstChild.nodeValue = hero && h !== u.h ? 'Stop here' : 'Stay put'; show('fland', !!c && !c.mvd && !c.act && E.reach(S, c).size > 0); $('end').classList.toggle('ready', my && !hero && !asking); if (my && !hero && !asking) drawActs();
  }
  function onHex(h) {
    if (!hero || !mine()) return; const u = E.byId(S, hero.id), cls = E.UNITS[u.t].cls; drawFoot();
    if (h === u.h || !hero.r.has(h)) return; const b = E.bellAt(S, h), st = E.settleAt(S, h), x = E.unitAt(S, h);
    if (x && x.t === 'cog' && cls !== 'boat' && hero.tip && hero.tip[0].h === h || cls !== 'boat' && !x && (b && b.owner !== u.p && E.safe(cls, S.elev[h], E.stage(S)) || st && st.owner !== u.p)) settle([]);
  }
  // Make the walk count, then strike if asked.
  async function settle(extra) {
    if (!hero || !mine()) return; const u = E.byId(S, hero.id), h = View.here(), list = [];
    if (h !== u.h) { if (!hero.r.has(h)) return toast('Someone is standing here'); list.push({ k: 'move', u: u.id, h }); } list.push(...extra);
    if (!list.length) { done.add(u.id); dropHero(); sel = null; return refresh(); }
    const id = u.id; View.letGo(); hero = null; View.setGoal(null); if (!extra.length) done.delete(id); await act(list);
  }
  function route(to) { const g = E.grid(S.R), from = View.here(), prev = new Map([[from, null]]), q = [from]; while (q.length) { const i = q.shift(); if (i === to) break; for (const j of g.nb[i]) if (hero.ok.has(j) && !prev.has(j)) { const x = E.unitAt(S, j); if (x && x.t === 'cog' && j !== to && E.UNITS[E.byId(S, hero.id).t].cls !== 'boat') continue; prev.set(j, i); q.push(j); } } if (!prev.has(to)) return null; const p = [to]; while (prev.get(p[0]) != null) p.unshift(prev.get(p[0])); if (p.length > 1) p.shift(); return p; }
  function doTip() {
    if (!hero || !hero.tip || !mine() || View.walking()) return; const t = hero.tip; if (t[0].k === 'hit') { const p = route(E.byId(S, hero.id).h); if (p) View.walk(p, () => settle(t)); return; }
    const p = route(t[0].h), id = hero.id; if (p) View.walk(p, () => { if (hero && hero.id === id) settle(t.slice(1)); });
  }
  function strikeNow(v) { const l = hero ? foesFrom(View.here()) : [], x = v == null ? l[0] : l.find(x => x.v.id === v); if (x) settle([{ k: 'hit', u: hero.id, v: x.v.id }]); }
  function tapFoot(h) {
    if (h == null || !mine()) return; if (rite) return tapHex(h); if (tray) { tray = null; drawTray(); drawActs(); if (hero) return; } const x = E.unitAt(S, h);
    if (hero && x && x.p !== S.cur) { if (foesFrom(View.here()).some(f => f.v.id === x.id)) return strikeNow(x.id); const c = [...hero.r.keys()].find(j => foesFrom(j).some(f => f.v.id === x.id)); const p = c != null && route(c); if (p) View.walk(p, () => strikeNow(x.id)); else toast('Too far to strike this turn'); return; }
    if (x && x.p === S.cur && (!hero || x.id !== hero.id) && !(hero && hero.r.has(h))) { done.delete(x.id); if (mayAct(x)) { dropHero(); nextHero(x.id); } else toast('They have finished for this turn'); return; }
    if (hero && hero.ok.has(h)) { const p = route(h); if (p) View.walk(p, null); } else if (hero) toast('Too far for this turn');
  }
  const VIEWS = { third: 'Third person', first: 'First person', map: 'Map view' };
  function setView(v, quiet) { opt.view = v; store.set('opt', opt); if (!S || school) return; if (hero) dropHero(); sel = null; View.setMode(v); measure(); refresh(); if (!quiet) toast(VIEWS[v]); }
  $('bcam').onclick = () => setView({ third: 'first', first: 'map', map: 'third' }[opt.view]);
  $('fstrike').onclick = () => strikeNow(); $('fauto').onclick = doTip; $('fdone').onclick = () => settle([]); $('fland').onclick = () => { const c = E.cargoOf(S, E.byId(S, hero.id)); dropHero(); done.delete(c.id); nextHero(c.id); };
  // Keys and the thumb stick both steer
  const held = {}, DIRS = { w: [0, 1], arrowup: [0, 1], s: [0, -1], arrowdown: [0, -1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] };
  const steer = () => { let x = 0, y = 0; for (const k in held) if (held[k]) { x += DIRS[k][0]; y += DIRS[k][1]; } View.steer(x, y); };
  function footKey(e, k) { if (!onFoot()) return false; if (DIRS[k]) { held[k] = true; steer(); e.preventDefault(); return true; } if (k === ' ' || k === 'enter') { if (document.activeElement && document.activeElement.tagName === 'BUTTON' && document.activeElement.id !== 'fdone') return false; e.preventDefault(); if (hero && !e.repeat) settle([]); return true; } if (k === 'f') { strikeNow(); return true; } if (k === 'g') { doTip(); return true; } return false; }
  addEventListener('keyup', e => { const k = e.key.toLowerCase(); if (held[k]) { held[k] = false; steer(); } }); addEventListener('blur', () => { for (const k in held) held[k] = false; steer(); });
  $('foot').addEventListener('click', () => { if (document.activeElement) document.activeElement.blur(); });
  { const st = $('stick'), knob = st.firstElementChild; let id = null; const mv = e => { const r = st.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const m = Math.max(1, Math.hypot(x, y)); x /= m; y /= m; knob.style.transform = `translate(${x * 36}px,${y * 36}px)`; View.steer(x, -y); };
    st.addEventListener('pointerdown', e => { Sound.wake(); id = e.pointerId; st.setPointerCapture(id); mv(e); e.preventDefault(); }); st.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); }); const end = e => { if (e.pointerId === id) { id = null; knob.style.transform = ''; View.steer(0, 0); } }; st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end); }

  // ---------- Drawing the panels ----------
  function refresh() { if (!S) return; if (hero) sel = hero.id; drawLords(); drawTide(); drawActs(); drawTray(); drawMarks(); drawInfo(); check(); drive(); }
  function drawLords() {
    $('lords').innerHTML = S.P.map((p, i) => { const pend = S.bells.reduce((a, b) => a + (b.owner === i ? b.great ? 2 : 1 : 0), 0);
      return `<div class="lord pane ${i === S.cur ? 'on' : ''} ${p.alive ? '' : 'out'}"><i style="background:${View.TEAM[i]}"></i><b><span class="w">${room || hotseat() || p.ai ? '' : 'You, '}${room ? '' : 'House '}</span>${room ? `${human(i) ? 'You' : 'Friend'}${human(i) || !gone ? '' : ', away'}<span class="w">, ${E.HOUSES[p.house].name}</span>` : E.HOUSES[p.house].name.slice(6)}</b><span class="n">${p.renown}<small>/${S.target}</small></span><span class="s">${pend} <span class="w">on </span>next<span class="w"> toll</span>, ${p.salt} salt</span></div>`; }).join('');
  }
  function drawTide() {
    const np = E.nextPhase(S), to = (E.TOLL_PHASE - S.phase + 6) % 6 || 6, nm = E.PHASES[S.phase], nx = E.PHASES[np];
    $('tname').textContent = peek != null ? 'Looking at ' + E.PHASES[peek].toLowerCase() : nm;
    $('tnext').textContent = S.P[S.cur].due ? 'Bells toll next turn' : np === S.phase ? 'The tide is held' : nx === nm ? 'Holds next round' : 'Next round: ' + nx.toLowerCase();
    $('round').textContent = 'Round ' + S.round + ', toll in ' + to;
    const y = s => 46 - s * 16, pts = E.TIDE.map((s, i) => [i * 50 + 25, y(s)]), all = [[-25, y(1)], ...pts, [325, y(0)]];
    let d = `M${all[0]}`; for (let i = 1; i < all.length; i++) { const a = all[i - 1], b = all[i], m = (a[0] + b[0]) / 2; d += `C${m},${a[1]} ${m},${b[1]} ${b}`; }
    if (!$('slots').children.length) { $('slots').innerHTML = E.PHASES.map((n, i) => `<button data-p="${i}" aria-label="Show the map at ${n.toLowerCase()}, round ${i + 1} of 6"></button>`).join('') + `<svg viewBox="0 0 300 58" preserveAspectRatio="none"><path d="${d}L325,60 -25,60Z" fill="#2f9ea1" opacity=".55"/><path d="${d}" fill="none" stroke="#c9f3ea" stroke-width="2.500" vector-effect="non-scaling-stroke"/></svg><div id="mk"><svg viewBox="0 0 18 18"><path d="M2 13C5 10 4 3 9 2c5 1 4 8 7 11Z"/><circle cx="9" cy="15.5" r="2"/></svg><i></i></div>`; }
    $('mk').lastChild.style.cssText = `left:${(S.phase + .5) / 6 * 100}%;top:${pts[S.phase][1] / 58 * 100}%`;
    for (const b of $('slots').querySelectorAll('button')) { b.classList.toggle('now', +b.dataset.p === S.phase); b.classList.toggle('peek', +b.dataset.p === peek); }
  }
  function drawActs() {
    const m = mine(), c = m ? caught() : 0, idle = m ? S.units.filter(u => u.p === S.cur && u.in == null && !u.mvd && !u.act).length : 0;
    $('bundo').disabled = !m || !undo.length; $('bmuster').disabled = $('brites').disabled = !m; $('bmuster').classList.toggle('on', tray === 'muster'); $('brites').classList.toggle('on', tray === 'rites' || !!rite);
    $('end').innerHTML = S.winner != null ? 'Game over' : !human(S.cur) && room ? 'Friend’s turn' : !human(S.cur) ? 'Speed up<small>' + E.HOUSES[S.P[S.cur].house].name + ' is moving</small>' : endArmed ? `End anyway<small>${c} will be caught by the tide</small>` : 'End turn' + (idle && !(onFoot() && !hero && !asking) ? `<small>${idle} yet to move</small>` : '');
    $('end').disabled = S.winner != null || busy && human(S.cur) || room && !human(S.cur);
  }
  function drawTray() {
    $('game').classList.toggle('still', !hero || !!tray);
    show('tray', !!tray); if (!tray) return; const P = S.P[S.cur], dis = !mine();
    if (tray === 'muster') {
      const own = S.settle.filter(s => s.owner === S.cur); if (!own.some(s => s.h === musterAt)) musterAt = (own.find(s => !s.used) || own[0] || {}).h; const st = own.find(s => s.h === musterAt);
      const good = t => !!buy && buy.t === t && buy.s === musterAt && !dis && E.canRecruit(S, st, t) != null;
      let vn = 0; $('tray').innerHTML = `<header><h2>Buy soldiers</h2><button data-x aria-label="Close">${CLOSE}</button></header><div class="seg">${own.map(s => `<button data-at="${s.h}" aria-pressed="${s.h === musterAt}">${s.type === 'keep' ? 'Keep' : 'Village ' + ++vn}${s.used ? ', used' : ''}</button>`).join('')}</div><div class="cards">${Object.keys(E.UNITS).map(t => `<button data-t="${t}" class="${good(t) ? 'best' : ''}" ${dis || !st || E.canRecruit(S, st, t) == null ? 'disabled' : ''} title="${E.UNITS[t].note}"><img src="${View.portrait(t, S.cur)}" alt="">${good(t) ? '<em>Good buy</em>' : ''}<b>${E.UNITS[t].name}</b><span>${ROLE[t]}</span><span>${E.costOf(S, S.cur, t)} salt</span></button>`).join('')}</div><p id="tnote">${st && st.used ? 'This settlement has already mustered this turn.' : E.armySize(S, S.cur) >= E.UNIT_CAP ? 'Your army is full at eight figures.' : `You have ${P.salt} salt. New figures can act next turn. A Cog needs water beside the settlement.`}</p>`;
    } else $('tray').innerHTML = `<header><h2>Rites of the sea</h2><button data-x aria-label="Close">${CLOSE}</button></header><div class="rites">${Object.entries(E.RITES).map(([r, d]) => `<button data-r="${r}" ${dis || !E.canRite(S, r) ? 'disabled' : ''}>${RICON[r]}<b>${d.name}</b><em>${E.riteCost(S, S.cur, r)}</em><span>${d.note}</span></button>`).join('')}</div><p id="tnote">${P.rited ? 'You have used your rite for this turn.' : `You have ${P.salt} salt. One rite a turn, and each one makes the next cost 1 more.`}</p>`;
  }
  const ROLE = { reeve: 'Tough', stilter: 'Walks in water', harpoon: 'Hits from afar', cog: 'A boat', bombard: 'Slow big gun' };
  const CLOSE = '<svg class="ico" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>', wv = y => `<path d="M4 ${y}q4-5 8 0t8 0 8 0 8 0"/>`, svg = s => `<svg viewBox="0 0 40 40" fill="none" stroke="#8fe0c4" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round">${s}</svg>`;
  const RICON = { hold: svg(wv(27) + wv(34) + '<path d="M9 14h22M9 8h22"/>'), call: svg(wv(27) + wv(34) + '<path d="M20 20V6M14 11l6-6 6 6"/>'), raise: svg('<path d="M20 20l12 6-12 7-12-7zM20 14V4M15 8l5-5 5 5"/>'), sink: svg('<path d="M20 20l12 6-12 7-12-7zM20 3v11M15 10l5 5 5-5"/>') };
  function closeTray() { tray = null; rite = null; drawTray(); }

  // What the selected figure can do: hexes to move to, and the best hex to strike each enemy from.
  function plan(u) {
    const r = E.reach(S, u), hits = new Map(), next = E.TIDE[E.nextPhase(S)], cls = E.UNITS[u.t].cls;
    for (const v of E.targets(S, u)) hits.set(v.id, { from: u.h, f: E.forecast(S, u, v), score: 1e3 });
    if (u.t !== 'bombard') for (const h of r.keys()) {
      if (E.unitAt(S, h)) continue; const oin = u.in; u.in = null; const ts = E.targets(S, u, h, 1); 
      for (const v of ts) { const f = E.forecast(S, u, v, h), oh = u.h; u.h = h; const g = E.guard(S, u); u.h = oh; const sc = f.dealt * 3 - f.back * 2 + g - (E.safe(cls, S.elev[h], next) ? 0 : 6); const old = hits.get(v.id); if (!old || sc > old.score && old.from !== u.h) hits.set(v.id, { from: h, f, score: sc }); }
      u.in = oin;
    }
    return { r, hits };
  }
  function drawMarks() {
    View.clearMarks(); R = null; View.setWarn(new Set(doomed().map(u => u.id))); if (!mine()) return;
    const aim = target(); if (rite) { View.marks('rite', aim && aim.hex != null ? [aim.hex] : E.riteTargets(S, rite)); return; }
    const u = sel != null && E.byId(S, sel);
    if (!u) { View.marks('ready', S.units.filter(u => u.p === S.cur && u.in == null && !u.act && (!u.mvd || E.targets(S, u).length)).map(u => u.h)); return; }
    R = plan(u); const next = E.TIDE[E.nextPhase(S)], cls = E.UNITS[u.t].cls, hs = [...R.r.keys()], ok = h => cls === 'boat' || E.unitAt(S, h) || E.safe(cls, S.elev[h], next);
    View.marks('sel', [u.h]); View.marks('move', hs.filter(ok)); View.marks('wet', hs.filter(h => !ok(h))); View.marks('hit', [...R.hits.keys()].map(id => E.byId(S, id).h));
  }
  function drawInfo() {
    const box = $('info'), u = sel != null ? E.byId(S, sel) : null, h = u ? null : hoverHex, v = h != null ? E.unitAt(S, h) : null, w = u || v;
    box.classList.toggle('plain', !w);
    if (w) {
      const T = E.UNITS[w.t], c = E.cargoOf(S, w), dn = doomed().some(x => x.id === w.id), aground = T.cls === 'boat' && S.elev[w.h] > E.stage(S);
      const state = w.in != null ? 'Aboard. Pick a hex to land on.' : dn ? '<strong>The tide will catch it here: 5 damage.</strong>' : aground ? '<strong>Stranded until the water returns.</strong>' : w.p === S.cur && w.act ? 'Done for this turn.' : w.t === 'cog' && c ? `Carrying a ${E.UNITS[c.t].name}.` : T.note;
      box.innerHTML = `<img src="${View.portrait(w.t, w.p)}" alt=""><div><h3>${T.name}</h3><p><strong>${w.hp}/${T.hp}</strong> health, moves <strong>${E.moveOf(S, w)}</strong>, strikes <strong>${T.atk}</strong>${T.rng > 1 ? ` at range <strong>${T.rng}</strong>` : ''}</p><p>${state}</p></div>` + (u && c && !c.mvd && mine() ? `<button id="land">Land the ${E.UNITS[c.t].name}</button>` : '');
    } else if (h != null) {
      const e = S.elev[h], b = E.bellAt(S, h), st = E.settleAt(S, h), who = o => o < 0 ? 'Unclaimed' : 'Held by ' + lordName(o);
      box.innerHTML = `<div><h3>${b ? b.great ? 'The Great Bell' : 'Drowned bell' : st ? st.type === 'keep' ? 'Keep' : 'Village' : GROUND[e]}</h3><p>${b ? `<strong>${who(b.owner)}.</strong> Tolls for ${b.great ? 2 : 1}. ` : st ? `<strong>${who(st.owner)}.</strong> Pays ${st.type === 'keep' ? E.KEEP_SALT : E.VILLAGE_SALT} salt a turn. ` : ''}${b || st ? `On ${GROUND[e].toLowerCase()}. ` : ''}${DRY[e]}</p></div>`;
    } else box.innerHTML = rite ? `<div><h3>${E.RITES[rite].name}</h3><p>Pick a marked hex within two of your soldiers. Press Esc or Rites to cancel.</p></div>` : !human(S.cur) ? `<div><h3>${caller(S.cur)}</h3><p>${!room ? 'Watching their move.' : onFoot() ? `Drag to look around while you wait. First to ${S.target} points wins.` : WATCH[(S.round - 1) % WATCH.length]}</p></div>` : `<div><h3>${hotseat() ? lordName(S.cur) : 'Your turn'}</h3><p>Tap a ringed figure to move it. Hold bells when high tide comes. First to ${S.target} points wins.</p></div>`;
  }
  let toastT; function toast(s) { if (school && /move$|^Your turn$|no bells/.test(s)) return; const t = $('toast'); t.textContent = s; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1900); }
  const hideTip = () => show('tip', false);
  function strikeTip(id) {
    const v = E.byId(S, id), x = R.hits.get(id), f = x.f, [a, b] = View.point(v.h);
    $('tip').innerHTML = `<b>${f.kills ? 'Destroys it' : `Deals ${f.dealt}`}</b><br>${f.kills ? '' : f.back ? `Takes ${f.back} back. ` : 'No strike back. '}${f.drag != null ? 'Drags it in. ' : ''}${armed === id ? 'Tap again to strike' : ''}`;
    show('tip', true); $('tip').style.left = Math.max(90, Math.min(innerWidth - 90, a)) + 'px'; $('tip').style.top = Math.max(60, b - 46) + 'px';
  }

  // ---------- Board input ----------
  function tapHex(h, touch) {
    if (peek != null) { endPeek(); return; } if (school && (h == null || !may('hex', h))) { nudge(); return; } if (h == null) { cancel(); return; }
    if (!mine()) { hoverHex = h; drawInfo(); return; }
    if (rite) { if (E.riteTargets(S, rite).includes(h)) { const r = rite; rite = null; tray = null; sel = null; act([{ k: 'rite', r, h }]); } else cancel(); return; }
    const at = E.unitAt(S, h), u = sel != null && E.byId(S, sel);
    if (u && R) {
      if (at && R.hits.has(at.id)) { if (touch && armed !== at.id) { armed = at.id; strikeTip(at.id); return; } const x = R.hits.get(at.id); armed = null; return act([...(x.from !== u.h || u.in != null ? [{ k: 'move', u: u.id, h: x.from }] : []), { k: 'hit', u: u.id, v: at.id }]); }
      if (R.r.has(h)) { armed = null; return act([{ k: 'move', u: u.id, h }]); }
    }
    armed = null; hideTip(); hoverHex = h; endArmed = false; closeTray();
    if (at && at.p === S.cur && at.id !== sel) { sel = at.id; Sound('pick'); } else { sel = null; const st = E.settleAt(S, h); if (st && st.owner === S.cur && !at) { tray = 'muster'; musterAt = h; } }
    refresh();
  }
  function cancel() { if (school) return; sel = null; armed = null; endArmed = false; rite = null; hideTip(); closeTray(); if (S) refresh(); }
  function hover(h) {
    if (!S || onFoot() && !rite || h === hoverHex && !rite) return; hoverHex = h; View.marks('hover', h != null ? [h] : []);
    const at = h != null && mine() ? E.unitAt(S, h) : null; if (at && R && R.hits.has(at.id)) { armed = null; strikeTip(at.id); } else hideTip(); if (sel == null) drawInfo();
  }
  const pts = new Map(); let moved = 0, pinch = null; const stageEl = $('stage');
  stageEl.addEventListener('pointerdown', e => { Sound.wake(); stageEl.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button }); if (pts.size === 1) moved = 0; else { moved = 99; pinch = null; } });
  stageEl.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!S) return; if (!p) { if (e.pointerType !== 'touch') hover(View.pick(e.clientX, e.clientY)); return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y; moved += Math.abs(dx) + Math.abs(dy); p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y), an = Math.atan2(a.y - b.y, a.x - b.x); if (pinch && onFoot()) View.dolly(pinch.d / d); else if (pinch) { View.zoom(pinch.d / d); let t = an - pinch.an; if (t > 3) t -= 6.283; if (t < -3) t += 6.283; View.turn(t); View.pan(dx / 2, dy / 2); } pinch = { d, an }; return; }
    if (moved > 7) { hideTip(); if (onFoot()) View.orbit(dx, dy); else if (p.b === 2 || p.b === 1 || e.shiftKey) View.turn(-dx * .006, -dy * .004); else View.pan(dx, dy); }
  });
  const up = e => { const p = pts.get(e.pointerId); pts.delete(e.pointerId); pinch = null; if (!p || !S || e.type === 'pointercancel') return; if (moved <= 7) { if (p.b === 2) cancel(); else (onFoot() ? tapFoot : tapHex)(View.pick(e.clientX, e.clientY), e.pointerType === 'touch'); } };
  stageEl.addEventListener('pointerup', up); stageEl.addEventListener('pointercancel', up); stageEl.addEventListener('contextmenu', e => e.preventDefault());
  stageEl.addEventListener('wheel', e => { e.preventDefault(); if (S) (onFoot() ? View.dolly : View.zoom)(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .0022)); }, { passive: false });

  // ---------- Peeking at another tide ----------
  function startPeek(p) { if (busy || peek === p) return; if (school && !(may('peek') && p === 3)) return; peek = p; View.setSea(E.TIDE[p]); drawTide(); check(); }
  function endPeek() { if (peek == null || school && school.wait) return; peek = null; if (!S) return; if (!busy) View.setSea(E.stage(S)); drawTide(); }
  let tapped = null;
  $('slots').addEventListener('pointerover', e => { const b = e.target.closest('button'); if (b && e.pointerType !== 'touch') startPeek(+b.dataset.p); });
  $('slots').addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') endPeek(); });
  $('slots').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (e.pointerType === 'mouse' && !school) return; const p = +b.dataset.p; if (tapped === p && peek === p) { endPeek(); tapped = null; } else { tapped = p; startPeek(p); } });
  $('slots').addEventListener('focusout', endPeek);

  // ---------- Buttons and keys ----------
  $('tray').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; if (school && !may('card', b)) return nudge(); if ('x' in b.dataset) { closeTray(); return refresh(); } if (b.dataset.at) { musterAt = +b.dataset.at; return drawTray(); }
    if (b.dataset.t) buy = null, act([{ k: 'recruit', s: musterAt, t: b.dataset.t }]).then(() => { if (!onFoot() || !mine() || tray !== 'muster') return; if (!canShop()) closeTray(); else { const o = S.settle.find(s => s.owner === S.cur && Object.keys(E.UNITS).some(t => E.canRecruit(S, s, t) != null)); if (o) musterAt = o.h; drawTray(); } drawActs(); drawFoot(); });
    if (b.dataset.r) { const r = b.dataset.r; sel = null; tray = null; if (E.riteTargets(S, r)) { rite = r; hoverHex = null; refresh(); } else act([{ k: 'rite', r }]); }
  });
  $('info').addEventListener('click', e => { if (e.target.id === 'land') { const c = E.cargoOf(S, E.byId(S, sel)); sel = c.id; refresh(); } });
  const flip = t => { if (!mine()) return; if (!may(t)) return nudge(); const was = tray === t || t === 'rites' && rite; sel = null; rite = null; hoverHex = null; hideTip(); tray = was ? null : t; refresh(); };
  $('bmuster').onclick = () => flip('muster'); $('brites').onclick = () => flip('rites'); $('end').onclick = endTurn; $('bundo').onclick = back; $('bview').onclick = () => View.fit(false);
  const soundIcon = () => { $('bsound').querySelector('.wave').setAttribute('d', Sound.isOn() ? 'M17 9a4 4 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11' : 'M17 9.5l5 5M22 9.5l-5 5'); $('bsound').setAttribute('aria-label', Sound.isOn() ? 'Turn sound off' : 'Turn sound on'); };
  $('bsound').onclick = () => { Sound.toggle(); soundIcon(); }; soundIcon();
  let backTo; const help = on => { if (on) backTo = document.activeElement; show('help', on); if (on) { $('hclose').textContent = S ? 'Back to the game' : 'Back'; $('help').firstElementChild.scrollTop = 0; $('hclose').focus({ preventScroll: true }); } else if (backTo) backTo.focus(); };
  $('bhelp').onclick = $('how').onclick = () => help(true); $('hclose').onclick = () => help(false); $('help').onclick = e => { if (e.target === $('help')) help(false); };
  $('bquit').onclick = () => { if (!busy) save(); title(); };
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(); if (!$('help').hidden) { if (k === 'escape') help(false); return; } if (!S || !$('finish').hidden) return; if (school && k !== 'm' && k !== 'c') return;
    if (footKey(e, k)) return; if (k === 'v' && !school) return $('bcam').click();
    if (k === 'escape') cancel(); else if (k === 'e') endTurn(); else if (k === 'z') back(); else if (k === 'c') View.fit(false); else if (k === 'h') help(true); else if (k === 'm') $('bsound').click();
    else if (k === 'arrowleft') View.pan(60, 0); else if (k === 'arrowright') View.pan(-60, 0); else if (k === 'arrowup') View.pan(0, 60); else if (k === 'arrowdown') View.pan(0, -60); else if (k === '+' || k === '=') View.zoom(.85); else if (k === '-') View.zoom(1.18);
    else if (k === 'n' || k === 'tab' && !e.shiftKey && (document.activeElement === document.body || document.activeElement.id === 'end')) { if (!mine()) return; e.preventDefault(); const l = S.units.filter(u => u.p === S.cur && u.in == null && !u.act && !u.mvd); if (onFoot()) { const m = S.units.filter(mayAct); if (m.length) { const id = m[(m.findIndex(u => hero && u.id === hero.id) + 1) % m.length].id; dropHero(); nextHero(id); } return; } if (l.length) { const i = l.findIndex(u => u.id === sel); sel = l[(i + 1) % l.length].id; rite = null; tray = null; View.focus(E.byId(S, sel).h); refresh(); } }
  });

  // ---------- Hands-on lessons (the script is in school.js) ----------
  const step = () => school && school.steps ? school.steps[school.at] : null;
  const target = () => { const t = step(); return t && !school.wait && !t.free && !t.next ? t : null; };
  // May the player use this control now? Outside lessons, always.
  function may(kind, h) {
    if (!school) return true; const t = step(); if (!t || school.wait || t.next) return false;
    if (t.free) return kind === 'hex' || (t.use || []).includes(kind) || kind === 'card' && !!t.use;
    if (kind === 'hex') return t.hex === h;
    return !!t.el && ({ end: '#end', muster: '#bmuster', rites: '#brites', peek: '#slots' }[kind] ? t.el.startsWith({ end: '#end', muster: '#bmuster', rites: '#brites', peek: '#slots' }[kind]) : kind === 'card' && h && h.matches(t.el));
  }
  function nudge() { if (!school || school.wait) return; const c = $('coach'); c.classList.remove('nudge'); void c.offsetWidth; c.classList.add('nudge'); }
  function startSchool(list, i) {
    const l = list[i]; school = { list, i, steps: l.steps, at: -1 }; const st = School.board(l.set); $('coach').innerHTML = bubble('One moment.', '');
    begin(st, l.ui); school.keep = E.clone(S); nextStep();
  }
  function nextStep() {
    school.at++; school.wait = false; const t = step(); if (!t) return lessonDone();
    if (t.set) { const ui = school.list[school.i].ui; begin(School.board(t.set), ui); }
    if (peek != null) endPeek(); school.keep = E.clone(S); if (t.free) { sel = null; } refresh(); sayStep();
  }
  function bubble(text, buttons, mood) {
    const l = school && school.list ? school.list : null;
    return `<img src="${View.portrait('stilter', 0)}" alt=""><div>${l ? `<h3>${mood || l[school.i].name}</h3>` : mood ? `<h3>${mood}</h3>` : ''}<p>${text}</p><div class="btns">${buttons}</div>${l ? `<span class="dots" aria-label="Lesson ${school.i + 1} of ${l.length}">${l.map((_, k) => `<i class="${k < school.i ? 'done' : k === school.i ? 'now' : ''}"></i>`).join('')}</span>` : ''}</div>`;
  }
  function say(html) { $('coach').innerHTML = html; show('coach', true); }
  function sayStep(msg) { const t = step(); say(bubble(msg || t.say, (t.next ? `<button data-c="next">${t.next}</button>` : '') + '<button data-c="leave" class="quiet">Leave lessons</button>', t.free ? 'Your turn to try' : '')); }
  // Runs whenever the board or a panel changes: has the player done what was asked?
  function check() {
    const t = step(); if (!t || school.wait || t.next) return; if (busy || S.cur !== 0) return;
    if (t.ok(S, { sel, peek, tray, rite })) { school.wait = true; const n = gameNo, sc = school; if (t.free) { Sound('take'); toast(PRAISE[(school.i + school.at) % PRAISE.length]); } setTimeout(() => { if (n === gameNo && sc === school) nextStep(); }, t.hold || (t.free ? 1100 : 350)); return; }
    const b = t.bad && t.bad(S); if (b) { school.wait = true; const n = gameNo, sc = school; sayStep(b); setTimeout(() => { if (n !== gameNo || sc !== school) return; S = E.clone(school.keep); undo = []; sel = null; View.sync(S); school.wait = false; refresh(); }, 1300); }
  }
  const PRAISE = ['Well done', 'That is it', 'Just right', 'Lovely'];
  function lessonDone() {
    const { list, i } = school, last = i === list.length - 1, basics = list === School.LESSONS; school.steps = null; sel = null; tray = null; rite = null; refresh(); if (last && basics) store.set('school', 1);
    const go = !last ? `<button data-c="more">Next: ${list[i + 1].name.toLowerCase()}</button>` : '<button data-c="practice">Play a practice match</button>' + (basics ? '<button data-c="tricks">Learn three tricks</button>' : '');
    say(bubble(!last ? 'You did it on your own. Ready for the next one?' : basics ? 'You know enough to play. Try a short, easy match, or learn a few tricks first.' : 'Now you know my best tricks. Go and use them.', go + '<button data-c="again" class="quiet">Do it again</button>', 'Lesson done'));
  }
  function practice() { school = null; const st = E.newGame({ seed: 77, target: 5, players: [{ house: 'marrow' }, { house: 'vey', ai: 'calm' }] }); st.practice = 1; begin(st); }
  function hint() { if (!onFoot() && S && S.practice && !school && S.winner == null && human(S.cur)) say(bubble(School.HINTS[S.phase](S), '<button data-c="hide">Got it</button>')); else if (!school) show('coach', false); measure(); if (S) View.fit(false); }
  $('coach').addEventListener('click', e => {
    const c = e.target.dataset.c; if (!c) return; Sound('pick');
    if (c === 'next') nextStep(); else if (c === 'more') startSchool(school.list, school.i + 1); else if (c === 'again') startSchool(school.list, school.i); else if (c === 'tricks') startSchool(School.TRICKS, 0); else if (c === 'practice') practice(); else if (c === 'leave') title(); else if (c === 'alone') alone(); else if (c === 'retry') room.hop(); else if (c === 'link') copyLink(e.target); else if (c === 'hide') { show('coach', false); measure(); View.fit(false); }
  });
  // The pointer follows whatever the lesson asks for, even while the camera moves.
  (function point() {
    requestAnimationFrame(point); const t = S && !busy ? target() : null, hand = $('hand'); if (!t) { hand.hidden = true; return; }
    let x, y, up = false; if (t.hex != null) { [x, y] = View.point(t.hex); y -= E.unitAt(S, t.hex) ? 46 : -12; } else { const el = document.querySelector(t.el); if (!el) { hand.hidden = true; return; } const r = el.getBoundingClientRect(); x = r.left + r.width / 2; up = r.top < innerHeight / 3; y = up ? r.bottom : r.top; }
    hand.hidden = false; hand.classList.toggle('up', up); hand.style.left = x + 'px'; hand.style.top = y + 'px';
  })();

  // ---------- The end ----------
  function finish() {
    if (!S.school) store.set('save', null); show('coach', false); const w = S.winner, won = human(w), n = gameNo, seed = S.seed; Sound(won ? 'win' : 'lose');
    const me = S.P.findIndex((p, i) => human(i)), head = hotseat() ? `${lordName(w)} wins` : won ? 'The bells are yours' : room ? 'Your friend wins' : 'The sea keeps its bells', why = S.how === 'keep' ? `${caller(w)} took the last rival keep in round ${S.round}.` : `${caller(w)} reached ${S.P[w].renown} points in round ${S.round}.`;
    const tip = won || hotseat() ? '' : S.P[me].stats.drowned > 2 ? `The tide drowned ${S.P[me].stats.drowned} of your soldiers. Check the clock before you step onto sand.` : 'Bells only count at high tide, so save a fast figure to steal one back in the last round before it.';
    $('finish').firstElementChild.innerHTML = `<h2>${head}</h2><p>${why} ${tip}</p><table class="num"><thead><tr><th>House</th><th>Points</th><th>Bells rung</th><th>Slain</th><th>Drowned</th></tr></thead><tbody>${S.P.map((p, i) => `<tr><td><span style="display:inline-block;width:12px;height:12px;background:${View.TEAM[i]};margin-right:8px"></span>${E.HOUSES[p.house].name}${room ? human(i) ? ' (you)' : ' (friend)' : ''}</td><td>${p.renown}</td><td>${p.stats.rung}</td><td>${p.stats.slain}</td><td>${p.stats.drowned}</td></tr>`).join('')}</tbody></table><p id="fnote" role="status"></p><div class="row"><button class="go" data-a="new">New map</button><button data-a="same">Same map again</button><button data-a="title">Title screen</button><button data-a="main">Main page</button></div>`;
    setTimeout(() => { if (n === gameNo) { show('finish', true); aside(); $('finish').querySelector('.go').focus(); } }, 1500);
    $('finish').onclick = e => { const a = e.target.dataset.a; if (room && (a === 'new' || a === 'same')) room.again(a === 'same' ? seed : 0); else if (a === 'new') fresh(); else if (a === 'same') fresh(seed); else if (a === 'title') title(); else if (a === 'main') location.assign('../'); };
  }

  // ---------- A friend on another device (room.js keeps the two devices together) ----------
  const WATCH = ['A bell with your flag on it scores at high tide.', 'Watch where they go. You can take any bell back.', 'Yellow sand goes under first. Green grass stays dry.', 'A soldier left in the water loses health.', 'Stand on their keep for a whole round and you win.'];
  const TROUBLE = { full: 'Two friends are already playing in that room. Start your own.', elsewhere: 'You opened this game on another page, so it carries on there.', blocked: 'Your network blocked the connection. Try mobile data or another Wi-Fi.', offline: 'Could not connect. Check your internet. If it works, we are very busy right now, so try again later.' };
  const NAME = document.title, LEAD = $('lead').textContent, link = () => location.href.split('#')[0] + '#' + room.code, hashCode = () => (location.hash.slice(1).toUpperCase().match(/^[A-Z]{5}$/) || [''])[0];
  const setHash = h => { try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch (e) {} };
  // The game is kept in this tab, for a refresh, and on this device, for when the tab was closed.
  const tab = { get() { try { return JSON.parse(sessionStorage.getItem('bells.room')); } catch (e) { return null; } }, set(v) { try { v ? sessionStorage.setItem('bells.room', JSON.stringify(v)) : sessionStorage.removeItem('bells.room'); } catch (e) {} } };
  function roomKept() { const h = hashCode(), l = store.get('room'); return h && [tab.get(), l && Date.now() - l.at < 2 * 864e5 ? l : null].find(k => k && k.code === h) || null; }
  function keepRoom(r) { const v = r && { code: r.code, at: Date.now(), inviter: r.want.inviter, d: r.saved() }; tab.set(v); if (!v || v.d) store.set('room', v); }
  const token = () => { let t = store.get('tok'); if (!t) store.set('tok', t = Math.random().toString(36).slice(2) + Date.now().toString(36)); return t; };

  let gone = false, asideT = null;                                                          // gone: false, or why the friend is not here (a state of room.js)
  function openRoom(code) {
    if (room) return; $('note').textContent = ''; store.set('opt', opt); const was = code && roomKept(), live = fn => (...a) => { if (room === r) fn(...a); };
    const r = new Room({ net: ROOMS('drowned-bells', { ordered: true }), code, tok: token(), saved: was && was.d, want: { house: opt.house, target: opt.len === 'short' ? 5 : 12, inviter: !code || !!(was && was.inviter) }, on: {
      status: live(s => {
        if (s === 'waiting' || s === 'on') setHash(r.code); lobby(); if (!S) return; const before = gone; gone = s === 'on' ? false : s;
        if (s === 'on' && before && before !== 'opening') toast(before === 'away' ? 'Your friend is back' : 'Connected again'); if (s === 'away') toast('Your friend is away'); drawLords(); drawFoot(); aside();
      }),
      over: live(why => { room = null; keepRoom(null); setHash(''); title(); $('note').textContent = TROUBLE[why] || TROUBLE.offline; }),
      game: live(() => { gone = r.state === 'on' || r.here ? false : r.state; call('Your friend is here'); begin(E.clone(r.duel.S)); }),
      act: live(a => { inbox.push({ a }); if (a.k === 'end' && r.duel.myTurn) call('Your turn'); pump(); }),
      set: live(s => { inbox.push({ S: s }); pump(); }),
      walk: live(w => { if (inbox.length && inbox[inbox.length - 1].w) inbox.pop(); inbox.push({ w }); pump(); }),
      save: live(() => keepRoom(r)),
    } });
    room = r; lobby(); r.open();
  }
  function leaveRoom() { if (!room) return; const r = room; room = null; gone = false; r.leave(); keepRoom(null); setHash(''); inbox = []; clearTimeout(asideT); }
  // They are looking at something else: say it on the tab, and with a sound.
  function call(text) { if (document.hidden) { document.title = text + '! ' + NAME; Sound('turn'); } }

  // The friend's turn: show each thing they do, in order, as it arrives.
  function friendsTurn() {
    busy = false; View.setSpeed(1); refresh(); hint(); aside(); const k = S.settle.find(s => s.type === 'keep' && s.owner === S.cur); if (onFoot() && k) { View.watch(k.h, 7); View.faceTo(S.bells[0].h); } pump();
  }
  async function pump() {
    if (pumping || !room || !S) return; pumping = true; const n = gameNo;
    while (inbox.length && !busy) {
      const m = inbox.shift(); if (m.w) { if (!human(S.cur)) View.lead(m.w.id, m.w.at[0], m.w.at[1]); continue; }
      if (m.S) { const cur = S.cur; S = m.S; undo = []; if (hero) dropHero(); done = new Set(); sel = null; rite = null; tray = null; View.sync(S); View.setSea(E.stage(S), 1); if (S.cur !== cur || S.winner != null) after(n); else refresh(); continue; }
      busy = true; View.setSpeed(inbox.filter(x => x.a).length > 2 ? 4 : 1); drawActs(); await run(m.a, true); if (n !== gameNo) return;
      busy = false; if (m.a.k === 'end' || S.winner != null) after(n); else refresh();
    }
    pumping = false;
  }
  // Let the friend see this soldier walk, not only arrive.
  let sent = { id: 0, x: 0, z: 0 }; setInterval(() => { if (!room || !hero || !S || document.hidden) return; const p = View.pose(); if (!p || p.id === sent.id && Math.hypot(p.x - sent.x, p.z - sent.z) < .04) return; sent = p; room.walk({ t: 'w', id: p.id, at: [p.x, p.z] }); }, 130);

  // When the friend is gone or the line is down, and it is their move, say what is going on. A refresh takes a moment, so don't rush.
  function aside() {
    clearTimeout(asideT); if (!room || !S) return; const s = room.state;
    if (S.winner != null) { const f = $('fnote'); if (f) { f.textContent = s === 'on' ? '' : 'Your friend has left.'; for (const b of $('finish').querySelectorAll('[data-a=new],[data-a=same]')) b.disabled = s !== 'on'; } }
    if (s === 'on' || S.winner != null || human(S.cur)) { if (!$('coach').hidden) { show('coach', false); measure(); } return; }
    asideT = setTimeout(() => {
      if (!room || !S || room.state === 'on' || human(S.cur) || S.winner != null) return; const s = room.state, comp = '<button data-c="alone">Play on against the computer</button>';
      say(s === 'away' ? bubble('Their place is kept. When they open the link again, you carry on from here.', '<button data-c="link">Copy the link</button>' + comp, 'Your friend is away')
        : s === 'dead' ? bubble('Your game is safe on this device. Check your internet.', '<button data-c="retry">Try again</button>' + comp, 'No connection') : bubble('Your game is safe. This can take a few seconds.', '', 'Finding your friend')); measure();
    }, 2500);
  }
  function alone() { const st = E.clone(S), me = room.duel.seat; leaveRoom(); st.P.forEach((p, i) => { p.ai = i === me ? null : opt.level; }); begin(st); save(); }
  async function copyLink(b) {
    const was = b.dataset.was || (b.dataset.was = b.textContent); try { await navigator.clipboard.writeText(link()); b.textContent = 'Link copied'; } catch (e) { if (S) b.textContent = 'Copy it from the address bar'; else { $('inviteText').textContent = link(); b.textContent = 'Copy it from above'; } }
    setTimeout(() => { b.textContent = was; }, 2500);
  }

  // The start screen has three faces: the usual one, an invitation from a friend, and waiting for a friend.
  function lobby() {
    if ($('title').hidden) return; const h = hashCode(), s = room && room.state; show('home-pane', !room); show('invite', !!room);
    $('duo').textContent = h ? 'Join your friend' : 'Play with a friend'; $('start').textContent = h ? 'Play alone' : 'Play'; $('title').classList.toggle('invited', !!h && !room);
    $('lead').textContent = h && !room ? 'Your friend wants to play you. Walk your soldiers onto the bells, then get them home before the sea comes in. Every bell with your flag on it scores at high tide.' : LEAD;
    if (!room) return; const w = s === 'waiting'; $('codeBig').textContent = w ? room.code : ''; for (const id of ['copy', 'share', 'qrShow', 'inviteText']) if ($(id)) $(id).hidden = !w || id === 'share' && !navigator.share;
    $('ihead').textContent = w ? 'Invite your friend' : 'One moment'; $('wait').textContent = w ? 'Waiting for your friend…' : 'Connecting…';
  }
  const joinCode = () => { const c = $('code').value.trim().toUpperCase(); if (/^[A-Z]{5}$/.test(c)) openRoom(c); else { $('note').textContent = 'A room code has five letters.'; $('code').focus(); } };
  $('join').onclick = joinCode; $('code').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); joinCode(); } };
  $('duo').onclick = () => openRoom(hashCode()); $('cancel').onclick = title; $('copy').onclick = e => copyLink(e.currentTarget);
  $('share').onclick = () => navigator.share({ title: 'The Drowned Bells', text: 'Come and take the bells from me', url: link() }).catch(() => {});
  addEventListener('hashchange', () => { if (!room) lobby(); else if (hashCode() !== room.code) location.reload(); });
  addEventListener('pagehide', () => { if (room) room.bye(); }); addEventListener('pageshow', e => { if (e.persisted && room) location.reload(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; document.title = NAME; if (room) room.check(); }); addEventListener('online', () => { if (room) room.check(); });
  // A long wait for the friend: once a minute, make sure the line is still there.
  setInterval(() => { if (room && S && !document.hidden && S.winner == null && !human(S.cur)) room.check(); }, Room.MS.probe);

  // ---------- Title screen ----------
  const PICKS = { house: Object.entries(E.HOUSES).map(([k, h]) => [k, h.name.replace('House ', '')]), foe: [['1', 'One rival'], ['2', 'Two rivals'], ['friend', 'A friend here']], level: Object.entries(LEVELS).map(([k, l]) => [k, l[0]]), len: [['short', 'Short, to 5'], ['full', 'Full length']] };
  function drawTitle() { for (const el of document.querySelectorAll('.pick')) { const s = el.dataset.set; el.innerHTML = PICKS[s].map(([k, n]) => `<button type="button" id="o-${s}-${k}" data-k="${k}" aria-pressed="${opt[s] === k}">${n}</button>`).join(''); } $('trait').textContent = E.HOUSES[opt.house].trait; show('lvl', opt.foe !== 'friend'); $('lvl').firstElementChild.textContent = 'Difficulty: ' + LEVELS[opt.level][1].toLowerCase(); }
  $('title').addEventListener('click', e => { Sound.wake(); const b = e.target.closest('.pick button'); if (!b) return; opt[b.parentElement.dataset.set] = b.dataset.k; drawTitle(); $(b.id).focus(); });
  $('start').onclick = () => fresh(); $('learn').onclick = () => startSchool(School.LESSONS, 0); $('resume').onclick = () => { const s = store.get('save'); if (s) begin(s); };
  $('utable').innerHTML = Object.values(E.UNITS).map(u => `<tr><td>${u.name}</td><td>${u.cost}</td><td>${u.hp}</td><td>${u.mv}</td><td>${u.atk}${u.rng > 1 ? ', range ' + u.rng : ''}</td><td class="long">${u.note}</td></tr>`).join('');

  function measure() { const th = $('top').offsetHeight; $('goal').style.top = Math.max(th - 2, 0) + 'px'; $('toast').style.top = onFoot() ? th + 92 + 'px' : ''; const n = innerWidth <= 620; View.setInsets($('top').offsetHeight || 0, (n && !onFoot() ? $('bar').offsetHeight : 60) + (n && !$('coach').hidden ? $('coach').offsetHeight : 0)); }
  addEventListener('resize', () => { if (S) { measure(); View.fit(true); refresh(); } else View.attract(true); });
  function boot(d) {
    try { View.init($('gl'), $('over')); } catch (e) { $('title').querySelector('.pane').innerHTML = '<p>This game draws its sea in 3D and needs WebGL, which this browser has turned off. Turn on hardware acceleration, or open the page in another browser.</p>'; return; }
    drawTitle(); if (d && d.S) begin(d.S); else title(); window.__ready = true;
    if (roomKept()) openRoom(hashCode());                                                  // a refresh goes straight back in
  }
  // A new version of the page reloads it: hand the running game across.
  boot({});
  window.__bells = { get S() { return S; }, get busy() { return busy; }, begin, tapHex, act, endTurn, setView, get hero() { return hero; }, get room() { return room; }, get inbox() { return inbox; }, doTip, settle, tapFoot, lesson: (i, tricks) => startSchool(tricks ? School.TRICKS : School.LESSONS, i) };
}
