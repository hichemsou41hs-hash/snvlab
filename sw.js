// Offline cache: on install, every file of the build (listed in precache.json) is stored.
// Page loads: network first (to get updates), cache when offline. Other files: cache first.
const PREFIX = 'snvlab-'
self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const r = await fetch('precache.json', { cache: 'no-store' })
      const { version, files } = await r.json()
      const c = await caches.open(PREFIX + version)
      // one missing file must not cancel the whole offline install
      await Promise.all(files.map((f) => c.add(f).catch(() => {})))
      await self.skipWaiting()
    })(),
  )
})
self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      const r = await fetch('precache.json', { cache: 'no-store' }).catch(() => null)
      const keep = r ? PREFIX + (await r.json()).version : null
      if (keep) for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== keep) await caches.delete(k)
      await self.clients.claim()
    })(),
  )
})
self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(async () => (await caches.match(req, { ignoreSearch: true, ignoreVary: true })) || caches.match('./index.html') || caches.match('./')))
    return
  }
  e.respondWith(
    caches.match(req, { ignoreSearch: true, ignoreVary: true }).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone()
            caches.keys().then((ks) => {
              const k = ks.filter((x) => x.startsWith(PREFIX)).pop()
              if (k) caches.open(k).then((c) => c.put(req, copy))
            })
          }
          return res
        }),
    ),
  )
})
