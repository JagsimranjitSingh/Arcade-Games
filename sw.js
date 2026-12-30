// MyTopScore Service Worker — caches core shell & assets, skips ad/analytics hosts
const CACHE_NAME = 'mytopscore-v4';
const CORE_SHELL = [
  '/',
  '/daily',
  '/manifest.json',
  '/assets/css/style.css',
  '/assets/js/main.js',
  '/assets/js/pwa.js',
  '/assets/js/share-score.js',
  '/assets/js/fp-sdk.js',
  '/assets/images/pwa-192x192.png',
  '/assets/images/pwa-512x512.png',
  '/assets/images/apple-touch-icon.png',
  '/data/games.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.allSettled(CORE_SHELL.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try { url = new URL(req.url); } catch (_) { return; }

  // Only cache same-origin requests; never touch AdSense, Funding Choices, Analytics, or CDNs
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/ads.txt') || url.pathname.startsWith('/robots.txt') || url.pathname.startsWith('/sitemap.xml')) {
    return;
  }

  // Network-first for HTML navigations and game scripts/styles so updates apply immediately
  const isGameAsset = url.pathname.startsWith('/games/') && /\.(js|css|json)$/i.test(url.pathname);
  if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html') || isGameAsset) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || (req.mode === 'navigate' ? caches.match('/') : undefined)))
    );
    return;
  }

  // Stale-while-revalidate for static local assets
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => cached);
      return cached || network;
    })
  );
});
