import { PlantData } from '../types';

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

