// The owner's dashboard. The server sends two lists (server/stats.js): `counts`, one total for each
// day, game and word, and `plays`, one line for each game somebody played. Everything on the page
// is worked out from those two, for the chosen period and game.
{
  const { el, columns, bars, split, cell, hide } = CHARTS;
  const $ = id => document.getElementById(id), KEY = 'peak.ownerKey', DAY = 86400000, INDIA = 19800000;
  const store = (key, value) => { try { if (value === undefined) return localStorage.getItem(key); if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch {} return null; };
  const wide = matchMedia('(min-width: 861px)');
  let key = store(KEY) ?? '', data = null, days = 7, game = '', metric = 'open', person = null, folk = 15, lines = 12;

  // ---- small words ----
  const title = g => g === 'home' ? 'Main page' : g.split('-').map(w => w === 'and' ? w : w[0].toUpperCase() + w.slice(1)).join(' ');
  const many = (n, word) => `${n.toLocaleString('en-IN')} ${word}${n === 1 ? '' : 's'}`;
  const plain = n => n.toLocaleString('en-IN');
  const mins = secs => secs < 60 ? `${secs} s` : `${Math.round(secs / 60)} min`;
  const long = secs => secs < 3600 ? mins(secs) : `${(secs / 3600).toFixed(secs < 36000 ? 1 : 0).replace('.0', '')} h`;
  const local = at => new Date(at + INDIA), dayOf = at => local(at).toISOString().slice(0, 10), daysAgo = n => new Date(Date.parse(data.today) - n * DAY).toISOString().slice(0, 10);
  const date = (d, more) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC', ...more });
  const clock = at => new Date(at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).toUpperCase();
  const when = at => { const d = dayOf(at); return (d === data.today ? 'Today' : d === daysAgo(1) ? 'Yesterday' : date(d)) + ', ' + clock(at); };
  const hour = h => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
  const period = () => days === 1 ? 'today' : `in the last ${days} days`;

  // ---- the six numbers ----
  // Each one is a sum of `counts`, or worked out from `plays`. The same function serves a period, a day or a game.
  const word = what => (counts => counts.reduce((n, c) => c.what === what && c.game !== 'home' ? n + c.n : n, 0));
  const METRICS = {
    open: { label: 'Games opened', from: 'counts', sum: word('open'), show: plain, one: 'opened' },
    play: { label: 'Stayed a minute', from: 'counts', sum: word('play'), show: plain, one: 'stayed a minute' },
    room: { label: 'Rooms started', from: 'counts', sum: word('room'), show: plain, one: 'rooms' },
    join: { label: 'Friends joined', from: 'counts', sum: word('join'), show: plain, one: 'joined' },
    names: { label: 'Players', chart: 'Number of players', from: 'plays', sum: list => new Set(list.map(p => p.name)).size, show: plain, one: 'players' },
    time: { label: 'Time played', from: 'plays', sum: list => list.reduce((n, p) => n + p.secs, 0), show: long, one: 'played' },
  };
  const said = (m, n) => `${m.show(n)} ${n === 1 ? m.one.replace(/s$/, '') : m.one}`;
  // The lines of `counts` or `plays` between two days (both included), for the chosen game or for a given one.
  const pick = (from, first, last, g = game) => data[from].filter(x => { const d = x.day ?? (x.day = dayOf(x.at)); return d >= first && d <= last && (!g || x.game === g); });
  const inPeriod = (from, g) => pick(from, daysAgo(days - 1), data.today, g);

  function drawTiles() {
    const oldest = data.plays.at(-1)?.at, since = oldest && dayOf(oldest);
    $('tiles').replaceChildren(...Object.entries(METRICS).map(([id, m]) => {
      const now = m.sum(inPeriod(m.from)), before = m.sum(pick(m.from, daysAgo(2 * days - 1), daysAgo(days)));
      // Compare only with a period that was counted from its first day. Names go back at most 90 days.
      const known = m.from === 'counts' ? data.counts[0]?.day : since, fair = known && known <= daysAgo(2 * days - 1) && before;
      const change = fair ? Math.round((now / before - 1) * 100) : 0;
      const small = !fair ? '' : days === 1 ? `${m.show(before)} yesterday` :   // today isn't over, so a percentage would mislead
        `${change > 0 ? '▲' : change < 0 ? '▼' : ''} ${change ? Math.abs(change) + '%' : 'Same'} ${change ? 'on' : 'as'} the ${days} days before`;
      return el('button', { type: 'button', ariaPressed: String(metric === id), onclick: () => { metric = id; draw(); } }, el('span', {}, m.label), el('b', {}, m.show(now)), el('small', {}, small.trim()));
    }));
    const home = inPeriod('counts', 'home').reduce((n, c) => c.what === 'open' ? n + c.n : n, 0);
    $('under').textContent = `The main page was opened ${many(home, 'time')} ${period()}. Tap a number to see it in the charts.`;
  }

  function drawTrend() {
    const m = METRICS[metric], n = Math.max(7, days), byDay = new Map();
    for (const x of pick(m.from, daysAgo(n - 1), data.today)) byDay.set(x.day, [...byDay.get(x.day) ?? [], x]);
    $('trendTitle').textContent = `${m.chart ?? m.label}, ${days === 1 ? 'today and the six days before' : 'day by day'}${game ? `: ${title(game)}` : ''}`;
    const list = Array.from({ length: n }, (_, i) => { const d = daysAgo(n - 1 - i); return { d, v: m.sum(byDay.get(d) ?? []) }; });
    // Time is drawn in minutes, or in hours when there is a lot of it, so the scale has round numbers.
    const hours = Math.max(...list.map(x => x.v)) >= 7200, scale = metric !== 'time' ? 1 : hours ? 3600 : 60, show = v => metric === 'time' ? `${plain(+v.toFixed(1))} ${hours ? 'h' : 'min'}` : plain(v);
    columns($('trend'), list.map(({ d, v }, i) => ({ n: v / scale, text: date(d), tip: `${said(m, v)}\n${date(d, { weekday: 'short' })}`, dim: days === 1 && i < n - 1 })), show);
  }

  function drawRank() {
    const m = METRICS[metric], groups = new Map();
    for (const x of pick(m.from, daysAgo(days - 1), data.today, '')) if (x.game !== 'home') groups.set(x.game, [...groups.get(x.game) ?? [], x]);
    const items = [...groups].map(([g, list]) => ({ g, n: m.sum(list) })).filter(i => i.n || i.g === game).sort((a, b) => b.n - a.n);
    $('rankTitle').textContent = `${m.chart ?? m.label}, by game`;
    if (!items.length) return $('rank').replaceChildren(nothing());
    bars($('rank'), items.map(({ g, n }) => ({ label: title(g), n, dim: !!game && g !== game, tip: `${said(m, n)}\n${g === game ? 'Tap to see all games' : `Tap to see only ${title(g)}`}`, pick: () => { game = game === g ? '' : g; draw(); } })), m.show);
  }
  const nothing = () => el('p', { className: 'small' }, 'Nothing to show for this period yet.');

  const choose = name => { person = name; lines = 12; draw(); $('latestCard').scrollIntoView({ block: 'start' }); };

  // The ten who played most, once by games and once by time.
  function drawTop(plays) {
    const people = new Map();
    for (const p of plays) { const w = people.get(p.name) ?? { n: 0, secs: 0 }; w.n++; w.secs += p.secs; people.set(p.name, w); }
    const chart = (box, value, show) => {
      const top = [...people].sort((a, b) => value(b[1]) - value(a[1])).slice(0, 10);
      if (!top.length) return box.replaceChildren(nothing());
      bars(box, top.map(([name, w]) => ({ label: name, n: value(w), tip: `${many(w.n, 'game')}, ${long(w.secs)}\nTap to see only ${name}`, pick: () => choose(name) })), show);
    };
    const where = game ? `: ${title(game)}` : '';
    $('topGamesTitle').textContent = `Games played, by player${where}`; $('topTimeTitle').textContent = `Time played, by player${where}`;
    chart($('topGames'), w => w.n, plain); chart($('topTime'), w => w.secs, long);
  }

  function drawPeople(plays) {
    const people = new Map(), played = new Map(), oldest = data.plays.at(-1)?.at;
    for (const p of plays) {
      const who = people.get(p.name) ?? { name: p.name, n: 0, secs: 0, at: 0, games: new Map() }; people.set(p.name, who);
      who.n++; who.secs += p.secs; who.at = Math.max(who.at, p.at); played.set(p.game, (played.get(p.game) ?? 0) + 1);
      const g = who.games.get(p.game) ?? { n: 0, secs: 0 }; g.n++; g.secs += p.secs; who.games.set(p.game, g);
    }
    const list = [...people.values()].sort((a, b) => b.n - a.n || b.secs - a.secs), shown = list.slice(0, folk), games = [...played].sort((a, b) => b[1] - a[1]).map(([g]) => g), most = Math.max(1, ...shown.flatMap(w => [...w.games.values()].map(g => g.n)));
    const note = [];
    if (!oldest) note.push('Names are kept from now on. As soon as somebody plays, they show up here. The older visits were counted without names.');
    else { if (list.length) note.push(`The numbers say how many times each one played a game ${period()}. Tap a name to see only that player.`); if (dayOf(oldest) > daysAgo(days - 1)) note.push(`Names were not kept before ${date(dayOf(oldest))}.`); if (data.cut) note.push(`Only the newest ${plain(data.plays.length)} games are used here.`); }
    $('peopleNote').textContent = note.join(' ');
    const name = w => el('button', { type: 'button', className: 'who', onclick: () => choose(w.name) }, w.name);
    const about = (w, g) => `${title(g)}\n${w.name}: ${many(w.games.get(g).n, 'time')}, ${long(w.games.get(g).secs)}`;
    if (!list.length) $('people').replaceChildren(...oldest ? [nothing()] : []);
    else if (wide.matches) {
      $('people').replaceChildren(el('div', { className: 'scroll' }, el('table', { className: 'matrix' },
        el('thead', {}, el('tr', {}, el('th', {}, 'Name'), ...games.map(g => el('th', {}, title(g))), el('th', {}, 'Time played'), el('th', {}, 'Last played'))),
        el('tbody', {}, ...shown.map(w => el('tr', {}, el('td', {}, name(w)), ...games.map(g => { const n = w.games.get(g)?.n ?? 0; return cell('td', n, most, n || '', n && about(w, g)); }), el('td', { className: 'end' }, long(w.secs)), el('td', { className: 'end' }, when(w.at))))))));
    } else {
      $('people').replaceChildren(el('ul', { className: 'folk' }, ...shown.map(w => el('li', {},
        el('div', { className: 'top' }, name(w), el('small', {}, `${long(w.secs)} in all`)),
        el('div', { className: 'chips' }, ...[...w.games].sort((a, b) => b[1].n - a[1].n).map(([g, x]) => cell('span', x.n, most, `${title(g)} × ${x.n}`)))))));
    }
    $('morePeople').hidden = list.length <= folk; $('morePeople').textContent = `Show all ${plain(list.length)} players`;
  }

  function drawLatest(plays) {
    const list = person === null ? plays : plays.filter(p => p.name === person);
    $('one').hidden = person === null; $('one').firstElementChild.textContent = person ?? '';
    $('latest').replaceChildren(...list.slice(0, lines).map(p => el('li', {}, el('div', {}, el('b', {}, p.name), ` played ${title(p.game)} ${p.room ? 'in a room' : 'alone'}`), el('small', {}, `${mins(p.secs)}, ${when(p.at)}`))));
    if (!list.length) $('latest').append(el('li', {}, nothing()));
    $('moreLatest').hidden = list.length <= lines;
  }

  function drawWhen(plays) {
    const NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], FULL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], grid = NAMES.map(() => Array(24).fill(0)); let best = [0, 0];
    for (const p of plays) { const t = local(p.at), d = (t.getUTCDay() + 6) % 7, h = t.getUTCHours(); if (++grid[d][h] > grid[best[0]][best[1]]) best = [d, h]; }
    const most = grid[best[0]][best[1]], rows = days === 1 ? [(new Date(data.today).getUTCDay() + 6) % 7] : NAMES.keys();
    $('whenNote').textContent = most ? `Busiest: ${days === 1 ? '' : FULL[best[0]] + ', '}${hour(best[1])} to ${hour((best[1] + 1) % 24)}. A stronger colour means more games were started. India time.` : '';
    if (!most) return $('when').replaceChildren(nothing());
    $('when').replaceChildren(el('div', { className: 'hours' }, ...[...rows].flatMap(d => [el('span', {}, NAMES[d]), ...grid[d].map((n, h) => cell('span', n, most, '', `${many(n, 'game')}\n${FULL[d]}, ${hour(h)}`))]), el('span'), ...[0, 6, 12, 18].map(h => el('span', { className: 'tick' }, hour(h)))));
  }

  function drawNumbers() {
    const total = new Map();
    for (const c of inPeriod('counts')) { if (c.game === 'home') continue; const g = total.get(c.game) ?? { open: 0, play: 0, room: 0, join: 0 }; if (c.what in g) g[c.what] += c.n; total.set(c.game, g); }
    const rows = [...total].sort((a, b) => b[1].open - a[1].open);
    $('numbers').replaceChildren(...rows.map(([g, n]) => el('tr', {}, el('td', {}, title(g)), ...['open', 'play', 'room', 'join'].map(w => el('td', {}, plain(n[w]))))));
    if (!rows.length) $('numbers').append(el('tr', {}, el('td', { colSpan: 5 }, 'Nothing counted in this period yet.')));
  }

  function drawNotes() {
    const list = data.notes.filter(n => !game || n.game === game);
    $('notes').replaceChildren(...list.map(n => {
      const from = el('p', { className: 'from' }, n.name || ''); if (n.email) from.append(el('a', { href: `mailto:${encodeURIComponent(n.email).replace('%40', '@')}` }, n.email));
      const bin = el('button', { type: 'button', onclick: async () => { if (confirm('Delete this message?') && await remove(`/note/${n.id}`)) { data.notes = data.notes.filter(x => x.id !== n.id); draw(); } } }, 'Delete');
      return el('li', {}, ...n.name || n.email ? [from] : [], el('p', {}, n.words), el('small', {}, `${title(n.game)}, ${n.device}, ${when(n.at)}`), bin);
    }));
    if (!list.length) $('notes').append(el('li', {}, 'No messages yet.'));
  }

  function draw() {
    if (!data) return; hide();
    for (const b of $('ranges').children) b.setAttribute('aria-pressed', +b.dataset.r === days);
    const all = [...new Set([...data.counts, ...data.plays].map(c => c.game))].filter(g => g !== 'home').sort(); if (game && !all.includes(game)) all.push(game);
    $('game').replaceChildren(el('option', { value: '' }, 'All games'), ...all.map(g => el('option', { value: g }, title(g)))); $('game').value = game;
    const plays = inPeriod('plays'), rooms = plays.filter(p => p.room).length, on = what => inPeriod('counts').reduce((n, c) => c.what === what ? n + c.n : n, 0);
    drawTiles(); drawTrend(); drawRank(); drawTop(plays); drawPeople(plays); drawLatest(plays); drawWhen(plays);
    split($('together'), { label: 'In a room', n: rooms }, { label: 'Alone', n: plays.length - rooms }, 'games');
    split($('device'), { label: 'Phone or tablet', n: on('phone') }, { label: 'Computer', n: on('computer') }, 'visits');
    drawNumbers(); drawNotes();
  }

  // ---- getting the numbers ----
  const ask = (path, method = 'GET') => fetch(`/api/owner${path}`, { method, headers: { Authorization: `Bearer ${key}` } });
  const sample = () => location.hash === '#sample';
  const remove = async path => { if (sample()) return true; try { if ((await ask(path, 'DELETE')).ok) return true; } catch {} $('status').textContent = 'That could not be deleted. Please try again.'; return false; };
  const signIn = why => { data = null; $('board').hidden = true; $('signin').hidden = false; $('status').textContent = why; };
  const open = news => { data = news; $('status').textContent = ''; $('signin').hidden = true; $('board').hidden = false; $('board').classList.remove('busy'); $('sampleNote').hidden = !sample(); $('mine').checked = store('peak.mine') === '1'; draw(); };

  async function load() {
    if (sample()) return open(SAMPLE());
    if (!key) return signIn('');
    if (data) $('board').classList.add('busy'); else $('status').textContent = 'Loading…';
    let r, body;
    try { r = await ask(''); body = await r.json().catch(() => null); } catch { $('board').classList.remove('busy'); return data ? void ($('status').textContent = 'Could not reach the site. These are the numbers from before.') : signIn('Could not reach the site. Check the key has only ordinary letters, numbers and symbols, and that you are online.'); }
    if (r.status === 401) { store(KEY, null); key = ''; return signIn('That key is not right.'); }
    if (r.status === 503) return signIn(body?.error === 'short' ? 'The OWNER_KEY in Cloudflare is too short. Use at least 12 characters.' : 'Not set up yet. In Cloudflare, add a secret called OWNER_KEY to the gameoverbhai Worker.');
    if (!r.ok || !body) return signIn('Something went wrong. Please try again.');
    store(KEY, key); $('key').value = '';
    if (store('peak.mine') === null) store('peak.mine', '1');   // the owner's own visits would flatter the numbers
    open(body);
  }

  $('signin').onsubmit = e => { e.preventDefault(); key = $('key').value.trim(); load(); };
  $('ranges').onclick = e => { const r = +e.target.dataset.r; if (r) { days = r; draw(); } };
  $('game').onchange = () => { game = $('game').value; draw(); };
  $('again').onclick = load;
  $('morePeople').onclick = () => { folk = Infinity; draw(); };
  $('moreLatest').onclick = () => { lines += 30; draw(); };
  $('everyone').onclick = () => { person = null; draw(); };
  $('forget').onclick = async () => { if (confirm(`Delete everything played as ${person}? This can’t be undone.`) && await remove(`/player/${encodeURIComponent(person)}`)) { data.plays = data.plays.filter(p => p.name !== person); person = null; draw(); } };
  $('mine').onchange = () => store('peak.mine', $('mine').checked ? '1' : '0');
  $('out').onclick = () => { store(KEY, null); key = ''; signIn('Key forgotten on this device.'); };
  addEventListener('hashchange', () => { data = null; person = null; load(); });
  let width = innerWidth; addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; draw(); } });
  load();
}
