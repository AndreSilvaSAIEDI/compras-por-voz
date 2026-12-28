// Guarda tudo no próprio aparelho.
const CHAVE = 'compras-por-voz';
const vazio = () => ({ lista: [], carrinho: [], historico: [], aprendidas: {}, limite: null, versao: 2 });
export const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const ehItem = i => i && typeof i.id === 'string' && typeof i.produto === 'string' && i.qtd > 0
  && typeof i.medida === 'string' && typeof i.categoria === 'string' && (i.valor === null || i.valor >= 0);

export function validar(d) {
  if (!d || ![d.lista, d.carrinho, d.historico].every(Array.isArray)) return null;
  if (![...d.lista, ...d.carrinho].every(ehItem)) return null;
  if (!d.historico.every(c => c && typeof c.id === 'string' && !isNaN(new Date(c.data)) && Array.isArray(c.itens) && c.itens.every(ehItem))) return null;
  // Versão 1 guardava "Arroz 5 kg, 1 un"; agora é "Arroz, 5 kg".
  if (!(d.versao >= 2)) [...d.lista, ...d.carrinho].forEach(i => {
    const m = i.qtd === 1 && i.medida === 'un' && /^(.+\S) (\d+(?:,\d+)?) (kg|g|L|ml)$/.exec(i.produto);
    const n = m && parseFloat(m[2].replace(',', '.'));
    if (n > 0) Object.assign(i, { produto: m[1], qtd: n, medida: m[3], fechado: n !== 1 || m[3] === 'g' || m[3] === 'ml' });
  });
  const mapa = m => m && typeof m === 'object' && !Array.isArray(m) ? m : {};
  return { versao: 2, apagados: mapa(d.apagados), ajustesEm: d.ajustesEm > 0 ? d.ajustesEm : 0, lista: d.lista, carrinho: d.carrinho, historico: d.historico,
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

// De quem são os dados deste aparelho. Ao entrar com outra conta, guarda os da anterior à parte para não misturar.
// Devolve true se os dados do aparelho foram trocados.
export function trocarDono(uid) {
  const dono = localStorage.getItem(CHAVE + '-dono');
  if (dono === uid) return false;
  if (dono) {
    const atual = localStorage.getItem(CHAVE);
    if (atual) localStorage.setItem(`${CHAVE}-conta-${dono}`, atual);
    const dele = localStorage.getItem(`${CHAVE}-conta-${uid}`);
    if (dele) localStorage.setItem(CHAVE, dele); else localStorage.removeItem(CHAVE);
  }
  localStorage.setItem(CHAVE + '-dono', uid);
  return Boolean(dono);
}
