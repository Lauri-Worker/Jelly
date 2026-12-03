// Service worker: caches the app (incl. the Stockfish engine) so it starts fast and works offline.
// Bump VERSION whenever app files change so users get the update.
const VERSION = 'jelly-v1';
const ASSETS = [
  './', 'index.html', 'manifest.webmanifest',
  'css/style.css', 'css/pieces.css',
  'js/app.js', 'js/board.js', 'js/engine.js', 'js/review.js',
  'vendor/chess.js', 'data/openings.json',
  'engine/stockfish-18-lite-single.js', 'engine/stockfish-18-lite-single.wasm',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return; // chess.com API: always network
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => {
      const net = fetch(e.request).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(e.request, copy));
        }
        return res;
      });
      if (hit) {
        net.catch(() => {});
        return hit; // cache first, refresh in background
      }
      return net;
    }),
  );
});
