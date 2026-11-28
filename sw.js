/* FlashMind – service worker (gerado por tools/build-sw.py; não edite sw.js à mão) */
const VERSION = '8f722ee1ae';
const CACHE = 'flashmind-' + VERSION;
const FONTS = 'flashmind-fonts';
const CORE = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png", "favicon.png"];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('flashmind-') && k !== CACHE && k !== FONTS && k !== 'flashmind-share').map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('message', e => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  // Recebe .json compartilhado para o app instalado (Compartilhar → FlashMind)
  if (req.method === 'POST' && url.pathname.endsWith('/share-target')) {
    e.respondWith((async () => {
      try {
        const f = (await req.formData()).get('file');
        const c = await caches.open('flashmind-share');
        await c.put('shared.json', new Response(f ? await f.text() : '', { headers: { 'Content-Type': 'application/json' } }));
      } catch (err) {}
      return Response.redirect(new URL('./?shared=1', self.registration.scope).href, 303);
    })());
    return;
  }
  if (req.method !== 'GET') return;
  // Fontes do Google: guarda na primeira vez e reutiliza offline
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONTS).then(async c => {
      const hit = await c.match(req);
      const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r }).catch(() => hit);
      return hit || net;
    }));
    return;
  }
  if (url.origin !== location.origin) return;
  // Navegação: sempre devolve o app (funciona offline)
  if (req.mode === 'navigate') {
    e.respondWith(caches.match('./index.html').then(r => r || caches.match('./')).then(r => r || fetch(req)));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(r => r || fetch(req)));
});
