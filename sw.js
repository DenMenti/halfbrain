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
  const jobs = [self.registration.showNotification(d.title || 'SyncAgent', {
    body: d.body || '',
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    tag: d.tag || (d.vibrate ? 'halfbrain-ping' : 'halfbrain'),
    // la chiamata resta sullo schermo finché non la tocchi (dove il telefono lo permette)
    ...(d.req ? { requireInteraction: true } : {}),
    renotify: true,
    // il "Ti penso" vibra sempre (Android); su iPhone vibra come ogni notifica
    ...(d.vibrate ? { vibrate: d.vibrate, silent: false } : {}),
    // "Anche io" (o "ACK" su OFF) direttamente dalla notifica: lo mostrano i telefoni che lo permettono
    ...(d.act && d.rk ? { actions: [{ action: 'back', title: d.act }] } : {}),
    data: { url: './', rk: d.rk || null, ok: d.ok || '' },
  })];
  // pallino rosso sull'icona con il numero dei non letti
  if (typeof d.badge === 'number' && self.navigator.setAppBadge) {
    jobs.push(self.navigator.setAppBadge(d.badge).catch(() => {}));
  }
  e.waitUntil(Promise.all(jobs));
});

// indirizzo e chiave pubblica del server: li passa l'app quando si apre, qui si tengono in memoria
const CFG = 'hb-cfg-1';
self.addEventListener('message', e => {
  const m = e.data || {};
  if (m.t !== 'cfg' || !m.url || !m.key) return;
  e.waitUntil(caches.open(CFG).then(c => c.put('cfg', new Response(JSON.stringify({ url: m.url, key: m.key })))));
});
async function nudgeBack(rk) {
  const hit = await (await caches.open(CFG)).match('cfg');
  if (!hit) throw new Error('config');
  const { url, key } = await hit.json();
  const r = await fetch(url + '/rest/v1/rpc/nudge_back', {
    method: 'POST',
    headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_key: rk }),
  });
  if (!r.ok) throw new Error('http ' + r.status);
}

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const d = e.notification.data || {};
  if (e.action === 'back' && d.rk) {
    // si ricambia il pensiero senza aprire l'app; una conferma breve e muta, poi sparisce
    e.waitUntil((async () => {
      let ok = true;
      try { await nudgeBack(d.rk); } catch { ok = false; }
      await self.registration.showNotification(ok ? (d.ok || '✓') : 'Non inviato', { tag: 'halfbrain-ack', silent: true, icon: 'icon-192.png', badge: 'icon-192.png' });
      await new Promise(r => setTimeout(r, 3000));
      for (const n of await self.registration.getNotifications({ tag: 'halfbrain-ack' })) n.close();
    })());
    return;
  }
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./');
  })());
});
