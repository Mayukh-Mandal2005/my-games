// The shared pile on Cloudflare. One Durable Object holds the tower for everyone: it keeps the
// open connections and saves each room in its own SQLite row. All the rules are in ../pile.js
// and ../host.js, so moving to another host means rewriting only this file.
import '../level.js';
import '../sim.js';
import '../names.js';
import '../pile.js';
import '../trail.js';
import '../host.js';
import { DurableObject } from 'cloudflare:workers';

const KEEP_DAYS = 14;
const PER_ADDRESS = 60;   // a whole college or mobile network can share one internet address, so this only stops floods
const hash = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].slice(0, 6).map(b => b.toString(16).padStart(2, '0')).join('');

// A connection as host.js wants it. Who it is lives in the socket's attachment, because the
// object sleeps between messages and forgets everything that isn't saved.
class Connection {
  constructor(ws) { this.ws = ws; this.state = ws.deserializeAttachment() ?? {}; }
  get key() { return this.state.key; }
  get who() { return this.state.who; }
  set who(who) { this.state = { ...this.state, who }; this.ws.serializeAttachment(this.state); }
  send(m) { try { this.ws.send(JSON.stringify(m)); } catch { /* closing */ } }
}

export class Tower extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    const sql = ctx.storage.sql;
    sql.exec('CREATE TABLE IF NOT EXISTS pile (key TEXT PRIMARY KEY, day INTEGER, value TEXT)');
    const store = {
      get: key => sql.exec('SELECT value FROM pile WHERE key = ?', key).toArray()[0]?.value,
      put: (key, value) => {
        const day = parseInt(key, 10);
        if (key.endsWith('/meta') && !this.known?.has(day)) { (this.known ??= new Set()).add(day); sql.exec('DELETE FROM pile WHERE day < ?', day - KEEP_DAYS); }
        sql.exec('INSERT OR REPLACE INTO pile (key, day, value) VALUES (?, ?, ?)', key, day, value);
      },
    };
    this.links = new Map();
    this.host = new globalThis.PU.Host(store, () => ctx.getWebSockets().filter(ws => ws.readyState === WebSocket.OPEN).map(ws => this.link(ws)));
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }
  link(ws) { let c = this.links.get(ws); if (!c) this.links.set(ws, c = new Connection(ws)); return c; }

  fetch(request) {
    const from = request.headers.get('CF-Connecting-IP') ?? 'local';
    if (this.ctx.getWebSockets(from).length >= PER_ADDRESS) return new Response('Too many tabs open', { status: 429 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server, [from]);
    server.serializeAttachment({ key: crypto.randomUUID().slice(0, 8) });
    return new Response(null, { status: 101, webSocket: client });
  }
  async webSocketMessage(ws, text) {
    if (typeof text !== 'string' || text.length > 60000) return ws.close(1009, 'Too big');
    let m; try { m = JSON.parse(text); } catch { return; }
    const c = this.link(ws);
    if (m?.t === 'hi') { if (!c.who && typeof m.token === 'string' && m.token.length >= 16) { const id = await hash(m.token); if (!c.who) this.host.join(c, id, m); } return; }
    if (!this.host.message(c, m)) ws.close(1008, 'Too fast');
  }
  webSocketClose(ws) { this.gone(ws); }
  webSocketError(ws) { this.gone(ws); }
  gone(ws) { const c = this.link(ws); if (!c.left) { c.left = true; this.host.leave(c); } this.links.delete(ws); }
}
