const CACHE_NAME = 'neuron-club-v18';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-512.png',
  './icon-192.png',
  './lib/fonts/Vazirmatn.woff2',
  './dist/extra.min.css',
  './dist/app.min.js',
  './dist/assessment/corsi.min.js',
  './dist/assessment/simple-rt.min.js',
  './dist/assessment/n-back.min.js',
  './dist/assessment/day-night-stroop.min.js',
  './dist/assessment/classic-stroop.min.js',
  './dist/assessment/flanker.min.js',
    './dist/games/stroop.min.js',
  './dist/games/numhunt.min.js',
  './dist/games/wordhunt.min.js',
  './dist/games/shapehunt.min.js',
  './dist/games/memory.min.js',
  './dist/games/symboldiff.min.js',
  './dist/games/scattermem.min.js',
  './dist/games/riverranger.min.js',
  './dist/games/speedmatch.min.js',
  './dist/games/suitcase.min.js'
];

// منابع خارجی: با نسخه‌پین تا @latest هر بار کش رو خراب نکنه
const EXTERNAL_ASSETS = [
  'https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;600;700;900&display=swap'
];

// نصب: هر asset جدا کش می‌شه تا یکی خراب کل SW رو fail نکنه
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      // core assets: باید موفق بشن، وگرنه SW نصب نمی‌شه
      await cache.addAll(CORE_ASSETS);
      // external: best effort — اگه فیل بشن نادیده بگیر
      await Promise.allSettled(
        EXTERNAL_ASSETS.map(url => cache.add(url).catch(() => console.warn('Skip cache:', url)))
      );
    }).then(() => self.skipWaiting())
  );
});

// فعال‌سازی: کش‌های قدیمی پاک بشن
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.map((key) => key !== CACHE_NAME ? caches.delete(key) : null))
    ).then(() => self.clients.claim())
  );
});

// استراتژی:
// - ناوبری (HTML): network-first، با fallback به کش
// - assetها: cache-first با background update
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;

  // ناوبری: network-first
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE_NAME).then(c => c.put(req, copy)).catch(() => {});
        return res;
      }).catch(() => caches.match(req).then(r => r || caches.match('./index.html')))
    );
    return;
  }

  // سایر: cache-first + background update
  e.respondWith(
    caches.match(req).then(cached => {
      const fetchPromise = fetch(req).then(res => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => cached);

      return cached || fetchPromise;
    })
  );
});