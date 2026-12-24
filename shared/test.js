// Checks the streak over many days with a pretend clock and pretend storage: node test.js
const assert = require('node:assert/strict');

let shelf = {};
let blocked = false;
const storage = {
  getItem: (k) => { if (blocked) throw new Error('blocked'); return shelf[k] ?? null; },
  setItem: (k, v) => { if (blocked) throw new Error('blocked'); shelf[k] = v; },
};
Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
let now = 0;
Date.now = () => now;
// India is 5.5 hours ahead of UTC, so a day starts there at 18:30 UTC the evening before.
const at = (day, hour = 12) => { now = Date.UTC(2026, 11, 23 + day, hour) - 5.5 * 3600000; };

require('./daily.js');
const D = globalThis.DAILY;
require('../pile-up/level.js');

// The same day number as Pile Up's tower, at every hour, and a new one exactly at midnight in India.
for (let day = 1; day < 400; day += 7) for (let hour = 0; hour < 24; hour++) { at(day, hour); assert.equal(D.today(), day); assert.equal(D.today(), PU.level.dayOf(now)); }
at(5, 0); now--; assert.equal(D.today(), 4); assert.equal(D.timeLeft(), '1m'); at(5, 20); assert.equal(D.timeLeft(), '4h 0m');

// Nothing yet, then a first day.
at(10); assert.equal(D.state().streak, 0); assert.equal(D.streakLine(), '');
assert.equal(D.mark({ me: D.GOAL - 1 }), false, 'under the goal is not a day'); assert.equal(D.state().streak, 0); assert.equal(D.state().result.me, 2);
assert.equal(D.mark({ me: D.GOAL }), true); assert.equal(D.mark({ me: 5 }), false, 'only news once'); assert.equal(D.mark({ me: 1 }), false);
assert.equal(D.state().result.me, 5, 'a worse try changes nothing'); assert.equal(D.state().streak, 1);

// Either task keeps it going, both on one day count once.
at(11); assert.equal(D.state().streak, 1, 'still alive the day after'); assert.equal(D.mark({ pile: 4 }), true); assert.equal(D.mark({ me: 3 }), false); assert.equal(D.state().streak, 2);
at(12); D.mark({ pile: 0 }); assert.equal(D.state().streak, 3); assert.equal(D.state().done.pile, true, 'no deaths also counts');
assert.deepEqual(D.state().week.map((d) => [d.me, d.pile].map(Number).join('')), ['00', '00', '00', '00', '10', '11', '01']);

// A missed day ends it, the best stays.
at(14); assert.equal(D.state().streak, 0); D.mark({ me: 3 }); assert.equal(D.state().streak, 1); assert.equal(D.state().best, 3);

// A game started before midnight and finished after it counts for the day it started, once.
at(16, 0); assert.equal(D.mark({ me: 4 }, 15), true); assert.equal(D.state().streak, 2); assert.equal(D.state().done.me, false); assert.equal(D.mark({ me: 3 }), true); assert.equal(D.state().streak, 3);
assert.equal(D.mark({ me: 9 }, 15), false, 'an older day cannot move the streak'); assert.equal(D.state().streak, 3);

// Only a week is kept, however long someone plays.
for (let day = 17; day < 120; day++) { at(day); D.mark({ me: 3, pile: 2 }); } assert.equal(D.state().streak, 106); assert(Object.keys(JSON.parse(shelf.daily).days).length <= 8); assert(shelf.daily.length < 400);

// What gets copied.
shelf = {}; at(1); D.mark({ me: 1 }); assert.equal(D.text('https://x.y/'), 'Daily challenge, 24 December\n🟩⬜⬜ Me Again: 1 round against myself\nhttps://x.y/#today');
D.mark({ me: 5 }); D.mark({ pile: 7 }); at(2); D.mark({ me: 4 }); D.mark({ pile: 1 }); D.mark({ top: 1, pile: 6 });
assert.equal(D.text('https://x.y/'), 'Daily challenge, 25 December\n🟩🟩🟩🟩 Me Again: 4 rounds against myself\n🏔️ Pile Up: first to the top, 6 deaths\n🔥 2 days in a row\nhttps://x.y/#today');

// Damaged storage, a clock that was wrong, and a browser that stores nothing.
for (const junk of ['', 'x', 'null', '[]', '5', '{"first":"a","last":-1,"days":7}', '{"first":900,"last":901,"best":2,"days":{}}', '{"first":5,"last":2}']) { shelf = { daily: junk }; at(20); D.state(); assert.equal(D.mark({ me: 3 }), true, junk); assert.equal(D.state().streak, 1, junk); }
assert.equal(D.state().kept, true); shelf = {}; assert.equal(D.state().streak, 0, 'clearing the browser clears it');
blocked = true; assert.equal(D.state().streak, 0); D.mark({ pile: 2 }); assert.equal(D.state().streak, 1, 'remembered until the page closes'); assert.equal(D.state().kept, false);
console.log('the streak is right on every day, at midnight, after a miss, and with broken storage');
