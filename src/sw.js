/* Service worker: keeps the whole site in the browser so that it works offline.
 * build.js replaces the list below with every published file and a hash of its content; a new
 * version only downloads the files that changed (Stockfish and the puzzles rarely do).
 */
const FILES = {}; // path → content hash, filled in by build.js
const CACHE = 'betterchess';
const keyOf = path => new URL(path + '?v=' + FILES[path], self.registration.scope).href;

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then(cache => Promise.all(Object.keys(FILES).map(async path => {
    if (await cache.match(keyOf(path))) return;
    const response = await fetch(new URL(path, self.registration.scope), { cache: 'no-cache' });
    if (!response.ok) throw new Error(path + ': ' + response.status);
    await cache.put(keyOf(path), response);
  }))));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.open(CACHE).then(async cache => {
    const current = new Set(Object.keys(FILES).map(keyOf));
    for (const request of await cache.keys()) if (!current.has(request.url)) await cache.delete(request);
    await self.clients.claim();
  }));
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url), scope = self.registration.scope;
  if (event.request.method !== 'GET' || !url.href.startsWith(scope)) return;
  const path = url.href.slice(scope.length).split(/[?#]/)[0] || 'index.html';
  if (!FILES[path]) return;
  const cached = () => caches.open(CACHE).then(cache => cache.match(keyOf(path)));
  event.respondWith(path === 'index.html'
    /* the page itself: the latest version when online */
    ? fetch(event.request).catch(async () => (await cached()) || Response.error())
    : cached().then(response => response || fetch(event.request)));
});
