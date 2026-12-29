const cacheName = "lifelog-offline-v3";
const files = [
  "/offline.html",
  "/offline.css",
  "/offline.js",
  "/icons/192.png",
];
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) => cache.addAll(files))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("lifelog-offline-") && key !== cacheName)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const request = event.request,
    url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== location.origin ||
    url.pathname.startsWith("/api/")
  )
    return;
  if (request.mode === "navigate")
    event.respondWith(
      fetch(request)
        .then((response) =>
          [502, 503, 504].includes(response.status)
            ? caches.match("/offline.html")
            : response,
        )
        .catch(() => caches.match("/offline.html")),
    );
  else if (files.includes(url.pathname))
    event.respondWith(
      caches.match(url.pathname).then((hit) => hit || fetch(request)),
    );
});
