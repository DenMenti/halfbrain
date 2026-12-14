// halfbrain · service worker: riceve le notifiche push
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { /* testo semplice */ }
  e.waitUntil(self.registration.showNotification(d.title || 'halfbrain', {
    body: d.body || "L'altra metà ti ha scritto",
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    tag: 'halfbrain',
    renotify: true,
    data: { url: './' },
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./');
  })());
});
