/* Sanchaya Smart — Offline-First Service Worker */
const CACHE_NAME = 'sanchaya-smart-v1.1.1';
const OFFLINE_URL = '/offline.html';

const PRECACHE_ASSETS = [
  '/',
  '/index.html',
  '/offline.html',
  '/manifest.webmanifest',
  '/assets/css/sanchaya.css',
  '/assets/js/sanchaya-shell.js',
  '/assets/icons/icon.svg',
  '/assets/icons/icon-192.png',
  '/assets/icons/icon-512.png',
  '/assets/icons/icon-maskable-512.png',
  '/assets/icons/apple-touch-icon.png',
  '/assets/img/hero-rural-family.svg',
  '/SchemeFinder%20%26%20SpamDetector/index.html',
  '/SchemeFinder%20%26%20SpamDetector/style.css',
  '/SchemeFinder%20%26%20SpamDetector/script.js',
  '/SchemeFinder%20%26%20SpamDetector/schemes.json',
  '/savings-jar/index.html',
  '/savings-jar/style.css',
  '/savings-jar/script.js',
  '/What-if%20Simulator/frontend/emergency_simulator.html',
  '/What-if%20Simulator/frontend/emergency_simulator.css',
  '/What-if%20Simulator/frontend/emergency_simulator.js',
  '/What-if%20Simulator/frontend/sim-bridge.js',
  '/income%20and%20expense/index.html',
  '/income%20and%20expense/style.css',
  '/income%20and%20expense/planner-logic.js',
  '/income%20and%20expense/script.js',
  '/Finance_explained/finance.css',
  '/Finance_explained/finance_explained_home.html',
  '/Finance_explained/finance_explained_category.html',
  '/Finance_explained/finance_explained_explanation.html'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return Promise.all(
        PRECACHE_ASSETS.map(function (url) {
          return cache.add(url).catch(function () {
            // Keep installing even if one optional asset fails
            return null;
          });
        })
      );
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) {
          return caches.delete(k);
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // API requests: network-first; cache GET /api/schemes for offline discovery
  if (url.origin === self.location.origin && url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(req).then(function (res) {
        if (res.ok && url.pathname === '/api/schemes') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(req, clone); });
        }
        return res;
      }).catch(function () {
        if (url.pathname === '/api/schemes') {
          return caches.match(req).then(function (cached) {
            return cached || new Response(JSON.stringify({ offline: true }), {
              status: 503,
              headers: { 'Content-Type': 'application/json' }
            });
          });
        }
        return new Response(JSON.stringify({ offline: true, error: 'Offline mode' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' }
        });
      })
    );
    return;
  }

  // HTML navigations: network-first with cache fallback & offline.html
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(function (res) {
        if (res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(req, clone); });
        }
        return res;
      }).catch(function () {
        return caches.match(req, { ignoreSearch: true }).then(function (cached) {
          return cached || caches.match(OFFLINE_URL);
        });
      })
    );
    return;
  }

  // Same-origin static assets: cache-first + background refresh
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req, { ignoreSearch: true }).then(function (cached) {
        const networkFetch = fetch(req).then(function (res) {
          if (res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then(function (cache) { cache.put(req, clone); });
          }
          return res;
        }).catch(function () {
          return cached;
        });
        return cached || networkFetch;
      })
    );
    return;
  }

  // Cross-origin optional assets (e.g., Google Fonts): cache-first, fail silently
  event.respondWith(
    caches.match(req).then(function (cached) {
      if (cached) return cached;
      return fetch(req).then(function (res) {
        if (res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(req, clone); });
        }
        return res;
      }).catch(function () {
        return new Response('', { status: 204 });
      });
    })
  );
});
