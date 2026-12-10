// Notlarım service worker — uygulamanın çevrimdışı açılmasını sağlar.
const CACHE = 'notlarim-v2.0.0';
const ASSETS = [
  './',
  'index.html',
  'styles.css',
  'js/main.js', 'js/util.js', 'js/store.js', 'js/logic.js', 'js/parse.js', 'js/sync.js', 'js/ui.js',
  'js/tasks-ui.js', 'js/settings.js', 'js/views/common.js', 'js/views/today.js', 'js/views/tasks.js',
  'js/views/calendar.js', 'js/views/habits.js', 'js/views/goals.js', 'js/views/journal.js', 'js/views/focus.js',
  'js/views/matrix.js', 'js/views/stats.js', 'js/views/review.js', 'js/views/notes.js',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Aynı kökenli istekler: önce ağ (güncel kalsın), olmazsa önbellek.
// GitHub API isteklerine karışmaz.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('index.html')))
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./');
  }));
});
