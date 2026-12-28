/* 饭团卡路里 service worker — precache the hashed app shell; model files use browser cache. */
const VERSION = 'fantuan-shell-v3';
const SCOPE = self.registration.scope;
const CORE = ['./manifest.webmanifest', './favicon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];

async function precache() {
  const cache = await caches.open(VERSION);
  const shellUrl = new URL('./', SCOPE).href;
  const urls = new Set(CORE.map((p) => new URL(p, SCOPE).href));
  urls.add(shellUrl);

  try {
    const shellRes = await fetch(shellUrl, { cache: 'no-store' });
    if (shellRes.ok) {
      await cache.put(shellUrl, shellRes.clone());
      const html = await shellRes.text();
      // Vite emits hashed JS/CSS names, so discover them from the built index.html.
      for (const match of html.matchAll(/(?:src|href)="\.\/([^"#?]+)"/g)) {
        const path = match[1];
        if (/^(assets\/|icons\/)/.test(path) || path === 'manifest.webmanifest' || path === 'favicon.svg') {
          urls.add(new URL(path, SCOPE).href);
        }
      }
    }
  } catch {
    // Offline install is best effort; runtime fetches will fill the cache when possible.
  }

  await Promise.allSettled([...urls].map(async (url) => {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (res.ok) await cache.put(url, res.clone());
    } catch { /* keep the rest of the shell */ }
  }));
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    await precache();
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith('fantuan-shell-') && key !== VERSION).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Let Transformers.js manage its own cache for model + WASM weights.
  if (url.pathname.includes('/models/') || url.pathname.includes('/ort/')) return;

  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    if (request.mode === 'navigate') {
      const shellUrl = new URL('./', SCOPE).href;
      try {
        const fresh = await fetch(request);
        if (fresh.ok) await cache.put(shellUrl, fresh.clone());
        return fresh;
      } catch {
        const matchOptions = { ignoreVary: true };
        const fallback = await cache.match(shellUrl, matchOptions) || await cache.match(new URL('./index.html', SCOPE).href, matchOptions);
        return fallback || new Response('<!doctype html><meta charset="utf-8"><title>饭团卡路里</title><p style="font-family:sans-serif;padding:2rem">现在离线了。联网后再打开一次，饭团就能回来。</p>', {
          status: 503,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        });
      }
    }
    // Hashed static assets are immutable for this build. ignoreVary also avoids false
    // misses on hosts (e.g. vite preview) that add `Vary: Origin` to responses.
    const cached = await cache.match(request, { ignoreVary: true });
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    } catch {
      return new Response('', { status: 504 });
    }
  })());
});
