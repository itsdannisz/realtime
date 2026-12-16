// RealTime: aviso de atualização, alarme de fim de expediente e push
(() => {
  const VAPID_PUBLICA = 'BF3I2sxgEYgH3GMPfCcmFvXICqDBX5KoskKu9oWfO0JC1bpZbnDvjxHVKmmNmGBDFHkbiXOHepoEsnD3Uz7m3qA';
  const $ = (id) => document.getElementById(id);
  const logado = () => sbClient && currentUserId !== 'guest';

  document.body.insertAdjacentHTML('beforeend', `
  <div id="upBar" hidden style="position:fixed;left:16px;right:16px;bottom:16px;max-width:460px;margin:auto;z-index:9998;background:var(--card-white);border:2px solid var(--c-laranja);border-radius:12px;padding:14px;display:flex;gap:12px;align-items:center;box-shadow:var(--shadow-card)">
    <span id="upTxt" style="flex:1;font-weight:700"></span><button class="btn-laranja" id="upBtn" style="width:auto">Atualizar</button></div>
  <dialog id="dlgFim" style="text-align:center;max-width:400px">
    <h3>Hora de encerrar o expediente</h3>
    <div id="fimMin" class="mono" style="font-size:44px;font-weight:800;color:var(--c-laranja);margin:12px 0"></div>
    <p class="muted" id="fimInfo" style="margin-bottom:14px"></p>
    <button class="btn-laranja" id="fimOk">Encerrar expediente</button>
    <button class="btn" id="fimMais" style="width:100%;margin-top:8px">Vou ficar mais: silenciar 10 min</button>
    <button class="btn" id="fimPip" style="width:100%;margin-top:8px">Manter contador na frente das janelas</button>
  </dialog>`);

  // ---- Atualização ----
  let versao = null;
  function mostrarAtualizacao(msg) {
    $('upTxt').textContent = msg || 'Há uma nova versão do banco de horas.';
    $('upBar').hidden = false;
  }
  async function checarVersao() {
    try {
      const v = await (await fetch('versao.json?t=' + Date.now(), { cache: 'no-store' })).json();
      if (versao === null) versao = v.versao;
      else if (v.versao !== versao) mostrarAtualizacao(v.mensagem);
    } catch (e) {}
  }
  async function atualizar() {
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      await reg?.update();
      for (const k of await caches.keys()) await caches.delete(k);
    } catch (e) {}
    location.replace(location.pathname);
  }
  $('upBtn').onclick = atualizar;
  checarVersao();
  setInterval(checarVersao, 5 * 60000);
  if (new URLSearchParams(location.search).has('atualizar')) atualizar();

  // ---- Som contínuo (WAV gerado aqui, toca em loop mesmo minimizado) ----
  function criarSom() {
    const taxa = 8000, n = taxa * 2, b = new DataView(new ArrayBuffer(44 + n * 2));
    const txt = (p, s) => [...s].forEach((c, i) => b.setUint8(p + i, c.charCodeAt(0)));
    txt(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); txt(8, 'WAVEfmt '); b.setUint32(16, 16, true);
    b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, taxa, true); b.setUint32(28, taxa * 2, true);
    b.setUint16(32, 2, true); b.setUint16(34, 16, true); txt(36, 'data'); b.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) {
      const t = i / taxa, liga = t < 0.9 && (t % 0.3) < 0.2;
      b.setInt16(44 + i * 2, liga ? Math.sin(2 * Math.PI * 880 * t) * 12000 : 0, true);
    }
    const a = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' })));
    a.loop = true;
    return a;
  }
  const som = criarSom();

  // ---- Fim de expediente ----
  let tocando = false, soneca = 0, ultimoMin = -1, pip = null;
  function aberto() {
    const hoje = getLocalDateStr();
    if (Core.isWeekendOrHoliday(hoje)) return null;
    return appState.entries.find(e => e.date === hoje && e.type === 'trabalhado' && e.status !== 'pendente_aprovacao' && e.entrada && !e.saida);
  }
  async function notificar(min, alertar) {
    if (window.Notification?.permission !== 'granted') return;
    const reg = await navigator.serviceWorker.ready;
    reg.showNotification('Encerre seu expediente', {
      body: min ? `Você está há ${min} min além do horário.` : 'Sua meta de hoje foi cumprida.',
      tag: 'fim-dia', renotify: alertar, silent: !alertar, requireInteraction: true,
      icon: 'icons/icon-192.png',
      actions: [{ action: 'encerrar', title: 'Encerrar agora' }, { action: 'soneca', title: 'Mais 10 min' }]
    });
  }
  async function parar() {
    tocando = false; ultimoMin = -1; som.pause();
    if ($('dlgFim').open) $('dlgFim').close();
    pip?.close();
    const reg = await navigator.serviceWorker?.getRegistration();
    (await reg?.getNotifications({ tag: 'fim-dia' }))?.forEach(n => n.close());
  }
  function ciclo() {
    const e = aberto();
    const agora = new Date(), minAgora = agora.getHours() * 60 + agora.getMinutes();
    const alvo = e && Core.toMinutes(e.entrada) + (e.intervalo ?? 60) + (appState.config.expected || 360);
    if (!e || minAgora < alvo) { if (tocando) parar(); return; }
    const extra = minAgora - alvo, mudou = extra !== ultimoMin;
    const calado = Date.now() < soneca;
    const comecar = !tocando && !calado;
    tocando = !calado; ultimoMin = extra;
    $('fimMin').textContent = '+' + Core.fromMinutes(extra);
    if (pip) pip.document.body.firstChild.textContent = $('fimMin').textContent;
    if (comecar) {
      if (!$('dlgFim').open) $('dlgFim').showModal();
      som.currentTime = 0;
      som.play().then(() => { $('fimInfo').textContent = 'Tempo além do horário. O som para quando você encerrar.'; })
        .catch(() => { $('fimInfo').textContent = 'Clique em qualquer lugar para ativar o som.'; });
    } else if (tocando && som.paused) som.play().catch(() => {});
    if (comecar || mudou) notificar(extra, comecar);
  }
  function silenciar() {
    soneca = Date.now() + 10 * 60000; tocando = false; som.pause();
    if ($('dlgFim').open) $('dlgFim').close();
  }
  async function encerrar() {
    if (!aberto()) return;
    await parar();
    finalizarDiaInstantaneo();
  }
  $('fimOk').onclick = encerrar;
  $('fimMais').onclick = silenciar;
  $('dlgFim').addEventListener('cancel', ev => ev.preventDefault());
  $('fimPip').hidden = !window.documentPictureInPicture;
  $('fimPip').onclick = async () => {
    pip = await documentPictureInPicture.requestWindow({ width: 240, height: 130 });
    pip.document.body.style.cssText = 'margin:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;height:100vh;background:#111827;color:#EC894D;font:800 34px monospace';
    const t = pip.document.createElement('div'), b = pip.document.createElement('button');
    t.textContent = $('fimMin').textContent; b.textContent = 'Encerrar expediente';
    b.onclick = () => { window.focus(); encerrar(); };
    pip.document.body.append(t, b);
    pip.onpagehide = () => { pip = null; };
  };
  // Web Worker: o relógio não é atrasado quando a janela está minimizada
  new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),10000)']))).onmessage = ciclo;

  // ---- Permissão, push e botões da notificação ----
  async function inscrever() {
    try {
      if (!logado() || Notification.permission !== 'granted') return;
      const reg = await navigator.serviceWorker.ready;
      const chave = Uint8Array.from(atob(VAPID_PUBLICA.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
      const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave });
      await sbClient.from('bh_push').upsert({ endpoint: sub.endpoint, user_id: currentUserId, sub: sub.toJSON() });
    } catch (e) { console.warn('Push:', e); }
  }
  document.addEventListener('click', async () => {
    if (window.Notification?.permission === 'default') await Notification.requestPermission();
    inscrever();
    if (tocando) som.play().catch(() => {});
  }, { once: false, capture: true });
  setTimeout(inscrever, 8000);

  navigator.serviceWorker?.addEventListener('message', ({ data }) => {
    if (data.acao === 'encerrar') encerrar();
    if (data.acao === 'soneca') silenciar();
    if (data.acao === 'atualizar') mostrarAtualizacao(data.mensagem);
  });

  // Gestão: avisa quem está com o app fechado
  document.querySelector('.more-actions-menu').insertAdjacentHTML('beforeend', '<button class="btn" id="btnAvisarUp">Avisar equipe: atualização</button>');
  $('btnAvisarUp').onclick = async () => {
    if (!isAdminUser || !logado()) return showToast('Só a gestão pode enviar este aviso.', { tone: 'warn' });
    if (!await pedirConfirmacao('Enviar aviso de atualização para toda a equipe?')) return;
    const { error } = await sbClient.functions.invoke('avisar', { body: { tipo: 'atualizacao' } });
    showToast(error ? 'Não consegui enviar o aviso: ' + error.message : 'Aviso enviado.');
  };
})();
