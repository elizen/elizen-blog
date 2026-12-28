const V = '__BUILD_VERSION__', SC = `elizen-s-${V}`, RC = `elizen-r-${V}`;
const IMM = ['/_astro/', '/fonts/', '/images/'];
const EXC = ['/english-game/', '/li-zhi/', '/malaysia/', '/apps/', '/liuyan-feiyu/', '/rss.xml', '/index.xml', '/sitemap'];

self.addEventListener('install', (e) => e.waitUntil(self.skipWaiting()));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('elizen-') && k !== SC && k !== RC).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()),
));
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin || u.pathname === '/sw.js' || EXC.some((p) => u.pathname.startsWith(p))) return;
  if (IMM.some((p) => u.pathname.startsWith(p))) {
    e.respondWith(caches.open(SC).then((c) => c.match(r).then((m) => m || fetch(r).then((res) => { if (res.ok) c.put(r, res.clone()); return res; }))));
    return;
  }
  const isDoc = r.mode === 'navigate' || (r.headers.get('accept') || '').includes('text/html') || u.pathname.endsWith('/');
  const isData = u.pathname.startsWith('/data/') && u.pathname.endsWith('.json');
  if (isDoc || isData) {
    e.respondWith(caches.open(RC).then((c) => c.match(u.pathname + u.search).then((m) => {
      const net = fetch(r).then((res) => { if (res.ok && res.type === 'basic') c.put(u.pathname + u.search, res.clone()); return res; }).catch(() => m);
      return m || net;
    })));
  }
});
