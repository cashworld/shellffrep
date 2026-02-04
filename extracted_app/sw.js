
const CACHE_NAME = 'shellff-v2';
const DYNAMIC_CACHE = 'shellff-dynamic-v1';
// Use relative paths for assets to support sub-directories and sandboxed environments
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './manifest.json',
  // Add other build assets here in production
];

// Install Event
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[SW] Caching App Shell');
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
  self.skipWaiting();
});

// Activate Event - Cleanup old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keyList) => {
      return Promise.all(
        keyList.map((key) => {
          if (key !== CACHE_NAME && key !== DYNAMIC_CACHE) {
            console.log('[SW] Removing old cache', key);
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Fetch Event - Strategy Routing
self.addEventListener('fetch', (event) => {
  const request = event.request;
  
  // 1. Static Assets (Images, Audio, Fonts) - Cache First, fall back to Network, cache result
  if (request.destination === 'image' || request.destination === 'audio' || request.destination === 'font' || request.destination === 'video') {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        return cachedResponse || fetch(request).then((networkResponse) => {
          return caches.open(DYNAMIC_CACHE).then((cache) => {
            cache.put(request, networkResponse.clone());
            return networkResponse;
          });
        });
      })
    );
    return;
  }

  // 2. Navigation (HTML) - Network First, fall back to Cache (App Shell)
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .catch(() => {
          return caches.match('./index.html');
        })
    );
    return;
  }

  // 3. API/Data/Scripts - Stale-While-Revalidate
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      const fetchPromise = fetch(request).then((networkResponse) => {
        caches.open(DYNAMIC_CACHE).then((cache) => {
          cache.put(request, networkResponse.clone());
        });
        return networkResponse;
      });
      return cachedResponse || fetchPromise;
    })
  );
});

// Background Sync
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-offline-actions') {
    console.log('[SW] Background Sync Triggered');
    // Note: In a real backend architecture, the SW would access IndexedDB 
    // and push data to the server here. Since we mock backend with 
    // LocalStorage (inaccessible to SW), the actual sync logic runs 
    // in the main thread via the 'online' event listener. 
    // This handler ensures PWA compliance.
  }
});

// Push Notifications
self.addEventListener('push', (event) => {
  let data = { title: 'Shellff Update', body: 'New activity on your account.' };
  
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data.body = event.data.text();
    }
  }

  const options = {
    body: data.body,
    icon: 'https://picsum.photos/192/192', // Placeholder icon
    badge: 'https://picsum.photos/96/96',
    data: {
      url: self.location.origin
    },
    vibrate: [100, 50, 100],
    actions: [
      {action: 'explore', title: 'View Details'}
    ]
  };

  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window' }).then((clientList) => {
      if (clientList.length > 0) {
        clientList[0].focus();
      } else {
        clients.openWindow('/');
      }
    })
  );
});
