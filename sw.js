// web/derle.js üretir, elle değiştirme.
const ONBELLEK = 'kelime-destesi-512e0cdff5de';
const DOSYALAR = ["./","index.html","gizlilik.html","manifest.webmanifest","kelimeler.js","kelimeler-en.js","dil.js","motor.js","oyun.js","simgeler/apple-touch-icon.png","simgeler/simge-192.png","simgeler/simge-512.png","simgeler/simge-maskeli-512.png"];

self.addEventListener('install', olay => {
  olay.waitUntil(caches.open(ONBELLEK)
    .then(o => o.addAll(DOSYALAR.map(d => new Request(d, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', olay => {
  olay.waitUntil(caches.keys()
    .then(adlar => Promise.all(adlar.filter(a => a !== ONBELLEK).map(a => caches.delete(a))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', olay => {
  if (olay.request.method !== 'GET') return;
  olay.respondWith(caches.match(olay.request, { ignoreSearch: true }).then(r => r || fetch(olay.request)));
});
