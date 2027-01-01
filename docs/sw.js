// オフラインでも開けるようにする。シフトなどの記録はここでは扱わない（localStorage にある）。
const APP = 'baito-app-v1', FONTS = 'baito-fonts-v1';
const FILES = ['./', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(APP).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('baito-') && k !== APP && k !== FONTS) await caches.delete(k);
  await self.clients.claim();
})()));

// 画面：まず最新版を取りに行き、つながらない・遅いときは保存済みを出す
async function page(request) {
  const cache = await caches.open(APP);
  const fresh = fetch(request).then((r) => { if (r.ok) void cache.put('./', r.clone()); return r; });
  const saved = await cache.match('./');
  if (!saved) return fresh;
  fresh.catch(() => {});
  return Promise.race([fresh.then((r) => (r.ok ? r : saved), () => saved), new Promise((ok) => setTimeout(() => ok(saved), 2500))]);
}
async function cacheFirst(request, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(request);
  if (hit) return hit;
  const r = await fetch(request);
  if (r.ok) void cache.put(request, r.clone());
  return r;
}
self.addEventListener('fetch', (e) => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET') return;
  if (request.mode === 'navigate') e.respondWith(page(request));
  else if (url.origin === location.origin) e.respondWith(cacheFirst(request, APP));
  else if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') e.respondWith(cacheFirst(request, FONTS));
});
