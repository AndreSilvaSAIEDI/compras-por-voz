// Deixa o app abrir sem internet. Ao publicar uma versão nova, aumente o número.
const VERSAO = 'compras-v17';
const ARQUIVOS = ['./', 'index.html', 'css/estilo.css', 'js/app.js', 'js/categorias.js', 'js/dados.js', 'js/interpretador.js',
  'js/voz.js', 'js/separador.js', 'js/uniao.js', 'js/sincronia.js', 'js/nuvem.js', 'js/config.js', 'manifest.webmanifest', 'icones/compras-180.png', 'icones/compras-192.png', 'icones/compras-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSAO)
  .then(c => c.addAll(ARQUIVOS.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith('compras-') && k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSAO).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
