const CACHE = 'workoutapp-v1';

const PRECACHE = [
  '/',
  '/index.html',
  '/css/main.css',
  '/js/app.js',
  '/js/db.js',
  '/js/data/exercises.js',
  '/js/data/program.js',
  '/js/modules/timer.js',
  '/js/modules/autofill.js',
  '/js/modules/progression.js',
  '/js/modules/plateCalc.js',
  '/js/modules/backup.js',
  '/js/modules/search.js',
  '/js/views/dashboard.js',
  '/js/views/workout.js',
  '/js/views/history.js',
  '/js/views/exerciseDetail.js',
  '/js/views/analytics.js',
  '/js/views/settings.js',
  '/js/views/raceCalendar.js',
  '/js/views/searchView.js',
  '/vendors/dexie.min.js',
  '/vendors/chart.umd.min.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(PRECACHE))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  // Only handle GET requests for same-origin resources
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== location.origin) return;

  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(response => {
        if (response && response.status === 200) {
          const clone = response.clone();
          caches.open(CACHE).then(cache => cache.put(event.request, clone));
        }
        return response;
      }).catch(() => {
        // For navigation requests, return index.html
        if (event.request.mode === 'navigate') {
          return caches.match('/index.html');
        }
      });
    })
  );
});
