// Made-up numbers in the same shape as the server's, to look at the dashboard without a key.
const SAMPLE = () => {
  let seed = 20; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, one = list => list[Math.floor(rnd() * list.length)];
  const DAY = 86400000, INDIA = 19800000, now = Date.now(), dayOf = at => new Date(at + INDIA).toISOString().slice(0, 10), midnight = Date.parse(dayOf(now)) - INDIA;
  const LIKED = { doodlejack: 10, 'four-idiots': 8, 'paper-knuckles': 7, 'rotten-egg': 4, 'pile-up': 5, dunkem: 3, 'who-invited-you': 3, 'ring-and-run': 2, 'drowned-bells': 1, humbug: 1, 'new-rule': 1, 'me-again': 1 }, bag = Object.entries(LIKED).flatMap(([g, n]) => Array(n).fill(g));
  const HOURS = [0, 1, 11, 13, 14, 16, 17, 18, 19, 19, 20, 20, 21, 21, 21, 22, 22, 22, 23, 23], people = [...Array.from({ length: 34 }, () => NAME.invent(rnd)), 'Rohan', 'Priya', 'xX_Sniper_Xx', 'Ananya', 'chintu', 'Meow'];
  const total = new Map(), add = (day, game, what, n = 1) => { const k = [day, game, what].join(); total.set(k, (total.get(k) ?? 0) + n); }, plays = [];
  for (let ago = 179; ago >= 0; ago--) {
    const start = midnight - ago * DAY, day = dayOf(start), weekend = [0, 6].includes(new Date(start + INDIA).getUTCDay()), busy = Math.round((4 + (180 - ago) / 9) * (weekend ? 1.7 : 1) * (.6 + rnd() * .8));
    const visits = Math.round(busy * 1.5); add(day, 'home', 'open', visits); add(day, 'home', 'phone', Math.round(visits * .7)); add(day, 'home', 'computer', visits - Math.round(visits * .7));
    for (let i = 0; i < busy; i++) {
      const game = one(bag), at = start + (one(HOURS) + rnd()) * 3600000, room = rnd() < .55 && !['ring-and-run', 'pile-up'].includes(game), secs = Math.round(20 + rnd() ** 2 * 1700); if (at + secs * 1000 > now) continue;
      add(day, game, 'open'); add(day, game, rnd() < .68 ? 'phone' : 'computer'); if (secs >= 60) add(day, game, 'play'); if (room) add(day, game, rnd() < .35 ? 'room' : 'join');
      if (rnd() < .85 && ago < 90) plays.push({ at, game, name: people[Math.floor(rnd() ** 1.8 * people.length)], room: +room, secs }); else add(day, game, 'open');
    }
  }
  const counts = [...total].map(([k, n]) => { const [day, game, what] = k.split(','); return { day, game, what, n }; });
  const notes = [{ id: 2, at: now - DAY * .4, game: 'doodlejack', device: 'phone', words: 'This is an example of a message. My friends could not stop laughing at the pranks.', name: 'Example', email: null }, { id: 1, at: now - DAY * 3, game: 'dunkem', device: 'computer', words: 'Another example: more arenas please!', name: null, email: null }];
  return { today: dayOf(now), counts, plays: plays.sort((a, b) => b.at - a.at), cut: false, notes };
};
