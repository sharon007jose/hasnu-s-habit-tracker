// Offline support: serve from cache, refresh the cache in the background.
// Bump VERSION when you deploy changes so phones pick up the new files.
const VERSION = 'hh-v2';
const ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/app.js',
  'js/util.js',
  'js/db.js',
  'js/store.js',
  'js/ui.js',
  'js/quotes.js',
  'js/analysis.js',
  'js/notify.js',
  'js/pomodoro.js',
  'js/views/today.js',
  'js/views/habits.js',
  'js/views/sleep.js',
  'js/views/focus.js',
  'js/views/insights.js',
  'js/views/settings.js',
  'js/views/quotes.js',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const isNav = req.mode === 'navigate';
  e.respondWith(
    caches.open(VERSION).then(async (cache) => {
      const cached = await cache.match(isNav ? 'index.html' : req, { ignoreSearch: true });
      const network = fetch(req)
        .then((res) => {
          if (res.ok) cache.put(isNav ? 'index.html' : req, res.clone());
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const target = e.notification.tag === 'pomodoro' ? './#/focus' : './#/today';
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ('focus' in c) {
          c.navigate?.(target);
          return c.focus();
        }
      }
      return self.clients.openWindow(target);
    })
  );
});
