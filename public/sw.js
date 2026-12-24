// Bihar Local Cricket Scoring — service worker
// Kaam: app shell cache taaki net na ho to bhi website khule aur scoring queue chale.
// API kabhi cache nahi hoti — live score hamesha asal server se aayega.
// PAKKA NIYAM (25 Dec 2026): code file (JS/CSS/HTML) hamesha pehle network se
// aayegi, cache sirf offline ke liye hai. Purana cache-first + ignoreSearch
// phone par kharab purani JS chipka deta tha, isliye woh hata diya gaya hai.
const VERSION = '20261225-40-youtube-channel';
const CACHE = 'blcs-shell-v35';
const SHELL = ['/', '/index.html',
  '/styles.css?v=' + VERSION, '/app.js?v=' + VERSION, '/livestream.js?v=' + VERSION,
  '/pages.js?v=' + VERSION, '/commentary.js?v=' + VERSION, '/features.js?v=' + VERSION, '/matchflow.js?v=' + VERSION,
  '/commentary.xml', '/favicon.svg',
  '/icon-192.png', '/icon-512.png', '/icon-maskable-512.png', '/apple-touch-icon.png',
  '/favicon.png', '/logo.png', '/blc-award-badge.png', '/blc-award-trophy.png', '/manifest.webmanifest', '/demo-commentary.html', '/overlay.html'];

self.addEventListener('install', e => {
  // cache:'reload' — HTTP cache ko bypass karke bilkul taazi file lo
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // Saare purane cache delete, phir turant saare page apne kabze mein lo
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('message', e => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
});

const CODE = /\.(?:js|css|html|xml|webmanifest)$/;
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  if (e.request.mode === 'navigate' || CODE.test(url.pathname)) {
    // Code/page: pehle network (taazi file pakki), net na ho tabhi cache
    e.respondWith((e.request.mode === 'navigate' ? fetch(e.request) : fetch(e.request, { cache: 'no-cache' }))
      .then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true })
        .then(hit => hit || (e.request.mode === 'navigate' ? caches.match('/index.html') : Response.error()))));
    return;
  }
  // Tasveer/icon: cache pehle (tez khule), peeche network se taaza karo
  e.respondWith(caches.match(e.request).then(hit => {
    const network = fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => hit);
    return hit || network;
  }));
});
