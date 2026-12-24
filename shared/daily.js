// The daily challenge and the streak. Everything here stays in the player's own browser.
//
// There are two small tasks a day, and doing either one keeps the streak:
//   me   : Me Again, "Fight yourself": last GOAL rounds against your past selves
//   pile : Pile Up: climb past one room of today's tower
//
// The home page and both games load this file. Each game reports what happened with mark(),
// and anyone can ask state() how things stand.
var DAILY = globalThis.DAILY || (globalThis.DAILY = {});
{
  const GOAL = 3;
  const KEY = 'daily';
  const WEEK = 7; // how many days we remember in detail

  // Day 1 is 24 December 2026, and a new day starts at midnight in India, everywhere at once.
  // Pile Up's tower number (pile-up/level.js) counts the same way.
  const DAY = 86400000;
  const SHIFT = 5.5 * 3600000;
  const FIRST_DAY = Date.UTC(2026, 11, 24);
  const today = () => Math.floor((Date.now() + SHIFT - FIRST_DAY) / DAY) + 1;
  const dateOf = (day) => new Date(FIRST_DAY + (day - 1) * DAY); // midnight UTC, so print it with timeZone 'UTC'

  function timeLeft() {
    const minutes = Math.max(1, Math.ceil((FIRST_DAY + today() * DAY - SHIFT - Date.now()) / 60000));
    return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`;
  }

  // What we keep: { first, last, best, days }
  //   first, last : the first and last day of the current streak
  //   best        : the longest streak ever
  //   days        : results of the last week, such as { 12: { me: 4, pile: 7, top: 2 } }
  //                 me = rounds lasted, pile = own deaths when the room was passed, top = place at the top
  let memory = null; // used only when the browser refuses to store anything, as some private windows do
  function load() {
    let saved = memory;
    if (!saved) try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { /* blocked or damaged */ }
    const whole = (n) => (Number.isInteger(n) && n > 0 ? n : 0);
    const data = { first: whole(saved?.first), last: whole(saved?.last), best: whole(saved?.best), days: {} };
    // A device whose clock was wrong may have saved days that haven't happened yet.
    if (data.last > today() + 1 || data.first > data.last) data.first = data.last = 0;
    if (saved?.days && typeof saved.days === 'object') Object.assign(data.days, saved.days);
    return data;
  }
  function save(data) {
    for (const day of Object.keys(data.days)) if (day <= today() - WEEK || day > today() + 1) delete data.days[day];
    try { localStorage.setItem(KEY, JSON.stringify(data)); memory = null; } catch { memory = data; }
  }

  const isDone = (result) => ({ me: (result?.me ?? 0) >= GOAL, pile: result?.pile !== undefined });

  function state() {
    const data = load();
    const now = today();
    const week = [];
    for (let day = now - WEEK + 1; day <= now; day++) week.push({ day, ...isDone(data.days[day]) });
    return {
      day: now,
      result: data.days[now] ?? {},
      done: isDone(data.days[now]),
      // Yesterday's streak is still alive: there is time until midnight.
      streak: data.last >= now - 1 && data.last ? data.last - data.first + 1 : 0,
      best: data.best,
      kept: !memory, // false when this browser will forget it
      week,
    };
  }

  // A game calls this whenever something counts. Results only ever get better.
  // day is the day the game was started, so a game that runs past midnight still counts for it.
  // Returns true the first time today's streak is secured.
  function mark(result, day = today()) {
    const data = load();
    const old = data.days[day] ?? {};
    const next = { ...old };
    if (result.me) next.me = Math.max(old.me ?? 0, result.me);
    if (result.pile !== undefined) next.pile = old.pile ?? result.pile;
    if (result.top) { next.top = old.top ?? result.top; if (!old.top) next.pile = result.pile ?? next.pile ?? 0; }
    data.days[day] = next;

    const done = isDone(next);
    const news = (done.me || done.pile) && day > data.last;
    if (news) {
      if (day !== data.last + 1 || !data.last) data.first = day; // a day was missed: start again
      data.last = day;
      data.best = Math.max(data.best, data.last - data.first + 1);
    }
    save(data);
    return news;
  }

  const many = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const streakLine = (n = state().streak) => (n > 1 ? `${n} days in a row.` : n ? 'Day 1 of your streak.' : '');
  // 1 is "first to the top", everyone after that simply got there
  const climbed = (r) => (r.top === 1 ? 'first to the top' : r.top ? 'got to the top' : 'got past a room')
    + (r.pile ? `, ${many(r.pile, 'death')}` : ', no deaths');

  // The result people paste into a chat. No names in it, only what they did.
  // The site's name comes from the page itself, so a new name needs no change here.
  function text(site) {
    const name = globalThis.document?.querySelector('meta[property="og:site_name"]')?.content ?? 'Daily challenge';
    const { day, result, done, streak } = state();
    const date = dateOf(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
    const lines = [`${name}, ${date}`];
    if (result.me) {
      const squares = '🟩'.repeat(Math.min(result.me, 10)) + '⬜'.repeat(Math.max(0, GOAL - result.me));
      lines.push(`${squares} Me Again: ${many(result.me, 'round')} against myself`);
    }
    if (done.pile) lines.push(`${result.top ? '🏔️' : '🧗'} Pile Up: ${climbed(result)}`);
    if (streak > 1) lines.push(`🔥 ${streak} days in a row`);
    lines.push(`${site}#today`);
    return lines.join('\n');
  }

  Object.assign(DAILY, { GOAL, WEEK, today, dateOf, timeLeft, state, mark, streakLine, climbed, many, text });
}
