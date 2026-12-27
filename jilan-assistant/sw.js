/* Jilan Assistant v2.0.1 — service worker
   Network-first for the app shell (so updates arrive immediately), cache fallback when offline. */
const CACHE = "ja-v54";
const ASSETS = ["./", "index.html", "ja-core.js", "ja-app.js", "ja-i18n.js", "ja-v201.js", "NotoNaskhArabic-Regular.ttf", "manifest.json", "icon-192.png", "icon-512.png", "privacy-policy.html", "ja-v21.js", "ja-ui21.js", "ja-v214.js", "ja-v215.js", "ja-v216.js", "ja-v217.js", "ja-v218.js", "ja-v219.js", "ja-v220.js", "ja-v221.js", "ja-v221.css", "ja-v222.js", "ja-v222.css", "ja-hl.js", "ja-v224.js", "ja-v224.css", "ja-v225.js", "ja-v225.css", "ja-v226.js", "ja-v226.css", "ja-v227.js", "ja-v228.js", "ja-v229.js", "ja-v230.js", "ja-v231.js", "ja-v232.js", "ja-v233.js", "ja-acct.js", "ja-mem.js", "ja-v236.js", "ja-v237.js", "ja-v2310.js", "ja-v2313.js", "ja-v2314.js", "ja-v2315.js", "ja-v2316.js", "ja-v2317.js", "ja-v2318.js", "ja-v2319.js", "jsqr.js", "app-icon-96.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return; // Gemini, weather, currency: always network
  if (/\.(apk|aab|json)$/.test(url.pathname) && !/manifest\.json$/.test(url.pathname)) return; // version checks + downloads: network only
  const isImg = /\.(png|jpg|jpeg|webp|svg|ico)$/.test(url.pathname);
  if (isImg) {
    e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request)));
    return;
  }
  e.respondWith(
    fetch(e.request)
      .then((res) => { if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return res; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || caches.match("index.html")))
  );
});
