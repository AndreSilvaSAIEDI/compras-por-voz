import test from 'node:test';
import assert from 'node:assert/strict';
import { sincronizar } from '../js/sincronia.js';
import { carimbar } from '../js/uniao.js';
const V = () => ({ lista: [], carrinho: [], historico: [], aprendidas: {}, limite: null, versao: 2 });
const item = id => ({ id, produto: id, qtd: 1, medida: 'un', valor: 100, categoria: 'Outros' });
const compra = id => ({ id, data: '2026-12-28T10:00:00Z', itens: [item('a')] });
const muda = (d, f, t) => { const n = structuredClone(d); f(n); return carimbar(d, n, t); };
function banco() {
  const m = new Map(); let gravacoes = 0;
  return { m, get gravacoes() { return gravacoes; }, sinc: d => sincronizar({ ler: async n => m.get(n) ?? null, gravar: (n, t) => { gravacoes++; m.set(n, t); }, apagar: n => { gravacoes++; m.delete(n); } }, structuredClone(d)) };
}
test('celular formatado recupera lista, carrinho e histórico', async () => {
  const b = banco(), a = muda(V(), d => { d.lista.push(item('l')); d.carrinho.push(item('c')); d.historico.push(compra('h1'), compra('h2')); d.limite = 500; }, 1000);
  await b.sinc(a);
  const r = await b.sinc(V());
  assert.deepEqual([r.lista.length, r.carrinho.length, r.historico.length, r.limite], [1, 1, 2, 500]);
});
test('sem mudança, não grava nada', async () => {
  const b = banco(); let a = await b.sinc(muda(V(), d => d.historico.push(compra('h')), 1000));
  const antes = b.gravacoes; a = await b.sinc(a); await b.sinc(V());
  assert.equal(b.gravacoes, antes);
});
test('compra excluída em um aparelho some da nuvem e do outro', async () => {
  const b = banco(), a = await b.sinc(muda(V(), d => d.historico.push(compra('h')), 1000));
  const outro = await b.sinc(V());
  await b.sinc(muda(a, d => { d.historico = []; }, 2000));
  assert.equal(b.m.has('compra-h'), false);
  assert.equal((await b.sinc(outro)).historico.length, 0);
  assert.equal(b.m.has('compra-h'), false);
});
test('dois aparelhos sem internet juntam tudo depois', async () => {
  const b = banco(), a = muda(V(), d => d.historico.push(compra('h1')), 1000), c = muda(V(), d => d.historico.push(compra('h2')), 1100);
  await b.sinc(a); assert.equal((await b.sinc(c)).historico.length, 2); assert.equal((await b.sinc(a)).historico.length, 2);
});
test('não grava por cima de dados que não entendeu', async () => {
  const b = banco(); b.m.set('principal', '{"x":1}');
  await assert.rejects(b.sinc(muda(V(), d => d.lista.push(item('l')), 1000)));
  assert.equal(b.m.get('principal'), '{"x":1}');
});
import { copiar } from '../js/sincronia.js';
const espaco = m => ({ ler: async n => m.get(n) ?? null, gravar: (n, t) => m.set(n, t), apagar: n => m.delete(n) });
test('desvincular leva cópia de tudo e troca o que havia antes', async () => {
  const grupo = banco(), meu = banco();
  await meu.sinc(muda(V(), d => { d.lista.push(item('antigo')); d.historico.push(compra('velha')); }, 500));
  const a = await grupo.sinc(muda(V(), d => { d.lista.push(item('l')); d.historico.push(compra('h1')); }, 1000));
  await grupo.sinc(muda(V(), d => d.historico.push(compra('h2')), 1100));
  const r = await copiar(espaco(grupo.m), espaco(meu.m), a);
  assert.deepEqual(r.historico.map(c => c.id).sort(), ['h1', 'h2']);
  assert.equal(meu.m.has('compra-velha'), false);
  const novo = await meu.sinc(V());
  assert.deepEqual([novo.lista.map(i => i.id), novo.historico.length], [['l'], 2]);
  assert.equal(grupo.m.has('compra-h1'), true);
});
