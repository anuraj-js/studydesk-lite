const CACHE = 'sdl-v54';

const FA_BASE = 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0';

// Local application files
const STATIC = [
  './',
  './index.html',
  './html/tasks.html',
  './html/exams.html',
  './html/pomodoro.html',
  './html/notes.html',
  './html/settings.html',
  './html/help.html',

  './css/variables.css',
  './css/layout.css',
  './css/components.css',
  './css/features.css',
  './css/responsive.css',

  './js/theme.js',
  './js/nav.js',
  './js/utils.js',
  './js/toast.js',
  './js/dialog.js',
  './js/storage.js',
  './js/settings.js',
  './js/dashboard.js',
  './js/tasks.js',
  './js/exams.js',
  './js/pomodoro.js',
  './js/notes.js',
  './js/calendar.js',

  './manifest.json',

  './images/studydesk_lite_logo.svg',
  './images/icon-192.png',
  './images/icon-512.png',

  './sound.mp3'
];

// External resources
const EXTERNAL = [
  `${FA_BASE}/css/all.min.css`,
  `${FA_BASE}/webfonts/fa-solid-900.woff2`,
  `${FA_BASE}/webfonts/fa-regular-400.woff2`,
  `${FA_BASE}/webfonts/fa-brands-400.woff2`
];

// Install
self.addEventListener('install', e => {
  e.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);

      // 'reload' bypasses the browser HTTP cache so fresh files are stored
      await cache.addAll(STATIC.map(url => new Request(url, { cache: 'reload' })));

      // Optional external resources
      await Promise.allSettled(
        EXTERNAL.map(async url => {
          const response = await fetch(url);

          if (response.ok) {
            await cache.put(url, response);
          }
        })
      );

      await self.skipWaiting();
    })()
  );
});

// Activate
self.addEventListener('activate', e => {
  e.waitUntil(
    (async () => {
      const keys = await caches.keys();

      await Promise.all(
        keys
          .filter(key => key.startsWith('sdl-') && key !== CACHE)
          .map(key => caches.delete(key))
      );

      await self.clients.claim();
    })()
  );
});

// Cache successful responses
async function cachePut(request, response) {
  if (response.ok) {
    try {
      const cache = await caches.open(CACHE);
      await cache.put(request, response);
    } catch {
      // Ignore cache storage errors
    }
  }
}

// Stale-while-revalidate: serve cache instantly, refresh in background.
// Used for app code (HTML, JS, CSS, manifest).
async function staleWhileRevalidate(e) {
  const { request } = e;
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request, { ignoreSearch: true });

  // 'no-cache' makes the background fetch skip the browser HTTP cache
  // (GitHub Pages caches files for ~10 minutes)
  const network = fetch(request.url, { cache: 'no-cache' })
    .then(async response => {
      await cachePut(request, response.clone());
      return response;
    })
    .catch(() => null);

  if (cached) {
    e.waitUntil(network); // keep the worker alive until the refresh finishes
    return cached;
  }

  // Nothing cached yet: wait for the network
  const response = await network;
  if (response) return response;

  // Offline and not cached: fall back to the dashboard for page navigations
  if (request.mode === 'navigate') {
    const fallback = await cache.match('./index.html');
    if (fallback) return fallback;
  }

  return Response.error();
}

// Cache-first: images, audio, fonts, external CSS
async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    await cachePut(request, response.clone());
    return response;
  } catch {
    return Response.error();
  }
}

// Fetch
self.addEventListener('fetch', e => {
  const { request } = e;

  // Only handle GET requests
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Ignore non-http(s) requests (e.g. chrome-extension://)
  if (!url.protocol.startsWith('http')) return;

  const sameOrigin = url.origin === self.location.origin;

  const isAppCode =
    sameOrigin &&
    (
      request.mode === 'navigate' ||
      url.pathname.endsWith('/') ||
      /\.(html|js|css|json)$/.test(url.pathname)
    );

  e.respondWith(isAppCode ? staleWhileRevalidate(e) : cacheFirst(request));
});