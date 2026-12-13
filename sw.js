/* Catdoku offline support. Every file the game needs is stored on install, and
   requests are answered from that store (pages try the network first), so the game runs with no internet.
   Bump VERSION here and CATDOKU_VERSION in index.html whenever any file changes. The next online
   launch gets the new page, and the release notes popup shows once for that version
   (add an entry to RELEASE_NOTES in index.html). */
const VERSION = 'catdoku-v11';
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
    // Opening the app tries the network first (up to 3 seconds) so an update shows
    // on the next launch, then falls back to the stored game when offline.
    if (req.mode === 'navigate') {
      try {
        const res = await Promise.race([
          fetch(req, { cache: 'no-cache' }),
          new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 3000))
        ]);
        if (res.ok) { cache.put('index.html', res.clone()); return res; }
      } catch (err) {}
      const stored = (await cache.match('index.html')) || (await cache.match('./'));
      if (stored) return stored;
    }
    const hit = await cache.match(req, { ignoreSearch: true });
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
