// The rules of the shared pile: who died where, which camps are open, who reached the top.
// It knows nothing about networks or databases. The Cloudflare server and the offline mode
// both wrap this class, and a move to another host only needs a new wrapper.
var PU = globalThis.PU || (globalThis.PU = {});
{
  const { level, sim } = PU;
  const MAX_IN_ROOM = 140;
  // Fewest bodies that can possibly get anyone through each kind of room.
  const NEEDS = { chimney: 2, beds: 1, saws: 0, beams: 3, stomper: 4, cliff: 1 };

  // A short list, so nobody finds the worst words lying in the tower. Extend it as you need.
  const BAD = /f+u+c*k|sh[i1]t|b[i1]tch|cunt|n[i1]gg|f[a4]gg?[o0]t|r[a4]pe|wh[o0]re|slut|p[o0]rn|nazi|hitler|ch[u]+t[i1]y|b?h?ench[o0]d|m[a4]d[a4]rch|bh?[o0]sd|r[a4]nd[i1]|g[a4]{1,2}ndu|l[a4]ud[ae]|h[a4]r[a4]mi/i;
  const cleanName = n => {
    const s = String(n ?? '').normalize('NFKC').replace(/[^\p{L}\p{N}\p{M} ._'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12).trim();
    return !s || BAD.test(s.replace(/[ ._'-]/g, '')) ? 'Nobody' : s;
  };

  class Pile {
    // saved: what export() gave earlier for the same day
    constructor(day, rooms, saved) {
      this.day = day;
      this.tower = level.build(day, rooms);
      this.piles = saved?.piles ?? this.tower.rooms.map(() => []);
      this.camps = saved?.camps ?? [null];   // camps[r] = who opened room r
      this.tops = saved?.tops ?? [];         // everyone who reached the top, in order
      this.deaths = saved?.deaths ?? 0;
      this.next = saved?.next ?? 1;
    }
    get open() { return this.camps.length - 1; }

    // Lays a body down. Returns { body, gone } or null if it can't have happened.
    die(who, at, cause) {
      if (![at?.x, at?.y].every(Number.isFinite) || typeof cause !== 'string') return null;
      if (at.x < 0 || at.x > level.W || at.y < 0 || at.y > this.tower.height) return null;
      const spot = sim.lay(this.tower, this.piles, at, cause);
      if (!spot || spot.room > this.open) return null;
      const pile = this.piles[spot.room], gone = [];
      const body = { id: this.next++, x: spot.x, y: spot.y, cause, name: who.name, look: who.look, owner: who.id, held: 0 };
      // Two bodies never lie in the same spot: the older one crumbles.
      if (cause === 'spike') for (let i = pile.length - 1; i >= 0; i--) if (pile[i].cause === 'spike' && Math.abs(pile[i].x - body.x) < .35 && Math.abs(pile[i].y - body.y) < .28) gone.push(...pile.splice(i, 1).map(b => b.id));
      if (pile.length >= MAX_IN_ROOM) return null;
      pile.push(body); this.deaths++;
      return { body, room: spot.room, gone };
    }

    // Counts the climbers each body held up. Your own bodies don't count for you.
    thank(who, ids) {
      const rooms = new Set();
      if (Array.isArray(ids)) for (const id of new Set(ids.slice(0, 60))) this.piles.forEach((pile, r) => { const b = pile.find(e => e.id === id); if (b && b.owner !== who.id) { b.held++; rooms.add(r); } });
      return [...rooms];
    }

    reach(who, room, now) {
      if (room === this.tower.rooms.length) {
        if (this.open !== room - 1 || !this.enough(room - 1) || this.tops.some(t => t.owner === who.id)) return null;
        const top = { name: who.name, look: who.look, owner: who.id, at: now };
        if (this.tops.length < 500) this.tops.push(top);
        return { top, place: this.tops.length };
      }
      if (room !== this.open + 1 || room > this.tower.rooms.length || !this.enough(room - 1)) return null;
      const camp = { name: who.name, look: who.look, owner: who.id, at: now };
      this.camps.push(camp);
      return { camp, room };
    }
    enough(room) { return this.piles[room].length >= NEEDS[this.tower.rooms[room].kind]; }

    heldBy(id) { let n = 0; for (const pile of this.piles) for (const b of pile) if (b.owner === id) n += b.held; return n; }
    export() { return { piles: this.piles, camps: this.camps, tops: this.tops, deaths: this.deaths, next: this.next }; }
  }

  PU.Pile = Pile; PU.cleanName = cleanName; PU.NEEDS = NEEDS;
}
