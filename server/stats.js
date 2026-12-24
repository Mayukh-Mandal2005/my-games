// The site's own counter and feedback box, kept in one small database.
// It stores totals only ("Humbug was opened 12 times on Tuesday") and the words people send
// with the feedback button, with a name and email only if they chose to add them. Those can be
// read only with the owner's key. No cookies, no ids, and no internet addresses are ever written down.
//
//   POST   /api/count              {g: game, w: what}
//   POST   /api/feedback           {g: game, d: device, t: words, n: name, e: email} (the last two may be empty)
//   GET    /api/owner              everything, for /owner/ (needs the owner's key)
//   DELETE /api/owner/note/<id>    throw a message away (needs the owner's key)
import { DurableObject } from 'cloudflare:workers';

const WHAT = ['open', 'play', 'room', 'join'];
const GAME = /^[a-z][a-z-]{1,23}$/;
const MAX_GAMES_A_DAY = 40;              // so made-up names can't fill the database
const EMAIL = /^[^\s@<>"',;:?&]+@[^\s@<>"',;:?&]+\.[^\s@<>"',;:?&]+$/, MAX_NAME = 60, MAX_EMAIL = 120;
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
    // A table made before people could add their name and email gets the two columns once.
    for (const column of ['name', 'email']) try { this.sql.exec(`ALTER TABLE notes ADD COLUMN ${column} TEXT`); } catch { /* it has it */ }
  }

  async fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === '/api/count' && request.method === 'POST') return this.count(await read(request));
    if (path === '/api/feedback' && request.method === 'POST') return this.note(await read(request), request.headers.get('CF-Connecting-IP') ?? '');
    if (path.startsWith('/api/owner')) return this.owner(request, path);
    return reply(404);
  }

  count(body) {
    const { g, w } = body ?? {};
    if (!GAME.test(g) || !WHAT.includes(w)) return reply(400);
    const today = day();
    if (!this.sql.exec('SELECT 1 FROM counts WHERE day = ? AND game = ? LIMIT 1', today, g).toArray().length
      && this.sql.exec('SELECT COUNT(DISTINCT game) AS n FROM counts WHERE day = ?', today).one().n >= MAX_GAMES_A_DAY) return reply(429);
    this.sql.exec('INSERT INTO counts VALUES (?, ?, ?, 1) ON CONFLICT (day, game, what) DO UPDATE SET n = n + 1', today, g, w);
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
    if (path !== '/api/owner' || request.method !== 'GET') return reply(404);
    const counts = this.sql.exec('SELECT day, game, what, n FROM counts WHERE day > ? ORDER BY day', day(90)).toArray();
    const notes = this.sql.exec('SELECT id, at, game, device, words, name, email FROM notes ORDER BY id DESC LIMIT 200').toArray();
    return reply(200, { today: day(), week: day(6), month: day(29), counts, notes });
  }
}

async function read(request) {
  if (Number(request.headers.get('Content-Length')) > 8000) return null;
  try { return JSON.parse(await request.text()); } catch { return null; }
}
