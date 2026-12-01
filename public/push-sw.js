// Complete PWA + Background Web Push Service Worker for Takt
// Satisfies Android Chrome & iOS Safari PWA installability criteria and handles background Push alarms

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', function (event) {
  // Network-first fetch handler required by Chromium for standalone PWA installation eligibility
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request).catch(function () {
      return caches.match(event.request);
    })
  );
});

self.addEventListener('push', function (event) {
  let payload = {
    title: 'Takt Timetable Alarm',
    body: 'Scheduled task transition',
    tag: 'takt-alarm',
    kind: 'start',
    blockId: '',
    blockTitle: '',
    scheduledTime: '',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = Object.assign(payload, parsed);
    } catch (e) {
      payload.body = event.data.text() || payload.body;
    }
  }

  const vibratePattern =
    payload.kind === 'start'
      ? [300, 120, 300, 120, 400]
      : [400, 150, 400, 150, 500, 150, 600];

  const options = {
    body: payload.body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: payload.tag || 'takt-alarm',
    renotify: true,
    requireInteraction: true,
    vibrate: vibratePattern,
    data: payload,
    actions: [
      { action: 'open', title: 'Open Takt' },
      { action: 'dismiss', title: 'Dismiss' },
    ],
  };

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(payload.title, options),
      self.clients
        .matchAll({ type: 'window', includeUncontrolled: true })
        .then(function (clientList) {
          clientList.forEach(function (client) {
            client.postMessage({
              type: 'TAKT_PUSH_ALARM',
              payload: payload,
            });
          });
        }),
    ])
  );
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  if (event.action === 'dismiss') {
    return;
  }

  const payload = event.notification.data || {};

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then(function (clientList) {
        for (let i = 0; i < clientList.length; i++) {
          const client = clientList[i];
          if ('focus' in client) {
            client.postMessage({
              type: 'TAKT_NOTIFICATION_CLICK',
              payload: payload,
            });
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow('/?alarm=1');
        }
      })
  );
});
