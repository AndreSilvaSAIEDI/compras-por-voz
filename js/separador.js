// Separa vários itens ditos de uma vez: "5 tomates a 5 reais e uma alface a 2 reais".
import { interpretar, preparar, CENTS, PESO, EMBALAGEM, FIM } from './interpretador.js';

const MEDIDA = `(?:${PESO}|${EMBALAGEM})`;
const COMANDO = 'adicionar|adiciona|adicione|acrescentar|acrescenta|acrescente|colocar|coloca|coloque|incluir|inclui|inclua|peguei|lançar|lança|lance|remover|remova|mudar|mude';
const CORRECAO = /^(?:remov|tir[ae]|retir|exclu|apag|delet|mud|alter|troc|corri[gj]|atualiz|desfa|cancel)/i;
const EXPRESSOES = [/água e sal/i, /alho e óleo/i, /cebola e salsa/i, /mel e limão/i, /leite e mel/i];

// Produtos que levam o nome dos ingredientes: "tempero cebola alho e salsa", "suco de laranja e acerola".
const SALGADO = /(?:^|\s)(?:temperos?|molhos?|caldos?|sopas?|pizzas?|patês?|tortas?|lasanhas?|maioneses?|azeites?|salgadinhos?|biscoitos?|bolachas?|torradas?|farofas?|batata palha)\s(?:.*\s)?\S+$/i;
const DOCE = /(?:^|\s)(?:sucos?|néctar|polpas?|refrescos?|chás?|iogurtes?|vitaminas?|bolos?|sorvetes?|picolés?|gelatinas?|geleias?|balas?|biscoitos?|bolachas?|refrigerantes?|barras?)\s(?:.*\s)?\S+$/i;
const TEMPEROS = /^(?:cebola|cebolinha|alho|salsa|salsinha|salva|sálvia|coentro|cheiro verde|pimenta|sal|limão|orégano|manjericão|louro|cominho|açafrão|colorau|páprica|ervas?|ervas finas|azeitona|tomate|queijo|presunto|bacon|requeijão|catupiry|calabresa|óleo|mostarda|mel)(?:\s(?:do reino|preta|branca|roxa|verde|frit[ao]))?$/i;
const FRUTAS = /^(?:laranja|limão|acerola|morango|banana|maçã|manga|maracujá|uva|abacaxi|goiaba|mamão|cenoura|beterraba|pêssego|coco|caju|framboesa|amora|cereja|ameixa|melancia|hortelã|gengibre|canela|mel|aveia|chocolate|baunilha|castanha|frutas vermelhas)$/i;
const mistura = (antes, depois) => SALGADO.test(antes) && TEMPEROS.test(depois) || DOCE.test(antes) && FRUTAS.test(depois);

// Centavos ("e 50") ou quantidade do próximo item ("e 2 alfaces", "e 12 ovos")?
const CENTAVOS = `(?:\\s(?:e\\s)?\\d{1,2}\\scentavos?${FIM}|\\se\\s\\d{2}(?=$|\\se\\s|\\s(?:o|a|por|cada|no|ao)\\s|\\scada$)|\\se\\s(?:2[5-9]|[3-9]\\d)${FIM}(?!\\s${MEDIDA}${FIM}))?`;
const DEPOIS = `(?:\\s(?:cada(?:\\s(?:um|uma|1))?${FIM}|(?:o|a|por)\\s${MEDIDA}${FIM}(?!\\sde\\s)|(?:(?:no|ao|de)\\s)?(?:total|todo|tudo)${FIM}))*`;
const FORTE = `R\\$\\d+(?:,\\d+)?${FIM}${CENTAVOS}|\\d+(?:,\\d+)?\\s(?:reais|real)${FIM}${CENTAVOS}|\\d{1,2}\\scentavos?${FIM}|\\d+,\\d{2}${FIM}(?!\\s${MEDIDA}${FIM})|\\d+,\\d{2}\\s(?:kg|quilos?)(?=\\se\\s)`;
const FRACO = `|\\d{1,3}\\s${CENTS}|\\d{3,4}${FIM}(?!\\s(?:${MEDIDA}|metros?|rolos?|folhas?|sachês?|cápsulas?|reais|real)${FIM})|\\d{1,3}\\se\\s(?:2[5-9]|[3-9]\\d)${FIM}(?!\\s${MEDIDA}${FIM})|(?:a|à|por|custa)\\s\\d{1,3}${FIM}(?!\\s(?:${MEDIDA}|reais|real|centavos?|e\\s\\d{2})${FIM})`;

const limpar = t => t.replace(/^(?:\s|(?:e|mais|também|depois|aí)\s)+/i, '').replace(/(?:\s(?:e|mais|também))+\s*$/i, '').trim();

/** Recebe os trechos ouvidos (cada pausa curta fecha um) e devolve uma frase por item. */
export function separar(trechos, { modo = 'carrinho', aprendidas = {} } = {}) {
  const ler = t => interpretar(t, { modo, aprendidas });
  const temProduto = t => { if (/^mei[oa]$/i.test(t.trim())) return false; const r = ler(t); return r.acao !== 'adicionar' ? CORRECAO.test(t) : /\p{L}{2}/u.test(r.produto); };
  const temPreco = t => ler(t).valor != null;

  function porPreco(s) {
    const re = new RegExp(`(?:^|\\s)(?:${FORTE}${modo === 'carrinho' ? FRACO : ''})${DEPOIS}`, 'gi');
    const saida = [];
    let inicio = 0, m;
    while ((m = re.exec(s))) {
      const fim = m.index + m[0].length, antes = s.slice(inicio, fim), resto = s.slice(fim);
      if (!temProduto(limpar(antes)) || /^\s(?:de|do|da)\s/i.test(resto) || !temProduto(limpar(resto))) continue;
      // "coca-cola 8,50 zero": o que sobrou só completa o nome.
      const r = ler(limpar(resto));
      if (r.valor == null && r.categoria === 'Outros' && !/^\s(?:e\s|mais\s|\d)/i.test(resto)) continue;
      saida.push(antes);
      inicio = fim;
    }
    return [...saida, s.slice(inicio)].map(limpar);
  }

  function porLigacao(s) {
    const re = new RegExp(`\\se\\s|\\s(?=\\d+(?:,\\d+)?\\s${MEDIDA}\\sde\\s\\D)`, 'gi');
    const saida = [];
    let inicio = 0, m;
    while ((m = re.exec(s))) {
      const fim = m.index + m[0].length, antes = s.slice(inicio, m.index), resto = s.slice(fim);
      const proximo = resto.split(/\se\s/i)[0];
      if (!temProduto(antes) || !temProduto(proximo)) continue;
      const comQtd = /^(?:\d|mei[oa]\s)/i.test(resto);
      if (!comQtd) {
        // No carrinho quem separa é o preço ou a quantidade; o "e" sozinho faz parte do nome.
        if (modo === 'carrinho' && !/\D\s\d{1,3}$/.test(antes)) continue;
        const volta = `${antes.split(' ').pop()} e ${resto}`;
        if (EXPRESSOES.some(x => volta.search(x) === 0)) continue;
        const nome = antes.replace(new RegExp(`^.*?${MEDIDA}\\sde\\s`, 'i'), '');
        if (/\s(?:sabor|com)\s/i.test(` ${nome}`)) continue;
        if (mistura(antes, proximo.replace(/\s(?:R\$)?\d.*$/, ''))) continue;
        if (/\sde\s/i.test(nome) && ler(proximo).categoria === 'Outros') continue; // "suco de laranja e acerola"
      }
      saida.push(antes);
      inicio = fim;
    }
    return [...saida, s.slice(inicio)].map(limpar);
  }

  // Junta o que uma pausa curta cortou no meio: "5 tomates" ... "a 5 reais".
  const juntos = [];
  const pedacos = trechos.flatMap(t => t.split(/[,;.!?](?=\s|$)|\n/)).map(t => preparar(t)).filter(Boolean);
  for (const p of pedacos) {
    const ant = juntos[juntos.length - 1];
    const soPreco = ant && ler(ant).acao === 'precoUltimo';
    const continua = ant && !(soPreco && temPreco(p) && temProduto(p)) && (
      !temProduto(limpar(ant)) || !temProduto(limpar(p))
      || new RegExp(`^(?:de|do|da|com|sem|sabor|cada|total|(?:o|a|por)\\s${MEDIDA}$)(?=\\s|$)|^(?:o|a|por)\\s${MEDIDA}$`, 'i').test(p)
      || /\s(?:e|de|do|da|com|a|por)$/i.test(ant)
      || /(?:^|\s)temperos?$/i.test(ant) || /(?:^|\s)temperos?\s/i.test(ant) && !temPreco(ant) && TEMPEROS.test(p.split(/\se\s/i)[0]));
    if (continua) juntos[juntos.length - 1] = `${ant} ${p}`; else juntos.push(p);
  }

  // No carrinho o preço fecha o item: "leite" ... "integral" ... "5,49" é um produto só.
  if (modo === 'carrinho') for (let i = juntos.length - 2; i >= 0; i--) {
    const a = juntos[i], b = juntos[i + 1];
    if (CORRECAO.test(a) || CORRECAO.test(b) || new RegExp(`^(?:${COMANDO})\\s`, 'i').test(b) || ler(a).acao !== 'adicionar' || temPreco(a) || !temPreco(b) || /^\d/.test(b)) continue;
    juntos.splice(i, 2, `${a} ${b}`);
  }

  return juntos
    .flatMap(t => t.split(new RegExp(`\\s(?:e\\s)?(?=(?:${COMANDO})\\s)`, 'i')))
    .flatMap(t => CORRECAO.test(t) ? [t] : porPreco(t).flatMap(porLigacao))
    .filter(Boolean);
}
