import { CATEGORIAS, categoriaDe, normalizar } from './categorias.js';
import { interpretar, acharItem, formatarNumero } from './interpretador.js';
import { carregar, salvar, validar, novoId, trocarDono } from './dados.js';
import { carimbar, unir, iguais } from './uniao.js';
import { criarNuvem } from './nuvem.js';
import { criarVoz, temVoz, SILENCIO } from './voz.js';
import { separar } from './separador.js';

const $ = s => document.querySelector(s);
const MEDIDAS = ['un', 'kg', 'L', 'pct', 'cx', 'dz', 'lata', 'garrafa', 'bandeja', 'maço', 'fardo', 'pote', 'saco', 'g', 'ml'];
const real = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const dinheiro = c => real.format(Math.round(c) / 100);
const totalDe = i => i.valor == null ? 0 : Math.round(i.fechado ? i.valor : i.qtd * i.valor);
const somar = itens => itens.reduce((s, i) => s + totalDe(i), 0);
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const lerNumero = t => {
  t = t.replace(/[R$\s]/g, '');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  return /^\d+(\.\d+)?$/.test(t) ? parseFloat(t) : NaN;
};

// A lista é só um checklist: não guarda preço nem depende do carrinho.
const semValores = d => {
  d.lista.forEach(i => {
    i.valor = null;
    // Versões antigas ligavam o item da lista ao do carrinho.
    if ('noCarrinho' in i) { i.feito ??= d.carrinho.some(c => c.id === i.noCarrinho); delete i.noCarrinho; }
  });
  return d;
};
const ICONES = { 'Hortifruti': '🥬', 'Açougue': '🥩', 'Frios e laticínios': '🧀', 'Padaria': '🥖', 'Mercearia': '🍚', 'Congelados': '🧊',
  'Bebidas': '🥤', 'Limpeza': '🧽', 'Higiene': '🧴', 'Pet': '🐾', 'Outros': '🛒' };
let dados = semValores(carregar());
let aba = dados.carrinho.length ? 'carrinho' : 'lista';

function el(tag, props = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) k.startsWith('on') || k in e ? e[k] = v : e.setAttribute(k, v);
  e.append(...filhos.filter(f => f != null));
  return e;
}

/* ---------- alterações, sempre com Desfazer ---------- */
let anterior = null, nuvem = null;
let salvo = structuredClone(dados); // como estava na última gravação, para saber o que mudou
function gravar() {
  carimbar(salvo, dados);
  salvo = structuredClone(dados);
  nuvem?.mudou();
  try { salvar(dados); return true; } catch { return false; }
}
let lote = null; // vários itens de uma vez: um só aviso e um só Desfazer
function alterar(mudanca, mensagem) {
  if (lote) { mudanca(); lote.feitos.push(mensagem); return; }
  anterior = JSON.stringify(dados);
  mudanca();
  const ok = gravar();
  desenhar();
  if (ok) avisar(mensagem, 'Desfazer', desfazer);
  else avisar('Sem espaço para salvar neste aparelho. Faça um backup em Ajustes.');
}
function desfazer() {
  if (!anterior) return avisar('Nada para desfazer.');
  dados = JSON.parse(anterior); anterior = null;
  gravar(); desenhar(); avisar('Desfeito.');
}
let relogio;
function avisar(texto, botao, acao) {
  if (lote) { lote.erros.push(texto); return; }
  const a = $('#aviso'), b = a.querySelector('button');
  a.querySelector('span').textContent = texto;
  b.hidden = !botao; b.textContent = botao || ''; b.onclick = acao || null;
  a.hidden = false;
  clearTimeout(relogio);
  relogio = setTimeout(() => { a.hidden = true; }, botao && texto.length < 70 ? 3500 : 5500); // erro e texto longo pedem mais leitura
}

/* ---------- desenho ---------- */
const LIXEIRA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10.3 11v5M13.7 11v5"/></svg>';
const remover = (item, qual) => alterar(() => { dados[qual] = dados[qual].filter(i => i.id !== item.id); }, `${item.produto} removido.`);

function linha(item, qual) {
  const lixeira = el('button', { type: 'button', className: 'lixeira', innerHTML: LIXEIRA, 'aria-label': `Remover ${item.produto} ${qual === 'lista' ? 'da lista' : 'do carrinho'}`, onclick: () => remover(item, qual) });
  const semPreco = item.valor == null;
  const c = (classe, texto) => el('span', { className: `${classe} num` }, texto);
  const dadosItem = el('button', { type: 'button', className: 'dados', onclick: () => editar(item, qual) },
    el('span', { className: 'c-produto' }, item.produto), c('c-qtd', formatarNumero(item.qtd)), c('c-medida', item.medida),
    ...(qual === 'lista' ? [] : [c('c-valor', semPreco ? '—' : dinheiro(item.valor)), c('c-total', semPreco ? 'Sem preço' : dinheiro(totalDe(item)))]));
  if (qual === 'carrinho') return el('div', { className: `linha${semPreco ? ' sem-valor sem-preco' : ''}${item.fechado ? ' fechado' : ''}` }, dadosItem, lixeira);
  const feito = !!item.feito;
  return el('div', { className: `linha${feito ? ' feito' : ''}` },
    el('button', { type: 'button', className: 'marca', role: 'checkbox', 'aria-checked': String(feito),
      'aria-label': item.produto, onclick: () => marcar(item) }), dadosItem, lixeira);
}

// Categorias recolhidas, lembradas em cada aparelho: "lista:Limpeza", "carrinho:Bebidas"...
const RECOLHIDAS = 'compras-recolhidas';
let recolhidas = new Set();
try { recolhidas = new Set(JSON.parse(localStorage.getItem(RECOLHIDAS)) || []); } catch { /* começa tudo aberto */ }
function recolher(chaves, sim, foco) {
  chaves.forEach(k => sim ? recolhidas.add(k) : recolhidas.delete(k));
  try { localStorage.setItem(RECOLHIDAS, JSON.stringify([...recolhidas])); } catch { /* só não lembra */ }
  desenhar();
  [...document.querySelectorAll('[data-dobra]')].find(b => b.dataset.dobra === foco)?.focus({ preventScroll: true });
}

function grupos(itens, qual) {
  const cats = CATEGORIAS.filter(c => itens.some(i => i.categoria === c)), chaves = cats.map(c => `${qual}:${c}`);
  const todas = chaves.every(k => recolhidas.has(k));
  const botaoTodas = cats.length > 1 && el('button', { type: 'button', className: 'dobrar-todas', 'data-dobra': `${qual}:`, onclick: () => recolher(chaves, !todas, `${qual}:`) }, todas ? 'Abrir categorias' : 'Recolher categorias');
  return [...(botaoTodas ? [botaoTodas] : []), ...cats.map((cat, n) => {
    const chave = chaves[n], fechada = recolhidas.has(chave);
    const doGrupo = itens.filter(i => i.categoria === cat), soma = somar(doGrupo);
    const sem = qual === 'carrinho' ? doGrupo.filter(i => i.valor == null).length : 0, faltam = doGrupo.filter(i => !i.feito).length;
    // Recolhida, a categoria ainda conta o que há dentro.
    const detalhe = !fechada ? '' : qual === 'lista' ? (faltam ? `Faltam ${faltam} de ${doGrupo.length}` : 'Tudo marcado')
      : plural(doGrupo.length, 'item', 'itens') + (sem ? `, ${sem} sem preço` : '');
    const cabeca = el('header', {}, el('h3', {}, el('button', { type: 'button', className: 'dobra', 'data-dobra': chave, 'aria-expanded': String(!fechada), onclick: () => recolher([chave], !fechada, chave) },
      el('span', { className: 'icone', 'aria-hidden': 'true' }, ICONES[cat]),
      el('span', { className: 'nome' }, cat, detalhe ? el('small', { className: sem ? 'alerta' : '' }, detalhe) : ''),
      el('span', { className: 'num' }, qual === 'carrinho' ? dinheiro(soma) : fechada ? '' : plural(doGrupo.length, 'item', 'itens')),
      el('span', { className: 'seta', 'aria-hidden': 'true' }))));
    if (fechada) return el('section', { className: 'categoria fechada' }, cabeca);
    return el('section', { className: `categoria${qual === 'lista' ? ' com-marca' : ''}` }, cabeca,
      el('div', { className: 'colunas', 'aria-hidden': 'true' }, ...[['produto', 'Produto'], ['qtd', 'Qtd'], ['medida', 'Medida'], ...(qual === 'lista' ? [] : [['valor', 'Valor'], ['total', 'Valor total']])]
        .map(([k, t]) => el('span', { className: `c-${k}` }, t))),
      ...doGrupo.map(i => linha(i, qual)));
  })];
}
const vazio = (icone, titulo, texto) => el('div', { className: 'vazio' }, el('span', { className: 'vazio-icone', 'aria-hidden': 'true' }, icone), el('b', {}, titulo), el('p', {}, texto));

function desenhar() {
  document.body.dataset.aba = aba;
  document.querySelectorAll('nav button').forEach(b => b.dataset.ir === aba ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  $('#entrada').hidden = aba === 'historico' || aba === 'ajustes';
  $('#frase').placeholder = aba === 'lista' ? 'Incluir na lista' : 'Incluir no carrinho';
  $('#btn-incluir').setAttribute('aria-label', $('#frase').placeholder);
  botaoEntrada();

  const total = somar(dados.carrinho), sem = dados.carrinho.filter(i => i.valor == null).length;
  $('#total').textContent = dinheiro(total);
  $('#resumo').textContent = plural(dados.carrinho.length, 'item', 'itens') + (sem ? `, ${sem} sem preço` : '');
  const L = dados.limite, uso = L ? total / L : 0;
  $('.hero').classList.toggle('estourou', uso > 1);
  $('#rotulo-total').textContent = !L ? 'Total do carrinho' : uso > 1 ? `Passou ${dinheiro(total - L)} do limite` : uso >= 0.8 ? `Atenção: restam ${dinheiro(L - total)}` : `Restam ${dinheiro(L - total)}`;
  $('#btn-limite').textContent = L ? `Limite ${dinheiro(L)}` : 'Definir limite';
  $('#barra').hidden = !L;
  $('#barra i').style.width = `${Math.min(100, uso * 100)}%`;

  const faltam = dados.lista.filter(i => !i.feito).length;
  const L2 = dados.lista.length;
  $('#btn-limpar').hidden = faltam === L2;
  $('#progresso').hidden = !L2;
  $('#progresso i').style.width = `${L2 ? (L2 - faltam) / L2 * 100 : 0}%`;
  $('#info-lista').textContent = dados.lista.length ? `${faltam ? `Faltam ${faltam} de ${dados.lista.length}` : 'Tudo marcado'}` : '';
  $('#itens-lista').replaceChildren(...(dados.lista.length ? grupos(dados.lista, 'lista')
    : [vazio('📝', 'O que está faltando em casa?', 'Segure o microfone, fale “2 quilos de tomate” e solte.')]));
  $('#itens-carrinho').replaceChildren(...(dados.carrinho.length ? grupos(dados.carrinho, 'carrinho')
    : [vazio('🛒', 'Seu carrinho está vazio', 'Pegou um produto? Segure o microfone, fale “refrigerante coca-cola 8,50” e solte.')]));
  $('#btn-finalizar').hidden = !dados.carrinho.length;
  $('#itens-historico').replaceChildren(...(dados.historico.length ? dados.historico.map(compra)
    : [vazio('🧾', 'Nenhuma compra finalizada', 'Quando você finalizar uma compra, ela aparece aqui com data e total.')]));
}

function compra(c) {
  const data = new Date(c.data).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
  return el('details', { className: 'compra' },
    el('summary', {}, el('span', {}, `${data}, ${plural(c.itens.length, 'item', 'itens')}`), el('span', { className: 'num' }, dinheiro(somar(c.itens)))),
    el('ul', {}, ...c.itens.map(i => el('li', {}, el('span', {}, `${i.produto}, ${formatarNumero(i.qtd)} ${i.medida}${i.valor == null || i.fechado ? '' : ` × ${dinheiro(i.valor)}`}`),
      el('span', { className: 'num' }, i.valor == null ? 'Sem preço' : dinheiro(totalDe(i)))))),
    el('div', { className: 'acoes' },
      el('button', { type: 'button', className: 'texto perigo', 'data-remover': '', onclick: () => alterar(() => { dados.historico = dados.historico.filter(x => x.id !== c.id); }, 'Compra excluída.') }, 'Excluir'),
      el('button', { type: 'button', className: 'secundario', onclick: () => {
        const novos = c.itens.filter(i => !dados.lista.some(l => normalizar(l.produto) === normalizar(i.produto)));
        aba = 'lista';
        alterar(() => novos.forEach(i => dados.lista.push({ ...i, id: novoId(), valor: null, feito: false })), `${plural(novos.length, 'item incluído', 'itens incluídos')} na lista.`);
      } }, 'Usar como lista')));
}

/* ---------- comandos ---------- */
const novoItem = r => ({ id: novoId(), produto: r.produto, qtd: r.qtd, medida: r.medida, valor: r.valor, categoria: r.categoria, fechado: !!r.fechado });
const descrever = i => `${i.produto}: ${formatarNumero(i.qtd)} ${i.medida}${i.valor == null ? '' : i.fechado ? ` por ${dinheiro(i.valor)}` : ` × ${dinheiro(i.valor)} = ${dinheiro(totalDe(i))}`}`;

function porNoCarrinho(item) {
  const igual = !item.fechado && dados.carrinho.find(c => normalizar(c.produto) === normalizar(item.produto) && c.medida === item.medida && c.valor === item.valor && c.valor != null && !c.fechado);
  if (igual) igual.qtd = Math.round((igual.qtd + item.qtd) * 1000) / 1000; else dados.carrinho.push(item);
}

function executar(frases) {
  const modo = aba === 'lista' ? 'lista' : 'carrinho';
  const lidas = frases.map(f => interpretar(f, { modo, aprendidas: dados.aprendidas })).filter(r => r.acao !== 'nada');
  // No carrinho, entre as alternativas ouvidas, prefere a que trouxe preço.
  const primeira = lidas[0];
  const r = modo === 'carrinho' && primeira?.acao === 'adicionar' && primeira.valor == null
    ? lidas.find(x => x.acao === 'adicionar' && x.valor != null) || primeira : primeira;
  if (!r) { avisar(`Não entendi “${frases[0]}”. Fale o produto e o preço.`); return false; }
  const itens = dados[modo];

  if (r.acao === 'desfazer') { desfazer(); return true; }
  if (modo === 'lista' && r.valor != null) {
    if (r.acao !== 'adicionar') { avisar('A lista não usa preço. Informe o valor no Carrinho.'); return false; }
    r.valor = null;
  }
  if (r.acao === 'precoUltimo') {
    const alvo = itens.findLast ? itens.findLast(i => i.valor == null) : [...itens].reverse().find(i => i.valor == null);
    if (!alvo) { avisar('Ouvi só o preço. Fale também o produto.'); return false; }
    alterar(() => { alvo.valor = r.valor; }, `${alvo.produto}: ${dinheiro(r.valor)}`);
    return true;
  }
  if (r.acao === 'remover' || r.acao === 'mudar') {
    const alvo = acharItem(r.produto, itens);
    if (!alvo) { avisar(`Não achei “${r.produto}” ${modo === 'lista' ? 'na lista' : 'no carrinho'}.`); return false; }
    if (r.acao === 'remover') alterar(() => { dados[modo] = itens.filter(i => i !== alvo); }, `${alvo.produto} removido.`);
    else {
      const novo = r.valor != null ? { valor: r.valor } : { qtd: r.qtd, medida: r.medida || alvo.medida };
      // "mudar arroz para 2" quando o item é um pacote de 5 kg: são 2 pacotes.
      if (alvo.fechado && r.qtd && !r.medida) Object.assign(novo, { produto: `${alvo.produto} ${formatarNumero(alvo.qtd)} ${alvo.medida}`, medida: 'un', fechado: false });
      else if (r.medida && !['kg', 'L'].includes(r.medida)) novo.fechado = false;
      alterar(() => Object.assign(alvo, novo), descrever({ ...alvo, ...novo }));
    }
    return true;
  }

  const item = novoItem(r);
  if (modo === 'lista') { alterar(() => dados.lista.push(item), `${descrever(item)} na lista.`); return true; }
  alterar(() => porNoCarrinho(item), item.valor == null ? `${item.produto} sem preço. Fale só o valor para completar.` : descrever(item));
  return true;
}

// Lança tudo o que foi dito. Devolve o que não entendeu, para corrigir na caixa de texto.
function lancar(trechos) {
  const frases = separarAgora(trechos.map(t => t[0]));
  if (frases.length < 2) {
    const uma = frases[0] || trechos.map(t => t[0]).join(' ');
    return executar(trechos.length === 1 ? [uma, ...trechos[0].slice(1)] : [uma]) ? '' : uma;
  }
  const antes = JSON.stringify(dados), sobras = [];
  const l = lote = { feitos: [], erros: [] };
  try {
    for (const t of frases) if (interpretar(t).acao === 'desfazer' || !executar([t])) sobras.push(t);
  } finally { lote = null; }
  if (!l.feitos.length) { avisar(l.erros[0] || 'Não entendi. Tente de novo.'); return sobras.join(', '); }
  anterior = antes;
  const ok = gravar();
  desenhar();
  const resumo = l.feitos.length === 1 ? l.feitos[0] : `${l.feitos.length} itens lançados.`;
  if (!ok) avisar('Sem espaço para salvar neste aparelho. Faça um backup em Ajustes.');
  else avisar(sobras.length ? `${resumo} Não entendi: “${sobras.join('”, “')}”.` : resumo, 'Desfazer', desfazer);
  return sobras.join(', ');
}
const separarAgora = textos => separar(textos, { modo: aba === 'lista' ? 'lista' : 'carrinho', aprendidas: dados.aprendidas });

// O check só risca o item; não mexe no carrinho.
function marcar(item) {
  anterior = JSON.stringify(dados);
  item.feito = !item.feito;
  const ok = gravar();
  desenhar();
  if (ok) $('#aviso').hidden = true; else avisar('Sem espaço para salvar neste aparelho. Faça um backup em Ajustes.');
}

$('#btn-limpar').onclick = () => {
  const n = dados.lista.filter(i => i.feito).length;
  alterar(() => { dados.lista = dados.lista.filter(i => !i.feito); }, `${plural(n, 'item marcado removido', 'itens marcados removidos')} da lista.`);
};

/* ---------- janelas ---------- */
document.querySelectorAll('dialog').forEach(d => d.querySelector('[data-fechar]').onclick = () => d.close());

const dlg = $('#dlg-item'), f = dlg.querySelector('form');
f.medida.append(...MEDIDAS.map(m => new Option(m, m)));
f.categoria.append(...CATEGORIAS.map(c => new Option(c, c)));
function lerForm() {
  const qtd = lerNumero(f.qtd.value), v = f.valor.value.trim(), valor = v ? lerNumero(v) * 100 : null;
  const medida = f.medida.value;
  const fechado = ['g', 'ml'].includes(medida) || ['kg', 'L'].includes(medida) && f.fechado.value === 'sim';
  return { produto: f.produto.value.trim(), qtd, medida, valor, categoria: f.categoria.value, fechado };
}
let editando = 'carrinho';
f.oninput = () => {
  const n = lerForm(), escolhe = editando !== 'lista' && ['kg', 'L'].includes(n.medida);
  f.querySelector('.escolha').hidden = !escolhe;
  f.querySelector('.por-medida').textContent = `De cada ${n.medida}`;
  f.querySelector('strong').textContent = n.qtd > 0 && n.valor != null && !isNaN(n.valor) ? dinheiro(totalDe(n)) : '—';
};
f.querySelectorAll('[data-passo]').forEach(b => b.onclick = () => {
  const passo = { kg: f.fechado.value === 'sim' ? 1 : 0.1, L: 0.5, g: 50, ml: 50 }[f.medida.value] || 1;
  const n = (lerNumero(f.qtd.value) || 0) + b.dataset.passo * passo;
  if (n > 0.0001) { f.qtd.value = formatarNumero(n); f.oninput(); }
});
function editar(item, qual) {
  editando = qual;
  f.valor.parentElement.hidden = f.querySelector('.dlg-total').hidden = qual === 'lista';
  f.querySelector('.erro').textContent = '';
  f.produto.value = item.produto; f.qtd.value = formatarNumero(item.qtd); f.medida.value = item.medida; f.categoria.value = item.categoria; f.fechado.value = item.fechado ? 'sim' : 'nao';
  f.valor.value = item.valor == null ? '' : (item.valor / 100).toFixed(2).replace('.', ',');
  const valorOriginal = f.valor.value;
  f.oninput();
  f.querySelector('[data-remover]').onclick = () => {
    dlg.close();
    remover(item, qual);
  };
  f.onsubmit = e => {
    e.preventDefault();
    const n = lerForm();
    const erro = !n.produto ? 'Informe o produto.' : !(n.qtd > 0) ? 'A quantidade precisa ser um número maior que zero.' : Number.isNaN(n.valor) ? 'Escreva o valor assim: 8,50.' : '';
    f.querySelector('.erro').textContent = erro;
    if (erro) return;
    if (f.valor.value === valorOriginal) n.valor = item.valor; // mantém frações de centavo de "3 por total 10"
    if (qual === 'lista' && n.qtd === item.qtd && n.medida === item.medida) n.fechado = !!item.fechado;
    else if (qual === 'lista') n.fechado = ['g', 'ml'].includes(n.medida) && !['Hortifruti', 'Açougue', 'Frios e laticínios'].includes(n.categoria);
    dlg.close();
    alterar(() => {
      if (n.categoria !== categoriaDe(n.produto, dados.aprendidas)) dados.aprendidas[normalizar(n.produto)] = n.categoria;
      Object.assign(item, n);
    }, 'Item salvo.');
  };
  dlg.showModal();
  if (qual !== 'lista' && item.valor == null) f.valor.focus();
}

const dl = $('#dlg-limite'), fl = dl.querySelector('form');
$('#btn-limite').onclick = () => {
  fl.limite.value = dados.limite ? (dados.limite / 100).toFixed(2).replace('.', ',') : '';
  fl.querySelector('.erro').textContent = '';
  fl.querySelector('[data-remover]').hidden = !dados.limite;
  dl.showModal();
};
fl.querySelector('[data-remover]').onclick = () => { dl.close(); alterar(() => { dados.limite = null; }, 'Limite removido.'); };
fl.onsubmit = e => {
  e.preventDefault();
  const v = lerNumero(fl.limite.value);
  if (!(v > 0)) { fl.querySelector('.erro').textContent = 'Escreva o limite assim: 400 ou 400,00.'; return; }
  dl.close();
  alterar(() => { dados.limite = Math.round(v * 100); }, `Limite de ${dinheiro(v * 100)} definido.`);
};

function confirmar(titulo, texto, botao, acao) {
  const d = $('#dlg-confirma');
  d.querySelector('h2').textContent = titulo; d.querySelector('p').textContent = texto;
  d.querySelector('.principal').textContent = botao;
  d.querySelector('form').onsubmit = acao;
  d.showModal();
}
$('#btn-finalizar').onclick = () => {
  const sem = dados.carrinho.filter(i => i.valor == null).length;
  confirmar(`Finalizar em ${dinheiro(somar(dados.carrinho))}?`,
    [sem && `${plural(sem, 'item está', 'itens estão')} sem preço e não ${sem === 1 ? 'entrou' : 'entraram'} no total.`,
      'A compra vai para o Histórico e o carrinho fica vazio. A lista não muda.'].filter(Boolean).join(' '),
    'Finalizar', () => {
      aba = 'historico';
      alterar(() => {
        dados.historico.unshift({ id: novoId(), data: new Date().toISOString(), itens: dados.carrinho });
        dados.carrinho = [];
      }, 'Compra finalizada.');
    });
};

/* ---------- backup ---------- */
$('#btn-exportar').onclick = () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(dados, null, 1)], { type: 'application/json' }));
  el('a', { href: url, download: `compras-${new Date().toLocaleDateString('sv')}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
};
$('#btn-importar').onclick = () => $('#arquivo').click();
$('#arquivo').onchange = async e => {
  const arq = e.target.files[0]; e.target.value = '';
  if (!arq) return;
  let lido = null;
  try { lido = validar(JSON.parse(await arq.text())); } catch { /* inválido */ }
  if (!lido) return avisar('Este arquivo não é um backup do app.');
  confirmar('Restaurar este backup?', `Ele tem ${plural(lido.historico.length, 'compra', 'compras')} no histórico e substitui tudo que está neste aparelho.`, 'Restaurar',
    () => alterar(() => { dados = semValores(lido); }, 'Backup restaurado.'));
};

/* ---------- listas compartilhadas ---------- */
const PARCEIRO = 'compras-parceiro', CONVITE = 'compras-convite';
const ERROS_GRUPO = {
  'convite-invalido': 'Este convite não vale mais. Peça um link novo.', 'permission-denied': 'Este convite não vale mais. Peça um link novo.',
  'convite-proprio': 'Este convite é seu. Mande o link para a outra pessoa.', 'ja-vinculado': 'Você já compartilha as listas com alguém. Desvincule em Ajustes antes de aceitar outro convite.',
};
const erroGrupo = e => { console.warn('Grupo:', e.code || e.message); avisar(ERROS_GRUPO[e.code] || 'Não consegui agora. Confira a internet e tente de novo.'); };
let parceiro = localStorage.getItem(PARCEIRO), convite = null;
function guardarParceiro(nome) {
  parceiro = nome;
  if (nome) localStorage.setItem(PARCEIRO, nome); else localStorage.removeItem(PARCEIRO);
  $('#grupo-texto').textContent = nome ? `Você e ${nome} usam as mesmas listas. O que um lança aparece para o outro.`
    : 'Convide alguém, como seu marido ou sua esposa, para usar as mesmas listas. Os dois podem incluir, riscar e apagar itens.';
  $('#btn-convidar').hidden = !!nome; $('#btn-desvincular').hidden = !nome;
}
guardarParceiro(parceiro);
async function ocupar(botao, acao) {
  botao.disabled = true;
  try { await acao(); } catch (e) { erroGrupo(e); } finally { botao.disabled = false; }
}
const dc = $('#dlg-convite'), linkConvite = dc.querySelector('input');
$('#btn-convidar').onclick = e => ocupar(e.currentTarget, async () => {
  linkConvite.value = `${location.origin}${location.pathname}#convite=${await nuvem.convidar()}`;
  $('#btn-enviar').hidden = !navigator.share;
  dc.showModal();
});
$('#btn-copiar').onclick = async () => {
  try { await navigator.clipboard.writeText(linkConvite.value); dc.close(); avisar('Link copiado. Cole na conversa com a pessoa.'); }
  catch { linkConvite.select(); }
};
dc.querySelector('form').onsubmit = () => {
  navigator.share({ title: 'MarketCerto', text: 'Vamos usar a mesma lista de compras? Abra o link e aceite o convite:', url: linkConvite.value }).catch(() => {});
};
$('#btn-desvincular').onclick = e => {
  const botao = e.currentTarget;
  confirmar(`Desvincular de ${parceiro}?`, 'Cada um fica com uma cópia de tudo o que há até agora. O que lançarem depois não aparece mais para o outro.', 'Desvincular',
    () => { ocupar(botao, () => nuvem.desvincular()); });
};
// O link do convite fica guardado até a pessoa entrar com a conta dela.
function lerLink() {
  const codigo = /^#convite=([0-9a-f]{40})$/.exec(location.hash)?.[1];
  if (codigo) { localStorage.setItem(CONVITE, codigo); history.replaceState(null, '', location.pathname); }
  if (localStorage.getItem(CONVITE)) $('#tela-entrar p').textContent = 'Você recebeu um convite para compartilhar as listas de compras. Entre com sua conta Google para aceitar.';
}
async function verConvite() {
  const codigo = localStorage.getItem(CONVITE);
  if (!codigo || convite || document.querySelector('dialog[open]')) return;
  convite = codigo;
  try {
    const nome = await nuvem.verConvite(codigo);
    if (document.querySelector('dialog[open]')) return; // tenta de novo na próxima sincronização
    localStorage.removeItem(CONVITE);
    if (parceiro) throw { code: 'ja-vinculado' };
    confirmar(`Compartilhar as listas com ${nome}?`, 'A Lista, o Carrinho e o Histórico dos dois viram um só, e os dois podem incluir, mudar e apagar itens. O que cada um já tem é juntado. Você pode desvincular quando quiser em Ajustes.', 'Aceitar',
      () => { avisar('Juntando as listas…'); nuvem.aceitar(codigo).then(p => avisar(`Pronto! Você e ${p || nome} usam as mesmas listas.`), erroGrupo); });
  } catch (e) {
    if (ERROS_GRUPO[e.code]) localStorage.removeItem(CONVITE);
    erroGrupo(e);
  } finally { convite = null; }
}
lerLink();
addEventListener('hashchange', () => { lerLink(); if (nuvem.estado.situacao === 'salvo') verConvite(); });

/* ---------- nuvem ---------- */
const btnConta = $('#btn-conta');
function desenharNuvem(e) {
  if (e.situacao === 'fora') guardarParceiro(null);
  document.documentElement.dataset.acesso = e.situacao === 'fora' ? 'fora' : 'dentro';
  if (e.situacao === 'salvo') verConvite();
  if (e.situacao === 'fora') document.querySelectorAll('dialog[open]').forEach(d => d.close());
  const hora = e.hora?.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  $('#nuvem-texto').textContent = {
    fora: '', conectando: 'Conectando…', enviando: 'Salvando na nuvem…', salvo: `Salvo na nuvem às ${hora}.`,
    semInternet: 'Sem internet. Suas compras estão neste aparelho e serão enviadas quando a conexão voltar.',
    erro: 'Não consegui salvar na nuvem agora. Vou tentar de novo sozinho.',
  }[e.situacao];
  $('#nuvem-email').textContent = e.email || '';
  $('.nuvem').dataset.situacao = e.situacao;
  btnConta.hidden = e.situacao === 'conectando' || e.situacao === 'semInternet' && !e.email;
}
nuvem = criarNuvem({
  obter: () => dados,
  podeAplicar: () => !document.querySelector('dialog[open]'),
  aplicar: recebido => {
    const novo = semValores(unir(dados, recebido));
    if (iguais(novo, dados)) return;
    dados = novo; salvo = structuredClone(dados);
    anterior = null; // desfazer aqui apagaria o que veio do outro aparelho
    $('#aviso button').hidden = true;
    try { salvar(dados); } catch { avisar('Sem espaço para salvar neste aparelho.'); }
    desenhar();
  },
  aoTrocarConta: uid => {
    if (trocarDono(uid)) { dados = semValores(carregar()); salvo = structuredClone(dados); anterior = null; desenhar(); }
  },
  aoMudar: desenharNuvem,
  aoGrupo: nome => {
    if (parceiro && !nome) avisar(`Você e ${parceiro} não compartilham mais as listas.`);
    guardarParceiro(nome);
  },
});
desenharNuvem(nuvem.estado);
btnConta.onclick = () => confirmar('Sair da conta?', 'Para usar o app de novo, será preciso entrar com o Google. Suas compras continuam guardadas.', 'Sair',
  () => nuvem.sair().catch(() => avisar('Não consegui sair. Tente de novo.')));

/* ---------- entrada obrigatória ---------- */
// Quem já entrou neste aparelho continua usando sem internet; só a primeira entrada precisa de conexão.
const btnEntrar = $('#btn-entrar');
const avisoEntrar = t => { $('#entrar-aviso').textContent = t; };
const prepararEntrada = () => { if (nuvem.estado.situacao === 'fora') nuvem.preparar().then(() => avisoEntrar(''), () => avisoEntrar('Conecte à internet para entrar pela primeira vez.')); };
btnEntrar.onclick = async () => {
  btnEntrar.disabled = true; avisoEntrar('');
  try { await nuvem.entrar(); }
  catch (e) {
    avisoEntrar({ 'auth/popup-closed-by-user': 'Você fechou a janela antes de terminar. Tente de novo.', 'auth/cancelled-popup-request': 'Entrada cancelada. Tente de novo.',
      'auth/popup-blocked': 'O navegador bloqueou a janela de entrada. Libere os pop-ups e tente de novo.' }[e.code]
      || 'Não consegui entrar. Confira a internet e tente de novo.');
    console.warn('Login:', e.code || e.message);
  } finally { btnEntrar.disabled = false; }
};
addEventListener('online', prepararEntrada);
prepararEntrada();

/* ---------- tema ---------- */
const TEMAS = {
  auto: ['Automático', '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z" class="cheio"/>'],
  claro: ['Claro', '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4"/>'],
  escuro: ['Escuro', '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>'],
};
function aplicarTema(t) {
  if (!Object.hasOwn(TEMAS, t)) t = 'auto';
  document.documentElement.dataset.tema = t;
  document.querySelectorAll('.tema').forEach(b => {
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${TEMAS[t][1]}</svg>`;
    b.setAttribute('aria-label', `Tema: ${TEMAS[t][0]}. Trocar`);
  });
}
document.querySelectorAll('.tema').forEach(b => b.onclick = () => {
  const nomes = Object.keys(TEMAS), t = nomes[(nomes.indexOf(document.documentElement.dataset.tema) + 1) % 3];
  aplicarTema(t);
  try { localStorage.setItem('compras-tema', t); } catch { /* só não lembra */ }
  avisar(t === 'auto' ? 'Tema automático: segue o aparelho.' : `Tema ${TEMAS[t][0].toLowerCase()}.`);
});
aplicarTema(document.documentElement.dataset.tema);

/* ---------- entrada ---------- */
document.querySelectorAll('nav button').forEach(b => b.onclick = () => {
  aba = b.dataset.ir; desenhar(); scrollTo(0, 0);
});
$('#entrada').onsubmit = e => {
  e.preventDefault();
  const t = $('#frase').value.trim();
  if (t) { $('#frase').value = lancar([[t]]); botaoEntrada(); }
};
// Campo vazio: microfone. Com texto: botão de incluir.
function botaoEntrada() {
  const texto = $('#frase').value.trim() !== '';
  $('#btn-incluir').hidden = !texto; $('#mic').hidden = texto;
}
$('#frase').oninput = botaoEntrada;
const painel = $('#ouvindo');
// O bipe é do celular e o navegador não deixa silenciar; sem reabrir o microfone nas pausas, toca um só.
function opcao(id, chave) {
  const c = $(id);
  // "compras-sons" era a chave única que valia para as duas opções.
  c.checked = (localStorage.getItem(chave) ?? localStorage.getItem('compras-sons')) !== 'nao';
  c.onchange = () => { try { localStorage.setItem(chave, c.checked ? 'sim' : 'nao'); } catch { /* só não lembra */ } };
  return () => c.checked;
}
const ouvirPausas = opcao('#op-pausas', 'compras-pausas'), vibrar = opcao('#op-vibrar', 'compras-vibrar');
const mic = $('#mic');
if (temVoz) {
  const CANCELAR = 90; // quanto arrastar para a esquerda
  let dedo = null, soToque = false, repetir = false, fimDoDedo = 0;
  const voz = criarVoz({
    reabrir: ouvirPausas,
    // No carrinho, ainda sem preço: vale esperar o resto da frase chegar.
    completo: textos => aba === 'lista' || interpretar(separarAgora(textos).pop() || '').valor != null,
    aoPausar: () => { if (dedo) $('#ouvindo h2').textContent = 'Pronto. Solte para enviar'; },
    aoMudar: (on, segurando) => {
      mic.setAttribute('aria-pressed', String(on));
      painel.hidden = !on;
      if (on) {
        $('#aviso').hidden = true;
        $('#ouvido').textContent = aba === 'lista' ? '“2 quilos de tomate”' : '“coca-cola oito e cinquenta”';
        $('#ouvido').className = 'exemplo';
        $('#espera').hidden = true;
        $('#ouvindo h2').textContent = aba === 'lista' ? 'Fale o que falta comprar' : 'Fale o produto e o preço';
        painel.classList.toggle('segurando', segurando);
        $('#parar').hidden = segurando;
        $('#parar').textContent = 'Parar';
        $('#arraste').hidden = !segurando;
        $('#arraste').textContent = '‹ Arraste para cancelar';
        if (segurando) {
          // O microfone do painel aparece bem embaixo do dedo.
          const m = mic.getBoundingClientRect();
          painel.style.setProperty('--mx', `${m.left + m.width / 2}px`);
          painel.style.setProperty('--my', `${m.top + m.height / 2}px`);
          painel.style.setProperty('--rodape', `${innerHeight - m.top}px`);
          painel.style.setProperty('--dx', '0px');
        } else $('#parar').focus();
      } else mic.focus({ preventScroll: true });
    },
    aoParcial: textos => {
      const frases = separarAgora(textos), segurando = painel.classList.contains('segurando');
      $('#ouvido').className = frases.length > 1 ? 'varios' : '';
      $('#ouvido').replaceChildren(...(frases.length > 1 ? frases : [textos.join(' ')]).map(t => el('span', {}, t)));
      $('#ouvido').scrollTop = 1e6;
      const dica = segurando ? 'Solte para enviar' : 'Pode continuar falando';
      if (!segurando || dedo) $('#ouvindo h2').textContent = frases.length > 1 ? `${frases.length} itens. ${dica}` : dica;
      if (segurando) return;
      $('#parar').textContent = 'Enviar agora';
      // Barra que esvazia enquanto ninguém fala.
      const b = $('#espera');
      b.hidden = false;
      b.replaceChildren(el('i', { style: `animation-duration:${SILENCIO}ms` }));
    },
    aoFinal: trechos => { $('#frase').value = lancar(trechos); botaoEntrada(); },
    aoErro: (texto, codigo) => {
      // Há aparelho que só libera o microfone num toque completo: aí ouvimos sem precisar segurar.
      if (!soToque && ['not-allowed', 'service-not-allowed'].includes(codigo)) {
        soToque = true;
        if (dedo) { repetir = true; return; }
      }
      avisar(texto);
    },
  });

  mic.onpointerdown = e => {
    if (e.button || dedo || soToque || voz.ativo && !painel.hidden) return;
    e.preventDefault();
    voz.concluir(); // ainda enviava a fala anterior: lança já e ouve a próxima
    try { mic.setPointerCapture(e.pointerId); } catch { /* segue sem captura */ }
    dedo = { id: e.pointerId, x: e.clientX, t: Date.now() };
    if (vibrar()) navigator.vibrate?.(15);
    voz.segurar();
  };
  mic.onpointermove = e => {
    if (dedo?.id !== e.pointerId || !voz.ativo) return;
    const dx = Math.min(0, e.clientX - dedo.x);
    painel.style.setProperty('--dx', `${dx}px`);
    if (dx > -CANCELAR) return;
    dedo.cancelado = true;
    voz.cancelar();
    if (vibrar()) navigator.vibrate?.(30);
    avisar('Cancelado. Nada foi lançado.');
  };
  const soltar = e => {
    if (dedo?.id !== e.pointerId) return;
    const d = dedo;
    dedo = null; fimDoDedo = Date.now();
    painel.style.setProperty('--dx', '0px');
    if (repetir) { repetir = false; if (e.type === 'pointerup') voz.alternar(); return; }
    if (d.cancelado || !voz.ativo) return;
    if (!voz.ouviu && (e.type !== 'pointerup' || Date.now() - d.t < 400)) { voz.cancelar(); avisar('Segure o microfone enquanto fala e solte para enviar.'); return; }
    painel.hidden = true; // a tela volta na hora; o item entra em seguida
    voz.soltar();
  };
  mic.onpointerup = mic.onpointercancel = soltar;
  mic.oncontextmenu = e => e.preventDefault();
  // Teclado e leitor de tela: um toque liga, outro desliga.
  mic.onclick = () => { if (Date.now() - fimDoDedo > 700) voz.alternar(); };
  $('#parar').onclick = () => voz.alternar();
  document.addEventListener('visibilitychange', () => { if (document.hidden) voz.cancelar(); });
} else mic.onclick = () => { $('#frase').focus(); avisar('Este navegador não reconhece voz. Use o microfone do teclado ou digite.'); };

// Outra aba aberta do app: mostra sempre os dados mais recentes.
addEventListener('storage', e => { if (e.key === 'compras-por-voz') { dados = semValores(carregar()); salvo = structuredClone(dados); anterior = null; desenhar(); } });

desenhar();
// Atualização automática: baixou versão nova, recarrega sozinho (nunca no meio de uma fala ou edição).
if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker;
  let jaTinha = !!sw.controller;
  let recarregar = false;
  // Recarregar com a janela do Google aberta perderia o login.
  const tentar = () => { if (recarregar && !btnEntrar.disabled && painel.hidden && mic.getAttribute('aria-pressed') !== 'true' && !document.querySelector('dialog[open]') && !$('#frase').value) { recarregar = false; location.reload(); } };
  sw.addEventListener('controllerchange', () => { if (jaTinha) { recarregar = true; tentar(); } jaTinha = true; });
  setInterval(tentar, 3000);
  sw.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
}
navigator.storage?.persist?.();
