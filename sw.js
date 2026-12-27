// Solo notificaciones: la web siempre se carga fresca.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json(); } catch { /* aviso vacío */ }
  e.waitUntil(self.registration.showNotification(d.titulo || 'Mochuelín', { body: d.texto || '', icon: 'icono-192.png', badge: 'insignia.png', lang: 'es', data: { ruta: d.ruta || '' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL('./#/' + e.notification.data.ruta, self.registration.scope).href;
  e.waitUntil((async () => {
    const [v] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!v) return self.clients.openWindow(url);
    await v.focus(); v.postMessage({ ruta: e.notification.data.ruta });
  })());
});
