// Moving messages between players. Every way of connecting looks the same from outside:
//   host(code) -> { onjoin(c), onmsg(c, m), onleave(c), send(c, m), cast(m), close() }
//   join(code) -> { onmsg(m), onclose(), send(m), fast(m), close() }
// send() always arrives. cast() (host to everyone) and fast() (player to host) are for the
// many small updates a second: a late one may be skipped, because a newer one replaces it.
// Errors carry a code: 'taken' (somebody already hosts this room), 'noroom', or 'offline'.
var DK = globalThis.DK || (globalThis.DK = {});
{
  const fail = code => Object.assign(new Error(code), { code });
  const within = (p, ms, code) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(fail(code)), ms))]);

  // Long messages travel in pieces, because each channel has a size limit.
  const split = (m, max) => {
    const s = JSON.stringify(m); if (s.length <= max) return [s];
    const id = Math.random().toString(36).slice(2, 8), n = Math.ceil(s.length / max);
    return Array.from({ length: n }, (_, i) => JSON.stringify({ z: id, i, n, s: s.slice(i * max, (i + 1) * max) }));
  };
  const joiner = fn => {
    const parts = new Map();
    return raw => {
      let m; try { m = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { return; }
      if (!m || typeof m !== 'object') return;
      if (!m.z) return fn(m);
      if (!(m.n > 0 && m.n < 200) || typeof m.s !== 'string') return;
      const got = parts.get(m.z) || []; got[m.i] = m.s; parts.set(m.z, got);
      if (parts.size > 8) parts.delete(parts.keys().next().value);
      if (Object.keys(got).length === m.n) { parts.delete(m.z); try { fn(JSON.parse(got.join(''))); } catch { /* broken message: ignore */ } }
    };
  };

  // ---- 1. Straight from browser to browser (WebRTC). PeerJS's free service introduces them. ----
  const ID = 'dunkem-v1-';
  const peerError = e => fail({ 'unavailable-id': 'taken', 'peer-unavailable': 'noroom' }[e.type] || 'offline');
  const openPeer = id => within(new Promise((ok, no) => {
    const p = id ? new Peer(id, DK.config.peer) : new Peer(DK.config.peer);
    p.once('open', () => ok(p)); p.once('error', e => { p.destroy(); no(peerError(e)); });
  }), 12000, 'offline');
  const peer = {
    async host(code) {
      const p = await openPeer(ID + code), all = new Set(), port = { send: (c, m) => { if (c.open) for (const s of split(m, 12000)) c.send(s); }, close: () => p.destroy() };
      // Skip anyone whose line is backed up, so they catch up instead of falling further behind.
      port.cast = m => { const s = JSON.stringify(m); for (const c of all) if (c.open && !(c.dataChannel?.bufferedAmount > 6000)) c.send(s); };
      p.on('connection', c => {
        c.on('open', () => { all.add(c); port.onjoin?.(c); });
        c.on('data', joiner(m => port.onmsg?.(c, m)));
        const gone = () => { if (all.delete(c)) port.onleave?.(c); }; c.on('close', gone); c.on('error', gone);
      });
      // Losing the introduction service does not stop the game, but newcomers need it back.
      p.on('disconnected', () => setTimeout(() => { if (!p.destroyed) p.reconnect(); }, 2500));
      p.on('error', e => { if (e.type === 'unavailable-id') { port.onlost?.(); p.destroy(); } });
      return port;
    },
    async join(code) {
      const p = await openPeer(), c = p.connect(ID + code, { reliable: false, serialization: 'json' }); // unordered, so one lost packet never holds up the rest
      const port = { send: m => { if (c.open) for (const s of split(m, 12000)) c.send(s); }, close: () => { port.onclose = null; p.destroy(); } };
      port.fast = port.send;
      c.on('data', joiner(m => port.onmsg?.(m)));
      try {
        await within(new Promise((ok, no) => { c.once('open', ok); p.on('error', e => no(peerError(e))); c.once('error', () => no(fail('offline'))); }), 14000, 'blocked');
      } catch (e) { p.destroy(); throw e; }
      c.on('close', () => port.onclose?.());
      return port;
    },
  };

  // ---- 2. Through your own relay (see server/). ----
  const socket = (code, role) => within(new Promise((ok, no) => {
    const ws = new WebSocket(`${DK.config.relay.replace(/\/$/, '')}/room/${code}?role=${role}`);
    ws.onmessage = e => { if (e.data === '"ok"') { ws.onmessage = null; ok(ws); } };
    ws.onclose = e => no(fail({ 4009: 'taken', 4004: 'noroom' }[e.code] || 'offline')); ws.onerror = () => {};
  }), 12000, 'offline');
  const relay = {
    async host(code) {
      const ws = await socket(code, 'host'), readers = new Map();
      const port = { send: (c, m) => { if (ws.readyState === 1) for (const s of split(m, 30000)) ws.send(JSON.stringify({ c, d: s })); }, close: () => { port.onlost = null; ws.close(); } };
      port.cast = m => { if (ws.bufferedAmount < 20000) port.send('*', m); };
      ws.onmessage = e => {
        const m = JSON.parse(e.data);
        if (m.e === 'join') { readers.set(m.c, joiner(x => port.onmsg?.(m.c, x))); port.onjoin?.(m.c); }
        else if (m.e === 'left') { readers.delete(m.c); port.onleave?.(m.c); }
        else readers.get(m.c)?.(m.d);
      };
      ws.onclose = () => port.onlost?.();
      return port;
    },
    async join(code) {
      const ws = await socket(code, 'join');
      const port = { send: m => { if (ws.readyState === 1) for (const s of split(m, 30000)) ws.send(s); }, close: () => { port.onclose = null; ws.close(); } };
      port.fast = port.send;
      const read = joiner(m => port.onmsg?.(m));
      ws.onmessage = e => read(e.data); ws.onclose = () => port.onclose?.();
      return port;
    },
  };

  // ---- 3. Inside a Claude artifact, where the page may not open connections itself. ----
  let lobby;
  const enter = async code => {
    lobby ??= within(globalThis.claude.use('room'), 10000, 'offline').then(r => { if (!r) throw fail('offline'); return r; });
    try { return await (await lobby).join('dunkem-' + code.toLowerCase()); } catch { lobby = undefined; throw fail('offline'); }
  };
  const hostOf = r => r.peers().find(p => p.presence.host && !p.sameTab);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const claude = {
    async host(code) {
      const r = await enter(code); await wait(1200);
      if (hostOf(r)) { await r.leave(); throw fail('taken'); }
      await r.presence({ host: true });
      const readers = new Map(), port = { close: () => r.leave() };
      port.send = (c, m) => { for (const s of split(m, 2600)) r.emit('m', { to: c, s }).catch(() => {}); };
      port.cast = m => { r.presence({ s: JSON.stringify(m) }).catch(() => {}); };
      const last = new Map();
      r.on('m', e => {
        if (e.sameTab || e.data?.to !== 'host') return;
        if (!readers.has(e.peer)) { readers.set(e.peer, joiner(m => port.onmsg?.(e.peer, m))); port.onjoin?.(e.peer); }
        readers.get(e.peer)(e.data.s);
      });
      r.onPeers(ch => {
        for (const p of ch.left) if (readers.delete(p.peer)) { last.delete(p.peer); port.onleave?.(p.peer); }
        for (const p of ch.peers) { const s = p.presence.i; if (typeof s === 'string' && s !== last.get(p.peer) && readers.has(p.peer)) { last.set(p.peer, s); readers.get(p.peer)(s); } }
      });
      return port;
    },
    async join(code) {
      const r = await enter(code); let h;
      for (let i = 0; i < 16 && !(h = hostOf(r)); i++) await wait(250);
      if (!h) { await r.leave(); throw fail('noroom'); }
      const me = r.peers().find(p => p.sameTab)?.peer, port = {};
      port.send = m => { for (const s of split(m, 2600)) r.emit('m', { to: 'host', s }).catch(() => {}); };
      port.fast = m => { r.presence({ i: JSON.stringify(m) }).catch(() => {}); };
      port.close = () => { port.onclose = null; r.leave(); };
      let seen; const read = joiner(m => port.onmsg?.(m));
      r.on('m', e => { if (e.peer === h.peer && e.data?.to === me) read(e.data.s); });
      r.onPeers(ch => {
        if (ch.left.some(p => p.peer === h.peer)) return port.onclose?.();
        const s = ch.peers.find(p => p.peer === h.peer)?.presence.s; if (typeof s === 'string' && s !== seen) { seen = s; read(s); }
      });
      return port;
    },
  };

  DK.inClaude = () => !!globalThis.claude?.use;
  DK.net = () => DK.inClaude() ? claude : DK.config.relay ? relay : peer;
  Object.assign(DK, { split, joiner });
}
if (typeof module !== 'undefined') module.exports = DK;
