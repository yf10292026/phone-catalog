// 型錄站 service worker：快取殼層，資料走網路優先
const CACHE = "catalog-v18";
const SHELL = [
  "./",
  "./index.html",
  "./css/style.css?v=15",
  "./js/app.js?v=15",
  "./js/i18n.js?v=15",
  "./js/catalog-core.js?v=15",
  "./js/config.js?v=15",
  "./js/products.js?v=15",
  "./js/image-utils.js?v=15",
  "./manifest.json"
];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(fetch(e.request).then((r) => {
    const copy = r.clone();
    caches.open(CACHE).then((c) => c.put(e.request, copy));
    return r;
  }).catch(() => caches.match(e.request)));
});
