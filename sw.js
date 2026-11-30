// Service worker: permite instalar la app y abrirla aunque falle la conexión.
const CACHE = "payosports-v10";
const SHELL = ["./", "./index.html", "./css/style.css", "./app.js", "./firebase-config.js", "./manifest.webmanifest",
  "./img/escudo.png", "./img/diseno-final.jpg", "./img/hilcode.webp", "./img/icon-192.png", "./img/icon-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match("./index.html"))));
});
