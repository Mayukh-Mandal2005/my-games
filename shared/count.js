// Private play counts, for the owner of the site only. It sends the name of the game and one of
// four words, and nothing about the player: no cookie, no id, no name.
//   open  the page was opened        room  a room for friends was started
//   play  someone stayed a minute    join  a friend came into a room
{
  const first = location.pathname.split('/')[1] ?? '', game = !first || first.includes('.') ? 'home' : first;
  const store = (kind, key, value) => { try { const s = globalThis[kind]; return value === undefined ? s.getItem(key) : s.setItem(key, value); } catch { return null; } };
  const send = (w, once) => {
    if (!location.protocol.startsWith('http') || store('localStorage', 'peak.mine') === '1') return;   // the owner's own devices
    if (once) { if (store('sessionStorage', `peak.${w}.${once}`)) return; store('sessionStorage', `peak.${w}.${once}`, '1'); }   // a refresh is not a new room
    try { navigator.sendBeacon('/api/count', JSON.stringify({ g: game, w })); } catch {}
  };
  globalThis.COUNT = send;
  send('open');

  // "Played" means a minute on screen after touching or pressing something.
  if (game !== 'home') {
    let touched = false, seen = 0;
    const touch = () => { touched = true; };
    addEventListener('pointerdown', touch, { capture: true, passive: true }); addEventListener('keydown', touch, { capture: true });
    const timer = setInterval(() => {
      if (touched && document.visibilityState === 'visible' && (seen += 5) >= 60) { clearInterval(timer); send('play'); }
    }, 5000);
  }
}
