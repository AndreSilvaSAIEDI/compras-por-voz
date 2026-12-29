// Transforma uma frase falada (ou digitada) em um comando. Valores em centavos.
import { categoriaDe, normalizar } from './categorias.js';

const NUMEROS = { um: 1, uma: 1, dois: 2, duas: 2, 'três': 3, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8,
  nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17,
  dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80,
  noventa: 90, cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400,
  quinhentos: 500, quinhentas: 500, seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900 };

const N = '\\d+(?:,\\d+)?';
export const PESO = 'quilogramas?|quilos?|kilos?|kg|gramas?|gr?|litros?|lt|l|mililitros?|ml';
export const EMBALAGEM = 'pacotes?|pct|caixas?|cx|latas?|garrafas?|bandejas?|maços?|fardos?|potes?|sacos?|dúzias?|duzias?|unidades?|un';
export const FIM = '(?=\\s|$)';

function unidade(p) {
  p = p.toLowerCase();
  if (/^(quil|kil|kg)/.test(p)) return 'kg';
  if (/^(ml|mili)/.test(p)) return 'ml';
  if (/^g(r|$|ramas?$)/.test(p) && !/^garr/.test(p)) return 'g';
  if (/^l(t|$|itros?$)/.test(p)) return 'L';
  if (/^(pac|pct)/.test(p)) return 'pct';
  if (/^(caix|cx)/.test(p)) return 'cx';
  if (/^d[uú]z/.test(p)) return 'dz';
  if (/^un/.test(p)) return 'un';
  return p.replace(/s$/, '');
}

const num = t => /^mei[oa]$/i.test(t) ? 0.5 : parseFloat(t.replace(',', '.'));
export const formatarNumero = n => String(Math.round(n * 1000) / 1000).replace('.', ',');

function numerosPorExtenso(texto) {
  const p = texto.split(' ');
  const v = i => { const k = (p[i] || '').toLowerCase(); return Object.hasOwn(NUMEROS, k) ? NUMEROS[k] : 0; };
  const saida = [];
  for (let i = 0; i < p.length; i++) {
    let n = v(i);
    if (!n) { saida.push(p[i]); continue; }
    if (n >= 100 && p[i + 1] === 'e' && v(i + 2) && v(i + 2) < 100) { n += v(i + 2); i += 2; }
    if (n % 100 >= 20 && n % 10 === 0 && p[i + 1] === 'e' && v(i + 2) && v(i + 2) < 10) { n += v(i + 2); i += 2; }
    saida.push(String(n));
  }
  return saida.join(' ');
}

export function preparar(texto) {
  const t = texto.trim()
    // O Chrome às vezes escreve "5 reais" como "5 BRL".
    .replace(/\bBRL\s*(?=\d)/gi, 'R$').replace(/(\d)\s*BRL\b/gi, '$1 reais')
    .replace(/(\d)\.(\d{3})(?=,\d)/g, '$1$2')
    .replace(/(\d)\s?[:.](\d)/g, '$1,$2')
    .replace(/(^|[^\d]),|,(?!\d)|[;!?"]|\.(?=\s|$)/g, '$1 ')
    .replace(/R\$\s*/gi, ' R$')
    .replace(new RegExp(`(\\d)(${PESO}|reais)${FIM}`, 'gi'), '$1 $2')
    .replace(/\s*\/\s*(kg|quilo|l|litro)(?=\s|$)/gi, ' o $1')
    .replace(/\s+/g, ' ').trim();
  return precoComoHora(numerosPorExtenso(t));
}

// Sem "reais", o reconhecedor escreve o preço como hora: "às 5 e 90", "às 5h90", "às 5 horas e 90".
const CONTADO = `(?:${PESO}|${EMBALAGEM}|metros?|rolos?|folhas?|sachês?|cápsulas?)`;
// 25 a 99 são centavos; de 10 a 24 só quando não vem outro produto depois ("a 5 e 12 ovos").
export const CENTS = `(?:(?:2[5-9]|[3-9]\\d)${FIM}(?!\\s${CONTADO}${FIM})|\\d{2}(?=$|\\s(?:cada|e|o|a|por|no|ao|total)(?:\\s|$)))`;
function precoComoHora(t) {
  const re = (f, g = 'gi') => new RegExp(f, g);
  return t
    .replace(re(`(\\d)\\s(?:vírgula|ponto)\\s(\\d{1,2})${FIM}`), '$1,$2')
    .replace(re(`(\\d)\\s(?:é|&|i)\\s(?=\\d{2}${FIM})`), '$1 e ')
    .replace(re(`(^|\\s)(\\d{1,3})[/-](\\d{2})${FIM}`), '$1$2,$3')
    .replace(re(`(^|\\s)(\\d{1,3})\\s?(?:horas?|hrs?|hs?)\\s?(?:e\\s)?(\\d{2})(?:\\s?min(?:utos?)?)?${FIM}`), '$1$2,$3')
    .replace(re(`(^|\\s)(?:às|ás|as|à|há)\\s(?=(?:R\\$)?\\d)`), '$1a ')
    .replace(re(`(^|\\s)a\\s(\\d{1,3})\\s?(?:horas?|hrs?|hs?)${FIM}`), '$1a $2')
    .replace(re(`(^|\\s)a\\s(\\d{1,3})\\se\\smei[ao]${FIM}(?!\\s${CONTADO})`), '$1a $2,50')
    .replace(re(`(^|\\s)(a\\s(?:R\\$)?|R\\$)(\\d{1,3})\\s(?:e\\s)?(${CENTS})`), '$1$2$3,$4');
}

const centavos = (r, c) => {
  if (c != null) return parseInt(r, 10) * 100 + parseInt(c, 10);
  return Math.round(num(r) * 100);
};

// Procura o preço. "solto" aceita número sem indicação de dinheiro no fim da frase.
function acharPreco(s, solto) {
  const tentar = (re, f) => {
    let m, ultimo = null;
    const g = new RegExp(re, 'gi');
    while ((m = g.exec(s))) { ultimo = m; if (m.index === g.lastIndex) g.lastIndex++; }
    if (!ultimo) return null;
    const ini = ultimo.index + ultimo[1].length;
    return { ini, fim: ultimo.index + ultimo[0].length, valor: f(ultimo) };
  };
  return tentar(`(^|\\s)R\\$(${N})(?:\\se\\s(\\d{1,2})(?:\\scentavos?)?${FIM})?`, m => centavos(m[2], m[3]))
    || tentar(`(^|\\s)(${N})\\s(?:reais|real)(?:\\s(?:e\\s)?(\\d{1,2})(?:\\scentavos?)?${FIM})?${FIM}`, m => centavos(m[2], m[3]))
    || tentar(`(^|\\s)(\\d{1,2})\\scentavos?${FIM}`, m => parseInt(m[2], 10))
    || tentar(`(^|\\s)(\\d+),(\\d{2})${FIM}`, m => centavos(m[2], m[3]))
    || tentar('(^|\\s)(\\d{1,3})\\se\\s(\\d{1,2})$', m => centavos(m[2], m[3]))
    || (solto && (tentar('(^|\\s)(\\d{1,3})\\s(\\d{2})$', m => centavos(m[2], m[3]))
      // O reconhecedor às vezes escreve "oito e cinquenta" como "850".
      || tentar('(^|\\s)(\\d{1,5}(?:,\\d)?)$', m => /^\d{3,}$/.test(m[2]) ? parseInt(m[2], 10) : centavos(m[2]))))
    || null;
}

const LIGACAO = /\s(?:por|a|à|às|ás|as|há|é|e|de|da|do|com|no|na|valor|preço|custa|custando|custou|está|tá|sai|saiu|deu|foi|cada|um|x)$/i;
function limparNome(t) {
  let s = ` ${t.replace(/\s+/g, ' ').trim()}`, antes;
  do { antes = s; s = s.replace(LIGACAO, ''); } while (s !== antes);
  s = s.trim();
  do { antes = s; s = s.replace(/^(?:de|do|da|dos|das|o|a|os|as|x|vezes|e)\s/i, ''); } while (s !== antes);
  if (/^(?:de|do|da|o|a|e|x|valor|preço|por|cada|custa)$/i.test(s)) s = '';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function interpretarItem(s, { modo, aprendidas }) {
  let por = null, m;
  const rePor = new RegExp(`\\s(?:o|a|por|cada)\\s(${PESO}|${EMBALAGEM})${FIM}(?!\\sde\\s)`, 'i');
  if ((m = rePor.exec(s))) { por = unidade(m[1]); s = s.slice(0, m.index) + s.slice(m.index + m[0].length); }
  s = s.replace(/\scada(?:\s(?:um|uma|1))?(?=\s|$)/i, '').trim();

  // Peso ou volume: "1 quilo e 200", "500 g", "meio quilo"
  let tam = null;
  const reTam = new RegExp(`(^|\\s)(${N}|mei[oa])\\s(${PESO})${FIM}(?:\\se\\s(mei[oa])${FIM}|(?:\\se)?\\s(\\d{2,3})\\s(?:gramas?|g|ml)${FIM}|\\se\\s(\\d{2,3})${FIM}(?!\\s(?:reais|real|centavos?|e\\s\\d)))?`, 'i');
  if ((m = reTam.exec(s))) {
    const un = unidade(m[3]);
    // "banana 6,99 quilo": dois decimais no fim da frase é preço, não peso.
    const ehPreco = modo === 'carrinho' && /,\d{2}$/.test(m[2]) && !m[4] && !m[5] && !m[6]
      && m.index + m[0].length === s.length && !acharPreco(s.slice(0, m.index), false);
    if (ehPreco) { por = un; s = s.slice(0, m.index) + ' R$' + m[2]; }
    else {
      const extra = m[4] ? 0.5 : (m[5] || m[6]) ? parseInt(m[5] || m[6], 10) / 1000 : 0;
      tam = { n: num(m[2]) + extra, un, antes: m.index === 0, composto: !!extra || /^mei/i.test(m[2]) };
      s = (s.slice(0, m.index) + (tam.antes ? '' : ' \u0001 ') + s.slice(m.index + m[0].length)).trim();
    }
  }

  let valor = null, ehTotal = false;
  const p = acharPreco(s, modo === 'carrinho');
  if (p) {
    valor = p.valor;
    let antes = s.slice(0, p.ini).trimEnd(), depois = s.slice(p.fim);
    const reAntes = /(?:^|\s)(?:(?:no|valor|preço|o|em|deu)\s)*(?:total|ao todo|tudo)(?:\s(?:de|é|deu|por|foi))?$/i;
    const reDepois = /^\s(?:no\s|o\s|ao\s|de\s)?(?:total|todo|tudo)(?=\s|$)/i;
    if (reAntes.test(antes)) { ehTotal = true; antes = antes.replace(reAntes, ''); }
    if (reDepois.test(depois)) { ehTotal = true; depois = depois.replace(reDepois, ''); }
    s = `${limparFim(antes)} ${depois}`.trim();
  }

  // Quantidade
  let qtd = null, medida = 'un';
  s = s.replace(/\s+/g, ' ').trim();
  if ((m = new RegExp(`(^|\\s)(${N}|meia)\\s(${EMBALAGEM})${FIM}(?:\\sde${FIM})?`, 'i').exec(s))) {
    qtd = num(m[2]); medida = unidade(m[3]);
    s = `${s.slice(0, m.index)} ${s.slice(m.index + m[0].length)}`;
  } else if ((m = new RegExp(`^(${EMBALAGEM})\\sde\\s`, 'i').exec(s))) {
    qtd = 1; medida = unidade(m[1]); s = s.slice(m[0].length);
  } else if (!tam && (m = new RegExp(`^(${PESO})\\sd[eao]\\s`, 'i').exec(s))) {
    tam = { n: 1, un: unidade(m[1]), antes: true }; s = s.slice(m[0].length);
  } else if ((m = new RegExp(`^(${N})(?:\\s|$)`).exec(s)) && !(tam && tam.antes)) {
    qtd = num(m[1]); s = s.slice(m[0].length);
  } else if (!(tam && tam.antes) && (m = /^(.*\S)\s(\d{1,2})$/.exec(s)) && +m[2] > 0 && +m[2] <= 20
    && !/(?:tipo|número|em|fator|total|n°)$/i.test(m[1])) {
    qtd = +m[2]; s = m[1];
  }

  let nome = limparNome(s.replace(/\s*\u0001\s*/, ' \u0001 ').replace(/\s(?:de|com)\s\u0001/i, ' \u0001'));
  const semMarca = limparNome(nome.replace('\u0001', ' '));
  const categoria = categoriaDe(semMarca, aprendidas);
  const qtdDita = qtd != null || !!tam;
  let fechado = false; // true: o valor é do pacote inteiro, não de cada kg ou L

  if (medida === 'dz' && qtd === 0.5 && por !== 'dz') {
    nome = `${semMarca} 6 un`; qtd = 1; medida = 'un';
  } else if (tam) {
    // Vendido a peso (valor é do quilo), embalagem fechada ("arroz 5 kg", valor do pacote)
    // ou várias embalagens ("2 arroz 5 kg": o tamanho fica no nome)?
    const aPeso = qtd == null && (por === 'kg' || por === 'L' || tam.composto && tam.un === 'kg'
      || ['Hortifruti', 'Açougue'].includes(categoria) && ['kg', 'g'].includes(tam.un)
      || tam.antes && ['Frios e laticínios', 'Padaria', 'Outros'].includes(categoria));
    if (aPeso) {
      const mil = modo === 'carrinho' && (tam.un === 'g' || tam.un === 'ml');
      qtd = mil ? tam.n / 1000 : tam.n;
      medida = mil ? (tam.un === 'g' ? 'kg' : 'L') : tam.un;
      nome = semMarca;
    } else if (qtd == null || qtd === 1 && medida === 'un') {
      qtd = tam.n; medida = tam.un; nome = semMarca;
      fechado = qtd !== 1 || medida === 'g' || medida === 'ml';
    } else {
      const rotulo = `${formatarNumero(tam.n)} ${tam.un}`;
      nome = nome.includes('\u0001') ? nome.replace('\u0001', rotulo).replace(/\s+/g, ' ') : semMarca && `${semMarca} ${rotulo}`;
    }
  } else {
    nome = semMarca;
    if (por && medida === 'un') medida = por === 'g' ? 'kg' : por === 'ml' ? 'L' : por;
    if (qtd && !Number.isInteger(qtd) && medida === 'un') medida = 'kg';
  }
  if (!(qtd > 0)) qtd = 1;
  if (ehTotal && valor != null && !fechado) valor /= qtd;
  return { produto: nome, qtd, medida, valor, categoria, qtdDita, fechado };
}

function limparFim(t) {
  let s = ` ${t}`, antes;
  do { antes = s; s = s.replace(LIGACAO, ''); } while (s !== antes);
  return s.trim();
}

/**
 * modo "carrinho": número solto no fim é preço. modo "lista": é quantidade.
 * Retorna { acao: adicionar | remover | mudar | precoUltimo | desfazer | nada, ... }
 */
export function interpretar(texto, { modo = 'carrinho', aprendidas = {} } = {}) {
  const s = preparar(texto);
  let m;
  if (/^(?:desfazer|desfaz|desfaça|cancelar|cancela)$/i.test(s)) return { acao: 'desfazer' };
  if ((m = /^(?:remover|remove|remova|tirar|tira|tire|retirar|retira|retire|excluir|exclui|apagar|apaga|deletar|deleta)\s(.+)$/i.exec(s)))
    return { acao: 'remover', produto: limparNome(m[1].replace(/\sd[ao]\s(?:carrinho|lista)$/i, '')) };
  if ((m = /^(?:mudar|muda|mude|alterar|altera|altere|trocar|troca|troque|corrigir|corrige|corrija|atualizar|atualiza)\s(?:(?:o\s|a\s)?(preço|valor|quantidade)\s)?(.+?)\s(?:para|pra|por)\s(.+)$/i.exec(s))) {
    const produto = limparNome(m[2]);
    const campo = (m[1] || '').toLowerCase();
    const alvo = m[3];
    const reQtd = new RegExp(`^(${N}|mei[oa])(?:\\s(${PESO}|${EMBALAGEM}))?(?:\\se\\s(mei[oa]|\\d{2,3}))?$`, 'i');
    const q = reQtd.exec(alvo);
    const preco = campo !== 'quantidade' && acharPreco(alvo, campo !== '');
    const temUnidade = q && q[2];
    if (preco && (campo || !temUnidade)) return { acao: 'mudar', produto, valor: preco.valor };
    if (q && num(q[1]) > 0) {
      const extra = q[3] ? (/^mei/i.test(q[3]) ? 0.5 : +q[3] / 1000) : 0;
      let qtd = num(q[1]) + extra, medida = q[2] ? unidade(q[2]) : null;
      if (medida === 'g') { qtd /= 1000; medida = 'kg'; }
      if (medida === 'ml') { qtd /= 1000; medida = 'L'; }
      return { acao: 'mudar', produto, qtd, medida };
    }
    return { acao: 'nada' };
  }
  const corpo = s.replace(/^(?:adicionar|adiciona|adicione|acrescentar|acrescenta|colocar|coloca|coloque|põe|por|bota|botar|incluir|inclui|inclua|peguei|pegar|pega|comprar|comprei|compra|quero|lançar|lança|mais)(?:\s|$)/i, '');
  const item = interpretarItem(corpo, { modo, aprendidas });
  if (!item.produto) return item.valor != null ? { acao: 'precoUltimo', valor: item.valor } : { acao: 'nada' };
  return { acao: 'adicionar', ...item };
}

// Palavras que dizem o que é o produto: ignora ligações, tamanho e "refrigerante".
function palavrasChave(nome) {
  const p = normalizar(nome).split(' ').filter(x => !/^(de|do|da|com|e|para)$/.test(x));
  const c = normalizar(nome.replace(new RegExp(`(^|\\s)${N}\\s(${PESO}|un)${FIM}`, 'gi'), ' ')).split(' ')
    .filter(x => x && !/^(de|do|da|com|e|para|refrigerante)$/.test(x));
  return c.length ? c : p;
}

// Encontra o item cujo nome combina com o falado ("arroz" ↔ "Arroz Tio João 5 kg").
export function acharItem(nome, itens, { mesmaCategoria = null } = {}) {
  const a = palavrasChave(nome);
  let melhor = null, nota = 0;
  itens.forEach(item => {
    if (mesmaCategoria && item.categoria !== mesmaCategoria) return;
    const b = palavrasChave(item.produto);
    const comuns = a.filter(p => b.includes(p)).length;
    if (!comuns || comuns < Math.min(a.length, b.length)) return;
    const n = comuns / Math.max(a.length, b.length);
    if (n >= nota) { nota = n; melhor = item; }
  });
  return melhor;
}
