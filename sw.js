// Bumped version to v3 to force Chrome to wipe the old cache
const CACHE = "kayzer-v3"; 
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

self.addEventListener("fetch", e => {
  if (e.request.url.includes("api.themoviedb.org") ||
      e.request.url.includes("vidlink.pro") ||
      e.request.url.includes("vidsrc")) return;
  e.respondWith(
    caches.match(e.request).then(r => r || fetch(e.request))
  );
});
