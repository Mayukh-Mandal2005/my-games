// The rules of the shared pile: who died where, which camps are open, who reached the top.
// It knows nothing about networks or databases. The Cloudflare server and the offline mode
// both wrap this class, and a move to another host only needs a new wrapper.
var PU = globalThis.PU || (globalThis.PU = {});
{
  const { level, sim } = PU;
  const MAX_IN_ROOM = 140;
  // Fewest bodies that can possibly get anyone through each kind of room.
  const NEEDS = { chimney: 2, beds: 1, saws: 0, beams: 3, stomper: 4, cliff: 1 };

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
      this.dust = saved?.dust ?? [];         // where crumbled bodies lay: someone may just have stood on one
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
      if (cause === 'spike') for (let i = pile.length - 1; i >= 0; i--) if (pile[i].cause === 'spike' && Math.abs(pile[i].x - body.x) < .35 && Math.abs(pile[i].y - body.y) < .28) gone.push(this.crumble(pile, i));
      if (pile.length >= MAX_IN_ROOM) { // a full room loses its least useful body, so the newest one always counts
        const least = Math.min(...pile.map(b => b.cause === 'spike' ? b.held : Infinity)); if (least === Infinity) return null;
        gone.push(this.crumble(pile, pile.findIndex(b => b.cause === 'spike' && b.held === least)));
      }
      pile.push(body); this.deaths++;
      return { body, room: spot.room, gone };
    }

    crumble(pile, i) { const [b] = pile.splice(i, 1); this.dust.push({ x: b.x, y: b.y }); if (this.dust.length > 200) this.dust.shift(); return b.id; }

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
    export() { return { piles: this.piles, camps: this.camps, tops: this.tops, deaths: this.deaths, next: this.next, dust: this.dust }; }
  }

  PU.Pile = Pile; PU.NEEDS = NEEDS;
}
