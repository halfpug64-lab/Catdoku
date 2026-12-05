/* Catdoku offline support. Every file the game needs is stored on install, and
   requests are answered from that store first, so the game runs with no internet.
   Bump VERSION whenever any file changes: the next online visit downloads the new
   set in the background, and the game opens with it from the launch after that. */
const VERSION = 'catdoku-v5';
const FILES = [
  './',
  'index.html',
  'engine.js',
  'tutorial.js',
  'manifest.webmanifest',
  'icon-180.png',
  'icon-512.png',
  'icon-maskable-512.png',
  'fonts/fredoka-latin.woff2',
  'fonts/nunito-latin.woff2'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('catdoku-') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    // Opening the app (or any page in its folder) always gets the stored game.
    const hit = req.mode === 'navigate'
      ? (await cache.match('index.html')) || (await cache.match('./'))
      : await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      return new Response('Offline', { status: 503, statusText: 'Offline' });
    }
  })());
});
