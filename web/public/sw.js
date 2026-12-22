// Lets the app open without a connection, with the pages and episode list from the last visit. Audio is never kept.
// shortcut: files of older versions stay in the cache, raise the number in CACHE to clear them.
const CACHE = 'worship-hour-2'
const HOME = self.registration.scope

/** Every page starts from the same HTML, so the home page stands in for all of them */
async function keepHome(answer) {
  const cache = await caches.open(CACHE)
  const files = [...(await answer.clone().text()).matchAll(/(?:src|href)="([^"]*\/assets\/[^"]+)"/g)].map((m) => m[1])
  await cache.addAll([...files, HOME + 'api/content.php'])
  await cache.put(HOME, answer) // last, so it never points to files that are missing
}

async function fresh(request) {
  const cache = await caches.open(CACHE)
  try {
    const answer = await fetch(request)
    // A page in place of a script means the site was being updated. Kept, it would leave the app blank for good
    const wrong = request.url.includes('/assets/') && answer.headers.get('Content-Type')?.includes('text/html')
    if (answer.status === 200 && !wrong) await cache.put(request, answer.clone()).catch(() => {}) // full storage must not break the page
    return answer
  } catch (error) {
    const kept = await cache.match(request)
    if (kept) return kept
    throw error
  }
}

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(fetch(HOME).then((answer) => (answer.ok ? keepHome(answer) : Promise.reject(answer.status))))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((n) => n.startsWith('worship-hour-') && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || !request.url.startsWith(HOME)) return
  const path = request.url.slice(HOME.length).split(/[?#]/)[0]

  if (request.mode === 'navigate') {
    if (path.startsWith('api/') || path.startsWith('admin/')) return
    event.respondWith(
      fetch(request).then(
        (answer) => {
          if (path === '' && answer.ok) event.waitUntil(keepHome(answer.clone()).catch(() => {}))
          return answer
        },
        async (error) => (await caches.match(HOME)) ?? Promise.reject(error),
      ),
    )
  } else if (path.startsWith('assets/')) {
    // Their names change with their contents
    event.respondWith(caches.match(request).then((kept) => kept ?? fresh(request)))
  } else if (['api/content.php', 'api/plan.php'].includes(path) || /\.(webp|jpg|png|svg)$/.test(path)) {
    event.respondWith(fresh(request))
  }
})

// Notifications: api/push.php sends { title, body, link }
self.addEventListener('push', (event) => {
  const { title, body, link } = event.data.json()
  event.waitUntil(self.registration.showNotification(title, { body, icon: HOME + 'icon-192.png', badge: HOME + 'icon-192.png', tag: link, data: link }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(self.clients.openWindow(event.notification.data))
})
