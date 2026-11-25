export interface FonteReceita {
  nome: string;
  url: string;
}

export interface ReferenciaReceita {
  id: string;
  especie: string;
  titulo: string;
  fonte: FonteReceita;
  minutos: number;
  porcoes: string;
  ingredientes: { nome: string; quantidade: string; silvestre: boolean }[];
  despensa: string[];
  passos: string[];
}

/** Resumos e quantidades adaptados para o GreenChef; não são transcrições das fontes.
 * São referências culinárias, nunca uma autorização de consumo ou identificação.
 * As restrições da planta identificada continuam a prevalecer sobre a referência.
 */
export const RECEITAS_POR_PLANTA: readonly ReferenciaReceita[] = [
  {
    id: 'dente-de-leao-salteado',
    especie: 'Taraxacum officinale',
    titulo: 'Dente-de-leão salteado com alho',
    fonte: {
      nome: 'Food Network · Debi Mazar e Gabriele Corcos',
      url: 'https://www.foodnetwork.com/recipes/sauteed-dandelion-greens-1963330',
    },
    minutos: 15,
    porcoes: '2 porções',
    ingredientes: [
      { nome: 'Folhas de dente-de-leão', quantidade: '1 molho', silvestre: true },
      { nome: 'Alho', quantidade: '2 dentes', silvestre: false },
      { nome: 'Azeite', quantidade: '1 colher de sopa', silvestre: false },
      { nome: 'Sal e pimenta', quantidade: 'A gosto', silvestre: false },
    ],
    despensa: ['Alho', 'Azeite'],
    passos: [
      'Escolher e lavar as folhas; escaldá-las e escorrer, respeitando integralmente a regra térmica registada para a planta.',
      'Aquecer o azeite numa frigideira e perfumar com o alho picado, sem o deixar queimar.',
      'Juntar as folhas já preparadas, envolver no azeite até aquecerem e temperar antes de servir.',
    ],
  },
  {
    id: 'urtiga-sopa',
    especie: 'Urtica dioica',
    titulo: 'Sopa de urtigas com batata e legumes',
    fonte: { nome: 'Good Food · Nettle soup', url: 'https://www.bbcgoodfood.com/recipes/nettle-soup' },
    minutos: 50,
    porcoes: '4 porções',
    ingredientes: [
      { nome: 'Folhas jovens de urtiga', quantidade: '200 g', silvestre: true },
      { nome: 'Batatas', quantidade: '1 grande', silvestre: false },
      { nome: 'Cebola', quantidade: '1 unidade', silvestre: false },
      { nome: 'Cenoura', quantidade: '1 unidade', silvestre: false },
      { nome: 'Alho-francês', quantidade: '1 unidade', silvestre: false },
      { nome: 'Azeite', quantidade: '1 colher de sopa', silvestre: false },
      { nome: 'Água', quantidade: '1 litro', silvestre: false },
    ],
    despensa: ['Batatas', 'Cebola', 'Cenoura', 'Alho-francês', 'Azeite'],
    passos: [
      'Usar luvas para escolher e lavar as folhas jovens antes da floração; cumprir a preparação de segurança da planta.',
      'Amaciar os legumes cortados num tacho com azeite, mexendo durante cerca de 10 minutos.',
      'Adicionar a água e cozinhar até a batata e a cenoura estarem tenras.',
      'Juntar as urtigas preparadas e cozinhar completamente, respeitando qualquer tempo térmico obrigatório; triturar e retificar os temperos.',
    ],
  },
  {
    id: 'beldroegas-sopa-alentejana',
    especie: 'Portulaca oleracea',
    titulo: 'Sopa alentejana de beldroegas',
    fonte: {
      nome: 'Empório Portugal · Sopa de beldroegas',
      url: 'https://www.emporioportugal.com/en/receitas-portuguesas/sopa-de-beldroegas/',
    },
    minutos: 55,
    porcoes: '4 porções',
    ingredientes: [
      { nome: 'Beldroegas limpas', quantidade: '1 molho', silvestre: true },
      { nome: 'Batatas', quantidade: '3 unidades', silvestre: false },
      { nome: 'Cebola', quantidade: '1 unidade', silvestre: false },
      { nome: 'Alho', quantidade: '3 dentes', silvestre: false },
      { nome: 'Azeite', quantidade: '80 ml', silvestre: false },
      { nome: 'Ovos', quantidade: '4 unidades', silvestre: false },
      { nome: 'Queijo curado', quantidade: 'A gosto', silvestre: false },
    ],
    despensa: ['Batatas', 'Cebola', 'Alho', 'Azeite', 'Ovos', 'Queijo curado'],
    passos: [
      'Escolher e lavar bem as beldroegas e cumprir as restrições de preparação da planta identificada.',
      'Amaciar a cebola e o alho no azeite; juntar as batatas em rodelas e água quente suficiente para a sopa.',
      'Cozinhar até as batatas ficarem tenras e adicionar as beldroegas, deixando-as cozinhar.',
      'Escalfar os ovos no caldo até estarem cozinhados e servir com o queijo em pedaços.',
    ],
  },
];

export function obterReferenciaReceita(nomeCientifico: string): ReferenciaReceita | null {
  // A correspondência é por espécie, nunca por nomes populares que podem ser ambíguos.
  const especie = nomeCientifico.trim().toLocaleLowerCase('pt-PT').split(/\s+/).slice(0, 2).join(' ');
  return RECEITAS_POR_PLANTA.find(r => r.especie.toLocaleLowerCase('pt-PT') === especie) ?? null;
}

export function escolherImagemReceita(foto: string | undefined, imagemPlanta: string): string {
  // Uma foto da planta é preferível a atribuir uma foto de outro prato à receita.
  return foto || imagemPlanta;
}