// How the players of every multiplayer game reach each other. One player's browser (the host)
// runs the game; everyone else (the guests) talks only to the host.
//
//   const net = ROOMS('humbug', { ordered: true });
//   net.host(code) -> { onjoin(c), onmsg(c, m), onleave(c), onlost(), send(c or [c, ...], m), cast(m), close() }
//   net.join(code) -> { onmsg(m), onclose(), send(m), fast(m), close() }
//
// send() always arrives. cast() (host to everyone) and fast() (guest to host) are for the many
// small updates a second: one may be skipped or wait a moment, because a newer one follows.
// Errors carry a code: 'taken' (somebody already hosts this room), 'noroom', 'full' or 'offline'.
//
// Three ways to connect, best first:
//   1. Everyone starts on our own server (server/rooms.js), which passes messages along. It works
//      on any network that can open this page.
//   2. Meanwhile the browsers look for a direct line to each other (WebRTC). Most find one within
//      a second or two and move over to it: faster, and it costs our server nothing.
//   3. If our server doesn't answer (its free allowance for the day is used up, say), PeerJS's free
//      public service introduces the players instead.
{
  const fail = code => Object.assign(new Error(code), { code });
  const within = (p, ms, code) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(fail(code)), ms))]);
  const STUN = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.cloudflare.com:53'] }];   // tells a browser its own public address
  const PIECE = 12000, DIRECT_TRY = 15000;
  let directFailed = -Infinity;   // when a direct line last broke; for a while after that we stay on the server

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
      if (!(m.n > 0 && m.n < 200) || !(m.i >= 0 && m.i < m.n) || typeof m.s !== 'string') return;
      const got = parts.get(m.z) || []; got[m.i] = m.s; parts.set(m.z, got);
      if (parts.size > 8) parts.delete(parts.keys().next().value);
      if (Object.keys(got).length === m.n) { parts.delete(m.z); let whole; try { whole = JSON.parse(got.join('')); } catch { return; } fn(whole); }
    };
  };
  // One broken or hostile message must not stop the game for everybody else.
  const safely = fn => (...a) => { try { fn(...a); } catch (e) { console.error(e); } };

  // A timer in a worker keeps its pace when the host looks at another tab.
  const every = (ms, fn) => {
    try {
      const url = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${ms})`], { type: 'text/javascript' })), w = new Worker(url); let plain;
      w.onmessage = fn; w.onerror = () => { plain ??= setInterval(fn, ms); }; return () => { w.terminate(); clearInterval(plain); URL.revokeObjectURL(url); };
    } catch { const t = setInterval(fn, ms); return () => clearInterval(t); }
  };

  // ---- the line to our server ----
  const REASON = { 4009: 'taken', 4004: 'noroom', 4005: 'away', 4029: 'full' };
  const socket = (game, code, query) => {
    if (!location.protocol.startsWith('http')) return Promise.reject(fail('offline'));
    const ws = new WebSocket(`${location.origin.replace(/^http/, 'ws')}/rooms/${game}/${code}?${query}`);
    return within(new Promise((ok, no) => {
      ws.onmessage = e => { const m = JSON.parse(e.data); if (m.e === 'ok') ok({ ws, here: m.l, v: m.v }); };
      ws.onclose = e => no(fail(REASON[e.code] || 'offline')); ws.onerror = () => {};
    }), 8000, 'offline').catch(e => { ws.onclose = null; ws.close(); throw e; });
  };

  // One end of the talk between the host and one guest. It starts on the server and moves to a
  // direct line when there is one. `viaServer(message)` sends the slow way.
  // The words "I'm moving" ({"~":"moved"}) go last on the old way, and whatever arrives on the new
  // way waits until they have been heard. So nothing is lost and nothing overtakes.
  class Link {
    constructor({ guest, ordered, viaServer, hear, gone, moved, relay }) {
      Object.assign(this, { guest, ordered, viaServer, gone, moved, relay, direct: false, heardMove: false, early: [], heardAt: Infinity, work: Promise.resolve() });
      this.read = joiner(m => m['~'] ? this.arrange(m) : hear(m)); this.readDirect = raw => { this.heardAt = performance.now(); if (this.heardMove) this.read(raw); else this.early.push(raw); };
      const rest = directFailed + 120000 - performance.now();
      if (guest && !relay && globalThis.RTCPeerConnection) { if (rest > 0) this.patience = setTimeout(() => this.call(), rest); else this.call(); }
    }
    send(m) { if (!this.direct) return this.viaServer(m); if (this.ch.readyState === 'open') for (const s of split(m, PIECE)) this.ch.send(s); }
    prepare() {
      const pc = this.pc = new RTCPeerConnection({ iceServers: STUN });
      pc.onicecandidate = e => { if (e.candidate && !this.direct) this.viaServer({ '~': 'ice', v: e.candidate.toJSON() }); };
      pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') { directFailed = performance.now(); this.broke(); } };
      return pc;
    }
    use(ch) { this.ch = ch; ch.onmessage = e => this.readDirect(e.data); ch.onclose = () => this.broke(); ch.onopen = () => { if (this.guest) this.move(); else this.maybeFollow(); }; }
    // The guest calls. Steps run one after another, because each needs the one before it.
    then(fn) { this.work = this.work.then(() => this.pc && fn(this.pc)).catch(() => this.giveUp()); }
    call() {
      try { this.prepare(); this.use(this.pc.createDataChannel('game', { ordered: this.ordered })); } catch { return this.giveUp(); }
      this.then(async pc => { await pc.setLocalDescription(await pc.createOffer()); this.viaServer({ '~': 'offer', v: pc.localDescription.toJSON() }); });
      this.patience = setTimeout(() => { if (!this.direct) this.giveUp(); }, DIRECT_TRY);
    }
    arrange(m) {
      if (m['~'] === 'moved') { this.guestMoved = true; this.hearMove(); this.maybeFollow(); }
      else if (m['~'] === 'hi') { if (this.guest) this.met?.(); else this.viaServer({ '~': 'hi' }); }
      else if (m['~'] === 'ice') this.then(pc => pc.addIceCandidate(m.v).catch(() => {}));
      else if (m['~'] === 'answer' && this.guest) this.then(pc => pc.setRemoteDescription(m.v));
      else if (m['~'] === 'offer' && !this.guest && !this.relay && !this.pc && globalThis.RTCPeerConnection) {
        this.prepare().ondatachannel = e => this.use(e.channel);
        this.then(async pc => { await pc.setRemoteDescription(m.v); await pc.setLocalDescription(await pc.createAnswer()); this.viaServer({ '~': 'answer', v: pc.localDescription.toJSON() }); });
      } else if (m['~'] === 'nodirect' && !this.guest && !this.direct) this.giveUp();
    }
    // The guest moves first. The host follows only once the guest has, so they never part ways.
    move() { if (this.direct) return; clearTimeout(this.patience); this.viaServer({ '~': 'moved' }); this.direct = true; this.done(); }
    maybeFollow() { if (!this.guest && this.guestMoved && this.ch?.readyState === 'open') this.move(); }
    hearMove() { if (this.heardMove) return; this.heardMove = true; for (const raw of this.early.splice(0)) this.read(raw); this.done(); }
    done() { if (this.direct && this.heardMove) this.moved?.(); }
    serverGone() { if (this.direct) this.hearMove(); }   // "I'm moving" can't come any more
    giveUp() { clearTimeout(this.patience); if (this.direct) return; this.hangUp(); if (this.guest) this.viaServer({ '~': 'nodirect' }); }
    broke() { if (!this.pc) return; if (!this.direct) return this.giveUp(); this.hangUp(); this.gone(); }
    hangUp() { clearTimeout(this.patience); if (this.guest && this.direct && performance.now() - this.heardAt > 5000) directFailed = performance.now(); const pc = this.pc; this.pc = null; if (this.ch) this.ch.onclose = this.ch.onmessage = null; pc?.close(); }
  }

  const ours = (game, ordered, relay) => ({
    async host(code) {
      const key = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
      const links = new Map(), port = {}; let ws = null, closed = false, out = [];
      // Everything said in one go leaves as one message, because the server counts messages.
      const flush = () => { const list = out; out = []; if (list.length && ws?.readyState === 1) ws.send(JSON.stringify(list.map(o => ({ c: o.c, d: `[${o.d.join()}]` })))); };
      const post = (ids, m) => {
        if (!out.length) queueMicrotask(flush);
        for (const s of split(m, PIECE)) { const last = out.at(-1), same = last && last.c.join() === ids.join() && last.size < 30000; if (same) { last.d.push(s); last.size += s.length; } else out.push({ c: ids, d: [s], size: s.length }); if (out.reduce((n, o) => n + o.size, 0) > 30000) flush(); }
      };
      const drop = link => { if (links.delete(link.id)) { link.hangUp(); safely(() => port.onleave?.(link))(); } };
      const add = id => {
        const link = new Link({ ordered, relay, viaServer: m => post([id], m), hear: safely(m => port.onmsg?.(link, m)), gone: () => drop(link) });
        link.id = id; links.set(id, link); safely(() => port.onjoin?.(link))();
      };
      const attach = ({ ws: s, here }) => {
        ws = s; ws.send('ping');
        for (const link of [...links.values()]) if (!link.direct && !here.includes(link.id)) drop(link);
        ws.onmessage = e => {
          if (e.data === 'pong') return; const m = JSON.parse(e.data), link = links.get(m.c);
          if (m.e === 'join') add(m.c);
          else if (m.e === 'left') { if (link?.direct) link.serverGone(); else if (link) drop(link); }
          else if (link && m.d) { let list; try { list = JSON.parse(m.d); } catch { return; } if (Array.isArray(list)) for (const x of list) link.read(x); }
        };
        ws.onclose = e => { ws = null; if (closed) return; if (e.code === 4009) lost(); else again(); };
      };
      const lost = () => { closed = true; stop(); for (const link of links.values()) link.hangUp(); links.clear(); port.onlost?.(); };
      // Our internet blinked. The room is kept for us for a few seconds, and direct lines carry on.
      const again = async () => {
        for (const link of links.values()) link.serverGone();
        for (let i = 0; !closed; i++) {
          await new Promise(r => setTimeout(r, Math.min(5000, 300 * 2 ** i)));
          if (closed) return;
          try { const line = await socket(game, code, `role=host&key=${key}&v=${globalThis.VERSION?.mine ?? ''}`); if (closed) return line.ws.close(4000); return attach(line); } catch (e) { if (e.code === 'taken') return lost(); }
        }
      };
      attach(await socket(game, code, `role=host&key=${key}&v=${globalThis.VERSION?.mine ?? ''}`));
      const stop = every(4000, () => { if (ws?.readyState === 1) ws.send('ping'); });
      port.send = (to, m) => { const slow = []; for (const link of [].concat(to)) if (link.direct) link.send(m); else if (links.has(link.id)) slow.push(link.id); if (slow.length) post(slow, m); };
      // Skip anyone whose line is backed up, so they catch up instead of falling further behind.
      port.cast = m => port.send([...links.values()].filter(link => link.direct ? link.ch.bufferedAmount < 6000 : ws?.bufferedAmount < 20000), m);
      port.close = () => { flush(); closed = true; stop(); port.onlost = null; for (const link of links.values()) link.hangUp(); links.clear(); ws?.close(4000); };
      return port;
    },

    // The host may just be sending the link in another app, which stops their browser for a moment.
    // So give them a little time before saying that the room isn't there.
    async join(code) {
      for (const from = performance.now(); ; await new Promise(r => setTimeout(r, 800))) try { return await this.enter(code); }
      catch (e) { if (e.code !== 'away') throw e; if (performance.now() - from > 13000) throw fail('noroom'); }
    },
    async enter(code) {
      const { ws, v } = await socket(game, code, 'role=guest'), port = {}; let out = [], timer = null, closed = false;
      const flush = () => { clearTimeout(timer); timer = null; const list = out; out = []; if (list.length && ws.readyState === 1) ws.send(`[${list.join()}]`); };
      const post = m => { for (const s of split(m, PIECE)) { out.push(s); if (out.length > 1 && out.reduce((n, x) => n + x.length, 0) > 30000) flush(); } flush(); };
      const end = () => { if (closed) return; closed = true; link.hangUp(); ws.close(4000); port.onclose?.(); };
      const link = new Link({ guest: true, ordered, relay, viaServer: post, hear: safely(m => port.onmsg?.(m)), gone: end, moved: () => ws.close(4000) });
      ws.onmessage = e => { let list; try { list = JSON.parse(e.data); } catch { return; } if (Array.isArray(list)) for (const x of list) link.read(x); };
      ws.onclose = () => { if (link.direct) link.serverGone(); else end(); };
      port.send = m => { if (!closed) link.send(m); };
      // On the server's line, small updates share a message 25 times a second.
      port.fast = m => { if (closed) return; if (link.direct) return link.send(m); out.push(JSON.stringify(m)); timer ??= setTimeout(flush, 40); };
      port.close = () => { port.onclose = null; if (!closed) { flush(); end(); } };
      await within(new Promise(ok => { link.met = ok; post({ '~': 'hi' }); }), 4000, 'away').catch(e => { port.close(); throw e; });   // is anybody home?
      setTimeout(() => globalThis.VERSION?.meet(v), 1500);   // once we have a seat to come back to
      return port;
    },
  });

  // ---- the backup: PeerJS ----
  let library;
  const tag = globalThis.document?.currentScript, here = tag && new URL(tag.dataset.src ?? tag.src, location.href);   // data-src: see pack.mjs
  const load = () => library ??= new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = new URL('peerjs.min.js', here); s.onload = ok; s.onerror = () => { library = null; s.remove(); no(fail('offline')); }; document.head.append(s);
  });
  const peerError = e => fail({ 'unavailable-id': 'taken', 'peer-unavailable': 'noroom' }[e.type] || 'offline');
  const openPeer = async (id, options) => {
    await load();
    return within(new Promise((ok, no) => {
      const p = id ? new Peer(id, options) : new Peer(options);
      p.once('open', () => ok(p)); p.once('error', e => { p.destroy(); no(peerError(e)); });
    }), 12000, 'offline');
  };
  const backup = (game, ordered, options) => ({
    async host(code) {
      const p = await openPeer(`${game}-v1-${code}`, options), all = new Set(), port = { close: () => p.destroy() };
      port.send = (to, m) => { for (const c of [].concat(to)) if (c.open) for (const s of split(m, PIECE)) c.send(s); };
      port.cast = m => port.send([...all].filter(c => !(c.dataChannel?.bufferedAmount > 6000)), m);
      p.on('connection', c => {
        c.on('open', () => { all.add(c); port.onjoin?.(c); });
        c.on('data', joiner(safely(m => port.onmsg?.(c, m))));
        const gone = () => { if (all.delete(c)) port.onleave?.(c); }; c.on('close', gone); c.on('error', gone);
      });
      // Losing the introduction service does not stop the game, but newcomers need it back.
      p.on('disconnected', () => setTimeout(() => { if (!p.destroyed) p.reconnect(); }, 2500));
      p.on('error', e => { if (e.type === 'unavailable-id') { port.onlost?.(); p.destroy(); } });
      return port;
    },
    async join(code) {
      const p = await openPeer(null, options), c = p.connect(`${game}-v1-${code}`, { reliable: ordered, serialization: 'json' });
      const port = { send: m => { if (c.open) for (const s of split(m, PIECE)) c.send(s); }, close: () => { port.onclose = null; p.destroy(); } };
      port.fast = port.send;
      c.on('data', joiner(safely(m => port.onmsg?.(m))));
      try {
        await within(new Promise((ok, no) => { c.once('open', ok); p.on('error', e => no(peerError(e))); c.once('error', () => no(fail('offline'))); }), 14000, 'blocked');
      } catch (e) { p.destroy(); throw e; }
      c.on('close', () => port.onclose?.());
      return port;
    },
  });

  // A phone that dims its screen drops out of the game, so keep it awake while a room is open.
  // The browser lets go of this whenever you look at another app, so ask again when you return.
  let rooms = 0;
  const stayAwake = () => { if (rooms && document.visibilityState === 'visible') navigator.wakeLock?.request('screen').catch(() => {}); };
  globalThis.document?.addEventListener('visibilitychange', stayAwake);
  const counted = port => { rooms++; const close = port.close; port.close = () => { if (port.close !== close) { rooms--; port.close = close; } close(); }; return port; };

  // relay: true keeps everything on our server, so players never learn each other's addresses.
  // ordered: false lets a late message be overtaken, so one lost packet never holds up a fast game.
  // peer: options for PeerJS, only used by the backup.
  globalThis.ROOMS = (game, { ordered = true, peer = {}, relay = false } = {}) => {
    const first = ours(game, ordered, relay), second = backup(game, ordered, peer);
    const either = what => code => first[what](code).catch(e => { if (e.code !== 'offline' || relay) throw e; /* the backup links players directly */ return second[what](code); })
      .then(port => { globalThis.COUNT?.(what === 'host' ? 'room' : 'join', `${game}/${code}`); return counted(port); });
    return { host: either('host'), join: either('join') };
  };
  Object.assign(globalThis.ROOMS, { split, joiner });
}
if (typeof module !== 'undefined') module.exports = globalThis.ROOMS;
