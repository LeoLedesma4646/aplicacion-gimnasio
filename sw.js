const CACHE = 'serie-app-v52';
const base = self.registration.scope;
const files = [
  'index.html', 'app.css', 'app.mjs', 'views.mjs', 'anatomy.mjs', 'catalog.mjs', 'model.mjs', 'store.mjs', 'firebase.mjs', 'activities.mjs', 'exercise-guides.mjs', 'routine-names.mjs', 'session-timer.mjs', 'streak.mjs', 'community-views.mjs', 'goal-insights.mjs',
  'i18n.mjs', 'ui-copy.mjs', 'ui-locales.mjs', 'account-copy.mjs', 'usage.mjs', 'usage-data.mjs', 'manifest.webmanifest', 'assets/serie-logo-negro.svg', 'assets/serie-favicon.svg', 'assets/serie-icono-180.png', 'assets/serie-icono-192.png', 'assets/serie-icono-512.png', 'assets/serie-icono-maskable-512.png', 'assets/anatomy-front.mjs', 'assets/anatomy-back.mjs',
  'assets/anatomy-female-front.mjs', 'assets/anatomy-female-back.mjs',
  'assets/body-front.webp', 'assets/body-back.webp', 'assets/body-female-front.webp', 'assets/body-female-back.webp',
  'assets/atlas-rostros-suaves.webp', 'assets/plex-regular.woff2', 'assets/plex-semibold.woff2',
];
const sdk = ['app', 'auth', 'firestore'].map(name => `https://www.gstatic.com/firebasejs/13.4.0/firebase-${name}.js`);
const guideBase = new URL('assets/exercise-guides/', base).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(files.map(file => new Request(new URL(file, base), { cache: 'reload' })));
    await self.skipWaiting();
  })());
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.allSettled(sdk.map(url => cache.add(new Request(url, { mode: 'cors' }))));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith('serie-app-') && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const isSdk = request.url.startsWith('https://www.gstatic.com/firebasejs/13.4.0/');
  const isGuide = request.destination === 'image' && request.url.startsWith(guideBase);
  if (!request.url.startsWith(base) && !isSdk) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (isSdk || isGuide) {
      const saved = await cache.match(request);
      if (saved) return saved;
    }
    try {
      // App files are revalidated with the server on every load (cheap 304 when unchanged),
      // so a new version arrives on the next open instead of after GitHub Pages' 10-minute cache.
      const response = isSdk || isGuide ? await fetch(request) : await fetch(request.url, { cache: 'no-cache', credentials: 'same-origin' });
      if (response.ok && (isSdk || isGuide || request.mode === 'navigate' || files.some(file => request.url === new URL(file, base).href))) {
        await cache.put(request, response.clone());
      }
      return response;
    } catch {
      const saved = await cache.match(request);
      if (saved) return saved;
      if (request.mode === 'navigate') return cache.match(new URL('index.html', base));
      return Response.error();
    }
  })());
});

// Tapping the rest notification brings Serie back to the Session page.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = windows.find(client => client.url.startsWith(base));
    if (open) { await open.focus(); return; }
    await self.clients.openWindow(new URL('#sesion', base).href);
  })());
});