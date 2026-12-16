self.addEventListener('push', (ev) => {
  const d = ev.data ? ev.data.json() : {};
  const up = d.tipo === 'atualizacao';
  ev.waitUntil((async () => {
    const janelas = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (up) janelas.forEach(j => j.postMessage({ acao: 'atualizar' }));
    await self.registration.showNotification(up ? 'Atualização do banco de horas' : 'Encerre seu expediente', {
      body: up ? 'Há uma nova versão disponível.' : 'Seu ponto de hoje ainda está aberto.',
      tag: up ? 'atualizacao' : 'fim-dia', renotify: true, requireInteraction: true,
      icon: 'icons/icon-192.png',
      actions: up ? [{ action: 'atualizar', title: 'Atualizar' }] : [{ action: 'encerrar', title: 'Encerrar agora' }]
    });
  })());
});
self.addEventListener('notificationclick', (ev) => {
  ev.notification.close();
  const acao = ev.action || (ev.notification.tag === 'atualizacao' ? 'atualizar' : 'abrir');
  ev.waitUntil((async () => {
    const [j] = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!j) return clients.openWindow(acao === 'atualizar' ? './?atualizar=1' : './');
    if (acao !== 'soneca') await j.focus();
    j.postMessage({ acao });
  })());
});
