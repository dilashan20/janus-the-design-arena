/* JANUS PWA SERVICE WORKER — versioned, safe offline shell */
const CACHE_NAME = 'janus-shell-v8';
const CORE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './ux-enhancements.css',
  './admin-dashboard.css',
  './janus-liquid-glass.css',
  './janus-feature-suite.css',
  './janus-auth-upgrade.css',
  './janus-motion-ui.css',
  './janus-premium-redesign.css',
  './script.js',
  './janus-feature-suite.js',
  './ux-enhancements.js',
  './janus-motion-ui.js',
  './janus-premium-redesign.js',
  './manifest.webmanifest',
  './privacy.html',
  './assets/janus-shadow-entity.jpg',
  './assets/janus-founder-profile.webp',
  './assets/janus-prazha-profile.webp'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key.startsWith('janus-shell-') && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Network-first navigations ensure visitors see the latest published page.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then(response => {
        if (response && response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      }).catch(async () => {
        const cached = await caches.match(request, { ignoreSearch: true });
        if (cached) return cached;
        const shell = await caches.match('./index.html');
        return shell || new Response('JANUS is offline. Please reconnect and try again.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      })
    );
    return;
  }

  // Cache-first static assets make repeat visits faster; refresh cache in background.
  const cachedAsset = caches.match(request, { ignoreSearch: true });
  const refreshAsset = fetch(request).then(response => {
    if (response && response.ok && response.type === 'basic') {
      const copy = response.clone();
      caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
    }
    return response;
  }).catch(() => null);

  event.waitUntil(refreshAsset);
  event.respondWith(
    cachedAsset.then(cached => cached || refreshAsset)
      .then(response => response || new Response('JANUS asset unavailable offline.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      }))
  );
});
