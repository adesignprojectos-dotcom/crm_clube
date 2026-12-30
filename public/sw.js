/* Web Push delivery worker for the SCI CRM. */
self.addEventListener('push', (event) => {
  let message = {};
  try {
    message = event.data ? event.data.json() : {};
  } catch {
    message = { body: event.data ? event.data.text() : '' };
  }

  const title = typeof message.title === 'string' ? message.title : 'SCI CRM';
  const options = {
    body: typeof message.body === 'string' ? message.body : '',
    icon: typeof message.icon === 'string' ? message.icon : '/favicon.svg',
    badge: '/favicon.svg',
    tag: typeof message.tag === 'string' ? message.tag : undefined,
    data: { url: typeof message.url === 'string' ? message.url : '/' },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/', self.location.origin);
  if (target.origin !== self.location.origin) target.href = self.location.origin;

  event.waitUntil((async () => {
    const clientsList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of clientsList) {
      if ('navigate' in client) {
        try {
          const navigated = await client.navigate(target.href);
          if (navigated && 'focus' in navigated) await navigated.focus();
          return;
        } catch {
          // Fall back to an in-page message if navigation is unavailable.
        }
      }
      client.postMessage({ type: 'sci-notification-click', url: target.href });
      if ('focus' in client) await client.focus();
      return;
    }
    await self.clients.openWindow(target.href);
  })());
});
