// The Install button, and saving the games for when there is no internet (sw.js does the saving).
export function createApp({ button, help, ready }) {
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  // An iPad says it is a Mac, but no Mac has a touch screen.
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);

  // It is about 2 MB, once. Someone who asked their phone to save data only gets it with the app.
  const save = () => {
    navigator.serviceWorker?.register('sw.js').catch(() => { /* the site works the same without it */ });
    if (installed) navigator.storage?.persist?.().catch(() => {});   // so the browser doesn't clear it to make room
  };
  const start = () => { if (installed || !navigator.connection?.saveData) save(); };
  if (document.readyState === 'complete') start(); else addEventListener('load', start);
  navigator.serviceWorker?.ready.then(() => { ready.hidden = false; });

  // Android and computers tell us when the site can be installed, and then ask the question themselves.
  let ask = null;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; button.hidden = false; });
  addEventListener('appinstalled', () => { ask = null; button.hidden = true; save(); });
  // iPhones and iPads never do. There it is a choice in the browser's Share menu, so we show where.
  if (apple && !installed) button.hidden = false;
  button.addEventListener('click', () => {
    if (!ask) return help.showModal();
    ask.prompt(); ask = null; button.hidden = true;   // it can only ask once; the browser tells us when it may again
  });
  help.addEventListener('click', (e) => { if (e.target === help) help.close(); });
}
