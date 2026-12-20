/* Cache the app shell only; never intercept Firebase or AI/Maps requests. */
const scope = new URL(self.registration.scope);
const prefix = `family-trip-shell:${scope.pathname}:`;
const CACHE = prefix + 'urban-v4.2-logsheet-1';
const index = new URL('index.html', scope).href;
const candidate = new URL(new URL(self.location.href).searchParams.get('entry') || 'index.html', scope);
const entry = candidate.origin === scope.origin && candidate.pathname.startsWith(scope.pathname) && (candidate.pathname.endsWith('.html') || candidate.pathname === scope.pathname) ? candidate.origin + candidate.pathname : index;
const assets = ['manifest.json','icon-192.png','icon-512.png'].map(p => new URL(p,scope).href);
const navigationPaths = new Set([index,scope.href,entry]);
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  const response = await fetch(entry, {cache:'reload'});
  if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) throw Error('App HTML unavailable');
  await cache.put(entry,response);
  await cache.addAll(assets);
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith(prefix) && key !== CACHE) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== scope.origin) return;
  const clean = url.origin + url.pathname;
  if (request.mode === 'navigate' && navigationPaths.has(clean)) event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(request, {cache:'no-cache'});
      if (res.ok && res.headers.get('content-type')?.includes('text/html')) await cache.put(clean,res.clone());
      if (res.ok) return res;
      return (await cache.match(clean)) || (await cache.match(entry)) || res;
    } catch {
      return (await cache.match(clean)) || (await cache.match(entry)) || new Response('앱을 온라인에서 먼저 열어 주세요.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
    }
  })());
  else if (assets.includes(clean)) event.respondWith((async () => (await caches.match(clean)) || fetch(request))());
});
