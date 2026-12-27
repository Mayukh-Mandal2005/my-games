// The site's own counter and feedback box, kept in one small database. It stores three things:
//   counts  daily totals ("Humbug was opened 12 times on Tuesday")
//   plays   who played what: the name in the game, when, how long, alone or in a room. Kept for 90 days
//   notes   the words people send with the feedback button, with a name and email if they added them
// All of it can be read only with the owner's key. No cookies and no internet addresses are ever
// written down. privacy.html tells visitors all this, so change it together with this file.
//
//   POST   /api/count              {g: game, w: what, d: device} (the device only with "open")
//   POST   /api/played             {i: number of the visit, g: game, n: name, r: in a room?, s: seconds so far}
//   POST   /api/feedback           {g: game, d: device, t: words, n: name, e: email} (the last two may be empty)
//   GET    /api/owner              everything, for /owner/ (needs the owner's key)
//   DELETE /api/owner/note/<id>    throw a message away (needs the owner's key)
//   DELETE /api/owner/player/<name>  forget everything played under a name (needs the owner's key)
import { DurableObject } from 'cloudflare:workers';

const WHAT = ['open', 'play', 'room', 'join'];
const GAME = /^[a-z][a-z-]{1,23}$/;
const MAX_GAMES_A_DAY = 40;              // so made-up names can't fill the database
const EMAIL = /^[^\s@<>"',;:?&]+@[^\s@<>"',;:?&]+\.[^\s@<>"',;:?&]+$/, MAX_NAME = 60, MAX_EMAIL = 120;
const DAYS = 90, MAX_PLAYS_A_DAY = 3000, SHOWN = 5000, LONGEST = 14;   // LONGEST: letters in a name
const MAX_WORDS = 1000, MAX_A_DAY = 200, KEPT = 2000;
const MAX_EACH = 5, EACH_FOR = 600000;   // one person can send five messages in ten minutes
export const MIN_KEY = 12;

// Days start at midnight in India, where the owner is.
const day = (ago = 0) => new Date(Date.now() + 19800000 - ago * 86400000).toISOString().slice(0, 10);
const reply = (status, data) => new Response(data ? JSON.stringify(data) : null, { status, headers: { 'Cache-Control': 'no-store', ...data && { 'Content-Type': 'application/json' } } });
const digest = text => crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));

export class Stats extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sql = ctx.storage.sql; this.senders = new Map();   // only in memory, forgotten when this goes to sleep
    this.sql.exec('CREATE TABLE IF NOT EXISTS counts (day TEXT, game TEXT, what TEXT, n INTEGER, PRIMARY KEY (day, game, what)) WITHOUT ROWID');
    this.sql.exec('CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, game TEXT, device TEXT, words TEXT, name TEXT, email TEXT)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS plays (id TEXT PRIMARY KEY, at INTEGER, game TEXT, name TEXT, room INTEGER, secs INTEGER) WITHOUT ROWID');
    this.sql.exec('CREATE INDEX IF NOT EXISTS plays_at ON plays (at)');
    // A table made before people could add their name and email gets the two columns once.
    for (const column of ['name', 'email']) try { this.sql.exec(`ALTER TABLE notes ADD COLUMN ${column} TEXT`); } catch { /* it has it */ }
  }

  async fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === '/api/count' && request.method === 'POST') return this.count(await read(request));
    if (path === '/api/played' && request.method === 'POST') return this.played(await read(request));
    if (path === '/api/feedback' && request.method === 'POST') return this.note(await read(request), request.headers.get('CF-Connecting-IP') ?? '');
    if (path.startsWith('/api/owner')) return this.owner(request, path);
    return reply(404);
  }

  count(body) {
    const { g, w, d } = body ?? {};
    if (!GAME.test(g) || !WHAT.includes(w)) return reply(400);
    const today = day();
    if (!this.sql.exec('SELECT 1 FROM counts WHERE day = ? AND game = ? LIMIT 1', today, g).toArray().length
      && this.sql.exec('SELECT COUNT(DISTINCT game) AS n FROM counts WHERE day = ?', today).one().n >= MAX_GAMES_A_DAY) return reply(429);
    this.newDay(today);
    for (const what of w === 'open' && ['phone', 'computer'].includes(d) ? [w, d] : [w]) this.sql.exec('INSERT INTO counts VALUES (?, ?, ?, 1) ON CONFLICT (day, game, what) DO UPDATE SET n = n + 1', today, g, what);
    return reply(204);
  }

  // Once a day: forget the names that are too old, and start counting towards today's limit.
  newDay(today) {
    if (this.today === today) return;
    this.today = today;
    this.sql.exec('DELETE FROM plays WHERE at < ?', Date.now() - DAYS * 86400000);
    this.playsToday = this.sql.exec('SELECT COUNT(*) AS n FROM plays WHERE at >= ?', Date.parse(today) - 19800000).one().n;
  }

  played(body) {
    const { i, g, s } = body ?? {}, name = String(body?.n ?? '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, LONGEST).trim();
    if (!/^[0-9a-f]{16}$/.test(i) || !GAME.test(g) || !name || !Number.isInteger(s) || s < 1) return reply(400);
    this.newDay(day());
    const secs = Math.min(s, 43200);
    // More news about a visit we know. Only the time can change, and only upwards.
    if (this.sql.exec('SELECT 1 FROM plays WHERE id = ?', i).toArray().length) { this.sql.exec('UPDATE plays SET secs = MAX(secs, ?) WHERE id = ? AND game = ?', secs, i, g); return reply(204); }
    if (this.playsToday >= MAX_PLAYS_A_DAY) return reply(429);
    this.playsToday++;
    this.sql.exec('INSERT INTO plays VALUES (?, ?, ?, ?, ?, ?)', i, Date.now() - secs * 1000, g, name, body.r ? 1 : 0, secs);
    return reply(204);
  }

  note(body, from) {
    const { g, d } = body ?? {}, [words, name, email] = [body?.t, body?.n, body?.e].map(v => (typeof v === 'string' ? v.trim() : ''));
    if (!GAME.test(g) || !words || words.length > MAX_WORDS || name.length > MAX_NAME) return reply(400);
    if (email && (email.length > MAX_EMAIL || !EMAIL.test(email))) return reply(422);
    const now = Date.now(), mine = (this.senders.get(from) ?? []).filter(at => now - at < EACH_FOR);
    const since = now - 86400000, today = this.sql.exec('SELECT COUNT(*) AS n FROM notes WHERE at > ?', since).one().n;
    if (mine.length >= MAX_EACH || today >= MAX_A_DAY) return reply(429);
    this.senders.set(from, [...mine, now]); if (this.senders.size > 500) this.senders.delete(this.senders.keys().next().value);
    this.sql.exec('INSERT INTO notes (at, game, device, words, name, email) VALUES (?, ?, ?, ?, ?, ?)', now, g, d === 'phone' ? 'phone' : 'computer', words, name || null, email || null);
    this.sql.exec('DELETE FROM notes WHERE id <= (SELECT MAX(id) FROM notes) - ?', KEPT);
    return reply(204);
  }

  // The key is a secret set in Cloudflare (OWNER_KEY), never in the code, which is public.
  async owner(request, path) {
    const key = (this.env.OWNER_KEY ?? '').trim();
    if (key.length < MIN_KEY) return reply(503, { error: key ? 'short' : 'unset' });
    const given = (request.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
    if (!crypto.subtle.timingSafeEqual(await digest(given), await digest(key))) return reply(401);
    const note = path.match(/^\/api\/owner\/note\/(\d{1,12})$/);
    if (note && request.method === 'DELETE') { this.sql.exec('DELETE FROM notes WHERE id = ?', Number(note[1])); return reply(204); }
    const player = path.match(/^\/api\/owner\/player\/([^/]{1,200})$/);
    if (player && request.method === 'DELETE') { let name; try { name = decodeURIComponent(player[1]); } catch { return reply(400); } this.sql.exec('DELETE FROM plays WHERE name = ?', name); return reply(204); }
    if (path !== '/api/owner' || request.method !== 'GET') return reply(404);
    const counts = this.sql.exec('SELECT day, game, what, n FROM counts WHERE day > ? ORDER BY day', day(2 * DAYS)).toArray();   // twice, to compare with the period before
    const plays = this.sql.exec('SELECT at, game, name, room, secs FROM plays WHERE at > ? ORDER BY at DESC LIMIT ?', Date.now() - DAYS * 86400000, SHOWN).toArray();
    const notes = this.sql.exec('SELECT id, at, game, device, words, name, email FROM notes ORDER BY id DESC LIMIT 200').toArray();
    return reply(200, { today: day(), counts, plays, cut: plays.length === SHOWN, notes });
  }
}

async function read(request) {
  if (Number(request.headers.get('Content-Length')) > 8000) return null;
  try { return JSON.parse(await request.text()); } catch { return null; }
}
