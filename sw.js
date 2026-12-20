// halfbrain · service worker: riceve le notifiche push
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

// la libreria di Supabase (da jsDelivr) resta in memoria sul telefono: all'apertura
// si usa subito la copia salvata e intanto se ne scarica una fresca per la volta dopo
const LIB = 'hb-lib-1';
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.hostname !== 'cdn.jsdelivr.net') return;
  e.respondWith((async () => {
    const cache = await caches.open(LIB);
    const hit = await cache.match(e.request);
    const fresh = fetch(e.request).then(r => {
      if (r.ok) cache.put(e.request, r.clone()).catch(() => {});
      return r;
    });
    if (hit) { e.waitUntil(fresh.catch(() => {})); return hit; }
    return fresh;
  })());
});

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { /* testo semplice */ }
  const jobs = [self.registration.showNotification(d.title || 'halfbrain', {
    body: d.body || '',
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    tag: d.vibrate ? 'halfbrain-ping' : 'halfbrain',
    renotify: true,
    // il "Ti penso" vibra sempre (Android); su iPhone vibra come ogni notifica
    ...(d.vibrate ? { vibrate: d.vibrate, silent: false } : {}),
    data: { url: './' },
  })];
  // pallino rosso sull'icona con il numero dei non letti
  if (typeof d.badge === 'number' && self.navigator.setAppBadge) {
    jobs.push(self.navigator.setAppBadge(d.badge).catch(() => {}));
  }
  e.waitUntil(Promise.all(jobs));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./');
  })());
});
