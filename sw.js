// Zoe – Die Kreideklinge – Offline-Speicher. Bei jeder neuen Spielversion VERSION erhöhen.
const VERSION = 'kreideklinge-3.2-1';
const CORE = ['./index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-180.png'];
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Patrick+Hand&display=swap';

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })));
    // Schrift mitspeichern, damit sie auch offline klappt (Fehler hier sind egal)
    try {
      const r = await fetch(FONT_CSS);
      if (r.ok) {
        const css = await r.clone().text();
        await c.put(FONT_CSS, r);
        const urls = [...css.matchAll(/url\((https:[^)]+)\)/g)].map(m => m[1]);
        await Promise.all(urls.map(u => fetch(u).then(f => f.ok && c.put(u, f)).catch(() => {})));
      }
    } catch (_) {}
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    // Nur eigene alte Speicher löschen (Zoes Reise liegt auf derselben Domain)
    for (const k of await caches.keys()) if (k.startsWith('kreideklinge-') && k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const fonts = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (url.origin !== location.origin && !fonts) return;
  e.respondWith((async () => {
    const c = await caches.open(VERSION);
    const key = req.mode === 'navigate' ? './index.html' : req;
    const hit = await c.match(key, { ignoreSearch: req.mode === 'navigate' });
    if (hit) return hit;
    try {
      const r = await fetch(req);
      if (r.ok && (fonts || url.origin === location.origin)) c.put(req, r.clone());
      return r;
    } catch (err) {
      const fallback = await c.match('./index.html');
      if (req.mode === 'navigate' && fallback) return fallback;
      throw err;
    }
  })());
});
