// The player's looks. Every finished match gives one egg to crack open, and in it is a new shell, pattern,
// face or hat to wear. What somebody owns is kept in their own browser. The drawings are in faces.js.
var EGG = globalThis.EGG || (globalThis.EGG = {});
{
  const RARE = ['', 'Common', 'Rare', 'Legendary'], FIRST = [2, 7]; // the very first egg always has a hat in it
  const store = {
    get(k, or) { try { return JSON.parse(localStorage.getItem('re-' + k)) ?? or; } catch { return or; } },
    set(k, v) { try { localStorage.setItem('re-' + k, JSON.stringify(v)); } catch { /* storage blocked */ } },
  };
  // Every look there is, as [part, number, name, rarity]. Rarity 0 is what everybody starts with.
  const ALL = EGG.PARTS.flatMap((part, a) => part.items.map(([i, name, rare]) => ({ id: a + ':' + i, part: a, i, name, rare })));
  EGG.closet = {
    all: ALL, eggs: () => Math.max(0, store.get('eggs', 0) | 0), give() { store.set('eggs', this.eggs() + 1); },
    owned() { const own = new Set(store.get('own', [])); return ALL.filter(x => !x.rare || own.has(x.id)); },
    // Somebody who played before there was anything to collect keeps the look they had.
    keep(face) { if (store.get('own', null)) return; store.set('own', ALL.filter(x => x.rare && face?.[x.part] === x.i).map(x => x.id)); },
    // What comes out of an egg: always something new. A winner has better chances.
    roll(have, won, rnd = Math.random) {
      const left = ALL.filter(x => x.rare && !have.has(x.id)); if (!left.length) return null;
      if (!have.size) { const hat = FIRST[Math.floor(rnd() * FIRST.length)]; return left.find(x => x.part === 4 && x.i === hat); }
      const odds = won ? [0, 50, 35, 15] : [0, 72, 24, 4]; let n = rnd() * left.reduce((a, x) => a + odds[x.rare], 0);
      return left.find(x => (n -= odds[x.rare]) < 0) || left.at(-1);
    },
    open(won) { const own = store.get('own', []), got = this.roll(new Set(own), won); store.set('eggs', Math.max(0, this.eggs() - 1)); if (got) store.set('own', [...own, got.id]); return got; },
    random() { const mine = this.owned(); return EGG.PARTS.map((_, a) => { const some = mine.filter(x => x.part === a); return some[Math.floor(Math.random() * some.length)].i; }); },
  };
  if (typeof document === 'undefined') { if (typeof module !== 'undefined') module.exports = EGG; } else {
    const $ = id => document.getElementById(id), C = EGG.closet, play = (n, x) => EGG.sound.play(n, x);
    const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
    let face = null, wear = () => {}, taps = 0, won = false;
    // ---- choosing what to wear ----
    function rows() {
      const mine = new Set(C.owned().map(x => x.id)); $('lookNow').innerHTML = EGG.face(face); $('lookCount').textContent = `You have ${mine.size} of ${ALL.length} looks. Finish a match to hatch another.`;
      $('looks').replaceChildren(...EGG.PARTS.map((part, a) => el('div', {}, el('h3', { textContent: part.name }), el('div', { className: 'looks' }, ...ALL.filter(x => x.part === a).sort((x, y) => mine.has(y.id) - mine.has(x.id)).map(x => {
        const have = mine.has(x.id), b = el('button', { type: 'button', className: 'look' + (have ? '' : ' locked'), disabled: !have, title: have ? x.name : 'Not hatched yet', innerHTML: EGG.face(face.map((n, k) => k === a ? x.i : n)) });
        b.setAttribute('aria-label', have ? x.name : 'Not hatched yet'); b.setAttribute('aria-pressed', face[a] === x.i);
        b.onclick = () => { face = face.map((n, k) => k === a ? x.i : n); play('pop'); wear(face); const at = [...document.querySelectorAll('.looks')].map(r => r.scrollLeft); rows(); document.querySelectorAll('.looks').forEach((r, i) => { r.scrollLeft = at[i]; }); }; return b;
      })))));
    }
    C.choose = (now, then) => { face = [...now]; wear = then; rows(); $('lookBox').showModal(); };
    $('lookRandom').onclick = () => { face = C.random(); play('pop'); wear(face); rows(); };
    $('lookDone').onclick = () => $('lookBox').close();
    // ---- cracking an egg open: three taps ----
    function fresh() {
      taps = 0; $('hatchHead').textContent = 'Tap to crack it'; $('hatchNote').textContent = ''; $('hatchEgg').className = 'closed'; $('hatchEgg').innerHTML = EGG.mystery(0); $('hatchEgg').disabled = false;
      $('hatchWear').hidden = true; $('hatchLater').textContent = 'Later'; $('hatchLater').onclick = () => $('hatchBox').close();
    }
    C.hatch = (now, winner, then) => { face = [...now]; won = winner; wear = then; fresh(); if (!$('hatchBox').open) $('hatchBox').showModal(); };
    C.shut = () => { for (const id of ['hatchBox', 'lookBox']) if ($(id).open) $(id).close(); };
    $('hatchEgg').onclick = () => {
      taps++; const b = $('hatchEgg'); if (taps < 3) { play('crack'); b.innerHTML = EGG.mystery(taps); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); return; }
      const got = C.open(won); b.disabled = true; $('hatchLater').textContent = C.eggs() ? 'Open another' : 'Keep it for later'; $('hatchLater').onclick = () => C.eggs() ? fresh() : $('hatchBox').close();
      if (!got) { b.innerHTML = EGG.face(face, { crown: true }); $('hatchHead').textContent = 'You have every look!'; return; }
      const look = face.map((n, k) => k === got.part ? got.i : n); play('hatch'); if (got.rare === 3) setTimeout(() => play('win'), 500);
      b.className = 'open rare' + got.rare; b.innerHTML = EGG.face(look); $('hatchHead').textContent = got.name + '!'; $('hatchNote').textContent = `${RARE[got.rare]} ${EGG.PARTS[got.part].name.toLowerCase()}`;
      $('hatchWear').hidden = false; $('hatchWear').onclick = () => { face = look; wear(face); play('pop'); if (C.eggs()) fresh(); else $('hatchBox').close(); };
    };
    for (const id of ['hatchBox', 'lookBox']) $(id).addEventListener('click', e => { if (e.target === $(id)) $(id).close(); });
  }
}
