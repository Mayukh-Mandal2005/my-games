// Computer players. They use the same messages as people, and as Aunty they only use what a person could see.
var WY = globalThis.WY || (globalThis.WY = {});
{
  const { SPOTS, GATE, FLOOR, rnd, pick, path, at, inside } = WY;
  const NAMES = ['Biscuit', 'Pickle', 'Waffle', 'Mango', 'Noodle', 'Samosa', 'Pudding', 'Chutney', 'Turnip'];
  WY.addBot = g => { const used = new Set(g.players.map(p => p.name)); return g.add({ name: NAMES.find(n => !used.has(n)) || 'Guest', av: Math.floor(Math.random() * WY.LOOKS), bot: true }); };
  const SIGHT = 520;

  WY.Bots = class {
    constructor(game) { this.g = game; this.m = new Map(); }
    tick() {
      const g = this.g; if (g.phase !== 'play') { this.m.clear(); return; }
      const now = g.now();
      for (const p of g.players) {
        if (!p.bot || p.cid < 0) continue;
        let b = this.m.get(p.id); if (!b || b.role !== p.role) this.m.set(p.id, b = { role: p.role, wait: now + rnd(600, 3500), sus: new Map(), seen: new Set(), todo: p.tasks.map(t => t.s), skill: rnd(.7, 1.25), start: now });
        const c = g.chars[p.cid]; if (!c || c.gone) continue;
        if (p.role === 'aunty') this.hunt(p, b, c, now); else if (p.role === 'crasher') this.sneak(p, b, c, now); else this.help(p, b, c, now);
      }
    }
    go(p, c, to) { this.g.handle(p.id, { t: 'mv', p: [c.x, c.y], q: path(c.x, c.y, ...to), d: -1 }); }

    sneak(p, b, c, now) {
      const g = this.g, ev = g.ev;
      if (ev && b.ev !== ev) { b.ev = ev; b.react = now + rnd(400, 1700); b.miss = Math.random() < .1; b.over = ev.end + rnd(0, 1300); }
      if (b.ev && now > b.react && now < b.over && !b.miss) {
        if (b.ev.k === 'dance') { if (!c.dance) g.handle(p.id, { t: 'dance', on: true }); b.wait = now + 200; return; }
        if (b.ev.k === 'photo') { if (c.q.length) g.handle(p.id, { t: 'mv', p: [c.x, c.y], d: -1 }); b.wait = now + 300; return; }
      }
      if (c.dance && now > (b.jig || 0)) g.handle(p.id, { t: 'dance', on: false });
      if (c.q.length || now < b.wait) return;
      if (b.going) { b.going = false; b.wait = now + (b.job ? rnd(4000, 6500) : rnd(900, 5000)); if (b.floor) { b.floor = false; b.jig = now + rnd(2000, 5000); b.wait = b.jig; g.handle(p.id, { t: 'dance', on: true }); } return; }
      const left = p.tasks.filter(t => !t.done), rush = (g.end - now) < 14000 * (left.length + 1);
      b.going = true; b.job = false;
      if (!rush && Math.random() < .42) { const r = Math.random(); b.floor = r < .3; return this.go(p, c, b.floor ? inside(FLOOR) : r < .8 ? inside(pick(SPOTS)) : [c.x + rnd(-250, 250), c.y + rnd(-200, 200)]); }
      b.job = true; this.go(p, c, left.length ? inside(SPOTS[pick(left).s]) : inside({ ...GATE, rx: 60, ry: 25 }));
    }

    hunt(p, b, c, now) {
      if (c.stun || now < (b.think || 0)) return; b.think = now + 250;
      const g = this.g, ev = g.ev, seen = [];
      g.chars.forEach((o, i) => { if (!g.sp[i] && !o.gone && !g.vip.includes(i) && Math.abs(o.x - c.x) < SIGHT && Math.abs(o.y - c.y) < SIGHT * .65) seen.push(i); });
      const add = (i, n) => b.sus.set(i, (b.sus.get(i) || 0) + n * b.skill * rnd(.5, 1.2));
      for (const [s, till] of Object.entries(g.mess)) { const key = s + ':' + till; if (b.seen.has(key)) continue; b.seen.add(key); const near = seen.filter(i => at(g.chars[i], SPOTS[s])); for (const i of near) add(i, 2.6 / Math.sqrt(near.length)); if (!near.length) b.look = SPOTS[s]; }
      if (ev && now - ev.at > 1900) for (const i of seen) { const o = g.chars[i]; if (ev.k === 'dance' && !o.dance) add(i, .2); if (ev.k === 'photo' && o.moving) add(i, .4); }
      for (const i of seen) for (const x of g.pings) if (x.c === i && now - x.at < 4000 && !b.seen.has(x)) { b.seen.add(x); add(i, .9); }
      if (g.chars[b.after]?.gone || g.vip.includes(b.after)) b.after = undefined;
      const spare = g.patience > 1, fresh = g.round === 1 && g.players.filter(q => !q.bot).length === 1, late = (now - b.start) / (g.cfg.secs * 1000), need = (spare ? 2.5 : 3.6) - late * .9 + (fresh ? .9 : 0); // easier on somebody new, playing alone
      if (b.after === undefined && now - b.start > (fresh ? 24000 : 9000)) { let top = need; for (const i of seen) if ((b.sus.get(i) || 0) > top) { top = b.sus.get(i); b.after = i; } }
      if (b.after !== undefined) {
        const o = g.chars[b.after];
        if (Math.hypot(o.x - c.x, o.y - c.y) < 85) { if (ev?.k !== 'dark') { const t = b.after; b.after = undefined; b.sus.delete(t); g.handle(p.id, { t: 'acc', c: t }); b.wait = now + 1200; } } else this.go(p, c, [o.x, o.y]);
        return;
      }
      if (b.look) { this.go(p, c, [b.look.x, b.look.y + 40]); b.look = null; b.wait = now + 2500; return; }
      if (c.q.length || now < b.wait) return;
      const s = pick([...SPOTS, FLOOR, GATE]); this.go(p, c, [s.x + rnd(-120, 120), s.y + rnd(20, 90)]); b.wait = now + rnd(2500, 6000);
    }

    help(p, b, c, now) { // caught players point at somebody now and then; they know no more than Aunty does
      if (c.q.length || now < b.wait) return; b.wait = now + rnd(1500, 5000); const g = this.g;
      if (Math.random() < .2) { const near = g.chars.map((o, i) => i).filter(i => !g.sp[i] && !g.chars[i].gone && Math.hypot(g.chars[i].x - c.x, g.chars[i].y - c.y) < 200); if (near.length) return g.handle(p.id, { t: 'point', c: pick(near) }); }
      this.go(p, c, inside(pick(SPOTS)));
    }
  };
}
if (typeof module !== 'undefined') module.exports = WY;
