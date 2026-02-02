/**
 * NORTHSTAR Service Worker
 * Handles caching and offline functionality for the PWA
 */

const CACHE_NAME = 'northstar-v2'
const STATIC_CACHE = 'northstar-static-v2'
const DATA_CACHE = 'northstar-data-v2'

// Static assets to cache on install
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
]

// API endpoints to cache with network-first strategy
const API_CACHE_PATTERNS = [
  /\/api\/watchlist/,
  /\/api\/backtest/,
  /\/api\/portfolio/,
]

// Install event - cache static assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE)
      .then((cache) => {
        console.log('[SW] Caching static assets')
        return cache.addAll(STATIC_ASSETS)
      })
      .then(() => self.skipWaiting())
  )
})

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (cacheName !== STATIC_CACHE && cacheName !== DATA_CACHE) {
              console.log('[SW] Removing old cache:', cacheName)
              return caches.delete(cacheName)
            }
          })
        )
      })
      .then(() => self.clients.claim())
  )
})

// Fetch event - handle caching strategies
self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)

  // Skip non-GET requests
  if (request.method !== 'GET') {
    return
  }

  // Skip chrome-extension and other non-http(s) requests
  if (!url.protocol.startsWith('http')) {
    return
  }

  // Skip Vite dev server requests (HMR, etc.)
  if (url.pathname.startsWith('/@') || url.pathname.startsWith('/node_modules/') || url.pathname.includes('.vite')) {
    return
  }

  // API requests - network first, cache fallback
  if (isAPIRequest(url)) {
    event.respondWith(networkFirst(request, DATA_CACHE))
    return
  }

  // Static assets - cache first, network fallback
  if (isStaticAsset(url)) {
    event.respondWith(cacheFirst(request, STATIC_CACHE))
    return
  }

  // HTML pages - network first for fresh content
  if (request.headers.get('accept')?.includes('text/html')) {
    event.respondWith(networkFirst(request, STATIC_CACHE))
    return
  }

  // Default - stale while revalidate
  event.respondWith(staleWhileRevalidate(request, CACHE_NAME))
})

// Check if request is an API call
function isAPIRequest(url) {
  return API_CACHE_PATTERNS.some(pattern => pattern.test(url.pathname))
}

// Check if request is a static asset
function isStaticAsset(url) {
  const staticExtensions = ['.js', '.css', '.png', '.jpg', '.jpeg', '.svg', '.ico', '.woff', '.woff2']
  return staticExtensions.some(ext => url.pathname.endsWith(ext))
}

// Cache-first strategy
async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName)
  const cached = await cache.match(request)

  if (cached) {
    return cached
  }

  try {
    const response = await fetch(request)
    if (response.ok) {
      cache.put(request, response.clone())
    }
    return response
  } catch (error) {
    console.error('[SW] Cache-first fetch failed:', error)
    return new Response('Offline', { status: 503 })
  }
}

// Network-first strategy
async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName)

  try {
    const response = await fetch(request)
    if (response.ok) {
      cache.put(request, response.clone())
    }
    return response
  } catch (error) {
    const cached = await cache.match(request)
    if (cached) {
      return cached
    }
    console.error('[SW] Network-first failed, no cache:', error)
    return new Response('Offline', { status: 503 })
  }
}

// Stale-while-revalidate strategy
async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName)
  const cached = await cache.match(request)

  const fetchPromise = fetch(request)
    .then((response) => {
      if (response.ok) {
        cache.put(request, response.clone())
      }
      return response
    })
    .catch(() => null)

  return cached || fetchPromise
}

// Handle background sync for offline queued actions
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-backtest-queue') {
    event.waitUntil(syncBacktestQueue())
  }
  if (event.tag === 'sync-watchlist-changes') {
    event.waitUntil(syncWatchlistChanges())
  }
})

// Sync queued backtest requests
async function syncBacktestQueue() {
  try {
    const db = await openIndexedDB()
    const queue = await getQueuedItems(db, 'backtest-queue')

    for (const item of queue) {
      try {
        await fetch('/api/backtest', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(item.data)
        })
        await removeFromQueue(db, 'backtest-queue', item.id)
      } catch (error) {
        console.error('[SW] Failed to sync backtest:', error)
      }
    }
  } catch (error) {
    console.error('[SW] Sync backtest queue failed:', error)
  }
}

// Sync queued watchlist changes
async function syncWatchlistChanges() {
  try {
    const db = await openIndexedDB()
    const queue = await getQueuedItems(db, 'watchlist-queue')

    for (const item of queue) {
      try {
        await fetch('/api/watchlist', {
          method: item.method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(item.data)
        })
        await removeFromQueue(db, 'watchlist-queue', item.id)
      } catch (error) {
        console.error('[SW] Failed to sync watchlist:', error)
      }
    }
  } catch (error) {
    console.error('[SW] Sync watchlist queue failed:', error)
  }
}

// IndexedDB helpers for offline queue
function openIndexedDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('northstar-offline', 1)

    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve(request.result)

    request.onupgradeneeded = (event) => {
      const db = event.target.result
      if (!db.objectStoreNames.contains('backtest-queue')) {
        db.createObjectStore('backtest-queue', { keyPath: 'id', autoIncrement: true })
      }
      if (!db.objectStoreNames.contains('watchlist-queue')) {
        db.createObjectStore('watchlist-queue', { keyPath: 'id', autoIncrement: true })
      }
    }
  })
}

function getQueuedItems(db, storeName) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readonly')
    const store = transaction.objectStore(storeName)
    const request = store.getAll()

    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve(request.result)
  })
}

function removeFromQueue(db, storeName, id) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readwrite')
    const store = transaction.objectStore(storeName)
    const request = store.delete(id)

    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve()
  })
}

// Handle push notifications
self.addEventListener('push', (event) => {
  if (!event.data) return

  const data = event.data.json()
  const options = {
    body: data.body,
    icon: '/icons/icon-192x192.png',
    badge: '/icons/badge-72x72.png',
    vibrate: [100, 50, 100],
    data: {
      url: data.url || '/',
      ...data.data
    },
    actions: data.actions || []
  }

  event.waitUntil(
    self.registration.showNotification(data.title, options)
  )
})

// Handle notification clicks
self.addEventListener('notificationclick', (event) => {
  event.notification.close()

  const url = event.notification.data?.url || '/'

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        // Focus existing window if available
        for (const client of clientList) {
          if (client.url.includes(self.location.origin) && 'focus' in client) {
            client.navigate(url)
            return client.focus()
          }
        }
        // Open new window
        if (clients.openWindow) {
          return clients.openWindow(url)
        }
      })
  )
})

console.log('[SW] NORTHSTAR Service Worker loaded')
