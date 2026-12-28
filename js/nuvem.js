// Conta Google e gravação na nuvem (Firebase). O app funciona inteiro sem isto.
import { CONFIG } from './config.js';
import { sincronizar } from './sincronia.js';

const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/firebase-';
const LOGADO = 'compras-logado';

export function criarNuvem({ obter, aplicar, aoTrocarConta, podeAplicar, aoMudar }) {
  let fb = null, carregando = null, usuario = null, relogio = null, rodando = false, denovo = false;
  let estado = { situacao: localStorage.getItem(LOGADO) ? 'conectando' : 'fora' };
  const mudar = e => { estado = e; aoMudar(e); };

  function carregarSdk() {
    return carregando ||= (async () => {
      const [a, u, f] = await Promise.all(['app', 'auth', 'firestore-lite'].map(n => import(`${SDK}${n}.js`)));
      const app = a.initializeApp(CONFIG);
      const auth = u.initializeAuth(app, { persistence: [u.indexedDBLocalPersistence, u.browserLocalPersistence], popupRedirectResolver: u.browserPopupRedirectResolver });
      auth.languageCode = 'pt-BR';
      fb = { auth, u, f, db: f.getFirestore(app) };
      u.onAuthStateChanged(auth, x => {
        usuario = x;
        if (!x) { localStorage.removeItem(LOGADO); mudar({ situacao: 'fora' }); return; }
        localStorage.setItem(LOGADO, '1');
        aoTrocarConta(x.uid);
        mudar({ situacao: 'enviando', email: x.email });
        agendar(0);
      });
    })().catch(e => { carregando = null; throw e; });
  }

  async function rodar() {
    if (!usuario) return;
    if (rodando) { denovo = true; return; }
    if (!podeAplicar()) { agendar(2000); return; }
    rodando = true;
    const { uid, email } = usuario;
    try {
      const { f, db } = fb, doc = nome => f.doc(db, 'usuarios', uid, 'dados', nome);
      const unido = await f.runTransaction(db, t => sincronizar({
        ler: async nome => { const d = await t.get(doc(nome)); return d.exists() ? d.data().json : null; },
        gravar: (nome, json) => t.set(doc(nome), { json, em: f.serverTimestamp() }),
        apagar: nome => t.delete(doc(nome)),
      }, structuredClone(obter())));
      if (usuario?.uid !== uid) return;
      if (!podeAplicar()) { agendar(2000); return; }
      aplicar(unido);
      mudar({ situacao: 'salvo', email, hora: new Date() });
    } catch (e) {
      console.warn('Sincronização:', e.code || e.message);
      if (usuario?.uid === uid) mudar({ situacao: navigator.onLine === false || e.code === 'unavailable' ? 'semInternet' : 'erro', email });
      agendar(30000);
    } finally {
      rodando = false;
      if (denovo) { denovo = false; agendar(500); }
    }
  }
  function agendar(ms = 1500) { clearTimeout(relogio); relogio = setTimeout(rodar, ms); }

  const retomar = () => {
    if (document.hidden) return;
    if (usuario) agendar(300);
    else if (localStorage.getItem(LOGADO)) carregarSdk().catch(() => mudar({ situacao: 'semInternet' }));
  };
  addEventListener('online', retomar);
  document.addEventListener('visibilitychange', retomar);
  setInterval(() => { if (usuario && !document.hidden && !rodando) agendar(0); }, 60000);
  retomar();

  return {
    get estado() { return estado; },
    mudou: () => { if (usuario) agendar(); },
    // Carrega antes do toque: no iPhone, a janela de login só abre se for chamada direto no toque.
    preparar: carregarSdk,
    async entrar() {
      if (!fb) await carregarSdk();
      const p = new fb.u.GoogleAuthProvider();
      p.setCustomParameters({ prompt: 'select_account' });
      await fb.u.signInWithPopup(fb.auth, p);
    },
    async sair() { clearTimeout(relogio); await fb.u.signOut(fb.auth); },
  };
}
