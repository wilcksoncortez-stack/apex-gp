// Offline cache: the whole game works without a network once loaded.
const CACHE = 'apexgp-v43';
const ASSETS = [
  '/',
  '/index.html',
  '/styles.css',
  '/manifest.webmanifest',
  '/icon.svg',
  '/assets/gate.jpg',
  '/js/main.js',
  '/js/ui.js',
  '/js/game.js',
  '/js/gamepad.js',
  '/js/steer.js',
  '/js/touchwheel.js',
  '/js/radio.js',
  '/js/sim.js',
  '/js/db.js',
  '/js/tracks-geo.js',
  '/js/track.js',
  '/js/render.js',
  '/js/audio.js',
  '/js/net.js',
  '/js/story.js',
  '/js/career.js',
  '/js/career-ui.js',
  '/js/career-cinema.js',
  '/vendor/three.module.js',
  '/vendor/OrbitControls.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.startsWith('/socket.io/')) return;
  if (url.pathname.startsWith('/api/')) return;
  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
      }
      return res;
    }).catch(() => caches.match('/index.html'))),
  );
});
