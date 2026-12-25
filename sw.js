/* Offline: cache every app file on first visit. Bump VERSION on every release. */
const VERSION = 'akv-v9';
const FILES = ['./', './index.html', './style.css', './app.js', './modi.js', './strokes.js', './manifest.webmanifest',
  './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
  './fonts/NotoSansModi-Regular.ttf', './fonts/kp-deva-400.woff', './fonts/kp-deva-700.woff', './fonts/kp-latin-400.woff', './fonts/kp-latin-700.woff'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
const AUDIO = 'akv-audio'; // sound clips: kept across versions, fetched only when first played
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== VERSION && x !== AUDIO).map((x) => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.includes('/audio/')) {
    e.respondWith(caches.open(AUDIO).then(async (cache) => (await cache.match(e.request)) ||
      fetch(e.request).then((r) => { if (r && r.ok) cache.put(e.request, r.clone()); return r; })));
    return;
  }
  e.respondWith(caches.open(VERSION).then(async (cache) => {
    const hit = await cache.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request.url, { cache: 'no-cache' }).then((r) => { if (r && r.ok) cache.put(e.request, r.clone()); return r; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || (e.request.mode === 'navigate' ? await cache.match('./index.html') : null) || Response.error();
  }));
});
