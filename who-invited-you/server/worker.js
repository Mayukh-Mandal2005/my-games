// A small relay for Who Invited You?, for Cloudflare Workers. One Durable Object per room.
// It only passes messages between the host's browser and the other players.
const MAX_GUESTS = 24, MAX_BYTES = 40000;

export default {
  async fetch(req, env) {
    const m = new URL(req.url).pathname.match(/^\/room\/([A-Z]{5})$/);
    if (!m || req.headers.get('Upgrade') !== 'websocket') return new Response('Who Invited You? relay is running.');
    if (env.ALLOWED_ORIGINS && !env.ALLOWED_ORIGINS.split(',').includes(req.headers.get('Origin'))) return new Response('Not allowed', { status: 403 });
    return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req);
  },
};

export class Room {
  constructor(state) { this.state = state; }
  fetch(req) {
    const role = new URL(req.url).searchParams.get('role') === 'host' ? 'host' : 'guest', { 0: client, 1: ws } = new WebSocketPair();
    const host = this.state.getWebSockets('host')[0], guests = this.state.getWebSockets('guest');
    const refuse = role === 'host' ? host && 4009 : !host ? 4004 : guests.length >= MAX_GUESTS && 4004;
    if (refuse) { ws.accept(); ws.close(refuse, 'refused'); return new Response(null, { status: 101, webSocket: client }); }
    this.state.acceptWebSocket(ws, [role]);
    ws.send('"ok"');
    if (role === 'guest') { const c = crypto.randomUUID().slice(0, 8); ws.serializeAttachment({ c }); host.send(JSON.stringify({ e: 'join', c })); }
    return new Response(null, { status: 101, webSocket: client });
  }
  webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > MAX_BYTES * 2) return;
    const me = ws.deserializeAttachment();
    if (me) { this.state.getWebSockets('host')[0]?.send(JSON.stringify({ c: me.c, d: raw })); return; }
    let m; try { m = JSON.parse(raw); } catch { return; }
    for (const g of this.state.getWebSockets('guest')) if (m.c === '*' || g.deserializeAttachment()?.c === m.c) g.send(m.d);
  }
  webSocketClose(ws) {
    const me = ws.deserializeAttachment(); try { ws.close(); } catch { /* already closed */ }
    if (me) this.state.getWebSockets('host')[0]?.send(JSON.stringify({ e: 'left', c: me.c }));
    else for (const g of this.state.getWebSockets('guest')) g.close(4004, 'host left');
  }
  webSocketError(ws) { this.webSocketClose(ws); }
}
