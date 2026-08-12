// Минимальный service worker — нужен, чтобы стенд ставился «как приложение».
// Кэшируем оболочку, чтобы страница открывалась даже при слабой сети.
const CACHE = "footprint-v1";
const ASSETS = ["./", "./index.html", "./styles.css", "./manifest.webmanifest", "./icon.svg"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
});
self.addEventListener("fetch", (e) => {
  // API всегда идёт в сеть, статику пробуем из кэша.
  if (e.request.url.includes("/api/")) return;
  e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
});
