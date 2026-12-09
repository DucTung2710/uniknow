// Deep Learning THPT — Offline Service Worker (PWA Module 8)
// Network-first for app shell & bundles; never intercepts Vite dev modules (/src/*, /@*, /node_modules/*).
const CACHE_NAME = 'deep_learning_thpt_v6';
const STATIC_ASSETS = [
  '/favicon.ico',
  '/manifest.json',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch(() => undefined);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      const staleKeys = keys.filter((key) =>
        key !== CACHE_NAME &&
        (key.startsWith('deep_learning_thpt_') || key.startsWith('g10_universe_'))
      );
      await Promise.all(staleKeys.map((key) => caches.delete(key)));
      await self.clients.claim();

      // Existing tabs may contain unsaved answers: let users choose when to reload.
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Never intercept Vite dev modules, source files, private protected routes, or backend API calls
  if (
    url.hostname === 'challenges.cloudflare.com' ||
    url.pathname.startsWith('/cdn-cgi/') ||
    url.pathname.startsWith('/auth/') ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/answer-pdfs/') ||
    url.pathname.startsWith('/chat-uploads/') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/node_modules/') ||
    url.pathname === '/sw.js' ||
    url.searchParams.has('t') ||
    url.searchParams.has('v') ||
    url.searchParams.has('import')
  ) {
    return;
  }

  // Network-first for HTML documents/navigation so UI updates always appear immediately
  if (request.mode === 'navigate' || request.headers.get('accept')?.includes('text/html')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && url.origin === self.location.origin) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request).then((res) => res || caches.match('/index.html')))
    );
    return;
  }

  // Network-first for JS/CSS app bundles and lab/policy JSON so rebuilt code is never stuck behind stale cache
  if (
    url.origin === self.location.origin &&
    (url.pathname.startsWith('/assets/') ||
      url.pathname.startsWith('/labs/python/') ||
      url.pathname.endsWith('.js') ||
      url.pathname.endsWith('.css') ||
      url.pathname.endsWith('.json'))
  ) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request).then((res) => res || Response.error()))
    );
    return;
  }

  // Cache-first only for static icons, images, and external font files
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) {
        return cached;
      }
      return fetch(request)
        .then((response) => {
          if (
            response &&
            response.ok &&
            (url.origin === self.location.origin ||
              url.hostname.includes('cdn.jsdelivr.net') ||
              url.hostname.includes('fonts.googleapis.com') ||
              url.hostname.includes('fonts.gstatic.com'))
          ) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached || Response.error());
    })
  );
});
