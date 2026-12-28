import test from 'node:test';
import assert from 'node:assert/strict';
import { carimbar, unir, iguais } from '../js/uniao.js';
const V = () => ({ lista: [], carrinho: [], historico: [], aprendidas: {}, limite: null });
const item = (id, x = {}) => ({ id, produto: id, qtd: 1, medida: 'un', valor: null, categoria: 'Outros', ...x });
const muda = (d, f, t) => { const n = structuredClone(d); f(n); return carimbar(d, n, t); };
const ids = l => l.map(i => i.id).sort();

test('junta itens criados em dois aparelhos, em qualquer ordem', () => {
  const a = muda(V(), d => d.lista.push(item('arroz')), 1000), b = muda(V(), d => d.lista.push(item('leite')), 1001);
  assert.deepEqual(ids(unir(a, b).lista), ['arroz', 'leite']);
  assert.deepEqual(ids(unir(b, a).lista), ['arroz', 'leite']);
});
test('a edição mais recente vence', () => {
  const base = muda(V(), d => d.carrinho.push(item('leite')), 1000);
  const a = muda(base, d => { d.carrinho[0].qtd = 2; }, 2000), b = muda(base, d => { d.carrinho[0].qtd = 5; }, 3000);
  assert.equal(unir(a, b).carrinho[0].qtd, 5);
  assert.equal(unir(b, a).carrinho[0].qtd, 5);
});
test('item apagado não volta; editado depois de apagado, volta', () => {
  const base = muda(V(), d => d.lista.push(item('x')), 1000);
  const apagou = muda(base, d => { d.lista = []; }, 2000);
  assert.deepEqual(unir(apagou, base).lista, []);
  assert.deepEqual(unir(base, apagou).lista, []);
  const editou = muda(base, d => { d.lista[0].qtd = 3; }, 3000);
  assert.equal(unir(apagou, editou).lista.length, 1);
});
test('desfazer uma remoção ressuscita o item nos outros aparelhos', () => {
  const base = muda(V(), d => d.lista.push(item('x')), 1000);
  const apagou = muda(base, d => { d.lista = []; }, 2000);
  const desfez = carimbar(apagou, structuredClone(base), 2000);
  assert.equal(unir(desfez, apagou).lista.length, 1);
  assert.equal(unir(apagou, desfez).lista.length, 1);
});
test('celular formatado (vazio) recebe tudo e não apaga a nuvem', () => {
  const nuvem = muda(V(), d => { d.historico.push({ id: 'c1', data: '2026-12-01T10:00:00Z', itens: [item('a')] }); d.limite = 40000; }, 1000);
  for (const r of [unir(V(), nuvem), unir(nuvem, V())]) { assert.equal(r.historico.length, 1); assert.equal(r.limite, 40000); }
});
test('dados antigos sem carimbo não se perdem', () => {
  const antigo = { ...V(), historico: [{ id: 'v', data: '2026-11-01T10:00:00Z', itens: [] }], limite: 5000 };
  const r = unir(carimbar(antigo, structuredClone(antigo), 1000), V());
  assert.equal(r.historico.length, 1); assert.equal(r.limite, 5000);
});
test('finalizar em um aparelho esvazia o carrinho no outro', () => {
  const base = muda(V(), d => d.carrinho.push(item('a'), item('b')), 1000);
  const fim = muda(base, d => { d.historico.unshift({ id: 'c', data: '2026-12-28T10:00:00Z', itens: d.carrinho }); d.carrinho = []; }, 2000);
  const r = unir(base, fim);
  assert.equal(r.carrinho.length, 0); assert.equal(r.historico.length, 1);
});
test('limite removido vence o antigo; união repetida não muda nada', () => {
  const a = muda(V(), d => { d.limite = 100; }, 1000), b = muda(a, d => { d.limite = null; }, 2000);
  assert.equal(unir(a, b).limite, null); assert.equal(unir(b, a).limite, null);
  const u = unir(a, b); assert.ok(iguais(unir(u, b), u));
});
