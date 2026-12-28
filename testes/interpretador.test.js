import test from 'node:test';
import assert from 'node:assert/strict';
import { interpretar, acharItem } from '../js/interpretador.js';
import { categoriaDe } from '../js/categorias.js';

// frase, produto, qtd, medida, valor (centavos), total, categoria
const CARRINHO = [
  ['adicionar refrigerante coca-cola R$8,50', 'Refrigerante coca-cola', 1, 'un', 850, 850, 'Bebidas'],
  ['Adicionar refrigerante Coca-Cola R$ 8,50', 'Refrigerante Coca-Cola', 1, 'un', 850, 850, 'Bebidas'],
  ['adicionar refrigerante coca-cola 8,50', 'Refrigerante coca-cola', 1, 'un', 850, 850, 'Bebidas'],
  ['coca-cola oito e cinquenta', 'Coca-cola', 1, 'un', 850, 850, 'Bebidas'],
  ['coca-cola 8 e 50', 'Coca-cola', 1, 'un', 850, 850, 'Bebidas'],
  ['coca-cola 8:50', 'Coca-cola', 1, 'un', 850, 850, 'Bebidas'],
  ['coca-cola 850', 'Coca-cola', 1, 'un', 850, 850, 'Bebidas'],
  ['coca-cola 8 50', 'Coca-cola', 1, 'un', 850, 850, 'Bebidas'],
  ['coca-cola 8.50', 'Coca-cola', 1, 'un', 850, 850, 'Bebidas'],
  ['coca-cola 8 reais e 50 centavos', 'Coca-cola', 1, 'un', 850, 850, 'Bebidas'],
  ['coca-cola 8 reais', 'Coca-cola', 1, 'un', 800, 800, 'Bebidas'],
  ['Coca-Cola 5 BRL', 'Coca-Cola', 1, 'un', 500, 500, 'Bebidas'],
  ['Coca-Cola 8,50 BRL', 'Coca-Cola', 1, 'un', 850, 850, 'Bebidas'],
  ['Coca-Cola 8.50 BRL', 'Coca-Cola', 1, 'un', 850, 850, 'Bebidas'],
  ['2 Coca-Cola BRL 8,50', 'Coca-Cola', 2, 'un', 850, 1700, 'Bebidas'],
  ['bala 50 centavos', 'Bala', 1, 'un', 50, 50, 'Mercearia'],
  ['3 leite integral 5,49', 'Leite integral', 3, 'un', 549, 1647, 'Frios e laticínios'],
  ['três leites 5,49 cada', 'Leites', 3, 'un', 549, 1647, 'Frios e laticínios'],
  ['1 quilo e 200 de banana 6,99 o quilo', 'Banana', 1.2, 'kg', 699, 839, 'Hortifruti'],
  ['um quilo e duzentos de banana seis e noventa e nove o quilo', 'Banana', 1.2, 'kg', 699, 839, 'Hortifruti'],
  ['1 quilo e 200 gramas de banana R$ 6,99 o quilo', 'Banana', 1.2, 'kg', 699, 839, 'Hortifruti'],
  ['1,200 kg de banana 6,99', 'Banana', 1.2, 'kg', 699, 839, 'Hortifruti'],
  ['banana 6,99 o quilo', 'Banana', 1, 'kg', 699, 699, 'Hortifruti'],
  ['banana 6,99 quilo', 'Banana', 1, 'kg', 699, 699, 'Hortifruti'],
  ['meio quilo de carne moída 39,90', 'Carne moída', 0.5, 'kg', 3990, 1995, 'Açougue'],
  ['1 quilo e meio de tomate 8 reais', 'Tomate', 1.5, 'kg', 800, 1200, 'Hortifruti'],
  ['200 gramas de presunto 49,90 o quilo', 'Presunto', 0.2, 'kg', 4990, 998, 'Frios e laticínios'],
  ['1 kg de arroz 6,50', 'Arroz', 1, 'kg', 650, 650, 'Mercearia'],
  ['um quilo de arroz seis e cinquenta', 'Arroz', 1, 'kg', 650, 650, 'Mercearia'],
  ['arroz 1 kg 6,50', 'Arroz', 1, 'kg', 650, 650, 'Mercearia'],
  ['5 quilos de arroz 6 reais o quilo', 'Arroz', 5, 'kg', 600, 3000, 'Mercearia'],
  ['arroz 5 quilos total 28,90', 'Arroz', 5, 'kg', 2890, 2890, 'Mercearia'],
  ['arroz 5 quilos 28,90', 'Arroz', 5, 'kg', 2890, 2890, 'Mercearia'],
  ['5 quilos de arroz 28,90', 'Arroz', 5, 'kg', 2890, 2890, 'Mercearia'],
  ['2 arroz tio joão 5kg 28,90', 'Arroz tio joão 5 kg', 2, 'un', 2890, 5780, 'Mercearia'],
  ['2 pacotes de arroz de 5 quilos vinte e oito e noventa', 'Arroz 5 kg', 2, 'pct', 2890, 5780, 'Mercearia'],
  ['café 3 corações 500 gramas 18,90', 'Café 3 corações', 500, 'g', 1890, 1890, 'Mercearia'],
  ['coca-cola 2 litros 10,99', 'Coca-cola', 2, 'L', 1099, 1099, 'Bebidas'],
  ['2 coca-cola, total 17 reais', 'Coca-cola', 2, 'un', 850, 1700, 'Bebidas'],
  ['2 coca-cola 17 reais no total', 'Coca-cola', 2, 'un', 850, 1700, 'Bebidas'],
  ['3 sabonetes total 10 reais', 'Sabonetes', 3, 'un', 1000 / 3, 1000, 'Higiene'],
  ['creme dental colgate total 12 9,90', 'Creme dental colgate total 12', 1, 'un', 990, 990, 'Higiene'],
  ['1 dúzia de ovos 12,90', 'Ovos', 1, 'dz', 1290, 1290, 'Hortifruti'],
  ['meia dúzia de ovos 8 reais', 'Ovos 6 un', 1, 'un', 800, 800, 'Hortifruti'],
  ['6 latas de cerveja 3,79', 'Cerveja', 6, 'lata', 379, 2274, 'Bebidas'],
  ['peguei papel higiênico 12 rolos por 18,90', 'Papel higiênico 12 rolos', 1, 'un', 1890, 1890, 'Higiene'],
  ['picanha cento e vinte e cinco reais', 'Picanha', 1, 'un', 12500, 12500, 'Açougue'],
  ['whisky 1.250,00', 'Whisky', 1, 'un', 125000, 125000, 'Bebidas'],
];
for (const [frase, produto, qtd, medida, valor, total, cat] of CARRINHO) test(`carrinho: ${frase}`, () => {
  const r = interpretar(frase);
  assert.equal(r.acao, 'adicionar');
  assert.deepEqual([r.produto, r.qtd, r.medida, r.valor, r.fechado ? r.valor : Math.round(r.qtd * r.valor), r.categoria], [produto, qtd, medida, valor, total, cat]);
});

test('sem preço fica com valor nulo', () => {
  assert.equal(interpretar('adicionar detergente').valor, null);
  const r = interpretar('banana 1 quilo e 200');
  assert.deepEqual([r.produto, r.qtd, r.valor], ['Banana', 1.2, null]);
});
test('na lista, número solto é quantidade', () => {
  const l = f => { const r = interpretar(f, { modo: 'lista' }); return [r.produto, r.qtd, r.medida, r.valor]; };
  assert.deepEqual(l('leite 3'), ['Leite', 3, 'un', null]);
  assert.deepEqual(l('2 quilos de tomate'), ['Tomate', 2, 'kg', null]);
  assert.deepEqual(l('1 kg de arroz'), ['Arroz', 1, 'kg', null]);
  assert.deepEqual(l('um quilo de arroz'), ['Arroz', 1, 'kg', null]);
  assert.deepEqual(l('200 gramas de presunto'), ['Presunto', 200, 'g', null]);
  assert.deepEqual(l('2 litros de leite'), ['Leite', 2, 'L', null]);
  assert.deepEqual(l('arroz'), ['Arroz', 1, 'un', null]);
  assert.deepEqual(l('detergente 2,49'), ['Detergente', 1, 'un', 249]);
});
test('correções', () => {
  assert.deepEqual(interpretar('remover coca-cola'), { acao: 'remover', produto: 'Coca-cola' });
  assert.deepEqual(interpretar('mudar leite para 4'), { acao: 'mudar', produto: 'Leite', qtd: 4, medida: null });
  assert.deepEqual(interpretar('mudar leite para quatro'), { acao: 'mudar', produto: 'Leite', qtd: 4, medida: null });
  assert.deepEqual(interpretar('mudar o preço do leite para 5'), { acao: 'mudar', produto: 'Leite', valor: 500 });
  assert.deepEqual(interpretar('mudar leite para 5,79'), { acao: 'mudar', produto: 'Leite', valor: 579 });
  assert.deepEqual(interpretar('mudar banana para 1 quilo e meio'), { acao: 'mudar', produto: 'Banana', qtd: 1.5, medida: 'kg' });
  assert.deepEqual(interpretar('8,50'), { acao: 'precoUltimo', valor: 850 });
  assert.equal(interpretar('desfazer').acao, 'desfazer');
  assert.equal(interpretar('').acao, 'nada');
});
test('categorias', () => {
  for (const [n, c] of [['Leite condensado', 'Mercearia'], ['Molho de tomate', 'Mercearia'], ['Suco de laranja', 'Bebidas'],
    ['Água sanitária', 'Limpeza'], ['Pães', 'Padaria'], ['Limões', 'Hortifruti'], ['Ração', 'Pet'], ['Pão de queijo congelado', 'Congelados'], ['Pilha', 'Outros']])
    assert.equal(categoriaDe(n), c, n);
  assert.equal(categoriaDe('Pilhas', { pilha: 'Limpeza' }), 'Limpeza');
});
test('combina com a lista sem confundir produtos', () => {
  const itens = [{ produto: 'Leite', categoria: 'Frios e laticínios' }, { produto: 'Arroz', categoria: 'Mercearia' }];
  assert.equal(acharItem('Arroz tio joão 5 kg', itens, { mesmaCategoria: 'Mercearia' }), itens[1]);
  assert.equal(acharItem('Leite condensado', itens, { mesmaCategoria: 'Mercearia' }), null);
  assert.equal(acharItem('Feijão', itens), null);
  const coca = { produto: 'Coca-cola 2 L', categoria: 'Bebidas' };
  assert.equal(acharItem('Refrigerante coca-cola', [coca]), coca);
  assert.equal(acharItem('Refrigerante guaraná', [coca]), null);
});
