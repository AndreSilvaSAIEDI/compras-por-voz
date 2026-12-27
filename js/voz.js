// Microfone: um toque ouve uma frase.
const Reconhecedor = window.SpeechRecognition || window.webkitSpeechRecognition;
export const temVoz = Boolean(Reconhecedor);

const ERROS = {
  'not-allowed': 'Microfone bloqueado. Libere o microfone para este site no navegador ou digite o item.',
  'service-not-allowed': 'A voz não está liberada neste aparelho. Use o microfone do teclado ou digite.',
  'audio-capture': 'Nenhum microfone encontrado. Digite o item.',
  network: 'Sem internet para reconhecer a voz. Digite o item ou use o microfone do teclado.',
  'no-speech': 'Não ouvi nada. Toque no microfone e fale de novo.',
  'language-not-supported': 'Este navegador não reconhece português. Digite o item.',
};

export function criarVoz({ aoMudar, aoParcial, aoFinal, aoErro }) {
  let rec = null;
  return {
    alternar() {
      if (rec) { rec.stop(); return; }
      const r = rec = new Reconhecedor();
      let resolvido = false;
      r.lang = 'pt-BR'; r.interimResults = true; r.maxAlternatives = 4; r.continuous = false;
      r.onresult = e => {
        const ultimo = e.results[e.results.length - 1];
        if (!ultimo.isFinal) { aoParcial([...e.results].map(x => x[0].transcript).join(' ')); return; }
        if (resolvido) return;
        resolvido = true;
        aoFinal([...ultimo].map(a => a.transcript));
        r.stop();
      };
      r.onerror = e => {
        if (resolvido || e.error === 'aborted') return;
        resolvido = true;
        aoErro(ERROS[e.error] || 'Não consegui ouvir. Tente de novo ou digite o item.');
      };
      r.onend = () => { if (rec === r) rec = null; aoMudar(false); if (!resolvido) aoErro(ERROS['no-speech']); };
      try { r.start(); aoMudar(true); } catch { rec = null; aoMudar(false); aoErro('Não consegui abrir o microfone. Digite o item.'); }
    },
  };
}
