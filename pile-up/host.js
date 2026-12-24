// Runs one shared tower: takes messages from players, applies the rules in pile.js, saves, and
// tells everyone. It only needs a store with get(key) and put(key, text), and a list of
// connections with send(message). server/worker.js gives it Cloudflare's; net.js gives it the
// browser's own storage for playing offline.
var PU = globalThis.PU || (globalThis.PU = {});
{
  const { level, Pile, cleanName, checkTrail } = PU;
  const CROWD = 40;                       // above this many players, live positions are switched off

  class Host {
    constructor(store, connections, now = Date.now, check = checkTrail) { this.check = check; this.store = store; this.connections = connections; this.now = now; this.pace = new WeakMap(); this.load(); }

    read(key) { const t = this.store.get(key); return t ? JSON.parse(t) : null; }
    load() {
      const day = level.dayOf(this.now()), meta = this.read(day + '/meta'), before = this.read(day - 1 + '/meta');
      const rooms = meta?.rooms ?? level.roomsFor(before?.deaths ?? 0);
      this.pile = new Pile(day, rooms, meta && { ...meta, piles: Array.from({ length: rooms }, (_, r) => this.read(`${day}/${r}`) ?? []) });
      this.before = before && { day: day - 1, deaths: before.deaths, tops: before.tops.length, first: before.tops[0]?.name ?? null, camp: before.camps.length - 1, rooms: before.rooms };
      if (!meta) this.save([]);
    }
    save(rooms) {
      const { piles, ...meta } = this.pile.export(), day = this.pile.day;
      for (const r of rooms) this.store.put(`${day}/${r}`, JSON.stringify(piles[r]));
      this.store.put(day + '/meta', JSON.stringify({ rooms: piles.length, ...meta }));
    }

    all(message, except) { for (const c of this.connections()) if (c !== except && c.who) c.send(message); }
    crowd(left) { let n = 0; for (const c of this.connections()) if (c.who && c !== left) n++; return n; }
    today(c) {
      const p = this.pile;
      return { t: 'day', now: this.now(), day: p.day, rooms: p.piles.length, piles: p.piles, camps: p.camps, tops: p.tops, deaths: p.deaths, before: this.before, you: c.who.id, held: p.heldBy(c.who.id), crowd: this.crowd() };
    }

    // who: an id the player can't choose freely, made by the wrapper from their secret token
    join(c, id, m) {
      this.roll(); this.pace.set(c, { from: this.now(), n: 0, died: 0, since: this.now() });
      c.who = { id, name: cleanName(m.name), look: this.look(m.look) };
      c.send(this.today(c));
      this.all({ t: 'crowd', n: this.crowd() }, c);
    }
    leave(c) { if (c.who) this.all({ t: 'bye', k: c.key, n: this.crowd(c) }, c); }
    look(v) { return Number.isInteger(v) && v >= 0 && v < 10 ? v : 0; }

    roll() {
      if (this.pile.day === level.dayOf(this.now())) return;
      this.load();
      for (const c of this.connections()) if (c.who) c.send(this.today(c));
    }

    // Returns false when a connection sends far more than the game ever would.
    message(c, m) {
      if (!c.who || !m || typeof m !== 'object') return true;
      const now = this.now(), pace = this.pace.get(c) ?? { from: now, n: 0, died: 0, since: 0 }; this.pace.set(c, pace); // forgotten while the server slept
      if (now - pace.from > 5000) { pace.from = now; pace.n = 0; }
      if (++pace.n > 60) return pace.n < 400;
      const was = this.pile.day; this.roll();
      if (m.t === 'at') {
        if (this.crowd() <= CROWD && [m.x, m.y].every(Number.isFinite)) this.all({ t: 'at', k: c.key, x: m.x, y: m.y, f: m.f < 0 ? -1 : 1, name: c.who.name, look: c.who.look }, c);
      } else if (m.t === 'me') {
        c.who = { ...c.who, name: cleanName(m.name), look: this.look(m.look) }; c.send({ t: 'you', name: c.who.name });
      } else if (m.t === 'die') {
        const ok = was === this.pile.day && m.day === was && now - pace.died > 500 && this.came(m, m) && this.pile.die(c.who, m, m.cause);
        if (!ok) { c.send({ t: 'no', ref: m.ref }); return true; }
        pace.died = pace.since = now;
        const thanked = this.thank(c, m.on);
        this.save([...new Set([ok.room, ...thanked])]);
        const news = { t: 'body', room: ok.room, body: ok.body, gone: ok.gone, deaths: this.pile.deaths };
        this.all(news, c); c.send({ ...news, ref: m.ref });
      } else if (m.t === 'reach' && m.day === this.pile.day) {
        const way = this.came(m);
        // at the way into that room, standing, and not sooner than legs can carry anyone
        if (!way || !way.ground || way.y < m.room * level.H + .9 || way.ticks / 60 * 1000 > now - pace.since + 1500) return true;
        const got = this.pile.reach(c.who, m.room, now); if (!got) return true;
        this.save(this.thank(c, m.on));
        this.all({ t: 'reach', ...got });
      }
      return true;
    }
    // Did they really climb there? `at` is where they say they died.
    came(m, at) {
      const p = this.pile, way = this.check(m.way, { tower: p.tower, piles: p.piles, dust: p.dust, camps: p.camps.length });
      return !way || at && (Math.abs(way.x - at.x) > .6 || Math.abs(way.y - at.y) > 1.3) ? null : way;
    }
    thank(c, ids) {
      const rooms = this.pile.thank(c.who, ids);
      if (rooms.length) {
        const owners = new Set(this.pile.piles.flat().filter(b => ids.includes(b.id)).map(b => b.owner));
        for (const o of this.connections()) if (o.who && o !== c && owners.has(o.who.id)) o.send({ t: 'held', n: this.pile.heldBy(o.who.id), by: c.who.name });
      }
      return rooms;
    }
  }
  PU.Host = Host;
}
