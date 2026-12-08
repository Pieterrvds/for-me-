// Daybook's service worker. It does one job: show the notifications the
// server pushes, and open the right page when one is tapped. It caches
// nothing, so the app never shows an old page.

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('push', event => {
  let message = {};
  try {
    message = event.data ? event.data.json() : {};
  } catch {
    message = {body: event.data ? event.data.text() : ''};
  }
  event.waitUntil(
    self.registration.showNotification(message.title || 'Daybook', {
      body: message.body || '',
      // Same occasion, same tag: a repeat replaces the earlier one.
      tag: message.id,
      icon: '/icon-192.png',
      badge: '/badge-96.png',
      data: {url: message.url || '/'},
    }),
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/', self.location.origin);
  event.waitUntil(
    (async () => {
      // A headline opens at its source; everything else opens in Daybook,
      // in the window that is already there when there is one.
      if (target.origin === self.location.origin) {
        const windows = await self.clients.matchAll({type: 'window', includeUncontrolled: true});
        const open = windows.find(client => new URL(client.url).origin === target.origin);
        if (open) {
          await open.focus();
          if ('navigate' in open) await open.navigate(target.href).catch(() => {});
          return;
        }
      }
      await self.clients.openWindow(target.href);
    })(),
  );
});
