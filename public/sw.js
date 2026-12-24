// Bihar Local Cricket Scoring — service worker
// Kaam: app shell cache taaki net na ho to bhi website khule aur scoring queue chale.
// API kabhi cache nahi hoti — live score hamesha asal server se aayega.
const CACHE = 'blcs-shell-v27';
const SHELL = ['/', '/index.html', '/styles.css', '/app.js', '/livestream.js', '/pages.js', '/commentary.js', '/commentary.xml', '/features.js', '/favicon.svg',
  '/icon-192.png', '/icon-512.png', '/icon-maskable-512.png', '/apple-touch-icon.png', '/favicon.png', '/logo.png', '/manifest.webmanifest', '/demo-commentary.html', '/overlay.html'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.pathname.startsWith('/api/')) return; // API seedha network
  if (e.request.mode === 'navigate') {
    // Page: pehle network (naya design mile), net na ho to cache wala shell
    e.respondWith(fetch(e.request)
      .then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put('/index.html', copy)); return res; })
      .catch(() => caches.match('/index.html')));
    return;
  }
  // Static file: cache pehle, peeche network se taaza karke cache badlo
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => {
    const network = fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => hit);
    return hit || network;
  }));
});
