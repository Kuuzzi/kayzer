const CACHE = "kayzer-v1";
const ASSETS = [
  "/", "/index.html", "/index.css", "/index.js",
  "/stream.html", "/stream.css", "/stream.js",
  "/manifest.json"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
  ));
  self.clients.claim();
});

self.addEventListener("fetch", e => {
  // Don't cache TMDB API or iframe players
  if (e.request.url.includes("api.themoviedb.org") ||
      e.request.url.includes("vidlink.pro") ||
      e.request.url.includes("vidsrc")) return;
  e.respondWith(
    caches.match(e.request).then(r => r || fetch(e.request))
  );
});
