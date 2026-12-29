// Microfone: ouve enquanto o botão está seguro. Sem segurar (teclado, leitor de tela ou aparelho que
// não deixa), ouve até alguns segundos de silêncio.
const Reconhecedor = window.SpeechRecognition || window.webkitSpeechRecognition;
export const temVoz = Boolean(Reconhecedor);

const ERROS = {
  'not-allowed': 'Microfone bloqueado. Libere o microfone para este site no navegador ou digite o item.',
  'service-not-allowed': 'A voz não está liberada neste aparelho. Use o microfone do teclado ou digite.',
  'audio-capture': 'Nenhum microfone encontrado. Digite o item.',
  network: 'Sem internet para reconhecer a voz. Digite o item ou use o microfone do teclado.',
  'no-speech': 'Não ouvi nada. Segure o microfone enquanto fala.',
  'language-not-supported': 'Este navegador não reconhece português. Digite o item.',
};

export const SILENCIO = 3000;
// No Android o modo contínuo repete palavras; lá, reabrimos o microfone a cada pausa.
const continuo = !/Android/i.test(navigator.userAgent);

/** aoFinal recebe os trechos ouvidos, cada um com suas alternativas: [[melhor, outra...], ...] */
export function criarVoz({ aoMudar, aoParcial, aoFinal, aoErro }) {
  let atual = null;

  function ouvir(segurando) {
    const prontos = []; // trechos de sessões já encerradas do microfone
    let sessao = [], rec = null, relogio = 0, ultimo = '', acabou = false, parando = false, curtas = 0;
    const tudo = () => [...prontos, ...sessao];

    const encerrar = (erro, codigo) => {
      if (acabou) return;
      acabou = true; atual = null;
      clearTimeout(relogio);
      const r = rec; rec = null;
      try { r?.abort(); } catch { /* já estava fechado */ }
      aoMudar(false);
      const ouvido = tudo();
      if (ouvido.length) aoFinal(ouvido); else if (erro !== null) aoErro(erro || ERROS['no-speech'], codigo);
    };
    const cancelar = () => { prontos.length = 0; sessao = []; encerrar(null); };
    // Pede o resultado final do que ainda está sendo reconhecido; se ele não vier, usa o parcial.
    const parar = () => {
      if (acabou) return;
      clearTimeout(relogio);
      parando = true;
      relogio = setTimeout(() => encerrar(), tudo().length ? 1500 : 4000); // sem nada ainda, a internet pode estar lenta
      if (!rec) return encerrar();
      try { rec.stop(); } catch { encerrar(); }
    };
    const esperar = () => { if (parando || segurando) return; clearTimeout(relogio); relogio = setTimeout(parar, SILENCIO); };
    // Quem solta em cima da última sílaba não perde o fim da palavra.
    const soltar = () => { if (!acabou && !parando) { clearTimeout(relogio); relogio = setTimeout(parar, 300); } };

    function abrir() {
      const r = rec = new Reconhecedor();
      const inicio = Date.now();
      let falha = null;
      r.lang = 'pt-BR'; r.interimResults = true; r.maxAlternatives = 4; r.continuous = continuo;
      r.onresult = e => {
        if (acabou || rec !== r) return;
        sessao = [];
        for (const res of e.results) {
          const alt = [...res].map(a => a.transcript.trim()).filter(Boolean);
          if (!alt.length) continue;
          // Alguns navegadores repetem o trecho anterior com mais palavras.
          const ant = sessao[sessao.length - 1];
          if (ant && (alt[0].toLowerCase() + ' ').startsWith(ant[0].toLowerCase() + ' ')) sessao.pop();
          sessao.push(alt);
        }
        const texto = tudo().map(t => t[0]).join(' ').toLowerCase();
        if (!texto || texto === ultimo) return; // só fala nova reinicia a espera
        ultimo = texto;
        esperar();
        aoParcial(tudo().map(t => t[0]));
      };
      r.onspeechstart = () => { if (!acabou && rec === r && tudo().length) esperar(); };
      r.onerror = e => { falha = e.error; };
      r.onend = () => {
        if (acabou || rec !== r) return;
        rec = null;
        prontos.push(...sessao); sessao = [];
        if (parando) return encerrar();
        const grave = falha && falha !== 'no-speech';
        curtas = Date.now() - inicio < 400 ? curtas + 1 : 0;
        if (!prontos.length && (grave || !segurando || curtas > 4)) return encerrar(falha === 'aborted' ? null : ERROS[falha] || (falha ? 'Não consegui ouvir. Tente de novo ou digite o item.' : ''), falha);
        if (grave || curtas > 4) return encerrar();
        try { abrir(); } catch { encerrar(); }
      };
      r.start();
    }

    try { abrir(); } catch { acabou = true; atual = null; aoErro('Não consegui abrir o microfone. Digite o item.'); return; }
    atual = { parar, soltar, cancelar, ouviu: () => tudo().length > 0 };
    aoMudar(true, segurando);
  }

  return {
    segurar() { if (!atual) ouvir(true); },
    soltar() { atual?.soltar(); },
    cancelar() { atual?.cancelar(); },
    alternar() { if (atual) atual.parar(); else ouvir(false); },
    get ativo() { return !!atual; },
    get ouviu() { return !!atual?.ouviu(); },
  };
}
