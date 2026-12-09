const CACHE_NAME = 'pdffit-v10';
const SHARE_CACHE = 'pdffit-share';
const PRECACHE_URLS = [
  './',
  './index.html',
  './tools.html',
  './image-editor.html',
  './exam-presets.html',
  './about.html',
  './privacy.html',
  './terms.html',
  './contact.html',
  './faq.html',
  './site.webmanifest',
  './creator-photo.jpg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            // Only prune old PDFFit caches. Keep the current one and the
            // share-target handoff cache, which may hold a file mid-transfer.
            .filter((key) => key.startsWith('pdffit-') && key !== CACHE_NAME && key !== SHARE_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Web Share Target: the OS posts a file here, we stash it and redirect home.
  if (request.method === 'POST' && url.pathname.endsWith('/share-target')) {
    event.respondWith(
      (async () => {
        try {
          const form = await request.formData();
          const file = form.get('pdf');
          if (file && typeof file !== 'string') {
            const cache = await caches.open(SHARE_CACHE);
            await cache.put(
              'share-target-file',
              new Response(file, {
                headers: {
                  'Content-Type': file.type || 'application/pdf',
                  'X-File-Name': encodeURIComponent(file.name || 'shared.pdf'),
                },
              }),
            );
          }
        } catch {
          // Fall through to the redirect so the app still opens.
        }
        return Response.redirect(new URL('./?shared=1', self.location.href).href, 303);
      })(),
    );
    return;
  }

  if (request.method !== 'GET') return;
  if (url.origin !== self.location.origin) return;

  // Network-first for HTML navigations so deploys are picked up immediately when online.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const exact = await caches.match(request);
          if (exact) return exact;

          // Clean URLs are redirected by the host, so an offline request for
          // /tools may only exist in the cache as /tools.html (and vice versa).
          const candidates = new Set([
            new URL(url.pathname + '.html', self.location.href).href,
            new URL(url.pathname.replace(/\.html$/, ''), self.location.href).href,
            new URL(url.pathname.replace(/\/$/, '/index.html'), self.location.href).href,
          ]);
          for (const candidate of candidates) {
            const cached = await caches.match(candidate);
            if (cached) return cached;
          }
          return caches.match('./index.html');
        }),
    );
    return;
  }

  // Cache-first for hashed assets & icons, falling back to network and caching.
  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        }),
    ),
  );
});
