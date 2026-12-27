// Guarda tudo no próprio aparelho.
const CHAVE = 'compras-por-voz';
const vazio = () => ({ lista: [], carrinho: [], historico: [], aprendidas: {}, limite: null });
export const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const ehItem = i => i && typeof i.id === 'string' && typeof i.produto === 'string' && i.qtd > 0
  && typeof i.medida === 'string' && typeof i.categoria === 'string' && (i.valor === null || i.valor >= 0);

export function validar(d) {
  if (!d || ![d.lista, d.carrinho, d.historico].every(Array.isArray)) return null;
  if (![...d.lista, ...d.carrinho].every(ehItem)) return null;
  if (!d.historico.every(c => c && typeof c.id === 'string' && !isNaN(new Date(c.data)) && Array.isArray(c.itens) && c.itens.every(ehItem))) return null;
  return { lista: d.lista, carrinho: d.carrinho, historico: d.historico,
    aprendidas: d.aprendidas && typeof d.aprendidas === 'object' ? d.aprendidas : {}, limite: d.limite > 0 ? d.limite : null };
}
export function carregar() {
  const bruto = localStorage.getItem(CHAVE);
  if (!bruto) return vazio();
  try { const d = validar(JSON.parse(bruto)); if (d) return d; } catch { /* segue */ }
  localStorage.setItem(CHAVE + '-com-erro', bruto); // não perde o que não conseguiu ler
  return vazio();
}
export const salvar = d => localStorage.setItem(CHAVE, JSON.stringify(d));
