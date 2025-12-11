const CACHE_NAME = 'ex-studio-alpha';
const STATIC_CACHE = 'static-v2';  // <- versiya artırıldı
const DYNAMIC_CACHE = 'dynamic-v2';

// Statik faylları cache et
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(STATIC_CACHE).then(cache => {
            const resourcesToCache = [
                '/',
                '/index.html',
                '/style.css',
                '/script.js',
                '/Ex.png'
            ];

            return Promise.all(
                resourcesToCache.map(resource => {
                    return cache.add(resource).catch(err => {
                        console.log('[SW] Failed to cache:', resource, err);
                    });
                })
            );
        })
    );

    self.skipWaiting(); // Yeni SW dərhal aktiv olsun
});

// FETCH – yalnız GET sorğularını cache et
self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') return;

    event.respondWith(
        fetch(event.request)
            .then(response => {
                if (response.status === 200) {
                    const clone = response.clone();
                    caches.open(DYNAMIC_CACHE).then(cache => cache.put(event.request, clone));
                }
                return response;
            })
            .catch(() => caches.match(event.request))
    );
});

// ACTIVATE – köhnə cache-ləri sil + frontə update mesajı göndər
self.addEventListener('activate', (event) => {
    event.waitUntil(
        (async () => {
            const keys = await caches.keys();

            await Promise.all(
                keys
                    .filter(key => key !== STATIC_CACHE && key !== DYNAMIC_CACHE)
                    .map(key => caches.delete(key))
            );

            console.log('[SW] Old caches cleared');

            // Bütün açıq tablara mesaj göndər — UPDATE hazırdır
            const clientsArr = await self.clients.matchAll({ type: "window", includeUncontrolled: true });

            for (const client of clientsArr) {
                client.postMessage({
                    type: "UPDATE_READY",
                    message: "Update available" ,
                    version: STATIC_CACHE
                });
            }
        })()
    );

    self.clients.claim();
});
