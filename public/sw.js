// Bihar Local Cricket Scoring — service worker
// Kaam: app shell cache taaki website turant khule aur net na ho to bhi chale.
// API kabhi cache nahi hoti — live score hamesha asal server se aayega.
//
// SPEED NIYAM (26 Dec 2026, Affu ki shikayat par): pehle har code file har baar
// network se aati thi, isliye home-screen app slow khulta tha. Ab:
//  - ?v= wali code file (JS/CSS/logo): cache-first, exact URL match. Har deploy
//    par version badalta hai, isliye purani file chipak hi nahi sakti — naya
//    version = naya URL = network se taazi file. (Purana glitch ignoreSearch
//    se tha, woh yahan bilkul nahi hai.)
//  - Page (navigation): cache se turant khulo, peeche network se taaza karo.
//    Naya deploy aaye to naya service worker install hokar ek baar reload
//    kar deta hai (index.html ka force-update), isliye purana page atka nahi rehta.
//  - Bina version wali file (commentary.xml, manifest, tasveer): cache-first
//    + peeche taaza (stale-while-revalidate).
const VERSION = '20261226-42-nau-feature';
const CACHE = 'blcs-shell-v37';
const SHELL = ['/', '/index.html',
  '/styles.css?v=' + VERSION, '/app.js?v=' + VERSION, '/livestream.js?v=' + VERSION,
  '/pages.js?v=' + VERSION, '/commentary.js?v=' + VERSION, '/features.js?v=' + VERSION, '/matchflow.js?v=' + VERSION, '/newfeatures.js?v=' + VERSION,
  '/commentary.xml', '/favicon.svg', '/logo.png?v=' + VERSION,
  '/icon-192.png', '/blc-award-badge.png', '/blc-award-trophy.png', '/manifest.webmanifest'];

self.addEventListener('install', e => {
  // cache:'reload' — HTTP cache ko bypass karke bilkul taazi file lo.
  // Ek file fail ho jaye to poora install na ruke, isliye allSettled.
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.allSettled(SHELL.map(u => c.add(new Request(u, { cache: 'reload' })))))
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

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  // Page khulna: cache se turant (app jaisa fast), peeche network se taaza.
  if (e.request.mode === 'navigate') {
    e.respondWith(caches.match('/index.html').then(hit => {
      const network = fetch(e.request).then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => { c.put('/index.html', copy.clone()); c.put('/', copy); });
        }
        return res;
      }).catch(() => hit);
      return hit || network;
    }));
    return;
  }

  // Version wali file: cache-first exact match (naya version = naya URL).
  if (url.searchParams.has('v')) {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    })));
    return;
  }

  // Baaki sab (tasveer, xml, manifest): cache pehle, peeche network se taaza.
  e.respondWith(caches.match(e.request).then(hit => {
    const network = fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => hit);
    return hit || network;
  }));
});
