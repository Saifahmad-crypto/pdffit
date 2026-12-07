const CACHE_NAME = 'pdffit-v4';
const SHARE_CACHE = 'pdffit-share';
const PRECACHE_URLS = [
  './',
  './index.html',
  './tools.html',
  './about.html',
  './privacy.html',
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
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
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
        .catch(() => caches.match(request).then((cached) => cached || caches.match('./index.html'))),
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
