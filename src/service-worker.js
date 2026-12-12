const CACHE_PREFIX = 'gamenight-pgd-trebija';
const CACHE_NAME = `${CACHE_PREFIX}-__PWA_CACHE_VERSION__`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const scope = self.registration.scope;
      const manifestResponse = await fetch(new URL('precache-manifest.json', scope));
      if (!manifestResponse.ok) {
        throw new Error(`Failed to load precache manifest: ${manifestResponse.status}`);
      }

      const { assets } = await manifestResponse.json();
      const cache = await caches.open(CACHE_NAME);
      const urls = [scope, ...assets.map((asset) => new URL(asset, scope).href)];
      await cache.addAll(urls);
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames
          .filter((name) => name.startsWith(`${CACHE_PREFIX}-`) && name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const scope = self.registration.scope;
  const requestUrl = new URL(request.url);
  if (
    requestUrl.origin !== self.location.origin ||
    !requestUrl.href.startsWith(scope) ||
    requestUrl.pathname.startsWith('/__/') ||
    requestUrl.pathname.endsWith('/sw.js') ||
    requestUrl.pathname.endsWith('/precache-manifest.json')
  ) {
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      if (request.mode === 'navigate') {
        try {
          const response = await fetch(request);
          if (response.ok) await cache.put(scope, response.clone());
          return response;
        } catch {
          return (await cache.match(scope)) || (await cache.match(new URL('index.html', scope)));
        }
      }

      const cachedResponse = await cache.match(request, { ignoreSearch: true });
      if (cachedResponse) return cachedResponse;

      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    })()
  );
});
