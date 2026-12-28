// Plays whole games without a browser: node test.js
const assert = require('assert');
for (const f of ['words', 'sketches', 'art', 'doodles', 'eye', 'talk', 'clean', 'engine', 'bots', 'run', 'ink', '../shared/net']) require('./' + f + '.js');
const DJ = globalThis.DJ, file = require('fs').readFileSync(__dirname + '/eye.bin');
DJ.openEye(file.buffer.slice(file.byteOffset, file.byteOffset + file.length));
let clock = 0; const box = {};
const make = () => { clock = 0; for (const k in box) delete box[k]; return new DJ.Game({ now: () => clock, send: (id, m) => (box[id] ??= []).push(JSON.parse(JSON.stringify(m))) }); };
const last = id => box[id].filter(m => m.t === 'v').at(-1).s;
const run = (g, ms, bots) => { for (let t = 0; t < ms; t += 100) { clock += 100; g.tick(); bots?.tick(); } };
const until = (g, ok, bots, max = 900000) => { for (let t = 0; t < max && !ok(); t += 100) run(g, 100, bots); assert(ok(), 'timed out in ' + g.phase); };
let n = 0; const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };

test('words: no repeats, every computer drawing has a word', () => {
  const w = DJ.words.map(w => w.word); assert.equal(new Set(w).size, w.length); assert(w.length > 900);
  for (const lv of [1, 2, 3]) assert(DJ.words.filter(x => x.lv === lv).length > 200);
  for (const d of [...Object.keys(DJ.doodles), ...Object.keys(DJ.ART)]) { assert(w.includes(d) || DJ.desi.some(x => x.word === d), d); assert(DJ.art(d).every(s => s.p.every(Number.isFinite)), d); }
});
test('draw and guess: hidden word, scoring, close guesses, private chat', () => {
  const g = make(), [a, b, c] = ['Ann', 'Bo', 'Cy'].map(name => g.add({ name }));
  g.handle(b.id, { t: 'start' }); assert.equal(g.phase, 'lobby', 'only the host can start');
  g.handle(a.id, { t: 'start' }); assert.equal(g.phase, 'choose');
  assert(last(a.id).choices && !last(b.id).choices);
  g.choices[0] = { word: 'ice cream', cat: 'Food and drink', lv: 1 }; g.handle(a.id, { t: 'pick', i: 0 });
  assert.equal(last(b.id).mask, '___ _____'); assert(!JSON.stringify(last(b.id)).includes('Food'), 'no category'); assert(!JSON.stringify(box[b.id]).includes('ice cream')); assert.equal(last(a.id).word, 'ice cream');
  g.handle(b.id, { t: 'op', d: g.did, n: 0, o: { k: 'b', c: 1, w: 9, p: [1, 1] } }); assert.equal(g.log.length, 0, 'only the artist draws');
  g.handle(a.id, { t: 'op', d: g.did, n: 0, o: { k: 'b', c: 1, w: 9, p: [1, 1] } }); assert.equal(g.log.length, 1);
  assert(box[b.id].some(m => m.t === 'op') && !box[a.id].some(m => m.t === 'op'));
  g.handle(b.id, { t: 'say', text: 'ice creem' }); assert(box[b.id].some(m => m.k === 'close')); assert(!box[c.id].some(m => m.k === 'close'));
  g.handle(b.id, { t: 'say', text: ' Ice-Cream ' }); assert(b.got); assert.equal(last(b.id).word, 'ice cream'); assert(!last(c.id).word);
  g.handle(b.id, { t: 'say', text: 'it was ice cream lol' }); assert(!JSON.stringify(box[c.id]).includes('ice cream'));
  run(g, 45000); assert(last(c.id).mask.replace(/[_ ]/g, '').length >= 1, 'a letter is shown');
  g.handle(c.id, { t: 'say', text: 'ICE CREAM' }); assert.equal(g.phase, 'reveal'); assert(b.score > c.score && a.score > 0);
});
test('scoring: sooner is worth more, harder is worth more', () => {
  assert(DJ.worth(1, 1) > DJ.worth(.5, 1) && DJ.worth(.5, 1) > DJ.worth(0, 1) && DJ.worth(0, 1) > 0);
  assert.equal(DJ.worth(1, 3), 2 * DJ.worth(1, 1));
});
test('words get harder from round to round, and letters appear with time but never all of them', () => {
  const g = make(); ['A', 'B'].forEach(name => g.add({ name })); g.cfg.rounds = 3; const seen = {};
  g.start(); until(g, () => {
    if (g.phase === 'choose') (seen[g.round] ??= new Set()).add(g.choices.map(w => w.lv).join());
    if (g.phase === 'reveal' && !g.fake) { const left = g.mask.split('_').length - 1, all = g.word.word.replace(/[^\p{L}\p{N}]/gu, '').length; assert(all < 3 || (left < all && left >= all / 2), g.word.word + ' ' + g.mask); }
    return g.phase === 'over';
  });
  assert.deepEqual([1, 2, 3].map(r => [...seen[r]].join()), ['1,1,2', '1,2,3', '2,2,3']);
});
test('computer players watch the drawing: no repeats, and a good drawing beats a scribble', () => {
  const words = Object.keys(DJ.sketches).filter(DJ.canDraw).filter((_, i) => i % 6 === 0), got = { true: 0, false: 0 }; let turns = 0;
  for (const good of [true, false]) for (const word of words) {
    const g = make(), me = g.add({ name: 'Me' }), bots = new DJ.Bots(g), said = [], guess = g.guess;
    g.guess = function (p, text) { if (p.bot && !p.got && DJ.words.some(w => w.word === text)) said.push(text); guess.call(this, p, text); };
    for (let k = 0; k < 3; k++) DJ.addBot(g); g.start(); g.turn = me.id; g.choices = [DJ.words.find(w => w.word === word)]; g.pick(0); bots.tick();
    const art = good ? DJ.art(word) : [{ k: 'l', c: 0, w: 14, p: [400, 400, 900, 500, 420, 640, 880, 720] }];
    for (const s of art) { if (g.phase !== 'draw') break; bots.draw(me.id, [s], 1500); run(g, 1700, bots); }
    until(g, () => g.phase === 'reveal', bots);
    const wrong = said.filter(w => w !== word); assert.equal(new Set(wrong).size, wrong.length, 'a wrong word was said twice');
    if (good) turns++; got[good] += g.players.filter(p => p.bot && p.got).length / 3;
  }
  console.log(`     computer players solved ${Math.round(got.true / turns * 100)}% of good drawings, ${Math.round(got.false / turns * 100)}% of scribbles`);
  assert(got.true > got.false * 1.5 && got.true < turns * .97);
});
test('alone with computer players: one of them draws first, and the clock jumps once you have guessed', () => {
  const g = make(), me = g.add({ name: 'Me' }), bots = new DJ.Bots(g); for (let k = 0; k < 3; k++) DJ.addBot(g);
  g.start(); assert(g.get(g.turn).bot); assert.equal(g.queue[0], me.id, 'then it is your turn');
  until(g, () => g.phase === 'draw', bots); run(g, 3000, bots); const did = g.did;
  g.handle(me.id, { t: 'say', text: g.word.word }); assert(g.phase === 'reveal' || g.end - clock <= 6000);
  run(g, 4000, bots); const steps = g.log.length; run(g, 1500, bots); assert(g.did !== did || g.log.length === steps, 'the drawing is finished in time');
  until(g, () => g.phase === 'draw' && g.turn === me.id, bots); assert(!g.rush);
  const h = make(), a = h.add({ name: 'A' }), b = h.add({ name: 'B' }); h.add({ name: 'C' }); h.start(); h.pick(0);
  assert.equal(h.turn, a.id); h.handle(b.id, { t: 'say', text: h.word.word }); assert(h.end - clock > 50000, 'people are never hurried');
});
// A computer artist draws `word` while two people guess wrong every `every` ms. `each` runs on every tick.
const watchArtist = (word, every, each = () => {}) => {
  const g = make(), [a, b] = ['A', 'B'].map(name => g.add({ name })); DJ.addBot(g); const bots = new DJ.Bots(g), bot = g.players[2];
  g.cfg.rounds = 1; g.start(); g.turn = bot.id; g.choices = [DJ.words.find(w => w.word === word)]; g.pick(0); const start = clock, did = g.did; let steps = 0, last = clock, idle = 0;
  while (g.phase === 'draw' && g.did === did) {
    run(g, 100, bots); if (every && (clock - start) % every === 0) g.handle(a.id, { t: 'say', text: 'monster' }); each(g, a, clock - start);
    if (g.log.length !== steps) { idle = Math.max(idle, clock - last); steps = g.log.length; last = clock; }
  }
  return { log: g.log, idle: Math.max(idle, clock - last), said: box[a.id].filter(m => m.t === 'chat' && m.by === bot.id).map(m => m.text), kept: g.gallery.at(-1).log };
};
test('a computer artist never just sits there: when nobody gets it, it draws the word another way', () => {
  const words = [...Object.keys(DJ.ART).filter(w => DJ.words.some(x => x.word === w)).filter((_, i) => i % 25 === 0), 'beard', 'rocket', 'dice', 'kite', 'ghost', 'balloon'];
  for (const word of words) {
    const r = watchArtist(word, 6000); assert(r.log.some(o => o.k === 'x'), word + ' was never drawn again'); assert(r.idle < 12000, word + ' stopped for ' + r.idle);
    assert(!r.said.some(t => ` ${t.replace(/[^\p{L}]+/gu, ' ')} `.includes(` ${word} `)), 'the artist gave the word away'); assert(r.said.length > 1); assert(r.kept.every(o => o.k !== 'x'));
  }
});
test('pranks work on a computer artist, which then starts over', () => {
  const pull = k => { let hit = 0; const r = watchArtist('beard', 0, (g, a, t) => { if (t === 3000) { a.ink = 9; g.handle(a.id, { t: 'prank', k }); hit = g.log.length; } }); return { ...r, after: r.log.slice(hit, r.log.findIndex(o => o.k === 'x')) }; };
  assert(pull('marker').after.some(o => o.w === 120)); assert(pull('flip').log.some(o => o.k === 'x'));
  assert(new Set(pull('colour').log.map(o => o.c)).size > 1);
});
test('pranks: cost ink, one at a time, never on your own drawing', () => {
  const g = make(), [a, b, c] = ['A', 'B', 'C'].map(name => g.add({ name }));
  g.start(); g.pick(0);
  g.handle(a.id, { t: 'prank', k: 'flip' }); assert(!g.prank);
  g.handle(b.id, { t: 'prank', k: 'constructor' }); assert(!g.prank);
  g.handle(b.id, { t: 'prank', k: 'flip' }); assert.equal(g.prank.k, 'flip'); assert.equal(b.ink, 1);
  g.handle(c.id, { t: 'prank', k: 'marker' }); assert.equal(c.ink, 3);
  run(g, 9200); assert(!g.prank); g.handle(c.id, { t: 'prank', k: 'marker' }); assert(!g.prank, 'cooling down');
  run(g, 4200); g.handle(c.id, { t: 'prank', k: 'marker' }); assert(g.prank);
});
test('faker round: the faker never receives the word; voting and stealing work', () => {
  const g = make(), ps = ['A', 'B', 'C', 'D'].map(name => g.add({ name }));
  g.queue = ['faker']; g.round = 9; g.next(); g.flush(); assert.equal(g.phase, 'brief');
  const fk = g.fake.id, word = g.word.word, rest = ps.filter(p => p.id !== fk);
  for (const p of rest) assert.equal(last(p.id).word, word);
  until(g, () => g.phase === 'vote'); assert(!box[fk].some(m => m.t === 'v' && m.s.word)); assert.equal(last(fk).fk.faker, true);
  assert(!rest.some(p => JSON.stringify(last(p.id)).includes('"faker":"')));
  for (const p of rest) g.handle(p.id, { t: 'vote', who: fk }); g.handle(fk, { t: 'vote', who: rest[0].id });
  assert.equal(g.phase, 'steal'); assert(last(fk).choices.includes(word));
  g.handle(fk, { t: 'steal', word: 'nope' }); assert.equal(g.phase, 'reveal'); assert.equal(g.get(fk).score, 0); assert.equal(rest[0].score, 130);
});
test('draw-off: nobody sees who drew what before the votes are in, and the catch is real', () => {
  for (const tw of Object.keys(DJ.TWISTS)) {
    const g = make(), ps = ['A', 'B', 'C'].map(name => g.add({ name })), line = x => [{ k: 'b', c: 3, w: 14, p: [x, 100] }, { k: 'a', p: [x + 200, 300] }, { k: 'b', c: 0, w: 14, p: [900, 900, 1000, 1000] }];
    g.queue = ['duel']; g.round = 9; g.next(); g.duel.tw = tw; until(g, () => g.phase === 'duel'); assert.equal(last(ps[1].id).word, g.word.word);
    ps.forEach((p, i) => g.handle(p.id, { t: 'sheet', d: g.did, log: line(100 + i * 100) })); assert.equal(g.phase, 'judge', 'no waiting once everyone is done');
    const v = last(ps[0].id), names = ps.slice(1).map(p => g.duel.order.indexOf(p.id)); assert(!v.du.who && !v.du.votes && v.du.mine === g.duel.order.indexOf(ps[0].id));
    g.handle(ps[0].id, { t: 'wall', d: g.did }); const list = box[ps[0].id].at(-1).list; assert.equal(list.length, 3); const mine = list[v.du.mine];
    assert.equal(mine.length, tw === 'line' ? 1 : 2); assert.deepEqual(mine[0].p, tw === 'flip' ? [1500, 1100, 1300, 900] : [100, 100, 300, 300]); if (tw === 'fat') assert(mine.every(o => o.w === 90));
    g.handle(ps[0].id, { t: 'fav', i: v.du.mine }); assert.equal(Object.keys(g.duel.votes).length, 0, 'not your own');
    g.handle(ps[0].id, { t: 'fav', i: names[0] }); g.handle(ps[2].id, { t: 'fav', i: names[0] }); g.handle(ps[1].id, { t: 'fav', i: names[1] });
    assert.equal(g.phase, 'reveal'); assert.deepEqual(ps.map(p => p.score), [20, 200, 80]); assert.equal(g.gallery[0].by, 'B'); assert.equal(last(ps[2].id).du.who.length, 3);
  }
});
test('draw-off: people who leave or draw nothing hold nobody up', () => {
  const g = make(), ps = ['A', 'B', 'C', 'D'].map(name => g.add({ name })), log = [{ k: 'b', c: 0, w: 9, p: [1, 1, 500, 500] }]; g.queue = ['duel', ps[0].id]; g.round = 1; g.next(); until(g, () => g.phase === 'duel');
  g.handle(ps[0].id, { t: 'sheet', log }); g.handle(ps[1].id, { t: 'sheet', log: 'nonsense' }); g.leave(ps[2].id); until(g, () => g.phase !== 'duel' && g.phase !== 'gather'); assert.equal(g.phase, 'choose', 'one drawing is not a contest');
});
test('beat the clock: good drawings are recognised, scribbles are not, and it ends', () => {
  const play = draw => {
    clock = 0; const out = [], r = new DJ.Run({ now: () => clock, send: (id, m) => out.push(JSON.parse(JSON.stringify(m))), name: 'Me', av: [0], eyeAv: [0] }); let did = -1, plan = [], tries = 0;
    for (let t = 0; t < 1200000 && r.phase !== 'over'; t += 100) {
      clock += 100; r.tick();
      if (r.phase === 'draw' && !r.solved && did !== r.did) { did = r.did; tries++; plan = draw(r.word.word).flatMap(s => { const p = DJ.hand(s), o = [{ k: 'b', c: 0, w: 14, p: p.slice(0, 2) }]; for (let i = 2; i < p.length; i += 12) o.push({ k: 'a', p: p.slice(i, i + 12) }); return o; }); }
      if (plan.length) r.handle('p1', { t: 'op', d: did, o: plan.shift() });
      if (r.phase === 'draw' && clock - r.since > 18000) r.handle('p1', { t: 'skip' });
    }
    assert.equal(r.phase, 'over'); const v = out.filter(m => m.t === 'v').at(-1).s; assert.equal(v.gal.length, v.run.score); if (r.gallery[0]) { r.handle('p1', { t: 'gal', d: r.gallery[0].did }); assert(out.at(-1).log.length); }
    r.handle('p1', { t: 'start' }); assert.equal(r.score, 0); assert.equal(r.best, v.run.score); return v.run.score;
  };
  // Real people's doodles: each point is two characters, x and then y.
  const doodle = w => { const all = DJ.sketches[w] || [DJ.sketches.cat[0]]; return all[Math.floor(Math.random() * all.length)].split(' ').map(s => ({ k: 'l', c: 0, w: 14, p: [...s].map(c => 200 + (c.charCodeAt(0) - 33) * 10) })); };
  const good = play(doodle), bad = play(() => [{ k: 'l', c: 0, w: 14, p: [400, 400, 900, 500, 420, 640, 880, 720] }]);
  console.log(`     ${good} words with good drawings, ${bad} with a scribble`); assert(good >= 12 && bad <= 4);
});
test('lost messages are noticed and repaired', () => {
  const g = make(), a = g.add({ name: 'A' }), b = g.add({ name: 'B' }); g.start(); g.pick(0);
  for (let i = 0; i < 5; i++) g.handle(a.id, { t: 'op', d: g.did, n: i, o: { k: 'b', c: 0, w: 9, p: [i, i] } });
  box[b.id] = []; g.handle(b.id, { t: 'ping', v: 0, d: g.did, n: 3 });
  const fix = box[b.id].find(m => m.t === 'ops'); assert.equal(fix.n, 3); assert.equal(fix.log.length, 2); assert(box[b.id].some(m => m.t === 'v'));
  box[a.id] = []; g.handle(a.id, { t: 'op', d: g.did, n: 7, o: { k: 'u' } }); assert.equal(box[a.id][0].n, 5); assert.equal(g.log.length, 5);
});
test('the host can change the settings, but not the words', () => {
  const g = make(), a = g.add({ name: 'A' }), b = g.add({ name: 'B' }), c = { rounds: 3, secs: 50, pick: 4, hints: 1, hide: false, desi: true, pranks: true, faker: false, duel: true }, custom = 'one, two, three, four, five, six, seven';
  g.handle(a.id, { t: 'cfg', c: { ...c, custom } }); g.flush(); assert.deepEqual(last(a.id).cfg, c); assert.deepEqual(last(b.id).cfg, c);
  g.handle(a.id, { t: 'start' }); assert(g.choices.length === 4 && g.choices.every(w => DJ.words.includes(w) || DJ.desi.includes(w)));
  const v = last(b.id), h = make(); h.adopt({ ...v, cfg: { ...c, custom } }, b.id, 't'); assert.deepEqual(h.cfg, c, 'an old saved room brings no words either');
});
test('a hidden word shows no length and no letters, and the letters setting is kept', () => {
  const play = c => { const g = make(), [a, b] = ['A', 'B'].map(name => g.add({ name })); g.handle(a.id, { t: 'cfg', c: { ...g.cfg, ...c } }); g.start(); g.choices = [{ word: 'strawberry', cat: 'Food and drink', lv: 1 }]; g.pick(0); g.flush(); run(g, 58000); return { a: last(a.id), b: last(b.id) }; };
  const h = play({ hide: true }); assert(h.b.hid && !h.b.mask && !h.b.word); assert.equal(h.a.word, 'strawberry');
  const shown = n => play({ hints: n }).b.mask.replace(/_/g, '').length; assert.deepEqual([0, 1, 2, 3].map(shown), [0, 2, 4, 6]);
});
test('desi words come up only when the room asks for them', () => {
  const seen = desi => { const g = make(); g.add({ name: 'A' }); g.add({ name: 'B' }); g.cfg.desi = desi; g.round = 1; let n = 0; for (let i = 0; i < 60; i++) n += g.offer(false).filter(w => w.desi).length; return n; };
  assert.equal(seen(false), 0); const n = seen(true); assert(n > 50 && n < 130, 'about half: ' + n); assert(DJ.desi.length > 100);
});
test('voting somebody out takes half of the others and at least two; the host can not be voted out', () => {
  const g = make(), [a, b, c, d] = ['A', 'B', 'C', 'D'].map(name => g.add({ name })); g.start();
  g.handle(b.id, { t: 'kick', who: a.id }); g.handle(c.id, { t: 'kick', who: a.id }); assert(g.get(a.id));
  g.handle(b.id, { t: 'kick', who: d.id }); g.handle(b.id, { t: 'kick', who: d.id }); assert(g.get(d.id), 'one person has one vote');
  g.handle(c.id, { t: 'kick', who: d.id }); assert(!g.get(d.id));
});
test('liking a drawing while it is being made counts for the awards, but not your own', () => {
  const g = make(), [a, b] = ['A', 'B'].map(name => g.add({ name })); g.start(); g.pick(0); g.handle(a.id, { t: 'op', d: g.did, n: 0, o: { k: 'b', c: 40, w: 9, p: [1, 1] } }); assert.equal(g.log[0].c, 40);
  g.handle(a.id, { t: 'react', k: 'love' }); g.handle(b.id, { t: 'react', k: 'love' }); assert.deepEqual(g.cheers, { [b.id]: 'love' });
  assert(box[a.id].some(m => m.t === 'cheer')); g.handle(b.id, { t: 'say', text: g.word.word }); assert.deepEqual(g.gallery[0].react, { [b.id]: 'love' });
});
test('leaving, coming back, and handing over a room', () => {
  const g = make(), ps = ['A', 'B', 'C'].map(name => g.add({ name })); g.start(); g.pick(0); ps[1].score = 70;
  g.flush(); const v = last(ps[1].id); g.leave(ps[0].id); run(g, 7000); assert.equal(g.phase, 'reveal', 'an artist who left is skipped');
  const h = make(); h.adopt(v, ps[1].id, 't'); assert.equal(h.host, ps[1].id); h.back(ps[2].id); run(h, 6200);
  assert.equal(h.phase, 'choose'); assert.equal(h.get(ps[1].id).score, 70); assert(h.add({ name: 'New' }).id !== ps[2].id);
  h.leave(ps[2].id); h.leave(h.players.at(-1).id); assert.equal(h.phase, 'lobby');
  const k = make(), qs = ['A', 'B', 'C'].map(name => k.add({ name })); k.start(); k.pick(0); k.handle(qs[1].id, { t: 'say', text: k.word.word }); k.flush(); const w = last(qs[1].id), won = w.players.find(p => p.id === qs[1].id).delta;
  const j = make(); j.adopt(w, qs[1].id, 't'); assert(won > 0); assert.equal(j.get(qs[1].id).score, won, 'a right guess still counts when the host vanishes');
});
test('bad drawing steps are refused', () => {
  for (const o of [null, 5, {}, { k: 'z' }, { k: 'b', p: 'x' }, { k: 'a', p: [1] }, { k: 'a', p: Array(1000).fill(0) }]) assert.equal(DJ.cleanOp(o), null);
  assert.deepEqual(DJ.cleanOp({ k: 'b', c: 'x', w: 1e9, p: [NaN, 1e9] }), { k: 'b', c: 0, w: 140, p: [-100, 1300] });
});
test('long messages survive being split up, in any order', () => {
  let got; const read = ROOMS.joiner(m => { got = m; }), m = { t: 'ops', log: Array(4000).fill({ a: 'é“' }) };
  ROOMS.split(m, 2600).reverse().forEach(read); assert.deepEqual(got, m); read('not json'); read('null');
});
test('200 full games with computer players', () => {
  const ends = {};
  for (let i = 0; i < 200; i++) {
    const g = make(), me = g.add({ name: 'Me' }), bots = new DJ.Bots(g);
    for (let k = 0; k < 1 + i % 6; k++) DJ.addBot(g);
    g.start(); until(g, () => { if (g.phase === 'reveal') ends[g.why] = (ends[g.why] || 0) + 1; return g.phase === 'over'; }, bots, 4e6);
    assert(g.gallery.length > 0); assert(g.players.every(p => Number.isFinite(p.score)));
  }
  console.log('     turns ended by', Object.keys(ends).join(', '));
});
test('computer players understand chat: greetings, questions, guesses in a sentence, and requests to redraw', () => {
  const g = make(), me = g.add({ name: 'Priya' }); DJ.addBot(g); const bots = new DJ.Bots(g), bot = g.players[1];
  const said = () => box[me.id].filter(m => m.t === 'chat' && m.by === bot.id).map(m => m.text);
  const type = text => { const n = said().length; g.handle(me.id, { t: 'say', text }); run(g, 3900, bots); return said().slice(n); };
  run(g, 200, bots); assert(type('hello').length, 'greets back'); assert(/computer/.test(type('are you a bot?').join()), 'never claims to be a person');
  g.cfg.duel = false; g.start(); g.turn = bot.id; g.choices = [DJ.words.find(w => w.word === 'cat')]; g.pick(0); bots.tick(); run(g, 3000, bots);
  assert(type('what is this').length, 'answers'); const did = bots.art.tries; type('draw it again'); run(g, 3000, bots); assert.equal(bots.art.tries, did + 1, 'draws it again when asked');
  assert(/warm|close|track/.test(type('dog').join()), 'knows a dog is near a cat');
  assert(!me.got); g.handle(me.id, { t: 'say', text: 'i love my cat so much' }); assert(!me.got); assert(box[me.id].some(m => m.k === 'close' && /just the word/.test(m.text)));
  g.handle(me.id, { t: 'say', text: 'is it a cat?' }); assert(me.got, 'a guess inside a question counts');
});
test('computer players do not draw a word the same way twice', () => {
  const g = make(), bots = new DJ.Bots(g), way = DJ.ways('cat')[0];
  assert.notDeepEqual(bots.vary(way, 'cat'), bots.vary(way, 'cat'));
  for (const s of bots.vary(way, 'cat')) s.p.forEach((v, i) => assert(v >= 0 && v <= (i % 2 ? DJ.H : DJ.W)));
});
test('alone against the computer: a draw-off in one round, a faker round in the next', () => {
  const g = make(), me = g.add({ name: 'Me' }), bots = new DJ.Bots(g), seen = {}; for (let k = 0; k < 3; k++) DJ.addBot(g);
  g.cfg.duel = g.cfg.faker = true; g.start();
  for (let t = 0; t < 1200000 && g.phase !== 'over'; t += 100) { run(g, 100, bots); (seen[g.round] ??= new Set()).add(g.phase); if (g.fake?.art?.length) assert(g.fake.art.every(s => s.k === 'l')); }
  assert.equal(g.phase, 'over'); assert(seen[1].has('judge') && !seen[1].has('vote')); assert(seen[2].has('vote') && !seen[2].has('judge')); assert(me.on);
});
test('paint stays inside the lines, and is left out where it would run over the whole canvas', () => {
  const box = { k: 'b', c: 0, w: 16, p: [400, 400, 900, 400, 900, 800, 400, 800, 400, 400] };
  assert(DJ.holds([box], 600, 600)); assert(!DJ.holds([box], 100, 100)); assert(!DJ.holds([{ ...box, p: box.p.slice(0, 8) }], 600, 600));
  for (const word of ['barn', 'cat', 'pizza', 'pirate', 'rocket']) for (let i = 0; i < 5; i++) { const g = make(), bots = new DJ.Bots(g); g.word = { word }; const list = DJ.compile(bots.quick('', i)); assert(list.filter((o, n) => o.k === 'f' && !DJ.holds(list.slice(0, n), ...o.p)).length === 0, word); }
});
test('a round is one turn each, and everyone is told which turn it is', () => {
  const g = make(), ps = ['A', 'B', 'C', 'D', 'E'].map(name => g.add({ name })); g.start(); g.flush();
  for (let turn = 1; turn <= 5; turn++) { const s = last(ps[0].id); assert.deepEqual([s.round, s.turnNo, s.turns], [1, turn, 5]); g.pick(0); g.endDraw('time'); g.next(); g.flush(); }
  assert.deepEqual([last(ps[0].id).round, last(ps[0].id).turnNo], [2, 1]);
});
test('public rooms start by themselves, nobody is in charge, and computer players make up the numbers', () => {
  const g = make(), bots = new DJ.Bots(g); g.public = true; g.max = 8; const a = g.add({ name: 'A' });
  run(g, 2500, bots); assert.equal(g.players.length, 1); run(g, 1500, bots); assert.equal(g.phase, 'lobby'); assert.equal(g.players.filter(p => p.bot).length, 2, 'the computers join before the game starts'); g.flush();
  assert(box[a.id].some(m => m.k === 'sys' && /computers are joining/.test(m.text)));
  run(g, 6000, bots); assert.equal(g.phase, 'choose');
  const b = g.add({ name: 'B' }); assert.equal(g.turns, 4, 'somebody who arrives gets a turn in this round'); assert(g.queue.includes(b.id));
  const cfg = JSON.stringify(g.cfg); g.handle(a.id, { t: 'cfg', c: { ...g.cfg, secs: 180 } }); assert.equal(JSON.stringify(g.cfg), cfg, 'the first one in cannot change the settings');
  g.handle(a.id, { t: 'kick', who: b.id }); assert(g.get(b.id).on, 'or throw anybody out alone');
  const c = g.add({ name: 'C' }); let gone = null; g.onkick = q => { gone = q.id; };
  g.handle(b.id, { t: 'kick', who: a.id }); assert.equal(gone, null); g.handle(c.id, { t: 'kick', who: a.id }); assert.equal(gone, a.id, 'two others can remove even the first one in');
});
test('public rooms: an artist who never draws does not hold everyone up, and chat cannot be flooded', () => {
  const g = make(), [a, b, c] = ['A', 'B', 'C'].map(name => g.add({ name })); g.public = true; run(g, 9500); g.pick(0); run(g, 26000); assert.equal(g.phase, 'reveal'); assert.equal(g.why, 'idle');
  const before = box[b.id].filter(m => m.t === 'chat' && m.k === 'say').length; for (let i = 0; i < 20; i++) g.handle(a.id, { t: 'say', text: 'spam ' + i });
  assert.equal(box[b.id].filter(m => m.t === 'chat' && m.k === 'say').length - before, 6);
});
test('public rooms take swearing, links and numbers out of chat and names', () => {
  for (const bad of ['fuck you', 'f u c k', 'sh1t', 'chutiya hai', 'bhosdike', 'see www.evil.com', 'call 98765 43210', 'add me @someone', 'mail me a@b.com', 'fuuuuck']) assert(DJ.clean(bad).includes('***'), bad);
  for (const fine of ['a class act', 'grape', 'cockroach', 'peacock', 'assassin', 'it is 100 points', 'bahut badhiya', 'a b c']) assert.equal(DJ.clean(fine), fine);
  for (const w of [...DJ.words, ...DJ.desi]) assert.equal(DJ.clean(w.word), w.word, 'a word of the game is filtered: ' + w.word);
  const g = make(); g.public = true; assert.equal(g.add({ name: 'fucker' }).name, 'Mystery Mango');
});
console.log(n + ' tests passed');
