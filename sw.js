const CACHE = "kayzer-v4"; // Bumped to v4
const ASSETS = [
  "/", "/index.html", "/index.css", "/index.js",
  "/stream.html", "/stream.css", "/stream.js",
  "/downloads.html", "/downloads.css", "/downloads.js",
  "/manifest.json"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// NETWORK-FIRST strategy: Always try to get the latest from Vercel.
// If offline, fall back to the cache.
self.addEventListener("fetch", e => {
  if (e.request.url.includes("api.themoviedb.org") ||
      e.request.url.includes("vidlink.pro") ||
      e.request.url.includes("vidsrc")) return;
  
  e.respondWith(
    fetch(e.request)
      .then(res => {
        const clone = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, clone));
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
