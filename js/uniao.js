// Junta as compras de vários aparelhos sem perder nada.
// Cada item leva "em" (quando mudou). Vence a mudança mais recente; o que foi apagado deixa uma marca em "apagados".
const LISTAS = ['lista', 'carrinho', 'historico'];
const DIAS_180 = 180 * 864e5;
// Compara sem depender da ordem dos campos nem do carimbo.
const texto = v => JSON.stringify(v, (k, x) => k === 'em' ? undefined
  : x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a < b ? -1 : 1)) : x);
export const iguais = (a, b) => texto(a) === texto(b);

/** Marca em "depois" o que mudou em relação a "antes". */
export function carimbar(antes, depois, agora = Date.now()) {
  const apagados = { ...antes.apagados, ...depois.apagados };
  for (const nome of LISTAS) {
    const velhos = new Map(antes[nome].map(i => [i.id, i]));
    for (const i of depois[nome]) {
      const v = velhos.get(i.id), chave = `${nome}/${i.id}`;
      // Sempre maior que o carimbo anterior, mesmo com o relógio do aparelho atrasado.
      if (!v || !iguais(v, i)) i.em = Math.max(agora, (v?.em || 0) + 1, (apagados[chave] || 0) + 1);
      else i.em = v.em || i.em || 0;
      delete apagados[chave];
      velhos.delete(i.id);
    }
    for (const [id, v] of velhos) apagados[`${nome}/${id}`] = Math.max(agora, (v.em || 0) + 1);
  }
  for (const [k, em] of Object.entries(apagados)) if (em < agora - DIAS_180) delete apagados[k];
  depois.apagados = apagados;
  depois.ajustesEm = iguais([antes.aprendidas, antes.limite], [depois.aprendidas, depois.limite])
    ? antes.ajustesEm || 0 : Math.max(agora, (antes.ajustesEm || 0) + 1);
  return depois;
}

/** Une dois estados. A ordem dos parâmetros não muda o conteúdo. */
export function unir(a, b) {
  const apagados = { ...a.apagados };
  for (const [k, em] of Object.entries(b.apagados || {})) apagados[k] = Math.max(em, apagados[k] || 0);
  const r = { ...a, apagados };
  for (const nome of LISTAS) {
    const m = new Map(a[nome].map(i => [i.id, i]));
    for (const i of b[nome]) {
      const v = m.get(i.id);
      const dif = v ? (i.em || 0) - (v.em || 0) : 1;
      if (dif > 0 || dif === 0 && texto(i) > texto(v)) m.set(i.id, i);
    }
    r[nome] = [...m.values()].filter(i => {
      const chave = `${nome}/${i.id}`;
      if ((apagados[chave] || 0) >= (i.em || 0) && chave in apagados) return false;
      delete apagados[chave];
      return true;
    });
  }
  r.historico.sort((x, y) => new Date(y.data) - new Date(x.data));
  const novo = (b.ajustesEm || 0) > (a.ajustesEm || 0) ? b : a, outro = novo === a ? b : a;
  r.aprendidas = { ...outro.aprendidas, ...novo.aprendidas };
  r.limite = novo.ajustesEm ? novo.limite : a.limite ?? b.limite;
  r.ajustesEm = novo.ajustesEm || 0;
  return r;
}
