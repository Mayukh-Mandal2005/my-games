// Lets the games open without internet. After a visit to the main page, the browser runs this in
// the background: it saves one copy of every page, and hands it out when the internet is gone.
//
// Nobody gets stuck on an old version, because the internet always goes first: the saved copy is
// only used when the site can't be reached, or takes too long to answer.

// Every file with a fingerprint of what is in it. pack.mjs fills this in, so this script changes
// whenever a file does. The browser notices, and fetches just the files that are different.
const FILES = {};

const PATIENCE = 4000;                        // how long the internet gets before the saved copy steps in
const FOREVER = /\.(min\.js|woff2|bin)$/;     // these get a new name when they change, so a saved one is always right
const label = path => `${path}?${FILES[path]}`, labelOf = saved => { const { pathname, search } = new URL(saved.url); return pathname + search; };
const box = () => caches.open('games');

const fingerprint = async answer => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await answer.arrayBuffer()))].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');

// The new set replaces the old one only when it is complete. While an update is still on its way
// around the world, a file can come back in its old version. Then we stop here, keep the set we
// had, and the browser tries again on the next visit. What did arrive is not fetched twice.
async function save() {
  const copies = await box(), have = new Set((await copies.keys()).map(labelOf));
  for (const path of Object.keys(FILES)) {
    if (have.has(label(path))) continue;
    const answer = await fetch(path, { cache: 'no-cache' });
    if (!answer.ok || answer.redirected || await fingerprint(answer.clone()) !== FILES[path]) throw new Error(`${path} is not the version we expected`);
    await copies.put(label(path), answer);
  }
  await self.skipWaiting();   // safe while someone plays: their page already has all its code
}
async function tidy() {
  const copies = await box(), wanted = new Set(Object.keys(FILES).map(label));
  for (const saved of await copies.keys()) if (!wanted.has(labelOf(saved))) await copies.delete(saved);
  await self.registration.navigationPreload?.enable();   // so this script never slows a page down
  await self.clients.claim();
}
self.addEventListener('install', e => e.waitUntil(save()));
self.addEventListener('activate', e => e.waitUntil(tidy()));

async function answer(e, path) {
  const saved = async () => (await box()).match(label(path));
  if (FOREVER.test(path)) return await saved() || fetch(e.request);
  const live = (async () => await e.preloadResponse || fetch(e.request))();
  live.catch(() => {});
  try {
    const first = await Promise.race([live, new Promise((_, no) => setTimeout(no, PATIENCE))]);
    if (first.status < 500) return first;
  } catch { /* no internet, or hardly any */ }
  return await saved() || live;
}

self.addEventListener('fetch', e => {
  const { request } = e, url = new URL(request.url);
  // "no-store" is version.js asking what is really online, so it must not get a saved copy.
  if (request.method !== 'GET' || url.origin !== location.origin || request.cache === 'no-store') return;
  const path = url.pathname.replace(/(index)?\.html$/, '');
  if (path in FILES) e.respondWith(answer(e, path));
  // "/humbug" instead of "/humbug/": the server corrects that, and without internet we do.
  else if (request.mode === 'navigate' && path + '/' in FILES) e.respondWith(fetch(request).catch(() => Response.redirect(path + '/' + url.search)));
});
