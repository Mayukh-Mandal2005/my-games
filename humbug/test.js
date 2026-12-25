// Plays whole games without a browser: node test.js
const assert = require('assert');
for (const f of ['questions', 'engine', 'bots', '../shared/net']) require('./' + f + '.js');
const HB = globalThis.HB;
let clock = 0; const box = {};
const make = () => { clock = 0; for (const k in box) delete box[k]; return new HB.Game({ now: () => clock, send: (id, m) => (box[id] ??= []).push(JSON.parse(JSON.stringify(m))) }); };
const last = id => box[id].filter(m => m.t === 'v').at(-1).s;
const run = (g, ms, bots) => { for (let t = 0; t < ms; t += 100) { clock += 100; g.tick(); bots?.tick(); } };
const until = (g, ok, bots, max = 4e6) => { for (let t = 0; t < max && !ok(); t += 100) run(g, 100, bots); assert(ok(), 'timed out in ' + g.phase); };
let n = 0; const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
const people = (g, ...names) => names.map(name => g.add({ name }));
const ask = (g, part) => { g.q = { ...g.q, ...HB.questions.find(q => q.q.includes(part)) }; for (const id in g.q.ideas) g.q.ideas[id] = [g.q.fakes[+id.slice(1)]]; };

test('questions: well formed, no fake is accidentally true or repeated', () => {
  for (const q of HB.questions) {
    assert.equal(q.q.split('_').length, 2, q.q); assert.equal(q.fakes.length, 6, q.q); assert(q.note && q.src.startsWith('https://'), q.q);
    q.fakes.forEach((f, i) => { assert(!HB.near(f, q), `${f} / ${q.a}`); assert(HB.tidy(f) && f.length < 40); for (const o of q.fakes.slice(i + 1)) assert(!HB.same(f, o), `${f} / ${o}`); });
  }
  for (const q of HB.about) { assert.equal(q.q.split('_').length, 2); assert(q.q.includes('@') && q.fakes.length === 6); }
});
test('a true question: truth stays hidden, scoring, being sure, borrowing', () => {
  const g = make(), [a, b, c, d] = people(g, 'Ann', 'Bo', 'Cy', 'Di'); g.cfg.about = false;
  g.handle(b.id, { t: 'start' }); assert.equal(g.phase, 'lobby', 'only the host can start');
  g.handle(a.id, { t: 'start' }); ask(g, '1932'); for (const k in box) box[k] = [];
  for (const t of ['Emus', 'the emu', 'giant emus!', 'a huge bird']) { g.handle(a.id, { t: 'write', text: t }); assert(!g.q.texts[a.id], t); } assert.equal(box[a.id].filter(m => m.why === 'true').length, 4);
  g.handle(a.id, { t: 'write', text: ' Angry   Koalas. ' }); g.handle(b.id, { t: 'write', text: 'angry koala' }); assert.equal(last(c.id).ideas.length, 1);
  g.handle(c.id, { t: 'write', text: g.q.ideas[c.id][0] }); g.handle(d.id, { t: 'write', text: 'sheep' });
  assert.equal(g.phase, 'vote'); assert.equal(g.q.opts.length, 4); assert(!/"true"|986|"a":/.test(JSON.stringify(last(b.id))));
  const at = t => g.q.opts.findIndex(o => t === true ? o.true : o.text === t);
  g.handle(a.id, { t: 'vote', i: at('angry koalas') }); assert(!g.q.votes[a.id], 'no voting for yourself'); g.handle(b.id, { t: 'vote', i: at('angry koalas') }); assert(!g.q.votes[b.id]);
  g.handle(a.id, { t: 'vote', i: at(true), sure: true }); g.handle(b.id, { t: 'vote', i: at(g.q.ideas[c.id][0]) }); g.handle(c.id, { t: 'vote', i: at('sheep') }); g.handle(d.id, { t: 'vote', i: at('angry koalas'), sure: true });
  assert.equal(g.phase, 'reveal'); assert.deepEqual([a, b, c, d].map(p => p.score), [300, 100, 25, 0]);
  g.handle(a.id, { t: 'ready' }); assert(!g.q.ready[a.id], 'nobody can skip the reveal'); run(g, 20000);
  g.handle(a.id, { t: 'heart', i: at('sheep') }); g.handle(d.id, { t: 'heart', i: at('sheep') }); assert.equal(Object.keys(g.q.hearts).length, 1);
  for (const p of [a, b, c, d]) g.handle(p.id, { t: 'ready' }); assert.equal(g.phase, 'write'); assert.equal(g.n, 2); assert.equal(d.hearts, 1); assert(g.best.length === 3);
});
test('someone new: the first question is only about finding the truth', () => {
  const g = make(), a = g.add({ name: 'A', fresh: true }), b = g.add({ name: 'B' }); g.handle(a.id, { t: 'start' });
  assert.equal(g.phase, 'vote'); const s = last(a.id); assert(s.spot && s.num === 0 && s.total === 7 && s.opts.length === 4); assert(!/"true"|"a":/.test(JSON.stringify(s.opts)));
  g.handle(a.id, { t: 'vote', i: 0 }); g.handle(b.id, { t: 'vote', i: 1 }); assert.equal(g.phase, 'reveal'); until(g, () => g.phase === 'write'); run(g, 100); assert.equal(last(a.id).num, 1);
  g.lobby(); g.start(); assert.equal(g.phase, 'write', 'only once');
});
test('ready-made lies: each person gets their own, and the computer players keep enough', () => {
  for (const [humans, bots, each] of [[1, 3, 2], [2, 0, 2], [3, 1, 1], [8, 0, 0]]) {
    const g = make(); people(g, ...Array.from({ length: humans }, (_, i) => 'P' + i)); for (let i = 0; i < bots; i++) HB.addBot(g); g.start();
    const got = Object.values(g.q.ideas).flat(); assert.equal(got.length, humans * each, `${humans} and ${bots}`); assert.equal(new Set(got).size, got.length);
  }
});
test('a question about a player', () => {
  const g = make(), [a, b, c] = people(g, 'Ann', 'Bo', 'Cy'); g.start(); g.n = 2; g.next(); assert(g.q.about);
  const who = g.get(g.q.about), [x, y] = [a, b, c].filter(p => p !== who); assert(g.q.q.includes(who.name));
  g.handle(who.id, { t: 'write', text: 'Fried ants' }); assert(!JSON.stringify(last(x.id)).includes('ants'));
  g.handle(x.id, { t: 'write', text: 'fried ant' }); g.handle(y.id, { t: 'write', text: 'mud pie' });
  assert.equal(g.phase, 'vote'); assert.deepEqual(g.q.knew, [x.id]); assert.equal(g.q.opts.length, 4, 'topped up');
  g.handle(who.id, { t: 'vote', i: 0 }); assert(!g.q.votes[who.id]); g.handle(y.id, { t: 'vote', i: g.q.opts.findIndex(o => o.true) });
  assert.equal(g.phase, 'reveal'); assert.deepEqual([who, x, y].map(p => p.score), [100, 100, 100]);
  g.n = 2; g.next(); const n = g.n; run(g, 45200); assert.equal(g.phase, 'write'); assert.equal(g.n, n); assert(!g.q.about, 'no answer: a normal question instead');
});
test('leaving, coming back, and handing over a room', () => {
  const g = make(), [a, b, c] = people(g, 'A', 'B', 'C'); g.start(); b.score = 70; g.handle(b.id, { t: 'write', text: 'x1' }); g.handle(c.id, { t: 'write', text: 'y2' });
  const v = last(b.id); g.leave(a.id); assert.equal(g.phase, 'vote', 'nobody waits for someone who left');
  const h = make(); h.adopt(v, b.id, 't'); assert.equal(h.host, b.id); h.back(c.id); run(h, 6200);
  assert.equal(h.phase, 'write'); assert.equal(h.n, 1); assert.equal(h.get(b.id).score, 70); assert(h.add({ name: 'New' }).id !== c.id);
  h.leave(c.id); h.leave(h.players.at(-1).id); assert.equal(h.phase, 'lobby');
});
test('odd messages do nothing', () => {
  const g = make(), [a] = people(g, 'A', 'B'); for (const m of [null, {}, { t: 'vote' }, { t: 'write' }, { t: 'heart', i: 9 }, { t: 'edit' }, { t: 'ready' }, { t: 'cfg', c: { count: 'x' } }]) g.handle(a.id, m);
  g.start(); g.handle(a.id, { t: 'write', text: '   ...' }); g.handle(a.id, { t: 'write', text: { a: 1 } }); g.handle(a.id, { t: 'vote', i: 0 }); g.handle(a.id, { t: 'heart', i: 0 }); assert.equal(g.phase, 'write');
});
test('300 full games with people and computer players', () => {
  let votes = 0, right = 0;
  for (let i = 0; i < 300; i++) {
    const g = make(), bots = new HB.Bots(g); people(g, ...['Me', 'You', 'Them'].slice(0, 1 + i % 3)); for (let k = 0; k < 1 + i % 7; k++) HB.addBot(g);
    g.cfg.count = [5, 7, 10][i % 3]; const seen = new Set(); let key = 0; g.start();
    until(g, () => {
      if (g.phase + g.n !== key) { key = g.phase + g.n; if (g.phase === 'write') { assert(!seen.has(g.q.id)); seen.add(g.q.id); }
        if (g.phase === 'write' && i % 2) for (const p of g.players) if (!p.bot) g.handle(p.id, { t: 'write', text: 'thing ' + p.id });
        if (g.phase === 'vote') { assert(g.q.opts.length >= 3 && g.q.opts.filter(o => o.true).length === 1); }
        if (g.phase === 'reveal') for (const p of g.players) if (p.bot) { votes++; if (g.q.opts[g.q.votes[p.id].i].true) right++; } }
      return g.phase === 'over';
    }, bots);
    assert(g.players.every(p => p.score >= 0 && Number.isFinite(p.score)));
  }
  console.log(`     computer players found the truth ${Math.round(right / votes * 100)}% of the time`);
});
test('long messages survive being split up, in any order', () => {
  let got; const read = ROOMS.joiner(m => { got = m; }), m = { t: 'v', log: Array(4000).fill({ a: 'é“' }) };
  ROOMS.split(m, 2600).reverse().forEach(read); assert.deepEqual(got, m); read('not json'); read('null');
});
console.log(n + ' tests passed');
