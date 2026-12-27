// Private play counts, for the owner of the site only (see them on /owner/). No cookie, no internet
// address. Two kinds of news go out:
//
// 1. Daily totals: the name of the game and one of four words.
//      open  the page was opened, on a phone or a computer      room  a room for friends was started
//      play  someone stayed a minute                            join  a friend came into a room
//    COUNT(word, once) sends one; `once` stops a refresh from being counted twice.
// 2. Who played what: the player's name in the game, alone or in a room, and for how long. It goes
//    out once a game has begun, and again with the new time when they stop or look away.
{
  const first = location.pathname.split('/')[1] ?? '', game = !first || first.includes('.') ? 'home' : first;
  const store = (kind, key, value) => { try { const s = globalThis[kind]; return value === undefined ? s.getItem(key) : s.setItem(key, value); } catch { return null; } };
  const post = (path, news) => {
    if (!location.protocol.startsWith('http') || store('localStorage', 'peak.mine') === '1') return;   // the owner's own devices
    try { navigator.sendBeacon(path, JSON.stringify({ g: game, ...news })); } catch {}
  };
  let room = false;
  const send = (w, once) => {
    if (w === 'room' || w === 'join') room = true;
    if (once) { if (store('sessionStorage', `peak.${w}.${once}`)) return; store('sessionStorage', `peak.${w}.${once}`, '1'); }   // a refresh is not a new room
    post('/api/count', { w, ...w === 'open' && { d: matchMedia('(pointer: coarse)').matches ? 'phone' : 'computer' } });
  };
  globalThis.COUNT = send;
  send('open');

  if (game !== 'home') {
    // Most games say which screen is showing in data-screen. The others have a start screen called "title".
    const app = document.querySelector('[data-screen]'), title = document.getElementById('title');
    const screen = () => app ? app.dataset.screen : title && !title.hidden ? 'home' : 'game';
    let touched = false, seen = 0, visit = null, time = 0, told = 0, away = false;
    const touch = () => { touched = true; };
    addEventListener('pointerdown', touch, { capture: true, passive: true }); addEventListener('keydown', touch, { capture: true });

    // The visit's number is random and forgotten with the page. It only lets the time be corrected.
    const tell = () => { if (visit && time > told) { told = time; post('/api/played', { i: visit, n: globalThis.NAME?.last || globalThis.NAME?.() || '', r: room, s: time }); } };
    setInterval(() => {
      if (!touched || document.visibilityState !== 'visible') return;
      if ((seen += 5) === 60) send('play');   // "played" means a minute on screen after touching or pressing something
      // Waiting for friends is not playing (Rotten Egg calls its waiting room "carton").
      if (['home', 'lobby', 'carton'].includes(screen())) return;
      time += 5; visit ??= Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');
      if (!told || time - told >= 300) tell();
    }, 5000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') tell(); });
    addEventListener('pagehide', tell);
    // Back on the start screen: that visit is over, and the next game is a new one.
    new MutationObserver(() => {
      if (screen() !== 'home') { away = true; return; }
      if (away) { tell(); visit = null; time = told = 0; room = away = false; }
    }).observe(app ?? title ?? document.body, { attributes: true, attributeFilter: ['data-screen', 'hidden'] });
  }
}
