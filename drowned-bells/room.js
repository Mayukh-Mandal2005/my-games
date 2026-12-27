/* The Drowned Bells: the room two friends meet in. The work of connecting is in ../shared/net.js.
   One device holds the room open (the host) and the other joins, but both know the whole game (duel.js).
   So when either one refreshes, sleeps or loses its internet, the other keeps the game, opens the room
   again if it has to, and they carry on where they were. Nothing is sent while nobody does anything. */
const Room = (() => {
  const D = typeof Duel !== 'undefined' ? Duel : require('./duel.js');
  const MS = { answer: 7000, welcome: 9000, knock: 3000, settle: 500, probe: 60000, giveUp: 180000 };
  const wait = ms => new Promise(r => setTimeout(r, ms)), oops = code => Object.assign(new Error(code), { code });
  const newCode = () => Array.from({ length: 5 }, () => 'BCDFGHJKLMNPQRSTVWXZ'[Math.floor(Math.random() * 20)]).join('');

  class Room {
    // state: opening, waiting (nobody has joined yet), on, away (the friend is gone), lost (we are looking for the room), dead (we gave up)
    // want: { house, target, inviter } what this player chose. on: status(s), over(why), game(), act(a), set(S), walk(m), save()
    constructor({ net, code, want, tok, saved, on }) {
      Object.assign(this, { net, code: code || newCode(), fresh: !code, want, tok, on, port: null, host: false, friend: null, friendTok: null, state: 'opening', closed: false, hopping: false, timer: null, knocker: null });
      const d = saved && D.unpack(saved); this.duel = d ? this.seatAt(d) : null;
    }
    seatAt(d) {
      return new D.Game(d, m => { this.say(m); this.on.save(); }, { act: a => { this.on.save(); this.on.act(a); }, set: S => { this.on.save(); this.on.set(S); }, game: () => { this.on.save(); this.on.game(); } });
    }
    saved() { return this.duel && Object.assign(this.duel.pack(), { seat: this.duel.seat }); }
    set(s) { if (this.closed || this.state === s) return; this.state = s; this.on.status(s); }
    get here() { return this.host ? this.friend != null : !!this.port; }

    // ---------- Coming in ----------
    async open() {
      this.set('opening'); if (this.duel) this.on.game();
      try { await this.enter(); } catch (e) { if (!this.closed) { if (this.duel && !FINAL.includes(e.code)) this.hop(); else this.end(e.code || 'offline'); } }
    }
    // Join the room. If nobody holds it, hold it ourselves, so an old link always works.
    async enter() {
      let create = this.fresh;
      for (let i = 0; i < 6 && !this.closed; i++) {
        if (!create) try { return await this.join(); } catch (e) { if (e.code !== 'noroom') throw e; }
        if (this.closed) return;
        try { return this.hold(await this.net.host(this.code)); } catch (e) { if (e.code !== 'taken') throw e; if (this.fresh) this.code = newCode(); else create = false; }
      }
      if (!this.closed) throw oops('offline');
    }
    hold(p) {
      if (this.closed) return p.close();
      Object.assign(this, { port: p, host: true, friend: null, fresh: false });
      p.onmsg = (c, m) => this.fromGuest(c, m); p.onleave = c => { if (c === this.friend) this.gone(); };
      p.onlost = () => { if (this.port === p) this.hop(); };                                   // somebody else holds the room now
      this.set(this.duel ? 'away' : 'waiting'); this.on.save();
    }
    async join() {
      const p = await this.net.join(this.code); if (this.closed) return p.close();
      const d = await new Promise((ok, no) => {
        const fail = code => { clearTimeout(t); p.close(); no(oops(code)); }, t = setTimeout(() => fail('offline'), MS.welcome);
        p.onmsg = m => { if (m.t === 'no') fail(m.why); else if (m.t === 'bye') fail('noroom'); else if (m.t === 'welcome') { clearTimeout(t); ok(D.unpack(m.d)); } };
        p.onclose = () => fail('offline');
        p.send({ t: 'hello', tok: this.tok, want: this.want, d: this.duel && this.duel.pack() });
      });
      if (this.closed || !d) { p.close(); throw oops('offline'); }
      Object.assign(this, { port: p, host: false, friend: null, fresh: false });
      p.onmsg = m => this.hear(m); p.onclose = () => { if (this.port === p) this.hop(); };
      if (!this.duel) { this.duel = this.seatAt(d); this.on.save(); this.on.game(); }
      else if (d.g === this.duel.g && d.seat !== this.duel.seat) this.duel.become(d);
      else this.duel.merge(d);
      this.set('on');
    }

    // ---------- Holding the room ----------
    fromGuest(c, m) {
      if (m.t === 'hello') return this.greet(c, m);
      if (c === this.friend) this.hear(m);
    }
    greet(c, m) {
      if (this.friend != null && this.friend !== c) {
        if (m.tok && m.tok === this.friendTok) this.port.send(this.friend, { t: 'no', why: 'elsewhere' });   // the same friend, from a new page
        else {                                                                                  // is the one we know still there?
          if (this.knocker) return this.port.send(c, { t: 'no', why: 'full' });
          this.knocker = c; this.port.send(this.friend, { t: 'ping' });
          setTimeout(() => { if (this.knocker !== c) return; this.knocker = null; this.friend = null; if (this.port && this.host) this.greet(c, m); }, MS.knock); return;
        }
      }
      this.friend = c; this.friendTok = m.tok; this.quiet();
      const d = D.unpack(m.d); let begun = false;
      if (!this.duel) { this.duel = this.seatAt(d || this.deal(m.want)); begun = true; }
      else if (d && (d.g > this.duel.g || d.g === this.duel.g && d.n > this.duel.n)) this.duel.merge(d);
      this.port.send(c, { t: 'welcome', d: this.duel.pack() });
      if (begun) { this.on.save(); this.on.game(); } this.set('on');
    }
    // A new game. Each gets the house they like, unless both like the same one. The one who sent the link sets the length.
    deal(theirs) {
      const all = ['marrow', 'vey', 'ondry'], a = this.want.house, w = theirs && typeof theirs === 'object' ? theirs : {}, b = all.includes(w.house) && w.house !== a ? w.house : all.find(h => h !== a);
      const target = w.inviter && !this.want.inviter ? w.target === 5 ? 5 : 12 : this.want.target;
      return D.Game.fresh([a, b], target, 0);
    }
    gone() { this.friend = null; this.quiet(); this.set('away'); }

    // ---------- Talking ----------
    say(m) { if (!this.port) return; if (this.host) { if (this.friend == null) return; this.port.send(this.friend, m); } else this.port.send(m); if (m.t !== 'ok' && m.t !== 'bye') this.expect(); }
    // Small, frequent and replaceable: where the soldier is walking right now. (net.js keeps the names z and ~ for itself.)
    walk(m) { if (!this.port || this.state !== 'on') return; if (this.host) this.port.cast(m); else this.port.fast(m); }
    hear(m) {
      this.quiet(); if (this.host && this.knocker) { this.port.send(this.knocker, { t: 'no', why: 'full' }); this.knocker = null; }
      if (m.t === 'bye') return this.host ? this.gone() : this.hop();
      if (m.t === 'no') return this.end(m.why);
      this.set('on');
      if (m.t === 'ping' || m.t === 'a' || m.t === 'u' || m.t === 's') this.say({ t: 'ok' });
      if (m.t === 'w') { if (!this.duel.myTurn && Array.isArray(m.at) && m.at.length === 2 && m.at.every(Number.isFinite)) this.on.walk({ id: m.id, at: m.at }); return; }
      if (m.t === 'again') { if (this.host && m.g === this.duel.g && this.duel.S.winner != null) this.again(Number.isInteger(m.seed) && m.seed > 0 && m.seed < 2e9 ? m.seed : 0); return; }
      this.duel.hear(m);
    }
    // Everything that matters gets an answer. No answer: their screen may be off, or the line is dead.
    expect() { if (this.timer == null) this.timer = setTimeout(() => { this.timer = null; if (this.closed) return; if (this.host) this.set('away'); else this.hop(); }, MS.answer); }
    quiet() { clearTimeout(this.timer); this.timer = null; }
    // Ask whether the friend is there. For when the page wakes up, or a turn takes long.
    check() { if (this.state === 'on') this.say({ t: 'ping' }); }
    // The next game, for both. The host makes it, so the two never make a different one each.
    again(seed) { if (this.host) this.duel.again(seed); else this.say({ t: 'again', g: this.duel.g, seed: seed || 0 }); }

    // ---------- Losing each other ----------
    async hop() {
      if (this.hopping || this.closed) return; this.hopping = true; this.quiet(); this.knocker = null;
      const p = this.port; this.port = null; this.host = false; this.friend = null; p && p.close(); this.set('lost'); await wait(MS.settle);
      for (let t0 = Date.now(), i = 0; !this.closed && Date.now() - t0 < MS.giveUp; i++) {
        try { await this.enter(); this.hopping = false; return; } catch (e) { if (FINAL.includes(e.code)) { this.hopping = false; return this.end(e.code); } }
        await wait(Math.min(8000, MS.settle * 2 ** i));
      }
      this.hopping = false; this.set('dead');
    }
    bye() { if (this.port) { if (this.host) { if (this.friend != null) this.port.send(this.friend, { t: 'bye' }); } else this.port.send({ t: 'bye' }); } }
    leave() { if (this.closed) return; this.bye(); this.closed = true; this.quiet(); const p = this.port; this.port = null; if (p) setTimeout(() => p.close(), 150); }
    end(why) { if (this.closed) return; this.leave(); this.on.over(why); }
  }
  const FINAL = ['full', 'elsewhere'];
  Room.MS = MS; return Room;
})();
if (typeof module !== 'undefined') module.exports = Room;
