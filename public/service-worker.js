const CACHE_NAME = 'nastenka-v1';
const urlsToCache = [
  '/',
  '/style.css',
  '/manifest.json',
  '/icon-192x192.png',
  '/icon-512x512.png'
];

// Instalace Service Workeru
self.addEventListener('install', (event) => {
  console.log('🔧 Service Worker: Instalace...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('📦 Service Worker: Cache otevřena');
        return cache.addAll(urlsToCache);
      })
      .catch((err) => {
        console.error('❌ Service Worker: Chyba při cachování:', err);
      })
  );
  self.skipWaiting();
});

// Aktivace Service Workeru
self.addEventListener('activate', (event) => {
  console.log('✅ Service Worker: Aktivace');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('🗑️ Service Worker: Mazání staré cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  return self.clients.claim();
});

// Zachytávání požadavků
self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request)
      .then((response) => {
        // Cache hit - vrátit odpověď z cache
        if (response) {
          return response;
        }

        return fetch(event.request).then(
          (response) => {
            // Kontrola, zda máme platnou odpověď
            if (!response || response.status !== 200 || response.type !== 'basic') {
              return response;
            }

            // Klonovat odpověď
            const responseToCache = response.clone();

            caches.open(CACHE_NAME)
              .then((cache) => {
                cache.put(event.request, responseToCache);
              });

            return response;
          }
        );
      })
      .catch(() => {
        // Offline fallback
        return caches.match('/');
      })
  );
});

// Synchronizace na pozadí
self.addEventListener('sync', (event) => {
  console.log('🔄 Service Worker: Synchronizace na pozadí');
  if (event.tag === 'sync-data') {
    event.waitUntil(syncData());
  }
});

async function syncData() {
  // Zde můžete přidat logiku pro synchronizaci dat
  console.log('📡 Synchronizuji data...');
}

// Push notifikace
self.addEventListener('push', (event) => {
  const data = event.data ? event.data.json() : {};
  const title = data.title || 'Nástěnka';
  const options = {
    body: data.body || 'Máte novou notifikaci',
    icon: '/icon-192x192.png',
    badge: '/icon-72x72.png',
    vibrate: [200, 100, 200],
    data: data.url || '/'
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

// Kliknutí na notifikaci
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    clients.openWindow(event.notification.data)
  );
});
