const offlinePage = '<!doctype html><html lang="pl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Cyfrowy Kombajn</title><main><h1>Cyfrowy Kombajn</h1><p>Prywatna strefa Maxi</p><p>Aplikacja jest zablokowana. Połącz się z internetem i odśwież stronę.</p></main></html>';

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  await Promise.all((await caches.keys()).filter(key => key.startsWith('cyfrowy-kombajn-')).map(key => caches.delete(key)));
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || request.method !== 'GET') return;
  event.respondWith(fetch(request, { cache: 'no-store' }).catch(() => request.mode === 'navigate'
    ? new Response(offlinePage, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } })
    : new Response('', { status: 503, headers: { 'Cache-Control': 'no-store' } })));
});
