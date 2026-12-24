// Which version of a game this page runs. pack.mjs writes it into every page when the site is
// published, and it changes only when the game's code does. Two friends can meet on different
// versions when an update lands between their visits, and this sorts that out.
{
  const mine = globalThis.document?.documentElement?.dataset?.version;
  // The version a visitor would get right now.
  const latest = async () => {
    try { return (await (await fetch(location.pathname, { cache: 'no-store' })).text()).match(/<html[^>]* data-version="(\w+)"/)?.[1]; } catch { /* offline: carry on as we are */ }
  };
  const note = text => {
    document.getElementById('version-note')?.remove();
    const box = document.createElement('div'); box.id = 'version-note'; box.setAttribute('role', 'status'); box.textContent = text;
    box.style.cssText = 'position:fixed;z-index:99;left:50%;top:max(10px,env(safe-area-inset-top));transform:translateX(-50%);width:max-content;max-width:min(92vw,430px);padding:10px 16px;border-radius:12px;background:#17131f;color:#fff;font:600 15px/1.35 system-ui,sans-serif;text-align:center;cursor:pointer;box-shadow:0 4px 18px #0006';
    box.onclick = () => box.remove(); setTimeout(() => box.remove(), 9000); document.body.append(box);
  };
  // We have just joined a room, and its host runs `theirs`. If our page is the old one, a refresh gets
  // the new one and goes straight back to the same seat. If the host's is, only the host can refresh.
  const meet = async theirs => {
    if (!mine || !theirs || mine === theirs) return;
    const now = await latest(); let tried;
    try { tried = sessionStorage.getItem('version-tried'); if (now) sessionStorage.setItem('version-tried', now); } catch { tried = now; }   // refresh once, never in circles
    if (now && now !== mine && tried !== now) return location.reload();
    note('This room was opened before the game’s latest update. If something looks wrong, ask the host to refresh the page.');
  };
  // Pile Up's tower is shared and updates at once, so say when this page has fallen behind it.
  const check = async () => { const now = mine && await latest(); if (now && now !== mine) note('This game just got an update. Refresh the page when you’re ready.'); };
  globalThis.VERSION = { mine, meet, check };
}
