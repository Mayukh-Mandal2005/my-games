// One room of a multiplayer game. It introduces the players to the host's browser, which runs
// the game, and passes messages along for anyone who can't get a direct line (see shared/net.js).
// It never looks inside the messages and saves nothing about the players.
//
// What it sends:  {"e":"ok","l":[ids]}  you are in; the host also gets the guests already here,
//                                       and a guest gets "v", the version of the game the host runs
//                 {"e":"join","c":id}, {"e":"left","c":id}   to the host
//                 {"c":id,"d":text}     to the host: what a guest said
//                 text                  to a guest: what the host said
// The host sends  [{"c":[ids],"d":text}, ...]   and a guest sends any text.
import { DurableObject } from 'cloudflare:workers';

const MAX_GUESTS = 24, MAX_TEXT = 90000;
const QUIET = 9000;    // the host says "ping" every 4 seconds; after this long without one it is gone
const GRACE = 10000;   // how long a room is kept for a host whose internet dropped
const PACE = { guest: 80, host: 200 };   // messages a second, averaged over five seconds. The games stay far below.
const NO = { taken: 4009, noroom: 4004, away: 4005, full: 4029, fast: 4008 };

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.pace = new WeakMap();
    // Answered without waking this object, so an open room costs nothing while it uses direct lines.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }
  open(role) { return this.ctx.getWebSockets(role).filter(ws => ws.readyState === WebSocket.OPEN); }
  host() {
    return this.open('host').find(ws => Date.now() - Math.max(ws.deserializeAttachment()?.at ?? 0, this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0) < QUIET);
  }
  tellHost(m) { const h = this.host(); if (h) h.send(JSON.stringify(m)); }

  async fetch(request) {
    const q = new URL(request.url).searchParams, role = q.get('role') === 'host' ? 'host' : 'guest', key = (q.get('key') ?? '').slice(0, 40), v = (q.get('v') ?? '').slice(0, 20);
    const host = this.host(), found = (role === 'host' || !host) && await this.ctx.storage.get('held');
    const held = found && Date.now() - found.at < GRACE && found;   // a host who dropped out a moment ago
    const guests = this.open('guest');
    const [client, ws] = Object.values(new WebSocketPair()), answer = new Response(null, { status: 101, webSocket: client });
    const no = role === 'host' ? (host && host.deserializeAttachment().key !== key || held && held.key !== key) && NO.taken
      : !host ? held ? NO.away : NO.noroom : guests.length >= MAX_GUESTS && NO.full;
    if (no) { ws.accept(); ws.close(no); return answer; }
    if (role === 'host') for (const old of this.ctx.getWebSockets('host')) old.close(NO.taken);   // a line that went dead
    this.ctx.acceptWebSocket(ws, [role]);
    const c = role === 'host' ? undefined : crypto.randomUUID().slice(0, 8);
    ws.serializeAttachment({ role, key, c, v, at: Date.now() });
    ws.send(JSON.stringify({ e: 'ok', l: c ? undefined : guests.map(g => g.deserializeAttachment().c), v: c && host.deserializeAttachment().v || undefined }));
    if (c) this.tellHost({ e: 'join', c });
    return answer;
  }

  webSocketMessage(ws, text) {
    const { role, c } = ws.deserializeAttachment(), now = Date.now(), p = this.pace.get(ws) ?? { from: now, n: 0 }; this.pace.set(ws, p);
    if (now - p.from > 5000) { p.from = now; p.n = 0; }
    if (++p.n > PACE[role] * 5 || typeof text !== 'string' || text.length > MAX_TEXT) return ws.close(NO.fast);
    if (c) return this.tellHost({ c, d: text });
    let list; try { list = JSON.parse(text); } catch { return; }
    if (!Array.isArray(list)) return;
    const guests = new Map(this.open('guest').map(g => [g.deserializeAttachment().c, g]));
    for (const m of list) if (Array.isArray(m?.c) && typeof m.d === 'string') for (const id of m.c) guests.get(id)?.send(m.d);
  }

  async webSocketClose(ws, code) {
    const { role, key, c } = ws.deserializeAttachment() ?? {};
    if (role !== 'host') return this.tellHost({ e: 'left', c });
    if (this.open('host').some(h => h !== ws)) return;   // already replaced
    if (code === 1006 || code === 1011 || code === 1012) { await this.ctx.storage.put('held', { key, at: Date.now() }); return this.ctx.storage.setAlarm(Date.now() + 60000); }
    this.end();
  }
  webSocketError(ws) { return this.webSocketClose(ws, 1006); }
  async alarm() { if (!this.host()) this.end(); await this.ctx.storage.deleteAll(); }
  end() { for (const g of this.open('guest')) g.close(NO.noroom); }
}
