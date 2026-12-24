const CACHE = 'ironpump-fitness-v8';
const FILES = ['./', './index.html', './face.js', './fitness.js', './plans.js', './demo.js', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.indexOf('ironpump-fitness-') === 0 && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Network first (always latest), cache only as offline fallback
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  // Face library and models: fixed version, so cache first
  if (e.request.url.indexOf('/npm/@vladmandic/face-api@1.7.14/') > -1) {
    e.respondWith(caches.open('ironpump-face-1.7.14').then(c => c.match(e.request).then(hit => hit ||
      fetch(e.request).then(res => { if (res.ok) c.put(e.request, res.clone()); return res; }))));
    return;
  }
  e.respondWith(
    fetch(e.request).then(res => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(c => c || caches.match('./index.html')))
  );
});
