// sw.js — Service Worker
// This file must be in the ROOT of Front-end (not in a subfolder)

const CACHE_NAME = 'zam-epi-alert-v1';

// Files to cache for offline use
const STATIC_ASSETS = [
  '/Front-end/html/index.html',
  '/Front-end/html/cholera.html',
  '/Front-end/html/water.html',
  '/Front-end/html/report.html',
  '/Front-end/html/map.html',
  '/Front-end/css/styles.css',
  '/Front-end/js/cholera.js',
  '/Front-end/js/water.js',
  '/Front-end/js/report.js',
  '/Front-end/js/firebase.js',
  '/Front-end/js/navbar.js',
  '/Front-end/js/chart.js',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap'
];

// INSTALL — cache all static assets
self.addEventListener('install', event => {
  console.log('Service Worker installing...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('Caching static assets');
        return cache.addAll(STATIC_ASSETS);
      })
  );
  self.skipWaiting();
});

// ACTIVATE — clean up old caches
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// FETCH — serve from cache when offline
self.addEventListener('fetch', event => {
  // Skip Firebase and Flask requests — they need live connection
  if (event.request.url.includes('firestore') ||
      event.request.url.includes('127.0.0.1:5000') ||
      event.request.url.includes('googleapis.com/identitytoolkit')) {
    return; // Let these go through normally
  }

  event.respondWith(
    caches.match(event.request)
      .then(cached => {
        // Return cached version OR fetch from network
        return cached || fetch(event.request)
          .catch(() => {
            // If both fail, show offline page for HTML requests
            if (event.request.destination === 'document') {
              return caches.match('/Front-end/html/index.html');
            }
          });
      })
  );
});