/* Elizen.me minimal SWR Service Worker — version stamped by postbuild.mjs */
const VERSION = '__BUILD_VERSION__';
const STATIC_CACHE = `elizen-static-${VERSION}`;
const RUNTIME_CACHE = `elizen-runtime-${VERSION}`;

const IMMUTABLE_PREFIXES = ['/_astro/', '/fonts/', '/images/'];
const EXCLUDED_PREFIXES = [
  '/english-game/',
  '/li-zhi/',
  '/malaysia/',
  '/apps/',
  '/liuyan-feiyu/',
  '/rss.xml',
  '/index.xml',
  '/sitemap',
];

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith('elizen-') && k !== STATIC_CACHE && k !== RUNTIME_CACHE)
          .map((k) => caches.delete(k)),
      ),
    ).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/sw.js') return;
  if (EXCLUDED_PREFIXES.some((p) => url.pathname.startsWith(p))) return;

  // 1. Immutable assets: Cache-First (0ms repeat load)
  if (IMMUTABLE_PREFIXES.some((p) => url.pathname.startsWith(p))) {
    event.respondWith(
      caches.open(STATIC_CACHE).then((cache) =>
        cache.match(req).then(
          (cached) =>
            cached ||
            fetch(req).then((res) => {
              if (res && res.status === 200) cache.put(req, res.clone());
              return res;
            }),
        ),
      ),
    );
    return;
  }

  // 2. HTML navigations & compact JSON catalogs: Stale-While-Revalidate
  const isDoc = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');
  const isData = url.pathname.startsWith('/data/') && url.pathname.endsWith('.json');
  if (isDoc || isData) {
    event.respondWith(
      caches.open(RUNTIME_CACHE).then((cache) =>
        cache.match(req).then((cached) => {
          const network = fetch(req)
            .then((res) => {
              if (res && res.status === 200 && res.type === 'basic') {
                cache.put(req, res.clone());
              }
              return res;
            })
            .catch(() => cached);
          return cached || network;
        }),
      ),
    );
  }
});
