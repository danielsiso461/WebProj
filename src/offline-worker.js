// Cache only the application shell. Public academic data is cached by OfflineCache.
const cacheName = 'swbot-shell-v1';
self.addEventListener('install', (event) =>
    event.waitUntil(
        (async () => {
            const cache = await caches.open(cacheName);
            const page = await fetch('/');
            const html = await page.clone().text();
            const paths = Array.from(
                html.matchAll(/(?:src|href)="(\/assets\/[\w.-]+)"/g),
                (m) => m[1],
            );
            await cache.addAll(paths);
            await cache.put('/', page);
            await self.skipWaiting();
        })(),
    ),
);
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (event) => {
    const url = new URL(event.request.url);
    if (
        event.request.method !== 'GET' ||
        url.origin !== self.location.origin ||
        (url.pathname !== '/' && !url.pathname.startsWith('/assets/'))
    )
        return;
    event.respondWith(
        (async () => {
            const cache = await caches.open(cacheName);
            try {
                const response = await fetch(event.request);
                if (response.ok) await cache.put(event.request, response.clone());
                return response;
            } catch {
                return (await cache.match(event.request)) || Response.error();
            }
        })(),
    );
});
