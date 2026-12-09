const prefix = 'cyfrowy-kombajn-v';
const name = prefix + '__VERSION__';
const files = '__ESSENTIAL__';
const offline = '__OFFLINE__';

self.addEventListener('install', event => {
  event.waitUntil(caches.open(name).then(cache => cache.addAll(files)));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== name).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const { request } = event;
  const scope = new URL(self.registration.scope);
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(name);
    if (request.mode === 'navigate') return await cache.match('./') ?? fetch(request);
    const cached = await cache.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok && response.type === 'basic') {
      try { await cache.put(request, response.clone()); }
      catch { /* Online use remains available if storage is full. */ }
    }
    return response;
  })());
});

self.addEventListener('message', event => {
  const port = event.ports[0];
  if (!port || event.data?.type !== 'preload' || !event.source?.url?.startsWith(self.registration.scope)) return;
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(name);
      for (let offset = 0; offset < offline.length; offset += 8) {
        const batch = offline.slice(offset, offset + 8);
        const pending = await Promise.all(batch.map(async asset => await cache.match(asset) ? null : asset));
        await cache.addAll(pending.filter(Boolean));
        port.postMessage({ progress: Math.min(offset + 8, offline.length), total: offline.length });
      }
      port.postMessage({ done: true });
    } catch {
      port.postMessage({ error: 'Nie udało się pobrać kompletu zasobów. Sprawdź połączenie i wolne miejsce w przeglądarce.' });
    }
  })());
});
