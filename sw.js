// Generated at build time by vite.config.ts (offlineWorker). Do not edit dist/sw.js by hand.
const CACHE = "communist-poker:/communist-poker/:21e8e54d58";
const PREFIX = "communist-poker:/communist-poker/:";
const FILES = ["./","assets/index-B9HOIQ8o.css","assets/index-BruI7N8j.js","assets/inter-cyrillic-ext-wght-normal-BOeWTOD4.woff2","assets/inter-cyrillic-wght-normal-DqGufNeO.woff2","assets/inter-greek-ext-wght-normal-DlzME5K_.woff2","assets/inter-greek-wght-normal-CkhJZR-_.woff2","assets/inter-latin-ext-wght-normal-DO1Apj_S.woff2","assets/inter-latin-wght-normal-Dx4kXJAl.woff2","assets/inter-vietnamese-wght-normal-CBcvBZtf.woff2","assets/unbounded-cyrillic-wght-normal-C627f1f8.woff2","assets/unbounded-latin-ext-wght-normal-D6H-S6MW.woff2","assets/unbounded-latin-wght-normal-D5afBTBx.woff2","assets/unbounded-vietnamese-wght-normal-rat7GD3o.woff2","icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png","icons/icon.svg","index.html","manifest.webmanifest"];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new URL(f, self.registration.scope).href))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  e.respondWith(
    caches.open(CACHE).then(async (c) => {
      if (req.mode === 'navigate') {
        // App shell: always the cached index, fresh copy when online.
        try {
          const fresh = await fetch(req);
          if (fresh.ok) return fresh;
        } catch { /* offline */ }
        return (await c.match(new URL('./', self.registration.scope).href)) || Response.error();
      }
      const hit = await c.match(req, { ignoreSearch: true });
      if (hit) return hit;
      try {
        return await fetch(req);
      } catch {
        return Response.error();
      }
    }),
  );
});
