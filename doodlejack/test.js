// Plays whole games without a browser: node test.js
const assert = require('assert');
for (const f of ['words', 'doodles', 'engine', 'bots', 'ink', '../shared/net']) require('./' + f + '.js');
const DJ = globalThis.DJ;
let clock = 0; const box = {};
const make = () => { clock = 0; for (const k in box) delete box[k]; return new DJ.Game({ now: () => clock, send: (id, m) => (box[id] ??= []).push(JSON.parse(JSON.stringify(m))) }); };
const last = id => box[id].filter(m => m.t === 'v').at(-1).s;
const run = (g, ms, bots) => { for (let t = 0; t < ms; t += 100) { clock += 100; g.tick(); bots?.tick(); } };
const until = (g, ok, bots, max = 900000) => { for (let t = 0; t < max && !ok(); t += 100) run(g, 100, bots); assert(ok(), 'timed out in ' + g.phase); };
let n = 0; const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };

test('words: no repeats, every computer drawing has a word', () => {
  const w = DJ.words.map(w => w.word); assert.equal(new Set(w).size, w.length); assert(w.length > 300);
  for (const d of Object.keys(DJ.doodles).filter(d => d !== 'balloon')) assert(w.includes(d), d);
});
test('draw and guess: hidden word, scoring, close guesses, private chat', () => {
  const g = make(), [a, b, c] = ['Ann', 'Bo', 'Cy'].map(name => g.add({ name }));
  g.handle(b.id, { t: 'start' }); assert.equal(g.phase, 'lobby', 'only the host can start');
  g.handle(a.id, { t: 'start' }); assert.equal(g.phase, 'choose');
  assert(last(a.id).choices && !last(b.id).choices);
  g.choices[0] = { word: 'ice cream', cat: 'Food and drink' }; g.handle(a.id, { t: 'pick', i: 0 });
  assert.equal(last(b.id).mask, '___ _____'); assert(!JSON.stringify(box[b.id]).includes('ice cream')); assert.equal(last(a.id).word, 'ice cream');
  g.handle(b.id, { t: 'op', d: g.did, n: 0, o: { k: 'b', c: 1, w: 9, p: [1, 1] } }); assert.equal(g.log.length, 0, 'only the artist draws');
  g.handle(a.id, { t: 'op', d: g.did, n: 0, o: { k: 'b', c: 1, w: 9, p: [1, 1] } }); assert.equal(g.log.length, 1);
  assert(box[b.id].some(m => m.t === 'op') && !box[a.id].some(m => m.t === 'op'));
  g.handle(b.id, { t: 'say', text: 'ice creem' }); assert(box[b.id].some(m => m.k === 'close')); assert(!box[c.id].some(m => m.k === 'close'));
  g.handle(b.id, { t: 'say', text: ' Ice-Cream ' }); assert(b.got); assert.equal(last(b.id).word, 'ice cream'); assert(!last(c.id).word);
  g.handle(b.id, { t: 'say', text: 'it was ice cream lol' }); assert(!JSON.stringify(box[c.id]).includes('ice cream'));
  run(g, 45000); assert(last(c.id).mask.replace(/[_ ]/g, '').length >= 1, 'a letter is shown');
  g.handle(c.id, { t: 'say', text: 'ICE CREAM' }); assert.equal(g.phase, 'reveal'); assert(b.score > c.score && a.score > 0);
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
test('lost messages are noticed and repaired', () => {
  const g = make(), a = g.add({ name: 'A' }), b = g.add({ name: 'B' }); g.start(); g.pick(0);
  for (let i = 0; i < 5; i++) g.handle(a.id, { t: 'op', d: g.did, n: i, o: { k: 'b', c: 0, w: 9, p: [i, i] } });
  box[b.id] = []; g.handle(b.id, { t: 'ping', v: 0, d: g.did, n: 3 });
  const fix = box[b.id].find(m => m.t === 'ops'); assert.equal(fix.n, 3); assert.equal(fix.log.length, 2); assert(box[b.id].some(m => m.t === 'v'));
  box[a.id] = []; g.handle(a.id, { t: 'op', d: g.did, n: 7, o: { k: 'u' } }); assert.equal(box[a.id][0].n, 5); assert.equal(g.log.length, 5);
});
test('leaving, coming back, and handing over a room', () => {
  const g = make(), ps = ['A', 'B', 'C'].map(name => g.add({ name })); g.start(); g.pick(0); ps[1].score = 70;
  g.flush(); const v = last(ps[1].id); g.leave(ps[0].id); run(g, 7000); assert.equal(g.phase, 'reveal', 'an artist who left is skipped');
  const h = make(); h.adopt(v, ps[1].id, 't'); assert.equal(h.host, ps[1].id); h.back(ps[2].id); run(h, 6200);
  assert.equal(h.phase, 'choose'); assert.equal(h.get(ps[1].id).score, 70); assert(h.add({ name: 'New' }).id !== ps[2].id);
  h.leave(ps[2].id); h.leave(h.players.at(-1).id); assert.equal(h.phase, 'lobby');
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
console.log(n + ' tests passed');
