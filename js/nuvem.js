// Conta Google e gravação na nuvem (Firebase). O app funciona inteiro sem isto.
import { CONFIG } from './config.js';
import { sincronizar, copiar, esvaziar } from './sincronia.js';

const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/firebase-';
const LOGADO = 'compras-logado';
const DIAS_CONVITE = 7;
const sorteio = () => [...crypto.getRandomValues(new Uint8Array(20))].map(b => b.toString(16).padStart(2, '0')).join('');
const falha = code => Object.assign(new Error(code), { code });

export function criarNuvem({ obter, aplicar, aoTrocarConta, podeAplicar, aoMudar, aoGrupo }) {
  let parceiro = null, emGrupo = false, ultima = 0, fb = null, carregando = null, usuario = null, relogio = null, rodando = false, denovo = false;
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
        emGrupo = false; parceiro = null;
        if (!x) { localStorage.removeItem(LOGADO); mudar({ situacao: 'fora' }); return; }
        localStorage.setItem(LOGADO, '1');
        aoTrocarConta(x.uid);
        mudar({ situacao: 'enviando', email: x.email });
        agendar(0);
      });
    })().catch(e => { carregando = null; throw e; });
  }

  // Onde ficam os dados: no espaço da própria pessoa ou no do grupo. Vale para todos os aparelhos dela.
  const pessoal = uid => ['usuarios', uid], doGrupo = gid => ['grupos', gid];
  const ref = (...p) => fb.f.doc(fb.db, ...p);
  const espaco = (t, base) => ({
    ler: async nome => { const d = await t.get(ref(...base, 'dados', nome)); return d.exists() ? d.data().json : null; },
    gravar: (nome, json) => t.set(ref(...base, 'dados', nome), { json, em: fb.f.serverTimestamp() }),
    apagar: nome => t.delete(ref(...base, 'dados', nome)),
  });
  const nomeDe = x => (x.displayName || x.email || 'Sem nome').slice(0, 80);
  async function lerGrupo(t, uid) {
    const v = await espaco(t, pessoal(uid)).ler('vinculo');
    const gid = v ? JSON.parse(v).gid : null;
    if (!gid) return null;
    const g = (await t.get(ref('grupos', gid))).data();
    return { gid, outros: g.membros.filter(m => m !== uid).map(m => g.nomes[m] || 'Outra pessoa') };
  }

  async function passo() {
    const { uid, email } = usuario;
    const r = await fb.f.runTransaction(fb.db, async t => {
      const grupo = await lerGrupo(t, uid);
      return { grupo, unido: await sincronizar(espaco(t, grupo ? doGrupo(grupo.gid) : pessoal(uid)), structuredClone(obter())) };
    });
    if (usuario?.uid !== uid) return false;
    if (!podeAplicar()) { agendar(2000); return false; }
    aplicar(r.unido);
    emGrupo = !!r.grupo; parceiro = r.grupo?.outros[0] || null;
    aoGrupo(parceiro);
    mudar({ situacao: 'salvo', email, hora: new Date() });
    return true;
  }
  // Convidar, aceitar e desvincular não podem cruzar com uma sincronização em andamento.
  async function exclusivo(acao) {
    if (!usuario) throw falha('sem-conta');
    for (let i = 0; rodando; i++) { if (i > 150) throw falha('ocupado'); await new Promise(r => setTimeout(r, 100)); }
    rodando = true;
    try { return await acao(usuario.uid); } finally { rodando = false; agendar(0); }
  }

  async function rodar() {
    if (!usuario) return;
    if (rodando) { denovo = true; return; }
    if (!podeAplicar()) { agendar(2000); return; }
    rodando = true; ultima = Date.now();
    const { uid, email } = usuario;
    try { await passo();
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
  // Com as listas compartilhadas (ou um convite pendente), confere mais vezes o que a outra pessoa lançou.
  setInterval(() => { if (usuario && !document.hidden && !rodando && Date.now() - ultima > (emGrupo ? 14000 : 59000)) agendar(0); }, 5000);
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
    /** Cria um convite que vale 7 dias e uma única pessoa. Devolve o código do link. */
    convidar: () => exclusivo(async uid => {
      if (!await passo()) throw falha('ocupado');
      const codigo = sorteio(), nome = nomeDe(usuario);
      await fb.f.runTransaction(fb.db, async t => {
        let grupo = await lerGrupo(t, uid);
        if (grupo?.outros.length) throw falha('ja-vinculado');
        if (!grupo) {
          grupo = { gid: sorteio() };
          t.set(ref('grupos', grupo.gid), { membros: [uid], nomes: { [uid]: nome }, convite: '' });
          espaco(t, pessoal(uid)).gravar('vinculo', JSON.stringify({ gid: grupo.gid }));
        }
        t.set(ref('convites', codigo), { gid: grupo.gid, de: uid, nome, expira: fb.f.Timestamp.fromMillis(Date.now() + DIAS_CONVITE * 864e5) });
      });
      await passo();
      return codigo;
    }),
    /** Quem convidou, antes de aceitar. */
    async verConvite(codigo) {
      if (!usuario) throw falha('sem-conta');
      const d = await fb.f.getDoc(ref('convites', codigo));
      if (!d.exists() || d.data().expira.toMillis() < Date.now()) throw falha('convite-invalido');
      if (d.data().de === usuario.uid) throw falha('convite-proprio');
      return d.data().nome;
    },
    aceitar: codigo => exclusivo(async uid => {
      if (!await passo()) throw falha('ocupado');
      await fb.f.runTransaction(fb.db, async t => {
        const d = await t.get(ref('convites', codigo));
        if (!d.exists()) throw falha('convite-invalido');
        const { gid } = d.data(), atual = await lerGrupo(t, uid);
        if (atual?.outros.length) throw falha('ja-vinculado');
        // Tinha um convite próprio que ninguém aceitou: os dados já estão no aparelho e vão para o grupo novo.
        const limpar = atual ? await esvaziar(espaco(t, doGrupo(atual.gid))) : () => {};
        limpar();
        if (atual) t.update(ref('grupos', atual.gid), { membros: fb.f.arrayRemove(uid), [`nomes.${uid}`]: fb.f.deleteField() });
        t.update(ref('grupos', gid), { membros: fb.f.arrayUnion(uid), [`nomes.${uid}`]: nomeDe(usuario), convite: codigo });
        espaco(t, pessoal(uid)).gravar('vinculo', JSON.stringify({ gid }));
        t.delete(ref('convites', codigo));
      });
      await passo();
      return parceiro;
    }),
    /** Cada pessoa fica com uma cópia de tudo; daí em diante, separadas. */
    desvincular: () => exclusivo(async uid => {
      const unido = await fb.f.runTransaction(fb.db, async t => {
        const grupo = await lerGrupo(t, uid);
        if (!grupo) return null;
        const meu = espaco(t, pessoal(uid));
        const tudo = await copiar(espaco(t, doGrupo(grupo.gid)), meu, structuredClone(obter()));
        meu.apagar('vinculo');
        t.update(ref('grupos', grupo.gid), { membros: fb.f.arrayRemove(uid), [`nomes.${uid}`]: fb.f.deleteField() });
        return tudo;
      });
      if (unido) aplicar(unido);
      emGrupo = false; parceiro = null; aoGrupo(null);
    }),
    async sair() { clearTimeout(relogio); await fb.u.signOut(fb.auth); },
  };
}
