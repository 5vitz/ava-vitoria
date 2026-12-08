export interface DimonaGarmentSpec {
  key: string;
  label: string;
  composition: string[];
  measurements: Array<{ size: string; heightCm: number; widthCm: number }>;
  careInstructions: string[];
}

const STANDARD_CARE_INSTRUCTIONS = [
  'Lavar sempre do avesso em água fria (até 30°C), preferencialmente no ciclo delicado.',
  'Não utilizar alvejante, cloro ou produtos químicos abrasivos.',
  'Secar naturalmente à sombra em local ventilado (não utilizar secadora em alta temperatura).',
  'Passar do avesso em temperatura baixa (até 110°C); nunca passar o ferro diretamente sobre a estampa.',
];

const ESTONADA_CARE_INSTRUCTIONS = [
  'Por possuir lavagem estonada artesanal, lavar separadamente nas primeiras lavagens em água fria (até 30°C) e sempre do avesso.',
  'Não deixar de molho e não utilizar alvejante ou produtos à base de cloro.',
  'Secar naturalmente à sombra (evitar secadora para preservar a tonalidade vintage e a gramatura).',
  'Passar do avesso em temperatura baixa; nunca passar o ferro diretamente sobre a estampa.',
];

export const DIMONA_GARMENT_SPECS: Record<string, DimonaGarmentSpec> = {
  ESTONADA_PRIME: {
    key: 'ESTONADA_PRIME',
    label: 'Estonada Prime Vintage',
    composition: [
      '100% algodão penteado fio 30.1 — 170 g/m² com lavagem estonada artesanal',
      'Modelagem contemporânea com gola canelada reforçada e costura ombro a ombro',
      'Estampa autoral em Silk Digital HD (toque zero, sem película plástica)',
      'Produção sob demanda com etiqueta interna AVA Sem Limites',
    ],
    measurements: [
      { size: 'P', heightCm: 70, widthCm: 51 },
      { size: 'M', heightCm: 73, widthCm: 54 },
      { size: 'G', heightCm: 75, widthCm: 57 },
      { size: 'GG', heightCm: 78, widthCm: 60 },
      { size: 'XGG', heightCm: 81, widthCm: 63 },
    ],
    careInstructions: ESTONADA_CARE_INSTRUCTIONS,
  },
  OVERSIZED: {
    key: 'OVERSIZED',
    label: 'Dimona Oversized Heavy',
    composition: [
      '100% algodão penteado fio 20.1 Heavy — 220 g/m² encorpado',
      'Modelagem Oversized streetwear ampla, ombros deslocados e gola canelada mais alta (2,5 cm)',
      'Estampa autoral em Silk Digital HD (toque suave de alta definição)',
      'Produção sob demanda com etiqueta interna AVA Sem Limites',
    ],
    measurements: [
      { size: 'P', heightCm: 73, widthCm: 56 },
      { size: 'M', heightCm: 76, widthCm: 59 },
      { size: 'G', heightCm: 79, widthCm: 62 },
      { size: 'GG', heightCm: 82, widthCm: 65 },
      { size: 'XGG', heightCm: 85, widthCm: 68 },
    ],
    careInstructions: STANDARD_CARE_INSTRUCTIONS,
  },
  CAMISETA_PRIME: {
    key: 'CAMISETA_PRIME',
    label: 'Dimona Prime Pele de Pêssego',
    composition: [
      '100% algodão penteado fio 30.1 lixado (toque Pele de Pêssego) — 180 g/m²',
      'Modelagem tradicional estruturada com gola canelada e reforço ombro a ombro',
      'Estampa autoral em Silk Digital HD (toque zero, alta fidelidade de cor)',
      'Produção sob demanda com etiqueta interna AVA Sem Limites',
    ],
    measurements: [
      { size: 'P', heightCm: 70, widthCm: 50 },
      { size: 'M', heightCm: 73, widthCm: 53 },
      { size: 'G', heightCm: 75, widthCm: 56 },
      { size: 'GG', heightCm: 78, widthCm: 59 },
      { size: 'XGG', heightCm: 81, widthCm: 62 },
    ],
    careInstructions: STANDARD_CARE_INSTRUCTIONS,
  },
  CROPPED: {
    key: 'CROPPED',
    label: 'Cropped Quality Feminino',
    composition: [
      '100% algodão penteado fio 30.1 — 165 g/m²',
      'Modelagem Cropped feminina com caimento leve e gola canelada',
      'Estampa autoral em Silk Digital HD (toque suave)',
      'Produção sob demanda com etiqueta interna AVA Sem Limites',
    ],
    measurements: [
      { size: 'P', heightCm: 43, widthCm: 46 },
      { size: 'M', heightCm: 45, widthCm: 49 },
      { size: 'G', heightCm: 47, widthCm: 52 },
      { size: 'GG', heightCm: 49, widthCm: 55 },
    ],
    careInstructions: STANDARD_CARE_INSTRUCTIONS,
  },
  MOLETOM: {
    key: 'MOLETOM',
    label: 'Moletom Prime Unissex',
    composition: [
      '50% algodão / 50% poliéster felpado (flanelado interno) — 320 g/m²',
      'Punhos e barra em ribana canelada com costura reforçada',
      'Estampa autoral em alta definição com acabamento premium',
      'Produção sob demanda com etiqueta interna AVA Sem Limites',
    ],
    measurements: [
      { size: 'P', heightCm: 68, widthCm: 54 },
      { size: 'M', heightCm: 71, widthCm: 57 },
      { size: 'G', heightCm: 74, widthCm: 60 },
      { size: 'GG', heightCm: 77, widthCm: 63 },
      { size: 'XGG', heightCm: 80, widthCm: 66 },
    ],
    careInstructions: STANDARD_CARE_INSTRUCTIONS,
  },
};

export function resolveDimonaGarmentSpec(
  productCategory?: string | null,
  productName?: string | null
): DimonaGarmentSpec {
  const combined = `${productCategory || ''} ${productName || ''}`.toUpperCase();

  if (combined.includes('OVERSIZED') || combined.includes('HEAVY')) {
    return DIMONA_GARMENT_SPECS.OVERSIZED;
  }
  if (combined.includes('ESTONADA') || combined.includes('VINTAGE')) {
    return DIMONA_GARMENT_SPECS.ESTONADA_PRIME;
  }
  if (combined.includes('CROPPED')) {
    return DIMONA_GARMENT_SPECS.CROPPED;
  }
  if (combined.includes('MOLETOM') || combined.includes('HOODIE') || combined.includes('CASACO')) {
    return DIMONA_GARMENT_SPECS.MOLETOM;
  }
  return DIMONA_GARMENT_SPECS.CAMISETA_PRIME;
}
