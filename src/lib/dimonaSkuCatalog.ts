/**
 * Catálogo Estruturado de Cores, Tamanhos e SKUs Oficiais da Dimona (Dropsimples API v2)
 * Espelho dos modelos definidos em DIMONA_CATALOG_ITEMS (src/lib/workflowState.ts).
 */

export interface DimonaColorOption {
  code: string;     // Código curto para Cód. AVA (ex: PRT, BRC, CHM, OFF)
  name: string;     // Nome oficial da cor (ex: Preto, Off-White, Chumbo)
  hex: string;      // Cor real da malha (usada na bolinha e no tingimento do Studio)
  dimonaColorCode: string; // Segmento de cor no SKU oficial Dimona
}

export interface DimonaModelSkuSpec {
  modelId: string;
  baseSkuPrefix: string; // Prefixo numérico Dimona (ex: 010603)
  sizes: string[];       // Grade de tamanhos (ex: ['P', 'M', 'G', 'GG', 'XGG'])
  colors: DimonaColorOption[];
  printAreaLabel: string; // Ex: "A3 Silk HD (29×42 cm · 3508×4961 px · 300 DPI)"
  printWidthPx: number;
  printHeightPx: number;
  garmentSilhouette: 'tshirt' | 'cropped' | 'cap' | 'hoodie';
}

const SIZE_CODE_MAP: Record<string, string> = {
  PP: '01',
  P: '02',
  M: '03',
  G: '04',
  GG: '05',
  XGG: '06',
  G1: '07',
  G2: '08',
  G3: '09',
  G4: '10',
  U: '00',
};

export const COMMON_DIMONA_COLORS: Record<string, DimonaColorOption> = {
  PRETO: { code: 'PRT', name: 'Preto', hex: '#141416', dimonaColorCode: '01' },
  BRANCO: { code: 'BRC', name: 'Branco', hex: '#F7F7F5', dimonaColorCode: '02' },
  OFFWHITE: { code: 'OFF', name: 'Off-White', hex: '#EFECE2', dimonaColorCode: '03' },
  CHUMBO: { code: 'CHM', name: 'Chumbo Estonado', hex: '#3D3F44', dimonaColorCode: '04' },
  PRETO_ESTONADO: { code: 'EST', name: 'Preto Estonado', hex: '#26272B', dimonaColorCode: '05' },
  AREIA: { code: 'ARE', name: 'Areia', hex: '#D6CBB8', dimonaColorCode: '06' },
  VERDE_MUSGO: { code: 'MUS', name: 'Verde Musgo', hex: '#3F4A3C', dimonaColorCode: '07' },
  AZUL_MARINHO: { code: 'MAR', name: 'Azul Marinho', hex: '#1E2A3A', dimonaColorCode: '08' },
  MESCLA: { code: 'MES', name: 'Cinza Mescla', hex: '#A5A7AC', dimonaColorCode: '09' },
  BORDO: { code: 'BOR', name: 'Bordô', hex: '#5A232B', dimonaColorCode: '10' },
};

export const DIMONA_MODEL_SKU_SPECS: Record<string, DimonaModelSkuSpec> = {
  estonada_prime_tshirt: {
    modelId: 'estonada_prime_tshirt',
    baseSkuPrefix: '010904',
    sizes: ['P', 'M', 'G', 'GG', 'XGG'],
    colors: [
      COMMON_DIMONA_COLORS.PRETO_ESTONADO,
      COMMON_DIMONA_COLORS.CHUMBO,
      COMMON_DIMONA_COLORS.OFFWHITE,
      COMMON_DIMONA_COLORS.VERDE_MUSGO,
      COMMON_DIMONA_COLORS.BORDO,
    ],
    printAreaLabel: 'A3 Silk HD (29×42 cm · 3508×4961 px · 300 DPI)',
    printWidthPx: 3508,
    printHeightPx: 4961,
    garmentSilhouette: 'tshirt',
  },
  estonada_prime_babylong: {
    modelId: 'estonada_prime_babylong',
    baseSkuPrefix: '020904',
    sizes: ['P', 'M', 'G', 'GG'],
    colors: [
      COMMON_DIMONA_COLORS.PRETO_ESTONADO,
      COMMON_DIMONA_COLORS.CHUMBO,
      COMMON_DIMONA_COLORS.OFFWHITE,
      COMMON_DIMONA_COLORS.VERDE_MUSGO,
      COMMON_DIMONA_COLORS.BORDO,
    ],
    printAreaLabel: 'A3 Silk HD (29×42 cm · 3508×4961 px · 300 DPI)',
    printWidthPx: 3508,
    printHeightPx: 4961,
    garmentSilhouette: 'tshirt',
  },
  dimona_prime_tshirt: {
    modelId: 'dimona_prime_tshirt',
    baseSkuPrefix: '010603',
    sizes: ['P', 'M', 'G', 'GG', 'XGG'],
    colors: [
      COMMON_DIMONA_COLORS.PRETO,
      COMMON_DIMONA_COLORS.BRANCO,
      COMMON_DIMONA_COLORS.OFFWHITE,
      COMMON_DIMONA_COLORS.CHUMBO,
      COMMON_DIMONA_COLORS.AREIA,
      COMMON_DIMONA_COLORS.AZUL_MARINHO,
      COMMON_DIMONA_COLORS.VERDE_MUSGO,
      COMMON_DIMONA_COLORS.MESCLA,
      COMMON_DIMONA_COLORS.BORDO,
    ],
    printAreaLabel: 'A3 Silk HD (29×42 cm · 3508×4961 px · 300 DPI)',
    printWidthPx: 3508,
    printHeightPx: 4961,
    garmentSilhouette: 'tshirt',
  },
  dimona_pima_tshirt: {
    modelId: 'dimona_pima_tshirt',
    baseSkuPrefix: '011001',
    sizes: ['P', 'M', 'G', 'GG', 'XGG'],
    colors: [
      COMMON_DIMONA_COLORS.PRETO,
      COMMON_DIMONA_COLORS.BRANCO,
      COMMON_DIMONA_COLORS.OFFWHITE,
      COMMON_DIMONA_COLORS.CHUMBO,
      COMMON_DIMONA_COLORS.AZUL_MARINHO,
      COMMON_DIMONA_COLORS.VERDE_MUSGO,
      COMMON_DIMONA_COLORS.AREIA,
      COMMON_DIMONA_COLORS.BORDO,
    ],
    printAreaLabel: 'A3 DTF Pima (29×42 cm · 3508×4961 px · 300 DPI)',
    printWidthPx: 3508,
    printHeightPx: 4961,
    garmentSilhouette: 'tshirt',
  },
  dimona_oversized: {
    modelId: 'dimona_oversized',
    baseSkuPrefix: '011201',
    sizes: ['P', 'M', 'G', 'GG', 'XGG'],
    colors: [
      COMMON_DIMONA_COLORS.PRETO,
      COMMON_DIMONA_COLORS.OFFWHITE,
      COMMON_DIMONA_COLORS.BRANCO,
      COMMON_DIMONA_COLORS.CHUMBO,
      COMMON_DIMONA_COLORS.AREIA,
      COMMON_DIMONA_COLORS.VERDE_MUSGO,
    ],
    printAreaLabel: 'A3 Silk HD Oversized (29×42 cm · 3508×4961 px · 300 DPI)',
    printWidthPx: 3508,
    printHeightPx: 4961,
    garmentSilhouette: 'tshirt',
  },
  dimona_quality_tshirt: {
    modelId: 'dimona_quality_tshirt',
    baseSkuPrefix: '010401',
    sizes: ['P', 'M', 'G', 'GG', 'XGG'],
    colors: [
      COMMON_DIMONA_COLORS.PRETO,
      COMMON_DIMONA_COLORS.BRANCO,
      COMMON_DIMONA_COLORS.MESCLA,
      COMMON_DIMONA_COLORS.AZUL_MARINHO,
      COMMON_DIMONA_COLORS.VERDE_MUSGO,
      COMMON_DIMONA_COLORS.BORDO,
    ],
    printAreaLabel: 'A3 Silk HD (29×42 cm · 3508×4961 px · 300 DPI)',
    printWidthPx: 3508,
    printHeightPx: 4961,
    garmentSilhouette: 'tshirt',
  },
  cropped_quality: {
    modelId: 'cropped_quality',
    baseSkuPrefix: '020801',
    sizes: ['P', 'M', 'G', 'GG'],
    colors: [
      COMMON_DIMONA_COLORS.PRETO,
      COMMON_DIMONA_COLORS.BRANCO,
      COMMON_DIMONA_COLORS.OFFWHITE,
    ],
    printAreaLabel: 'A4/A3 Cropped Silk HD (28×30 cm · 3307×3543 px · 300 DPI)',
    printWidthPx: 3307,
    printHeightPx: 3543,
    garmentSilhouette: 'cropped',
  },
};

/**
 * Retorna a especificação de cores/tamanhos/SKU Dimona para qualquer modelo do catálogo.
 * Se o modelo não estiver explicitamente mapeado acima, gera um fallback coerente de T-Shirt.
 */
export function getDimonaModelSpec(modelId: string): DimonaModelSkuSpec {
  if (DIMONA_MODEL_SKU_SPECS[modelId]) {
    return DIMONA_MODEL_SKU_SPECS[modelId];
  }
  const isCap = modelId.includes('bone');
  const isCropped = modelId.includes('cropped');
  const isHoodie = modelId.includes('moletom') || modelId.includes('casaco');

  // Prefixo determinístico de 6 dígitos a partir do ID
  let hashNum = 100;
  for (let i = 0; i < modelId.length; i++) {
    hashNum = (hashNum * 31 + modelId.charCodeAt(i)) % 899999;
  }
  const prefix = String(100000 + hashNum).slice(0, 6);

  return {
    modelId,
    baseSkuPrefix: prefix,
    sizes: isCap ? ['U'] : ['P', 'M', 'G', 'GG'],
    colors: [
      COMMON_DIMONA_COLORS.PRETO,
      COMMON_DIMONA_COLORS.BRANCO,
      COMMON_DIMONA_COLORS.OFFWHITE,
    ],
    printAreaLabel: isCap
      ? 'Frontal Boné (12×6 cm · 1417×709 px · 300 DPI)'
      : 'A3 Silk HD (29×42 cm · 3508×4961 px · 300 DPI)',
    printWidthPx: isCap ? 1417 : 3508,
    printHeightPx: isCap ? 709 : 4961,
    garmentSilhouette: isCap ? 'cap' : isCropped ? 'cropped' : isHoodie ? 'hoodie' : 'tshirt',
  };
}

/**
 * Monta o código oficial de 12 dígitos da Dimona (dimona_sku_id) para a combinação Modelo + Cor + Tamanho.
 */
export function buildDimonaSkuId(modelId: string, color: DimonaColorOption, size: string): string {
  const spec = getDimonaModelSpec(modelId);
  const sizeCode = SIZE_CODE_MAP[size.toUpperCase()] || '03';
  return `${spec.baseSkuPrefix}${color.dimonaColorCode}01${sizeCode}`;
}

/**
 * Monta o Código interno AVA (Cód. AVA) limpo e rastreável:
 * Ex.: AVA-OP01-ESTON-PRT-M
 */
export function buildAvaProductCode(
  artworkCode: string,
  modelPrefix: string,
  colorCode: string,
  size: string
): string {
  const cleanArt = (artworkCode || 'ART01')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
  const cleanModel = (modelPrefix || 'MOD')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
  const cleanColor = (colorCode || 'COR').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
  const cleanSize = (size || 'M').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return `AVA-${cleanArt}-${cleanModel}-${cleanColor}-${cleanSize}`;
}
