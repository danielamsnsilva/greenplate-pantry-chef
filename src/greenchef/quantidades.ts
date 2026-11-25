export const UNIDADES = [
  { valor: 'molho', plural: 'molhos', rotulo: 'molho(s)' },
  { valor: 'punhado', plural: 'punhados', rotulo: 'punhado(s)' },
  { valor: 'unidade', plural: 'unidades', rotulo: 'unidade(s)' },
  { valor: 'folha', plural: 'folhas', rotulo: 'folha(s)' },
  { valor: 'flor', plural: 'flores', rotulo: 'flor(es)' },
  { valor: 'g', plural: 'g', rotulo: 'g' },
] as const;

export type Unidade = (typeof UNIDADES)[number]['valor'];

export function formatarQuantidade(quantidade: number, unidade: Unidade): string {
  const atual = UNIDADES.find(u => u.valor === unidade) ?? UNIDADES[0];
  return `${quantidade} ${quantidade === 1 ? atual.valor : atual.plural}`;
}