// The room: who we are connected to, and whose browser runs the match.
//   Host:  runs NR.Game and sends the terrace to everyone 20 times a second.
//   Guest: sends its controls to the host, and guesses ahead with NR.Guest (see sync.js).
// If the host leaves, the next player in line becomes the host and carries on.
var NR = globalThis.NR || (globalThis.NR = {});
{
  const wait = ms => new Promise(r => setTimeout(r, ms)), copy = o => JSON.parse(JSON.stringify(o));
  const WHY = {
    noroom: 'That room is not open. Check the code, or create your own room.', full: 'That room is full.', removed: 'The host removed you from that room.',
    offline: 'Could not connect. Check your internet. If it works, we are very busy right now, so try again later.', blocked: 'Your network blocked the connection. Try mobile data or another Wi-Fi.',
  };
  // Small notes in this browser. Storage can be blocked, so nothing depends on it.
  const keep = NR.keep = {
    get(k, s = 'localStorage') { try { return JSON.parse(window[s].getItem('nr-' + k)); } catch { return null; } },
    set(k, v, s = 'localStorage') { try { window[s].setItem('nr-' + k, JSON.stringify(v)); } catch { /* storage blocked */ } },
  };
  // A timer in a worker keeps its pace when the host looks at another tab.
  const every = (ms, fn) => {
    try {
      const url = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${ms})`], { type: 'text/javascript' })), w = new Worker(url); let plain;
      w.onmessage = fn; w.onerror = () => { plain ??= setInterval(fn, ms); }; return () => { w.terminate(); clearInterval(plain); URL.revokeObjectURL(url); };
    } catch { const t = setInterval(fn, ms); return () => clearInterval(t); }
  };
  const newCode = () => Array.from({ length: 5 }, () => 'BCDFGHJKLMNPQRSTVWXZ'[Math.floor(Math.random() * 20)]).join('');

  NR.Room = class {
    // o: { profile(): {name, k}, info(view), left(reason), lost(yes), fx }   what the screens want to hear about
    constructor(o) {
      this.o = o; this.me = null; this.code = null; this.info = null; this.solo = false;
      this.game = null; this.guest = null; this.port = null; this.conns = null;          // game when we host, guest when we do not
      this.clock = 0; this.carry = 0; this.heard = 0; this.hopping = false; this.told = ''; this.toldAt = 0; this.seenEvent = 0;
      setInterval(() => { if (!this.guest || !this.port || this.hopping) return; if (performance.now() - this.heard > 6500) this.hop(); else this.ping(); }, 1000);
      addEventListener('pagehide', () => this.sayBye());
      addEventListener('pageshow', e => { if (e.persisted && this.code) location.reload(); });
    }
    token() { return this.tok ||= keep.get('tok', 'sessionStorage') || (t => (keep.set('tok', t, 'sessionStorage'), t))(Math.random().toString(36).slice(2) + Date.now().toString(36)); }
    send(m) { if (this.game) this.game.handle(this.me, m); else this.port?.send(m); }
    gotInfo(s) { if (!this.me || this.info && s.v < this.info.v) return; const old = this.info; this.info = s; if (this.code) keep.set('last', { code: this.code, me: this.me, info: s }, 'sessionStorage'); this.o.info(s, old); }

    // ---------------- hosting ----------------
    boot(game) { this.game = game; this.guest = null; this.clock = performance.now(); this.carry = 0; this.seenEvent = game.w.n - 1; game.stepOn = this.o.fx; }
    // The host's clock. Called every frame, and by the timer when the tab is hidden.
    run() {
      const g = this.game; if (!g) return; const now = performance.now(); this.carry += Math.min(250, now - this.clock) * .06; this.clock = now;
      if (this.me) g.handle(this.me, { t: 'i', ...NR.input });
      while (this.carry >= 1) {
        this.carry--; for (const c of g.w.folk) { c.px = c.x; c.py = c.y; }
        g.tick(); if (this.game !== g) return;
        if (this.port && this.conns?.size && g.w.t % 3 === 0) this.port.cast({ t: 's', s: NR.pack(g.w) });
      }
    }
    host(port, from) { // `from` is the last view we had, when we take over from a host who left
      const world = this.guest?.w, conns = this.conns = new Map(), heard = new Map(), latest = new Map(), banned = new Set(); this.port = port;
      const game = new NR.Game((id, m) => { if (id === this.me) this.gotInfo(copy(m.s)); else { const c = conns.get(id); if (c !== undefined) port?.send(c, m); } });
      this.boot(game); if (from) game.adopt(copy(from), world, this.me, this.token()); else this.me = game.add({ ...this.o.profile(), tok: this.token() }).id;
      this.seenEvent = game.w.n - 1;
      const idOf = c => { for (const [id, x] of conns) if (x === c) return id; }, lose = id => { conns.delete(id); game.leave(id); }, over = () => this.game !== game; // late messages must not touch whatever runs next
      game.onkick = p => { if (p.tok) banned.add(p.tok); const c = conns.get(p.id); if (c !== undefined) port?.send(c, { t: 'no', why: 'removed' }); conns.delete(p.id); };
      if (port) {
        port.onmsg = (c, m) => {
          if (over()) return; heard.set(c, Date.now());
          if (m.t === 'hello') {
            if (idOf(c)) return; if (banned.has(m.tok)) return port.send(c, { t: 'no', why: 'removed' });
            let p = game.players.find(p => p.tok && p.tok === m.tok) || game.players.find(p => p.id === m.id && !p.tok && !p.bot && !p.on); // somebody coming back?
            if (p) p.tok = m.tok; else p = game.add({ name: m.name, k: m.k, tok: String(m.tok) });
            if (!p) return port.send(c, { t: 'no', why: 'full' });
            conns.set(p.id, c); if (!p.on) game.back(p.id); port.send(c, { t: 'welcome', id: p.id, s: game.view() }); game.dirty = true; return;
          }
          const id = idOf(c); if (!id) return;
          if (m.t === 'ping') return port.send(c, { t: 'pong', at: m.at });
          if (m.t === 'i') { if (m.n < (latest.get(c) || 0)) return; latest.set(c, m.n); } // an old one that was overtaken on the way
          if (m.t === 'bye') lose(id); else game.handle(id, m);
        };
        port.onleave = c => { if (over()) return; const id = idOf(c); if (id) lose(id); };
        port.onlost = () => { if (over()) return; this.stopHost(); this.hop(); }; // someone else holds this room now, or the relay dropped us: come back as a player
      }
      this.stopTimer?.(); this.stopTimer = every(25, () => {
        if (document.hidden) { NR.controls.release(); NR.controls.read(null); this.run(); }
        if (!over()) for (const [id, c] of conns) if (Date.now() - (heard.get(c) || 0) > 12000) lose(id);
      });
      game.flush();
    }
    stopHost() { this.stopTimer?.(); this.stopTimer = null; this.game = this.conns = null; }

    // ---------------- joining ----------------
    async connect() {
      const port = await NR.net().join(this.code); this.port = port; let s;
      await new Promise((ok, no) => {
        const bad = why => { clearTimeout(t); port.close(); no(Object.assign(new Error(why), { code: why })); }, t = setTimeout(() => bad('offline'), 9000);
        port.onmsg = m => { if (m.t === 'no') bad(m.why); if (m.t === 'welcome') { clearTimeout(t); this.me = m.id; s = m.s; ok(); } };
        port.onclose = () => bad('offline'); port.send({ t: 'hello', ...this.o.profile(), tok: this.token(), id: this.me });
      });
      this.game = null; this.guest = new NR.Guest(this.me); this.seenEvent = -1; this.heard = performance.now();
      port.onmsg = m => this.message(m); port.onclose = () => { if (this.port === port) this.hop(); }; this.info = null; this.gotInfo(s); this.ping();
    }
    message(m) {
      this.heard = performance.now(); if (!this.guest) return;
      if (m.t === 's') { try { this.guest.news(m.s, this.heard); } catch { /* a garbled update: the next one is 50 ms away */ } if (this.seenEvent < 0 && this.guest.w) this.seenEvent = this.guest.w.ev.at(-1)?.[0] || 0; }
      else if (m.t === 'v') this.gotInfo(m.s); else if (m.t === 'pong') this.guest.pong(this.heard - m.at); else if (m.t === 'bye') this.hop(); else if (m.t === 'no') this.quit(WHY[m.why]);
    }
    ping() { if (this.guest && this.port) this.port.send({ t: 'ping', at: performance.now() }); }
    tellHost(now) { // at once when something changes, and ten times a second regardless
      const i = NR.input, s = [i.x, i.y, i.j, i.s, Math.round(i.a / 40)].join(), gap = now - this.toldAt; if (!this.port || gap < (s === this.told ? 100 : 28)) return;
      this.told = s; this.toldAt = now; this.port.fast({ t: 'i', n: Math.round(now), ...i });
    }
    // The host has gone. Everyone looks for a new one; the next player in line becomes it.
    async hop() {
      if (this.hopping || this.solo || !this.code) return; this.hopping = true;
      const last = this.info, room = this.code, done = () => { this.hopping = false; this.o.lost(false); }; this.port?.close(); this.port = null; if (!last) { this.hopping = false; return this.quit(WHY.offline); }
      const line = last.players.filter(p => p.on && !p.bot && p.id !== last.host).map(p => p.id), at = line.indexOf(this.me), rank = at < 0 ? line.length : at, t0 = Date.now();
      this.o.lost(true); await wait(500); // let the old host's connection close first
      while (Date.now() - t0 < 60000 && this.code === room) {
        try { await this.connect(); return done(); } catch (e) {
          if (['full', 'removed'].includes(e.code)) { done(); return this.quit(WHY[e.code]); }
          if (e.code === 'noroom' && Date.now() - t0 > rank * 4000) try { const p = await NR.net().host(room); if (this.code !== room) { p.close(); return done(); } this.host(p, last); return done(); } catch { /* somebody was quicker: join them */ }
        }
        await wait(700);
      }
      done(); if (this.code === room) this.quit(WHY.offline);
    }

    // ---------------- coming and going ----------------
    reset() { this.info = this.me = this.code = null; this.guest = null; this.solo = false; }
    playAlone(bots) { this.reset(); this.stopHost(); this.solo = true; this.host(null); for (let i = 0; i < bots; i++) this.game.add({ bot: true }); this.game.start(); }
    // Opens a new room, or joins one. Returns '' when it worked, otherwise what went wrong, in words for the player.
    // link: they came by an invite link. If its room has gone quiet (whoever sent it is still in another app),
    // we open it ourselves, and they join us when they are back.
    async enter(code, link = false) {
      this.reset(); this.code = code || newCode();
      try {
        let open = !code; if (code) try { await this.connect(); } catch (e) { if (!link || e.code !== 'noroom') throw e; open = true; }
        if (open) for (let i = 0; ; i++) try { const p = await NR.net().host(this.code); this.stopHost(); this.host(p); this.game.add({ bot: true }); this.game.add({ bot: true }); break; } catch (e) { if (e.code !== 'taken' || i > 3) throw e; if (link) { await this.connect(); break; } this.code = newCode(); }
        return '';
      } catch (e) { this.port?.close(); this.port = null; this.reset(); return WHY[e.code] || WHY.offline; }
    }
    // After a refresh: straight back into the room we were in.
    comeBack(code) { const was = keep.get('last', 'sessionStorage'); if (was?.code !== code || !was.info) return false; this.code = code; this.me = was.me; this.info = was.info; this.hop(); return true; }
    sayBye() { if (this.conns) for (const [, c] of this.conns) this.port?.send(c, { t: 'bye' }); else this.port?.send({ t: 'bye' }); }
    quit(why = '') { this.sayBye(); const p = this.port; this.port = null; this.stopHost(); setTimeout(() => p?.close(), 200); this.reset(); keep.set('last', null, 'sessionStorage'); this.o.left(why); }
  };
}
