/* global self, clients */
self.addEventListener('push', (event) => {
  if (!event.data) return
  const { corpo, tag, retorno } = event.data.json()
  if (Date.now() >= retorno) return
  event.waitUntil(self.registration.showNotification('Volta do almoço', {
    body: corpo,
    tag,
    icon: '/icon.svg',
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(clients.openWindow('/dashboard/ponto/bater'))
})
