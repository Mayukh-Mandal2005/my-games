// Checks the rules, and that two friends on two devices always see the same game: node test.js
const assert = require('node:assert'), E = require('./engine.js'), Duel = require('./duel.js'), Room = require('./room.js');
const wait = ms => new Promise(r => setTimeout(r, ms)), same = (a, b, why) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), why);
const copy = o => JSON.parse(JSON.stringify(o)), HOUSES = Object.keys(E.HOUSES);
Object.assign(Room.MS, { answer: 250, welcome: 300, knock: 120, settle: 10, giveUp: 1500 });

// Everything the player whose turn it is could do now.
function choices(S) {
  const out = [];
  for (const u of S.units) if (u.p === S.cur) { for (const h of E.reach(S, u).keys()) out.push({ k: 'move', u: u.id, h }); for (const v of E.targets(S, u)) out.push({ k: 'hit', u: u.id, v: v.id }); }
  for (const st of S.settle) for (const t in E.UNITS) if (E.canRecruit(S, st, t) != null) out.push({ k: 'recruit', s: st.h, t });
  for (const r in E.RITES) if (E.canRite(S, r)) { const l = E.riteTargets(S, r); if (l) for (const h of l) out.push({ k: 'rite', r, h }); else out.push({ k: 'rite', r }); }
  return out;
}

// ---------- Two devices, a perfect line ----------
function pair(seed) {
  const start = Duel.Game.fresh(['vey', 'marrow'], 5, 0, seed), seen = [[], []], games = [], wire = [];
  const make = (i, d) => new Duel.Game(copy(d), m => wire.push([1 - i, copy(m)]), { act: a => seen[i].push(a), set: S => seen[i].push(S), game: () => seen[i].push('game') });
  games.push(make(0, start), make(1, Object.assign({}, start, { seat: 1 })));
  return { games, seen, wire, flow() { while (wire.length) { const [to, m] = wire.shift(); assert(games[to].hear(m) !== false || m.t === 'ok'); } } };
}
let wins = 0, moves = 0;
for (let seed = 1; seed <= 40; seed++) {
  const rnd = E.rng(seed), { games: [a, b], flow } = pair(seed), smart = seed % 4 === 0;
  for (let turn = 0; turn < (smart ? 80 : 40) && a.S.winner == null; turn++) {
    const g = a.myTurn ? a : b, other = g === a ? b : a; assert(!other.myTurn, 'both think it is their turn');
    if (smart) for (const x of E.think(E.clone(g.S), 'choppy')) { if (g.S.winner != null) break; assert(g.mine(x), 'a planned move was refused: ' + JSON.stringify(x)); moves++; }
    else for (let k = 0; k < 6; k++) { const l = choices(g.S); if (!l.length || g.S.winner != null) break; assert(g.mine(l[rnd() * l.length | 0])); moves++; if (rnd() < .25) g.undo(g.past.length - 1 - (rnd() * Math.min(2, g.past.length) | 0)); }
    if (g.S.winner == null) assert(g.mine({ k: 'end' })); flow(); same(a.S, b.S, `seed ${seed}, turn ${turn}`); assert.equal(a.n, b.n);
    assert(Duel.tidy(copy(a.S)), 'a real game was refused'); same(Duel.tidy(copy(a.S)).units, a.S.units);
  }
  if (a.S.winner != null) { wins++; a.again(); flow(); same(a.S, b.S); assert.equal(a.g, 2); assert.equal(a.seat, 1); assert.equal(b.seat, 0); assert(b.myTurn, 'whoever went second goes first now'); }
}
assert(wins > 5, 'games should end');

// ---------- Lost, repeated and dishonest messages ----------
{
  const { games: [a, b], wire, flow } = pair(5), first = choices(a.S)[0];
  a.mine(first); wire.length = 0; a.mine(choices(a.S)[0]); flow(); same(a.S, b.S, 'a lost move is asked for again');
  a.mine(choices(a.S)[0]); const again = copy(wire[0][1]); flow(); b.hear(again); flow(); same(a.S, b.S, 'the same move twice counts once');
  const before = copy(b.S), foe = b.S.units.find(u => u.p === 1);
  for (const x of [{ k: 'move', u: foe.id, h: 3 }, { k: 'move', u: 999, h: 3 }, { k: 'hit', u: 1, v: foe.id }, { k: 'recruit', s: 0, t: 'constructor' }, { k: 'rite', r: '__proto__' }, { k: 'win' }, null, 7]) b.hear({ t: 'a', g: b.g, n: b.n + 1, a: x });
  same(b.S, before, 'an impossible move changes nothing'); wire.length = 0;
  assert(!b.mine({ k: 'end' }), 'not your turn');
  const bad = fn => { const S = copy(a.S); fn(S); assert.equal(Duel.tidy(S), null); };
  bad(S => { S.P[0].renown = '<img src=x onerror=alert(1)>'; }); bad(S => { S.units[0].t = 'toString'; }); bad(S => { S.elev.pop(); }); bad(S => { S.bells = {}; }); bad(S => { S.cur = 2; }); bad(S => { S.P[1].house = 'x'; }); bad(S => { S.units[0].h = 5000; });
  assert.equal(Duel.tidy(null), null); assert.equal(Duel.unpack({ g: 1, n: 0, seat: 5, S: a.S }), null);
}

// ---------- Rooms: joining, refreshing, leaving ----------
// A stand-in for ../shared/net.js: the same calls, with a short delay and lines that can be cut.
function world() {
  const post = m => { assert(m.z === undefined && m['~'] === undefined, 'net.js would swallow this message'); return copy(m); };
  const rooms = new Map(), late = fn => setTimeout(fn, 1), no = code => Promise.reject(Object.assign(new Error(code), { code }));
  const net = {
    down: false, rooms,
    async host(code) {
      await wait(2); if (net.down) return no('offline'); if (rooms.has(code)) return no('taken');
      const room = { guests: new Set(), port: null }; rooms.set(code, room);
      const port = room.port = { send: (c, m) => { const s = post(m); late(() => { if (room.guests.has(c) && !c.frozen) c.onmsg?.(s); }); }, cast: m => { for (const c of room.guests) port.send(c, m); },
        close: () => { if (rooms.get(code) === room) rooms.delete(code); late(() => { for (const c of [...room.guests]) { room.guests.delete(c); c.onclose?.(); } }); } };
      return port;
    },
    async join(code) {
      await wait(2); if (net.down) return no('offline'); const room = rooms.get(code); if (!room) return no('noroom');
      const c = { send: m => { const s = post(m); late(() => { if (room.guests.has(c) && !room.frozen) room.port.onmsg?.(c, s); }); }, close: () => { c.onclose = null; if (room.guests.delete(c)) late(() => room.port.onleave?.(c)); } }; c.fast = c.send;
      room.guests.add(c); return c;
    },
  };
  return net;
}
let people = 0;
function person(net, code, { saved, tok = 't' + ++people, house = 'vey', target = 5, inviter = !code } = {}) {
  const p = { games: 0, acts: [], states: [], walks: [], over: null, kept: null };
  p.room = new Room({ net, code, tok, saved, want: { house, target, inviter }, on: { status: s => p.states.push(s), over: why => { p.over = why; }, game: () => p.games++, act: a => p.acts.push(a), set: () => p.acts.push('set'), walk: w => p.walks.push(w), save: () => { p.kept = copy(p.room.saved() || null); } } });
  p.tok = tok; p.open = p.room.open(); return p;
}
const until = async (fn, why) => { for (let i = 0; i < 400; i++) { if (fn()) return; await wait(5); } assert.fail('never happened: ' + why); };
const agree = (a, b, why) => { same(a.room.duel.S, b.room.duel.S, why); assert.equal(a.room.duel.n, b.room.duel.n, why); assert.notEqual(a.room.duel.seat, b.room.duel.seat, why); };
const play = p => { const d = p.room.duel; assert(d.myTurn); d.mine(choices(d.S)[0]); };
const crash = p => { p.room.closed = true; clearTimeout(p.room.timer); p.room.port?.close(); };          // the page is gone, with no goodbye
async function meet(more) { const net = world(), a = person(net); await until(() => a.room.state === 'waiting', 'the room opens'); const b = person(net, a.room.code, more); await until(() => a.room.state === 'on' && b.room.state === 'on', 'both are in'); return { net, a, b }; }

(async () => {
  { // joining, playing, walking, the end of a turn, a full room
    const { net, a, b } = await meet({ house: 'vey', target: 12 }); agree(a, b, 'start'); assert.equal(a.games, 1); assert.equal(b.games, 1); assert.equal(a.room.duel.S.target, 5, 'the inviter sets the length');
    assert(HOUSES.includes(b.room.duel.S.P[1].house) && b.room.duel.S.P[1].house !== 'vey', 'two different houses');
    play(a); a.room.walk({ t: 'w', id: 2, at: [1, 2] }); play(a); a.room.duel.mine({ k: 'end' }); await wait(20); agree(a, b, 'after a turn'); assert.equal(b.acts.length, 3); same(b.walks, [{ id: 2, at: [1, 2] }]); assert(b.room.duel.myTurn);
    play(b); b.room.walk({ t: 'w', id: 5, at: ['oops', 2] }); await wait(20); agree(a, b, 'guest moves'); assert.equal(a.acts.length, 1); assert.equal(a.walks.length, 0);
    const c = person(net, a.room.code); await until(() => c.over, 'a third person is told'); assert.equal(c.over, 'full'); assert.equal(a.room.state, 'on'); agree(a, b, 'after the third');
    b.room.leave(); await until(() => a.room.state === 'away', 'a goodbye is noticed');
    const d = person(net, a.room.code); await until(() => a.room.state === 'on' && d.room.state === 'on', 'the empty place can be taken'); agree(a, d, 'newcomer'); assert(d.room.duel.myTurn);
    a.room.leave(); d.room.leave();
  }
  for (const [who, other] of [['a', 'b'], ['b', 'a']]) for (const polite of [true, false]) { // either one refreshes, in either one's turn
    for (const ends of [false, true]) {
      const m = await meet(), p = m[who], q = m[other], code = m.a.room.code; play(m.a); if (ends) m.a.room.duel.mine({ k: 'end' }); await wait(15);
      const seat = p.room.duel.seat; if (polite) p.room.bye(); crash(p); const back = person(m.net, code, { saved: p.kept, tok: p.tok });
      await until(() => back.room.state === 'on' && q.room.state === 'on', `${who} is back, ${polite}, ${ends}`); agree(back, q, 'after a refresh'); assert.equal(back.room.duel.seat, seat); assert.equal(q.games, 1, 'the friend sees no restart');
      play(ends === (back.room.duel.seat === 1) ? back : q); await wait(20); agree(back, q, 'they play on'); back.room.leave(); q.room.leave();
    }
  }
  { // both lose the internet in the middle of a turn, and one plays on meanwhile
    const { net, a, b } = await meet(); play(a); await wait(10); net.down = true; const r = net.rooms.get(a.room.code); net.rooms.clear(); for (const c of [...r.guests]) { r.guests.delete(c); c.onclose?.(); } r.port.onlost();
    play(a); play(a); assert.equal(a.room.state, 'lost'); await wait(60); net.down = false; await until(() => a.room.state === 'on' && b.room.state === 'on', 'they find each other again'); agree(a, b, 'the moves made alone arrive'); a.room.leave(); b.room.leave();
  }
  { // the friend's phone sleeps: no answer, then everything arrives at once
    const { net, a, b } = await meet(), r = net.rooms.get(a.room.code), c = [...r.guests][0]; c.frozen = true; play(a); await until(() => a.room.state === 'away', 'no answer is noticed'); assert.equal(b.room.duel.n, 0);
    c.frozen = false; b.room.check(); await until(() => a.room.state === 'on', 'awake again'); play(a); await wait(30); agree(a, b, 'caught up'); a.room.leave(); b.room.leave();
  }
  { // the inviter sleeps before anyone comes, so the friend ends up holding the room
    const net = world(), a = person(net, undefined, { target: 12 }); await until(() => a.room.state === 'waiting', 'open'); const code = a.room.code, old = net.rooms.get(code); net.rooms.delete(code);
    const b = person(net, code); await until(() => b.room.state === 'waiting', 'the friend holds it'); old.port.onlost(); await until(() => a.room.state === 'on' && b.room.state === 'on', 'they meet'); agree(a, b, 'swapped'); assert.equal(a.room.duel.S.target, 12, 'still the inviter\'s length'); a.room.leave(); b.room.leave();
  }
  { // opening the link again on another page moves the seat there; then a rematch asked for by the guest
    const { net, a, b } = await meet(); play(a); await wait(10); const b2 = person(net, a.room.code, { tok: b.tok }); await until(() => b.over, 'the old page stops'); assert.equal(b.over, 'elsewhere'); await until(() => b2.room.state === 'on', 'the new one plays'); agree(a, b2, 'moved');
    b2.room.again(); await wait(20); assert.equal(a.room.duel.g, 1, 'no new game before the end'); const S = a.room.duel.S, T = b2.room.duel.S; S.winner = T.winner = 0; S.how = T.how = 'keep';
    b2.room.again(123); await until(() => b2.room.duel.g === 2, 'a rematch'); agree(a, b2, 'rematch'); assert.equal(b2.room.duel.seat, 0); assert.equal(b2.room.duel.S.seed, 123); play(b2); await wait(20); agree(a, b2, 'and it plays'); a.room.leave(); b2.room.leave();
  }
  console.log(`Fine: 40 games, ${moves} moves, ${wins} wins, and every way of losing each other.`); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
