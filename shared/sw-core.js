/* Shared service worker logic. Each game's own sw.js sets self.GAME and
   self.VERSION, then loads this file with importScripts('../shared/sw-core.js').

   Why each game keeps its own sw.js: a service worker only controls pages at or
   below its own folder. A worker in /pairs/ gives Pairs its own install and offline
   cache, separate from the other games.

   Caching:
   - Pages: network first, so updates show when online. The cache is the offline fallback.
   - Same-site files (icons, shared theme): served from cache at once, then refreshed
     in the background. A change to ../shared/ shows on the next open, with no
     version bump needed.
   - Other sites (Google Fonts): cache first.
   Bump VERSION in a game's sw.js only to throw its whole cache away. */

const CACHE_PREFIX = `webgames-${self.GAME}-`;   // all games share one origin, so names must not clash
const CACHE = CACHE_PREFIX + 'v' + self.VERSION;
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  '../shared/theme.css',
  '../shared/theme.js',
  ...(self.EXTRA || [])      // more files that this game needs offline, such as '../shared/puzzle.js'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // Delete only this game's old caches. Other games' caches live on the same origin.
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const put = (req, res) => {
  if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
  return res;
};

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); } return res; })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  const sameSite = new URL(req.url).origin === self.location.origin;
  if (sameSite) {
    const fresh = fetch(req).then(res => put(req, res));
    e.waitUntil(fresh.catch(() => {}));
    e.respondWith(caches.match(req).then(hit => hit || fresh));
    return;
  }

  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => put(req, res))));
});
