// LudekVideoTube service worker. PODBIJ V przy każdej zmianie plików.
const V = 'lvt-1.5-20261224a';
const CORE = ['./', 'index.html', 'favicon.svg', 'favicon-32.png', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
const CDN = /^https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com)\//;
const THUMB = /^https:\/\/(i\.ytimg\.com|yt3\.ggpht\.com|yt3\.googleusercontent\.com)\//;
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => Promise.all(CORE.map(u => c.add(new Request(u, {cache: 'reload'})).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('lvt-') && k !== V && k !== 'lvt-thumbs').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
async function page(req){
  const c = await caches.open(V);
  try{
    const res = await Promise.race([fetch(req), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 4000))]);
    if (res && res.ok) c.put('index.html', res.clone());
    return res;
  }catch(err){ return (await c.match('index.html')) || (await c.match('./')) || Response.error(); }
}
async function asset(req, name){
  const c = await caches.open(name || V), hit = await c.match(req);
  const net = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()); return res; }).catch(() => hit);
  return hit || net;
}
async function thumb(req){
  const c = await caches.open('lvt-thumbs'), hit = await c.match(req);
  if (hit) return hit;
  try{
    const res = await fetch(req);
    if (res && (res.ok || res.type === 'opaque')){
      c.put(req, res.clone());
      c.keys().then(ks => { if (ks.length > 600) ks.slice(0, ks.length - 600).forEach(k => c.delete(k)); });
    }
    return res;
  }catch(e){ return Response.error(); }
}
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url);
  // Manifest zawsze z sieci: przeglądarka musi widzieć aktualny identyfikator aplikacji.
  if (u.origin === location.origin && /\.webmanifest$/.test(u.pathname)) return;
  if (req.mode === 'navigate' && u.origin === location.origin) return e.respondWith(page(req));
  if (THUMB.test(req.url)) return e.respondWith(thumb(req));
  if (u.origin === location.origin || CDN.test(req.url)) return e.respondWith(asset(req));
});
