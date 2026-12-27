import { CATEGORIAS, categoriaDe, normalizar } from './categorias.js';
import { interpretar, acharItem, formatarNumero } from './interpretador.js';
import { carregar, salvar, validar, novoId } from './dados.js';
import { criarVoz, temVoz } from './voz.js';

const $ = s => document.querySelector(s);
const MEDIDAS = ['un', 'kg', 'L', 'pct', 'cx', 'dz', 'lata', 'garrafa', 'bandeja', 'maço', 'fardo', 'pote', 'saco', 'g', 'ml'];
const real = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const dinheiro = c => real.format(Math.round(c) / 100);
const totalDe = i => i.valor == null ? 0 : Math.round(i.qtd * i.valor);
const somar = itens => itens.reduce((s, i) => s + totalDe(i), 0);
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const lerNumero = t => {
  t = t.replace(/[R$\s]/g, '');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  return /^\d+(\.\d+)?$/.test(t) ? parseFloat(t) : NaN;
};

// A lista é só um lembrete: nunca guarda preço.
const semValores = d => { d.lista.forEach(i => { i.valor = null; }); return d; };
let dados = semValores(carregar());
let aba = dados.carrinho.length ? 'carrinho' : 'lista';

function el(tag, props = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) k.startsWith('on') || k in e ? e[k] = v : e.setAttribute(k, v);
  e.append(...filhos.filter(f => f != null));
  return e;
}

/* ---------- alterações, sempre com Desfazer ---------- */
let anterior = null;
function gravar() {
  try { salvar(dados); return true; } catch { return false; }
}
function alterar(mudanca, mensagem) {
  anterior = JSON.stringify(dados);
  mudanca();
  const ok = gravar();
  desenhar();
  if (ok) avisar(mensagem, 'Desfazer', desfazer);
  else avisar('Sem espaço para salvar neste aparelho. Faça um backup em Histórico.');
}
function desfazer() {
  if (!anterior) return avisar('Nada para desfazer.');
  dados = JSON.parse(anterior); anterior = null;
  gravar(); desenhar(); avisar('Desfeito.');
}
let relogio;
function avisar(texto, botao, acao) {
  const a = $('#aviso'), b = a.querySelector('button');
  a.querySelector('span').textContent = texto;
  b.hidden = !botao; b.textContent = botao || ''; b.onclick = acao || null;
  a.hidden = false;
  clearTimeout(relogio);
  relogio = setTimeout(() => { a.hidden = true; }, 7000);
}

/* ---------- desenho ---------- */
const naLista = i => dados.carrinho.some(c => c.id === i.noCarrinho);

function linha(item, qual) {
  const semPreco = item.valor == null;
  const c = (classe, texto) => el('span', { className: `${classe} num` }, texto);
  const dadosItem = el('button', { type: 'button', className: 'dados', onclick: () => editar(item, qual) },
    el('span', { className: 'c-produto' }, item.produto), c('c-qtd', formatarNumero(item.qtd)), c('c-medida', item.medida),
    ...(qual === 'lista' ? [] : [c('c-valor', semPreco ? '—' : dinheiro(item.valor)), c('c-total', semPreco ? 'Sem preço' : dinheiro(totalDe(item)))]));
  if (qual === 'carrinho') return el('div', { className: `linha${semPreco ? ' sem-valor sem-preco' : ''}` }, dadosItem);
  const feito = naLista(item);
  return el('div', { className: `linha${feito ? ' feito' : ''}` },
    el('button', { type: 'button', className: 'marca', role: 'checkbox', 'aria-checked': String(feito),
      'aria-label': `${item.produto} no carrinho`, onclick: () => marcar(item) }), dadosItem);
}

function grupos(itens, qual) {
  return CATEGORIAS.filter(c => itens.some(i => i.categoria === c)).map(cat => {
    const doGrupo = itens.filter(i => i.categoria === cat), soma = somar(doGrupo);
    return el('section', { className: `categoria${qual === 'lista' ? ' com-marca' : ''}` },
      el('header', {}, el('span', {}, cat), qual === 'carrinho' ? el('span', {}, dinheiro(soma)) : null),
      el('div', { className: 'colunas', 'aria-hidden': 'true' }, ...[['produto', 'Produto'], ['qtd', 'Qtd'], ['medida', 'Medida'], ...(qual === 'lista' ? [] : [['valor', 'Valor'], ['total', 'Valor total']])]
        .map(([k, t]) => el('span', { className: `c-${k}` }, t))),
      ...doGrupo.map(i => linha(i, qual)));
  });
}
const vazio = (titulo, texto) => el('div', { className: 'vazio' }, el('b', {}, titulo), texto);

function desenhar() {
  document.body.dataset.aba = aba;
  document.querySelectorAll('nav button').forEach(b => b.dataset.ir === aba ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  $('#entrada').hidden = aba === 'historico';
  $('#frase').placeholder = aba === 'lista' ? 'Ex.: arroz 5 kg' : 'Ex.: coca-cola 8,50';
  $('#btn-incluir').replaceChildren('Incluir', el('span', { className: 'destino' }, aba === 'lista' ? ' na lista' : ' no carrinho'));

  const total = somar(dados.carrinho), sem = dados.carrinho.filter(i => i.valor == null).length;
  $('#total').textContent = dinheiro(total);
  $('#resumo').textContent = plural(dados.carrinho.length, 'item', 'itens') + (sem ? `, ${sem} sem preço` : '');
  const L = dados.limite, uso = L ? total / L : 0;
  $('.etiqueta').classList.toggle('estourou', uso > 1);
  $('#rotulo-total').textContent = !L ? 'Total do carrinho' : uso > 1 ? `Passou ${dinheiro(total - L)} do limite` : uso >= 0.8 ? `Atenção: restam ${dinheiro(L - total)}` : `Restam ${dinheiro(L - total)}`;
  $('#btn-limite').textContent = L ? `Limite ${dinheiro(L)}` : 'Definir limite';
  $('#barra').hidden = !L;
  $('#barra i').style.width = `${Math.min(100, uso * 100)}%`;

  const faltam = dados.lista.filter(i => !naLista(i)).length;
  $('#info-lista').textContent = dados.lista.length ? `${faltam ? `Faltam ${faltam} de ${dados.lista.length}` : 'Tudo no carrinho'}` : '';
  $('#itens-lista').replaceChildren(...(dados.lista.length ? grupos(dados.lista, 'lista')
    : [vazio('Sua lista está vazia', 'Toque no microfone e fale o que precisa comprar, por exemplo: “2 quilos de tomate”.')]));
  $('#itens-carrinho').replaceChildren(...(dados.carrinho.length ? grupos(dados.carrinho, 'carrinho')
    : [vazio('Seu carrinho está vazio', 'Pegou um produto? Toque no microfone e fale: “refrigerante coca-cola 8,50”.')]));
  $('#btn-finalizar').hidden = !dados.carrinho.length;
  $('#itens-historico').replaceChildren(...(dados.historico.length ? dados.historico.map(compra)
    : [vazio('Nenhuma compra finalizada', 'Quando você finalizar uma compra, ela aparece aqui com data e total.')]));
}

function compra(c) {
  const data = new Date(c.data).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
  return el('details', { className: 'compra' },
    el('summary', {}, el('span', {}, `${data}, ${plural(c.itens.length, 'item', 'itens')}`), el('span', { className: 'num' }, dinheiro(somar(c.itens)))),
    el('ul', {}, ...c.itens.map(i => el('li', {}, el('span', {}, `${i.produto}, ${formatarNumero(i.qtd)} ${i.medida}${i.valor == null ? '' : ` × ${dinheiro(i.valor)}`}`),
      el('span', { className: 'num' }, i.valor == null ? 'Sem preço' : dinheiro(totalDe(i)))))),
    el('div', { className: 'acoes' },
      el('button', { type: 'button', className: 'texto perigo', 'data-remover': '', onclick: () => alterar(() => { dados.historico = dados.historico.filter(x => x.id !== c.id); }, 'Compra excluída.') }, 'Excluir'),
      el('button', { type: 'button', className: 'secundario', onclick: () => {
        const novos = c.itens.filter(i => !dados.lista.some(l => normalizar(l.produto) === normalizar(i.produto)));
        aba = 'lista';
        alterar(() => novos.forEach(i => dados.lista.push({ ...i, id: novoId(), valor: null, noCarrinho: null })), `${plural(novos.length, 'item incluído', 'itens incluídos')} na lista.`);
      } }, 'Usar como lista')));
}

/* ---------- comandos ---------- */
const novoItem = r => ({ id: novoId(), produto: r.produto, qtd: r.qtd, medida: r.medida, valor: r.valor, categoria: r.categoria });
const descrever = i => `${i.produto}: ${formatarNumero(i.qtd)} ${i.medida}${i.valor == null ? '' : ` × ${dinheiro(i.valor)} = ${dinheiro(totalDe(i))}`}`;

function porNoCarrinho(item, daLista) {
  const igual = dados.carrinho.find(c => normalizar(c.produto) === normalizar(item.produto) && c.medida === item.medida && c.valor === item.valor && c.valor != null);
  if (igual) igual.qtd = Math.round((igual.qtd + item.qtd) * 1000) / 1000; else dados.carrinho.push(item);
  if (daLista) daLista.noCarrinho = (igual || item).id;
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
      const muda = () => { if (r.valor != null) alvo.valor = r.valor; else { alvo.qtd = r.qtd; if (r.medida) alvo.medida = r.medida; } };
      const depois = { ...alvo, ...(r.valor != null ? { valor: r.valor } : { qtd: r.qtd, medida: r.medida || alvo.medida }) };
      alterar(muda, descrever(depois));
    }
    return true;
  }

  const item = novoItem(r);
  if (modo === 'lista') { alterar(() => dados.lista.push(item), `${descrever(item)} na lista.`); return true; }
  const daLista = acharItem(item.produto, dados.lista.filter(i => !naLista(i)), { mesmaCategoria: item.categoria });
  if (daLista && item.valor == null) {
    if (!r.qtdDita) { item.qtd = daLista.qtd; item.medida = daLista.medida; }
  }
  alterar(() => porNoCarrinho(item, daLista), item.valor == null ? `${item.produto} sem preço. Fale só o valor para completar.` : `${descrever(item)}${daLista ? ' (estava na lista)' : ''}`);
  return true;
}

function marcar(item) {
  if (naLista(item)) {
    alterar(() => { dados.carrinho = dados.carrinho.filter(c => c.id !== item.noCarrinho); item.noCarrinho = null; }, `${item.produto} saiu do carrinho.`);
  } else editar(item, 'marcar');
}

/* ---------- janelas ---------- */
document.querySelectorAll('dialog').forEach(d => d.querySelector('[data-fechar]').onclick = () => d.close());

const dlg = $('#dlg-item'), f = dlg.querySelector('form');
f.medida.append(...MEDIDAS.map(m => new Option(m, m)));
f.categoria.append(...CATEGORIAS.map(c => new Option(c, c)));
function lerForm() {
  const qtd = lerNumero(f.qtd.value), v = f.valor.value.trim(), valor = v ? lerNumero(v) * 100 : null;
  return { produto: f.produto.value.trim(), qtd, medida: f.medida.value, valor, categoria: f.categoria.value };
}
f.oninput = () => { const n = lerForm(); f.querySelector('strong').textContent = n.qtd > 0 && n.valor != null && !isNaN(n.valor) ? dinheiro(totalDe(n)) : '—'; };
function editar(item, qual) {
  $('#dlg-titulo').textContent = qual === 'marcar' ? 'Colocar no carrinho' : 'Editar item';
  f.querySelector('.principal').textContent = qual === 'marcar' ? 'Colocar' : 'Salvar';
  f.querySelector('[data-remover]').hidden = qual === 'marcar';
  f.valor.parentElement.hidden = f.querySelector('.dlg-total').hidden = qual === 'lista';
  f.querySelector('.erro').textContent = '';
  f.produto.value = item.produto; f.qtd.value = formatarNumero(item.qtd); f.medida.value = item.medida; f.categoria.value = item.categoria;
  f.valor.value = item.valor == null ? '' : (item.valor / 100).toFixed(2).replace('.', ',');
  const valorOriginal = f.valor.value;
  f.oninput();
  f.querySelector('[data-remover]').onclick = () => {
    dlg.close();
    alterar(() => { dados[qual] = dados[qual].filter(i => i !== item); }, `${item.produto} removido.`);
  };
  f.onsubmit = e => {
    e.preventDefault();
    const n = lerForm();
    const erro = !n.produto ? 'Informe o produto.' : !(n.qtd > 0) ? 'A quantidade precisa ser um número maior que zero.' : Number.isNaN(n.valor) ? 'Escreva o valor assim: 8,50.' : '';
    f.querySelector('.erro').textContent = erro;
    if (erro) return;
    if (f.valor.value === valorOriginal) n.valor = item.valor; // mantém frações de centavo de "3 por total 10"
    dlg.close();
    alterar(() => {
      if (n.categoria !== categoriaDe(n.produto, dados.aprendidas)) dados.aprendidas[normalizar(n.produto)] = n.categoria;
      if (qual === 'marcar') porNoCarrinho({ id: novoId(), ...n }, item); else Object.assign(item, n);
    }, qual === 'marcar' ? `${descrever(n)}` : 'Item salvo.');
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
  const sem = dados.carrinho.filter(i => i.valor == null).length, faltam = dados.lista.filter(i => !naLista(i)).length;
  confirmar(`Finalizar em ${dinheiro(somar(dados.carrinho))}?`,
    [sem && `${plural(sem, 'item está', 'itens estão')} sem preço e não ${sem === 1 ? 'entrou' : 'entraram'} no total.`,
      'A compra vai para o Histórico e o carrinho fica vazio.',
      faltam && `${plural(faltam, 'item não comprado continua', 'itens não comprados continuam')} na lista.`].filter(Boolean).join(' '),
    'Finalizar', () => {
      aba = 'historico';
      alterar(() => {
        dados.historico.unshift({ id: novoId(), data: new Date().toISOString(), itens: dados.carrinho });
        dados.lista = dados.lista.filter(i => !naLista(i));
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

/* ---------- entrada ---------- */
document.querySelectorAll('nav button').forEach(b => b.onclick = () => { aba = b.dataset.ir; desenhar(); scrollTo(0, 0); });
$('#entrada').onsubmit = e => {
  e.preventDefault();
  const t = $('#frase').value.trim();
  if (t && executar([t])) $('#frase').value = '';
};
const mic = $('#mic');
if (temVoz) {
  const voz = criarVoz({
    aoMudar: on => {
      mic.setAttribute('aria-pressed', String(on));
      if (on) { $('#frase').value = ''; $('#frase').placeholder = 'Ouvindo…'; $('#aviso').hidden = true; }
      else $('#frase').placeholder = aba === 'lista' ? 'Ex.: arroz 5 kg' : 'Ex.: coca-cola 8,50';
    },
    aoParcial: t => { $('#frase').value = t; },
    aoFinal: frases => { $('#frase').value = executar(frases) ? '' : frases[0]; },
    aoErro: m => { $('#frase').value = ''; avisar(m); },
  });
  mic.onclick = () => voz.alternar();
} else mic.onclick = () => { $('#frase').focus(); avisar('Este navegador não reconhece voz. Use o microfone do teclado ou digite.'); };

// Outra aba aberta do app: mostra sempre os dados mais recentes.
addEventListener('storage', e => { if (e.key === 'compras-por-voz') { dados = semValores(carregar()); anterior = null; desenhar(); } });

desenhar();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
navigator.storage?.persist?.();
