// Service worker بسيط: يتيح تثبيت الموقع كتطبيق (PWA) وإشعارات المتصفح المحلية.
self.addEventListener('install', (e) => { e.waitUntil(caches.open('bagsho-v1').then((c) => c.addAll(['/']))); self.skipWaiting(); });
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
