// Regra da sincronização, separada do Firebase para poder ser testada.
// Documento "principal": tudo menos o histórico, mais um índice { idDaCompra: em }. Cada compra fica em seu próprio documento.
import { unir, iguais } from './uniao.js';
import { validar } from './dados.js';

const base = () => ({ lista: [], carrinho: [], historico: [], aprendidas: {}, limite: null, versao: 2 });

async function lerUnido(tx, local) {
  const bruto = await tx.ler('principal');
  const lido = bruto ? JSON.parse(bruto) : null;
  const nuvem = lido ? validar({ ...lido, historico: [] }) : base();
  if (!nuvem) throw new Error('dados da nuvem ilegíveis'); // nunca grava por cima do que não entendeu
  const indice = lido?.indice || {};

  const locais = new Map(local.historico.map(c => [c.id, c]));
  const buscar = Object.keys(indice).filter(id => {
    const c = locais.get(id), apagada = local.apagados?.[`historico/${id}`];
    return !(c && (c.em || 0) >= indice[id]) && !(apagada >= indice[id]);
  });
  const vindas = await Promise.all(buscar.map(id => tx.ler(`compra-${id}`)));
  nuvem.historico = vindas.filter(Boolean).map(t => JSON.parse(t));
  if (!validar({ ...nuvem })) throw new Error('compras da nuvem ilegíveis');
  return { lido, indice, unido: unir(local, nuvem) };
}

/** tx: { ler(nome) -> texto|null, gravar(nome, texto), apagar(nome) }, dentro de uma transação. Devolve o estado unido. */
export async function sincronizar(tx, local) {
  const { lido, indice, unido } = await lerUnido(tx, local);
  const novoIndice = Object.fromEntries(unido.historico.map(c => [c.id, c.em || 0]));
  for (const c of unido.historico) if (!(c.id in indice) || (c.em || 0) > indice[c.id]) tx.gravar(`compra-${c.id}`, JSON.stringify(c));
  for (const id of Object.keys(indice)) {
    if (id in novoIndice) continue;
    // Só some do índice o que foi apagado de verdade; documento que falhou na leitura continua listado.
    if (unido.apagados[`historico/${id}`] >= indice[id]) tx.apagar(`compra-${id}`); else novoIndice[id] = indice[id];
  }
  const { historico, ...resto } = unido;
  const principal = { ...resto, indice: novoIndice };
  if (!lido || !iguais(principal, lido)) tx.gravar('principal', JSON.stringify(principal));
  return unido;
}

/** Ao desvincular: leva para "destino" uma cópia de tudo que há em "origem" e no aparelho, no lugar do que havia lá. */
export async function copiar(origem, destino, local) {
  const { unido } = await lerUnido(origem, local);
  const velho = await destino.ler('principal');
  const { historico, ...resto } = unido;
  const indice = Object.fromEntries(historico.map(c => [c.id, c.em || 0]));
  for (const id of Object.keys(velho && JSON.parse(velho).indice || {})) if (!(id in indice)) destino.apagar(`compra-${id}`);
  for (const c of historico) destino.gravar(`compra-${c.id}`, JSON.stringify(c));
  destino.gravar('principal', JSON.stringify({ ...resto, indice }));
  return unido;
}

/** Apaga tudo de um espaço que ninguém mais usa. */
export async function esvaziar(tx) {
  const velho = await tx.ler('principal');
  if (!velho) return () => {};
  const ids = Object.keys(JSON.parse(velho).indice || {});
  return () => { ids.forEach(id => tx.apagar(`compra-${id}`)); tx.apagar('principal'); };
}
