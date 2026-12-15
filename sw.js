/* KKM Games service worker.
   - Precaches the app shell so the site opens offline.
   - Pages/JS/CSS: network first (you always get new code when online), cache as fallback.
   - Images/fonts: cache first, filled in as you play.
   - Backend calls (API + Socket.IO) are cross-origin and never touched. Online games need internet.
   Bump VERSION whenever you want every user to refresh the precache. */
const VERSION = 'kkm-v10';
const SHELL = `${VERSION}-shell`;
const RUNTIME = `${VERSION}-runtime`;

const PRECACHE = [
  './', 'index.html', 'offline.html', 'manifest.webmanifest', 'css/style.css',
  'js/config.js', 'js/api.js', 'js/sfx.js', 'js/games.js', 'js/pacman.js', 'js/memory.js', 'js/puzzle.js',
  'js/engine2048.js', 'js/hokage.js', 'js/guess.js', 'js/dojo.js', 'js/mp-games.js', 'js/mp.js', 'js/hk-panel.js',
  'js/ambient.js', 'js/events.js', 'js/app.js', 'js/notify.js', 'js/pwa.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-192.png', 'icons/maskable-512.png',
  'icons/logo-96.png', 'icons/apple-touch-icon.png', 'favicon.ico'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(SHELL).then(c => Promise.allSettled(PRECACHE.map(u => c.add(u)))).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => !k.startsWith(VERSION)).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function networkFirst(req, fallbackUrl) {
  try {
    const res = await fetch(req);
    if (res && res.ok) { const c = await caches.open(SHELL); c.put(req, res.clone()); }
    return res;
  } catch (err) {
    const hit = await caches.match(req, { ignoreSearch: true });
    if (hit) return hit;
    if (fallbackUrl) { const fb = await caches.match(fallbackUrl); if (fb) return fb; }
    return Response.error();
  }
}

async function cacheFirst(req) {
  const hit = await caches.match(req);
  if (hit) return hit;
  try {
    const res = await fetch(req);
    if (res && (res.ok || res.type === 'opaque')) { const c = await caches.open(RUNTIME); c.put(req, res.clone()); }
    return res;
  } catch (err) { return Response.error(); }
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Google Fonts: cache so the look survives offline
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(cacheFirst(req)); return;
  }
  // Everything else cross-origin (your backend, sockets, CDNs) goes straight to the network
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') { e.respondWith(networkFirst(req, 'offline.html')); return; }
  if (/\.(?:js|css|html|webmanifest|json)$/.test(url.pathname)) { e.respondWith(networkFirst(req)); return; }
  e.respondWith(cacheFirst(req));
});


// ---- Push notifications (sent by the backend) ----
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'KKM Games', {
    body: d.body || '',
    icon: 'icons/icon-192.png',
    badge: 'icons/favicon-48.png',
    tag: d.tag || 'kkm',
    data: { url: d.url || './index.html' }
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const target = new URL((e.notification.data && e.notification.data.url) || './index.html', self.registration.scope).href;
  e.waitUntil((async () => {
    const wins = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) {
      if (w.url.startsWith(self.registration.scope)) { await w.focus(); if ('navigate' in w) { try { await w.navigate(target); } catch {} } return; }
    }
    await clients.openWindow(target);
  })());
});
