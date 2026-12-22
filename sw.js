// Calvin's Arcade offline cache. Rebuilt by mksw.py: the version changes whenever any file does.
const CACHE = 'calvin-arcade-d31e17f67b';
const FILES = [
 "./",
 "assets/calvin-face.png",
 "calvin3d.js",
 "common.css",
 "common.js",
 "duel.js",
 "fonts/ChakraPetch-500-latin-ext.woff2",
 "fonts/ChakraPetch-500-latin.woff2",
 "fonts/ChakraPetch-600-latin-ext.woff2",
 "fonts/ChakraPetch-600-latin.woff2",
 "fonts/ChakraPetch-700-latin-ext.woff2",
 "fonts/ChakraPetch-700-latin.woff2",
 "fonts/Silkscreen-400-latin-ext.woff2",
 "fonts/Silkscreen-400-latin.woff2",
 "fonts/Silkscreen-700-latin-ext.woff2",
 "fonts/Silkscreen-700-latin.woff2",
 "fonts/fonts.css",
 "games/alien.html",
 "games/balloons.html",
 "games/basketball.html",
 "games/bike.html",
 "games/bubble.html",
 "games/connect4.html",
 "games/dino.html",
 "games/frog.html",
 "games/match.html",
 "games/mathballoons.html",
 "games/money.html",
 "games/monster.html",
 "games/rocket.html",
 "games/sneeze.html",
 "games/swing.html",
 "games/tictactoe.html",
 "games/tower.html",
 "games/veggie.html",
 "games/wordtrain.html",
 "icons/icon-180.png",
 "icons/icon-192.png",
 "icons/icon-512.png",
 "index.html",
 "manifest.webmanifest",
 "vendor/matter.min.js",
 "vendor/three.min.js"
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('calvin-arcade-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Cache first, so it works with no signal. Falls back to the network for anything not cached.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, {ignoreSearch: true}).then(hit => hit || fetch(e.request).then(res => {
    if (res.ok && new URL(e.request.url).origin === location.origin) {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
    }
    return res;
  }).catch(() => caches.match('./'))));
});
