/* صور إلى PDF — service worker: أوفلاين بعد أول فتح */
var CACHE = 'sowar-v1';
var FILES = ['./', 'index.html', 'styles.css', 'app.js', 'vendor/pdf-lib.min.js',
  'fonts/cairo-400.woff2', 'fonts/cairo-600.woff2', 'fonts/cairo-700.woff2',
  'icon.svg', 'manifest.webmanifest', 'privacy.html', 'licenses.html'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then(function (hit) {
    return hit || fetch(e.request).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
      return res;
    }).catch(function () { return caches.match('index.html'); });
  }));
});
