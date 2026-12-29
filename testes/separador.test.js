import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { separar } from '../js/separador.js';
import { interpretar } from '../js/interpretador.js';

const ler = (trechos, modo = 'carrinho') => separar([trechos].flat(), { modo }).map(t => {
  const r = interpretar(t, { modo });
  return r.acao === 'adicionar' ? [r.produto, r.qtd, r.medida, ...(modo === 'carrinho' ? [r.valor] : [])] : [r.acao, r.produto ?? r.valor];
});
const T5 = ['Tomates', 5, 'un', 500], A2 = ['Alface', 1, 'un', 200];

const CARRINHO = [
  ['adicione 5 tomates a R$ 5 e uma alface a R$ 2', [T5, A2]],
  ['Adicione 5 tomates a R$ 5,00 e uma alface a R$ 2,00', [T5, A2]],
  ['cinco tomates a cinco reais e uma alface a dois reais', [T5, A2]],
  ['5 tomates a 5 e 1 alface a 2', [T5, A2]],
  ['5 tomates 5 reais uma alface 2 reais', [T5, A2]],
  ['adicionar 5 tomates 5 reais adicionar uma alface 2 reais', [T5, A2]],
  ['5 tomates, 5 reais, uma alface, 2 reais', [T5, A2]],
  ['5 tomates 5 BRL e uma alface 2 BRL', [T5, A2]],
  [['5 tomates', 'a 5 reais', 'uma alface 2 reais'], [T5, A2]],
  [['5 tomates a 5 reais e', 'uma alface', '2 reais'], [T5, A2]],
  ['leite 5,49 arroz 5 quilos 28,90 e detergente 2,49', [['Leite', 1, 'un', 549], ['Arroz', 5, 'kg', 2890], ['Detergente', 1, 'un', 249]]],
  ['leite 5 e 49 arroz 28 e 90', [['Leite', 1, 'un', 549], ['Arroz', 1, 'un', 2890]]],
  ['leite 5 reais e 49 centavos e pão 8 reais e 50', [['Leite', 1, 'un', 549], ['Pão', 1, 'un', 850]]],
  ['leite 5 reais e 12 ovos 10 reais', [['Leite', 1, 'un', 500], ['Ovos', 12, 'un', 1000]]],
  ['leite 5 e arroz 20', [['Leite', 1, 'un', 500], ['Arroz', 1, 'un', 2000]]],
  ['banana 6,99 o quilo e 2 quilos de tomate 8 reais o quilo', [['Banana', 1, 'kg', 699], ['Tomate', 2, 'kg', 800]]],
  ['1 quilo e 200 de banana 6,99 o quilo e 3 leites 5,49 cada', [['Banana', 1.2, 'kg', 699], ['Leites', 3, 'un', 549]]],
  ['coca-cola 2 litros 10,99 pilha 12 reais', [['Coca-cola', 2, 'L', 1099], ['Pilha', 1, 'un', 1200]]],
  [['leite', 'integral 5,49'], [['Leite integral', 1, 'un', 549]]],
  [['refrigerante', 'coca-cola 8,50'], [['Refrigerante coca-cola', 1, 'un', 850]]],
  ['coca-cola 8,50 zero', [['Coca-cola zero', 1, 'un', 850]]],
  ['biscoito água e sal 4,50 e café 18,90', [['Biscoito água e sal', 1, 'un', 450], ['Café', 1, 'un', 1890]]],
  [['remover leite', 'arroz 20 reais'], [['remover', 'Leite'], ['Arroz', 1, 'un', 2000]]],
  ['mudar leite para 5 e 79', [['mudar', 'Leite']]],
  ['8,50', [['precoUltimo', 850]]],
  ['Tempero Cebola Alho e Salva', [['Tempero Cebola Alho e Salva', 1, 'un', null]]],
  ['tempero cebola alho e salsa 4,50', [['Tempero cebola alho e salsa', 1, 'un', 450]]],
  ['tempero cebola, alho e salsa 4,50 e leite 5,49', [['Tempero cebola alho e salsa', 1, 'un', 450], ['Leite', 1, 'un', 549]]],
  [['tempero', 'cebola alho e salsa', '4,50'], [['Tempero cebola alho e salsa', 1, 'un', 450]]],
  [['tempero cebola', 'alho e salsa 4,50'], [['Tempero cebola alho e salsa', 1, 'un', 450]]],
  [['leite', 'integral', '5,49', '2 pães 8 reais'], [['Leite integral', 1, 'un', 549], ['Pães', 2, 'un', 800]]],
  ['pizza presunto e queijo 15,90', [['Pizza presunto e queijo', 1, 'un', 1590]]],
  ['queijo e presunto 12 reais', [['Queijo e presunto', 1, 'un', 1200]]],
  ['2 detergentes e 3 esponjas', [['Detergentes', 2, 'un', null], ['Esponjas', 3, 'un', null]]],
];
const LISTA = [
  ['arroz, feijão e 2 quilos de tomate', [['Arroz', 1, 'un'], ['Feijão', 1, 'un'], ['Tomate', 2, 'kg']]],
  ['adicione 5 tomates e uma alface', [['Tomates', 5, 'un'], ['Alface', 1, 'un']]],
  ['2 quilos de tomate 3 latas de milho e pilha', [['Tomate', 2, 'kg'], ['Milho', 3, 'lata'], ['Pilha', 1, 'un']]],
  [['arroz', 'feijão', 'pilha'], [['Arroz', 1, 'un'], ['Feijão', 1, 'un'], ['Pilha', 1, 'un']]],
  [['2 quilos', 'de tomate', 'leite'], [['Tomate', 2, 'kg'], ['Leite', 1, 'un']]],
  ['leite 3 e arroz 2', [['Leite', 3, 'un'], ['Arroz', 2, 'un']]],
  ['biscoito de água e sal', [['Biscoito de água e sal', 1, 'un']]],
  ['suco de laranja e acerola', [['Suco de laranja e acerola', 1, 'un']]],
  ['1 quilo e meio de carne e pão', [['Carne', 1.5, 'kg'], ['Pão', 1, 'un']]],
  ['tempero cebola alho e salva', [['Tempero cebola alho e salva', 1, 'un']]],
  ['tempero cebola, alho e salsa', [['Tempero cebola alho e salsa', 1, 'un']]],
  ['tempero cebola alho e salsa e arroz', [['Tempero cebola alho e salsa', 1, 'un'], ['Arroz', 1, 'un']]],
  ['suco de laranja e leite', [['Suco de laranja', 1, 'un'], ['Leite', 1, 'un']]],
  ['bolo de cenoura e chocolate', [['Bolo de cenoura e chocolate', 1, 'un']]],
  ['tempero e arroz', [['Tempero', 1, 'un'], ['Arroz', 1, 'un']]],
  ['cebola, alho e salsa', [['Cebola', 1, 'un'], ['Alho', 1, 'un'], ['Salsa', 1, 'un']]],
  ['banana 1 quilo e meio', [['Banana', 1.5, 'kg']]],
];
for (const [t, esperado] of CARRINHO) test(`vários no carrinho: ${t}`, () => assert.deepEqual(ler(t), esperado));
for (const [t, esperado] of LISTA) test(`vários na lista: ${t}`, () => assert.deepEqual(ler(t, 'lista'), esperado));

test('frase de um item só continua igual', () => {
  const frases = [...readFileSync(new URL('./interpretador.test.js', import.meta.url), 'utf8').matchAll(/^ {2}\['(.+?)', '/gm)].map(m => m[1]);
  assert.ok(frases.length > 40);
  for (const f of frases) { const s = separar([f]); assert.equal(s.length, 1, f + ' -> ' + s.join(' | ')); assert.deepEqual(interpretar(s[0]), interpretar(f), f); }
});

// Sem dizer "reais", o preço chega escrito de muitas formas, quase sempre como hora.
for (const p of ['a 5 e 90', 'às 5 e 90', 'ás 5 e 90', 'As 5 e 90', 'às 5:90', 'às 5h90', 'às 5h 90', 'às 5 h 90', 'às 5,90', 'às 590', 'às 5 90', 'às 5 horas e 90',
  'às 5 horas e 90 minutos', 'às cinco e noventa', 'há 5 e 90', 'a 5/90', 'a 5-90', 'a 5 é 90', '5 vírgula 90', 'a R$ 5 90', 'R$ 5 e 90', '5 e 90', '5 90', '590', 'é 5 e 90', 'por 5 e 90', 'às 5 e 90 cada'])
  test(`preço sem falar reais: ${p}`, () => {
    assert.deepEqual(ler(`adicionar cinco cerveja ${p}`), [['Cerveja', 5, 'un', 590]]);
    assert.deepEqual(ler(['cinco cerveja', p]), [['Cerveja', 5, 'un', 590]]);
    assert.deepEqual(ler(`5 cerveja ${p} e leite ${p}`), [['Cerveja', 5, 'un', 590], ['Leite', 1, 'un', 590]]);
    assert.deepEqual(ler(`5 cerveja ${p} leite ${p}`), [['Cerveja', 5, 'un', 590], ['Leite', 1, 'un', 590]]);
  });
test('preço sem falar reais: outros casos', () => {
  const C = v => [['Cerveja', 5, 'un', v]];
  assert.deepEqual(ler('5 cerveja às 5'), C(500));
  assert.deepEqual(ler('5 cerveja às 5h'), C(500));
  assert.deepEqual(ler('5 cerveja às 5 e meia'), C(550));
  assert.deepEqual(ler('5 cerveja às 17:50'), C(1750));
  assert.deepEqual(ler('5 cerveja às'), C(null));
  assert.deepEqual(ler(['cinco cerveja às', '5 e 90']), C(590));
  assert.deepEqual(ler(['cinco cerveja às 5', 'e 90']), C(590));
  assert.deepEqual(ler('às 5 e 90'), [['precoUltimo', 590]]);
  assert.deepEqual(ler('leite às 5 e 12 ovos às 10'), [['Leite', 1, 'un', 500], ['Ovos', 12, 'un', 1000]]);
  assert.deepEqual(ler('sabão omo 900 ml 12 e 90'), [['Sabão omo', 900, 'ml', 1290]]);
  assert.deepEqual(ler('papel toalha 120 folhas 8 e 90'), [['Papel toalha 120 folhas', 1, 'un', 890]]);
  assert.deepEqual(ler('2 quilos de tomate às 8 e 99 o quilo'), [['Tomate', 2, 'kg', 899]]);
});
