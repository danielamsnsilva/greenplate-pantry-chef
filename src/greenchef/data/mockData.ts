import { PlantData, RecipeData } from '../types';

export const SAFE_DANDELION: PlantData = {
  id: 'SAFE_DANDELION',
  name: 'Dente-de-Leão',
  scientificName: 'Taraxacum officinale',
  isToxic: false,
  toxicityBadge: 'COMESTÍVEL · REGRA TÉRMICA OBRIGATÓRIA',
  dangerLevel: 'SAFE_EDIBLE_THERMAL',
  thermalWarning: 'Ferver durante 5 minutos antes de qualquer consumo alimentar.',
  criticalNotice: 'Planta selvagem comestível com elevado teor de potássio, ferro e vitaminas A/C. Exige neutralização térmica de lactonas amargas e eliminação de potenciais parasitas.',
  safePreparationRequirement: 'Ferver obrigatoriamente durante 5 minutos em água abundante com uma pitada de sal marinho antes de integrar em receitas.',
  botanicalFeatures: [
    'Roseta basal com folhas dentadas profundas em forma de lança',
    'Flor amarela composta solitária sobre haste oca sem nós',
    'Seiva leitosa (látex) inócua libertada ao cortar o pecíolo',
    'Nenhum caule aéreo ramificado verdadeiro presente'
  ],
  imageUrl: '/images/dente_de_leao_plant_1793310576315.jpg',
  confidenceScore: 98.4
};

export const TOXIC_HEMLOCK: PlantData = {
  id: 'TOXIC_HEMLOCK',
  name: 'Cicuta Maior',
  scientificName: 'Conium maculatum',
  isToxic: true,
  toxicityBadge: 'ALTAMENTE TÓXICA · PERIGO MORTAL',
  dangerLevel: 'CRITICAL_LETHAL',
  criticalNotice: 'PERIGO EXTREMO: Contém alcaloides neurotóxicos violentos (coniina e gama-coniceína). A ingestão de pequenas porções causa paralisia do sistema nervoso central e falência respiratória fatal.',
  botanicalFeatures: [
    'Manchas purpúreas ou avermelhadas distintivas no caule',
    'Caule cilíndrico, oco, liso e sem pelos',
    'Flores brancas reunidas em umbelas compostas tipo guarda-chuva',
    'Odor desagradável que se intensifica quando esmagada'
  ],
  imageUrl: '/images/cicuta_toxic_plant_1793310576891.jpg',
  confidenceScore: 99.2
};

export const INITIAL_PANTRY_INGREDIENTS = [
  'Ovos',
  'Batatas',
  'Azeite'
];

export const COMMON_PANTRY_STAPLES = [
  'Alho',
  'Cebola',
  'Sal marinho',
  'Pimenta preta',
  'Queijo curado',
  'Manteiga',
  'Arroz'
];

export const INITIAL_RECIPE: RecipeData = {
  title: 'Omolete Rústica com Dente-de-Leão',
  subtitle: 'Combinação clássica campestre de ovos frescos com o amargor equilibrado das folhas silvestres tratadas termicamente.',
  cookingTime: '15-20 min',
  difficulty: 'Fácil',
  servings: '2 porções',
  imageUrl: '/images/omolete_rustica_dish_1793310577377.jpg',
  ingredients: [
    { id: '1', name: 'Ovos de campo', amount: '3 unidades', isWild: false },
    { id: '2', name: 'Batatas', amount: '2 médias (cortadas em rodelas finas)', isWild: false },
    { id: '3', name: 'Dente-de-Leão forrageado', amount: '1 molho fresco (folhas e rebentos)', isWild: true },
    { id: '4', name: 'Azeite virgem extra', amount: '2 colheres de sopa', isWild: false },
    { id: '5', name: 'Sal marinho e pimenta preta', amount: 'A gosto', isWild: false }
  ],
  steps: [
    {
      number: 1,
      instruction: 'ATENÇÃO: Ferver a planta 5 minutos antes de usar.',
      isCriticalSafety: true,
      safetyTag: 'REGRA TÉRMICA DE SEGURANÇA',
      detail: 'Mergulhe as folhas de Dente-de-Leão lavadas numa panela com água fervente e sal durante 5 minutos cronometrados. Este passo é estritamente obrigatório para desativar compostos amargos e eliminar quaisquer agentes patogénicos silvestres. Escorra e esprema suavemente.'
    },
    {
      number: 2,
      instruction: 'Numa frigideira antiaderente ou de ferro fundido, aqueça o azeite virgem extra e salteie as batatas em rodelas até ficarem tenras e levemente douradas.',
      isCriticalSafety: false,
      detail: 'Mantenha o lume médio para cozinhar o interior da batata sem queimar o exterior.'
    },
    {
      number: 3,
      instruction: 'Junte as folhas de Dente-de-Leão já fervidas e escorridas à frigideira, envolvendo com as batatas por 1 minuto para absorverem os aromas do azeite.',
      isCriticalSafety: false
    },
    {
      number: 4,
      instruction: 'Bata os 3 ovos numa tigela com uma pitada de sal e pimenta. Verta sobre a mistura na frigideira e cozinhe em lume brando até a base dourar.',
      isCriticalSafety: false
    },
    {
      number: 5,
      instruction: 'Dobre cuidadosamente a omolete ao meio com uma espátula e sirva de imediato, decorada com um fio de azeite em cru.',
      isCriticalSafety: false
    }
  ]
};
