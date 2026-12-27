// Descobre a categoria de um produto pelo nome.
export const CATEGORIAS = ['Hortifruti', 'Açougue', 'Frios e laticínios', 'Padaria', 'Mercearia',
  'Congelados', 'Bebidas', 'Limpeza', 'Higiene', 'Pet', 'Outros'];

const PALAVRAS = {
  'Hortifruti': 'banana,maçã,laranja,limão,mamão,melancia,melão,uva,manga,abacaxi,abacate,morango,pera,goiaba,maracujá,kiwi,tangerina,mexerica,bergamota,ameixa,pêssego,coco,caqui,fruta,tomate,cebola,cebolinha,alho,batata,batata doce,mandioca,aipim,macaxeira,cenoura,beterraba,chuchu,abobrinha,abóbora,berinjela,pepino,pimentão,quiabo,vagem,inhame,brócolis,couve,couve-flor,repolho,alface,rúcula,agrião,espinafre,salsinha,coentro,cheiro verde,manjericão,hortelã,gengibre,jiló,verdura,legume,cogumelo,ovo,milho verde',
  'Açougue': 'carne,picanha,alcatra,contra filé,contrafilé,filé,filé mignon,maminha,fraldinha,patinho,acém,músculo,coxão,cupim,costela,costelinha,bife,frango,peito de frango,coxa,sobrecoxa,asa,coração de frango,fígado,linguiça,porco,lombo,pernil,bisteca,peixe,tilápia,salmão,camarão,sardinha fresca,bacalhau,peru,carne moída,carne seca,charque',
  'Frios e laticínios': 'leite,queijo,mussarela,muçarela,presunto,mortadela,salame,peito de peru,iogurte,danone,requeijão,manteiga,margarina,nata,ricota,cream cheese,salsicha,bacon,parmesão,coalhada,leite fermentado,yakult,apresuntado,blanquet',
  'Padaria': 'pão,pãozinho,bolo,torta,sonho,croissant,bisnaga,bisnaguinha,rosca,broa,pão de queijo,pão de forma,pão francês,salgado',
  'Mercearia': 'arroz,feijão,macarrão,massa,espaguete,miojo,lasanha,açúcar,sal,óleo,azeite,vinagre,farinha,fubá,amido,maisena,café,chá,achocolatado,nescau,toddy,biscoito,bolacha,chocolate,bombom,bala,chiclete,leite condensado,leite em pó,leite de coco,creme de leite,molho,molho de tomate,extrato de tomate,ketchup,catchup,mostarda,maionese,milho,milho de pipoca,pipoca,ervilha,atum,sardinha,azeitona,palmito,tempero,caldo,orégano,pimenta,canela,colorau,aveia,granola,cereal,sucrilhos,geleia,mel,doce,goiabada,paçoca,amendoim,castanha,salgadinho,batata palha,torrada,fermento,gelatina,pudim,adoçante,lentilha,grão de bico,tapioca,polvilho,farofa,mistura para bolo,ovo de páscoa,panetone,coco ralado,alho em pó,shoyu,sopa,nutella',
  'Congelados': 'congelado,pizza,sorvete,picolé,açaí,hambúrguer,nuggets,empanado,batata frita,polpa,gelo,lasanha congelada,steak',
  'Bebidas': 'refrigerante,coca,coca-cola,coca cola,guaraná,fanta,sprite,pepsi,soda,suco,néctar,água,água de coco,água mineral,água com gás,água tônica,cerveja,vinho,vodka,vodca,whisky,uísque,cachaça,gin,espumante,energético,red bull,monster,isotônico,gatorade,bebida,skol,brahma,heineken,del valle,h2oh',
  'Limpeza': 'detergente,sabão,sabão em pó,sabão líquido,amaciante,desinfetante,água sanitária,cândida,alvejante,vanish,álcool,limpador,multiuso,veja,esponja,bombril,palha de aço,lã de aço,pano,pano de prato,flanela,vassoura,rodo,balde,saco de lixo,lustra móveis,inseticida,papel toalha,guardanapo,papel alumínio,papel filme,filtro de café,luva,limpa vidro,desengordurante,cera,pinho sol,fósforo,vela,odorizador,omo,ypê',
  'Higiene': 'papel higiênico,sabonete,shampoo,xampu,condicionador,creme dental,pasta de dente,escova de dente,fio dental,enxaguante,desodorante,absorvente,fralda,lenço,lenço umedecido,algodão,cotonete,hastes flexíveis,barbeador,gilete,prestobarba,creme de barbear,hidratante,protetor solar,creme de pentear,creme para pentear,creme de cabelo,colgate,talco,band-aid,curativo,acetona,esmalte,repelente',
  'Pet': 'ração,petisco,areia para gato,areia de gato,areia higiênica,sachê para gato,sachê para cachorro,tapete higiênico,coleira,whiskas,pedigree,bifinho',
};

const singular = p => p.length < 4 ? p : p
  .replace(/(oes|aes)$/, 'ao').replace(/ns$/, 'm').replace(/([rz])es$/, '$1')
  .replace(/ais$/, 'al').replace(/eis$/, 'el').replace(/s$/, '');

export const normalizar = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9,]+/g, ' ').trim().split(' ').map(singular).join(' ');

const INDICE = Object.entries(PALAVRAS).flatMap(([cat, lista]) =>
  lista.split(',').map(p => [` ${normalizar(p)} `, cat]));

// A palavra que aparece primeiro decide; no empate, a expressão mais longa
// ("leite condensado" vence "leite").
export function categoriaDe(nome, aprendidas = {}) {
  const chave = normalizar(nome);
  if (Object.hasOwn(aprendidas, chave)) return aprendidas[chave];
  const texto = ` ${chave} `;
  if (texto.includes(' congelado ') || texto.includes(' congelada ')) return 'Congelados';
  let melhor = null;
  for (const [p, cat] of INDICE) {
    const pos = texto.indexOf(p);
    if (pos < 0) continue;
    if (!melhor || pos < melhor.pos || (pos === melhor.pos && p.length > melhor.tam)) melhor = { pos, tam: p.length, cat };
  }
  return melhor ? melhor.cat : 'Outros';
}
