// Offline support: network first, cached copy when there is no connection.
const CACHE = 'dash-quest-v7';
const CORE = ['./', 'index.html', 'game.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
// painted art for characters, title and world grounds
const ART = ["cr_alien.webp", "cr_bunny.webp", "cr_butterfly.webp", "cr_crab.webp", "cr_ember.webp", "cr_fish_b.webp", "cr_fish_o.webp", "cr_jelly_g.webp", "cr_jelly_p.webp", "cr_lizard.webp", "cr_parrot.webp", "cr_penguin.webp", "dash_cheer.webp", "dash_idle.webp", "dash_oops.webp", "dash_sleepy.webp", "dash_walk1.webp", "dash_walk1b.webp", "dash_walk2.webp", "dash_wave.webp", "dash_wow.webp", "tex_0.webp", "tex_1.webp", "tex_2.webp", "tex_3.webp", "tex_4.webp", "tex_5.webp", "tex_6.webp", "tex_7.webp", "tex_8.webp", "tex_9.webp", "title_land.webp", "title_port.webp"].map(n => 'art/' + n);
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.concat(ART))).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const isFont = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (url.origin !== location.origin && !isFont) return;
  e.respondWith(
    fetch(req).then(res => {
      if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then(r => r || caches.match('index.html')))
  );
});
