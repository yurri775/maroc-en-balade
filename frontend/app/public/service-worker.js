const SHELL_CACHE = 'maroc-en-balade-shell-v2';
const DATA_CACHE = 'maroc-en-balade-data-v2';
const PLACE_CACHE = 'maroc-en-balade-places-v2';
const MAP_RANGE_CACHE = 'maroc-en-balade-map-ranges-v2';
const APP_SHELL = ['/', '/index.html', '/manifest.webmanifest', '/data/morocco-communes.json'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL_CACHE).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith('maroc-en-balade-')
        && ![SHELL_CACHE, DATA_CACHE, PLACE_CACHE, MAP_RANGE_CACHE].includes(key))
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.endsWith('.pmtiles') && request.headers.has('Range')) {
    event.respondWith(rangeFirst(request));
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, SHELL_CACHE, '/index.html'));
    return;
  }

  if (url.pathname.startsWith('/api/places')) {
    event.respondWith(networkFirst(request, PLACE_CACHE));
    return;
  }

  if (url.pathname.startsWith('/data/')) {
    event.respondWith(cacheFirst(request, DATA_CACHE));
    return;
  }

  if (url.pathname.startsWith('/map-assets/')) {
    event.respondWith(cacheFirst(request, SHELL_CACHE));
    return;
  }

  if (url.pathname === '/service-worker.js' || /\.(?:js|css|woff2?|ttf|svg|ico|webmanifest)$/i.test(url.pathname)) {
    event.respondWith(cacheFirst(request, SHELL_CACHE));
  }
});

async function networkFirst(request, cacheName, fallbackPath) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch {
    return (await cache.match(request))
      ?? (fallbackPath ? await cache.match(fallbackPath) : undefined)
      ?? Response.error();
  }
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

async function rangeFirst(request) {
  const range = request.headers.get('Range') ?? '';
  const source = new URL(request.url);
  source.searchParams.set('__offline_range', range);
  const cacheKey = new Request(source.toString());
  const cache = await caches.open(MAP_RANGE_CACHE);
  try {
    const response = await fetch(request);
    if (response.status !== 206) return response;
    const body = await response.arrayBuffer();
    try {
      await cache.put(cacheKey, new Response(body, { status: 200, headers: response.headers }));
      const keys = await cache.keys();
      if (keys.length > 4_000) {
        await Promise.all(keys.slice(0, keys.length - 3_500).map((key) => cache.delete(key)));
      }
    } catch {
      // Storage limits must not break the online map.
    }
    return new Response(body, { status: 206, statusText: 'Partial Content', headers: response.headers });
  } catch {
    try {
      const savedRange = await cache.match(cacheKey);
      if (!savedRange) return Response.error();
      return new Response(await savedRange.arrayBuffer(), {
        status: 206,
        statusText: 'Partial Content',
        headers: savedRange.headers,
      });
    } catch { return Response.error(); }
  }
}
