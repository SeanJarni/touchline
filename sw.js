/* Keeps the app on the phone so it opens with no signal. VERSION is written by tools/build.py. */
const VERSION = '372fb7da45fb', CACHE = 'touchline-' + VERSION;
const SHELL = ['./', 'index.html', 'main.js?v=' + VERSION, 'map.js?v=' + VERSION, 'data.json', 'manifest.webmanifest', 'fonts/archivo.woff2', 'icons/apple-touch-icon-v2.png', 'icons/favicon-32-v2.png', 'icons/icon-192-v2.png', 'icons/icon-512-v2.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, {cache: 'reload'})))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('touchline-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
const late = ms => new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms));
self.addEventListener('fetch', e => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== location.origin) return;
  const page = req.mode === 'navigate', data = u.pathname.endsWith('/data.json');
  if (page || data) {
    const key = page ? 'index.html' : 'data.json';
    e.respondWith(Promise.race([fetch(req, {cache: 'no-cache'}), late(5000)]).then(r => {
      if (!r.ok) throw new Error('bad'); const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(key, copy))); return r;
    }).catch(async () => {
      const r = await caches.match(key); if (!r) return Response.error(); if (page) return r;
      const h = new Headers(r.headers); h.set('X-Saved-Copy', '1'); return new Response(await r.text(), {headers: h});
    }));
    return;
  }
  e.respondWith(caches.match(req).then(r => r || fetch(req)));
});
