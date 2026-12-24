// Remembers, in this browser only, which game was played and when, so the home page can offer it again.
// Every game loads this file. It counts as played after the first tap or key.
(() => {
  const id = location.pathname.split('/').filter((part) => part && part !== 'index.html').pop();
  const note = () => {
    removeEventListener('pointerdown', note, true);
    removeEventListener('keydown', note, true);
    try {
      const played = JSON.parse(localStorage.getItem('site-played')) || {};
      played[id] = Date.now();
      localStorage.setItem('site-played', JSON.stringify(played));
    } catch { /* private window or full storage: nothing is remembered */ }
  };
  if (!id) return;
  addEventListener('pointerdown', note, true);
  addEventListener('keydown', note, true);
})();
