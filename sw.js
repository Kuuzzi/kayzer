const CACHE = "kayzer-v14";   // ← change this number every time you update the site
const ASSETS = [
  "/", 
  "/index.html", 
  "/index.css", 
  "/index.js",
  "/stream.html", 
  "/stream.css", 
  "/stream.js",
  "/downloads.html",
  "/downloads.css",
  "/downloads.js",
  "/manifest.json"
];

// Install: cache the new assets and force the new SW to activate
self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(ASSETS))
  );
  self.skipWaiting(); // activate immediately
});

// Activate: delete all old caches
self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k !== CACHE)
          .map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

// Fetch strategy: Network first, fall back to cache
self.addEventListener("fetch", e => {
  // Don't cache API or video sources
  if (
    e.request.url.includes("api.themoviedb.org") ||
    e.request.url.includes("vidlink.pro") ||
    e.request.url.includes("vidsrc") ||
    e.request.url.includes("2embed")
  ) {
    return;
  }

  e.respondWith(
    fetch(e.request)
      .then(res => {
        // Put a copy in the cache for offline use
        const clone = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, clone));
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
