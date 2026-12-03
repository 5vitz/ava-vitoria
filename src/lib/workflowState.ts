export type VoteState = "APPROVED" | "PENDING" | "REJECTED";

export interface PartnerVotes {
  Armando: VoteState;
  Flavio: VoteState;
  Tripoint: VoteState;
  Gustavo: VoteState;
}

export interface PartnerVoteEntry {
  text: string;
  votedAt: string;
  suppletiveBy?: string;
  signatureHash?: string;
  signedByUsername?: string;
}

export interface DecisionQueueItem {
  id: string;
  depto: string;
  tag: string;
  title: string;
  description: string;
  actionPrimary: string;
  timeAgo: string;
  votes: PartnerVotes;
  voteTexts?: Partial<Record<keyof PartnerVotes, PartnerVoteEntry>>;
  status?: "OPEN" | "CLOSED";
  createdBy?: string;
  createdAt?: string;
  closedAt?: string;
  archivedAt?: string;
  lastNudge?: string;
  decisionType: "COLLECTION_CONCEPT" | "PIECE_PRICING" | "TRAFFIC_BUDGET" | "GENERAL";
  payload?: any;
  resolvedAt?: string;
}

export interface DimonaCatalogProductType {
  id: string;
  group: string;
  label: string;
  style: string;
  prefix: string;
  priceSinglePrint: number;   // Preço 1 Estampa (R$) — Tabela Oficial Dimona Dropsimples
  priceFrontBack: number;     // Preço Frente + Costas (+R$ 18,00 estampa adicional)
  plusSizePrice?: number;     // Preço XGG / Plus Size quando aplicável
  fabricSpec: string;         // Malha / Gramatura / Técnica (Silk HD ou DTF)
  colorsCount: number;        // Qtd de cores disponíveis no catálogo de 975 SKUs
  sizesRange: string;         // Grade de tamanhos
  skuCount: number;           // Qtd de SKUs ativos na API v2
}

// Catálogo Oficial Completo da Dimona (Extraído de Dropsimples _ Catálogo de SKU's .xlsx & Catalogo_Oficial_Dropsimples_Dimona.pdf — 975 SKUs)
export const DIMONA_CATALOG_ITEMS: DimonaCatalogProductType[] = [
  // 1. Camisetas Masculinas / Unissex (T-Shirt & Oversized)
  {
    id: "dimona_oversized",
    group: "1. Camisetas & Oversized (Unissex/Masc)",
    label: "Dimona Oversized (Heavy 220g)",
    style: "Oversized",
    prefix: "OVER",
    priceSinglePrint: 83.90,
    priceFrontBack: 101.90,
    fabricSpec: "100% Algodão Fio 20.1 Penteado · 220g · Silk HD",
    colorsCount: 6,
    sizesRange: "P ao XGG",
    skuCount: 30,
  },
  {
    id: "dimona_prime_tshirt",
    group: "1. Camisetas & Oversized (Unissex/Masc)",
    label: "Dimona Prime (180g Pele de Pêssego) — T-Shirt",
    style: "T-Shirt",
    prefix: "PRIME",
    priceSinglePrint: 49.90,
    priceFrontBack: 67.90,
    plusSizePrice: 52.90,
    fabricSpec: "100% Algodão Fio 26.1 Lixado · 180g · Silk HD",
    colorsCount: 9,
    sizesRange: "P ao GG (XGG R$ 52,90)",
    skuCount: 45,
  },
  {
    id: "dimona_pima_tshirt",
    group: "1. Camisetas & Oversized (Unissex/Masc)",
    label: "Dimona Pima (Algodão Peruano) — T-Shirt",
    style: "T-Shirt",
    prefix: "PIMA",
    priceSinglePrint: 94.90,
    priceFrontBack: 112.90,
    fabricSpec: "97% Algodão Pima + 3% Elastano · 165g · DTF",
    colorsCount: 8,
    sizesRange: "P ao XGG",
    skuCount: 40,
  },
  {
    id: "estonada_prime_tshirt",
    group: "1. Camisetas & Oversized (Unissex/Masc)",
    label: "Estonada Prime Vintage — T-Shirt",
    style: "T-Shirt",
    prefix: "ESTON",
    priceSinglePrint: 55.00,
    priceFrontBack: 73.00,
    plusSizePrice: 59.50,
    fabricSpec: "100% Algodão 30.1 Lavagem Vintage · 170g · Silk HD",
    colorsCount: 5,
    sizesRange: "P ao GG (XGG R$ 59,50)",
    skuCount: 25,
  },
  {
    id: "dimona_quality_tshirt",
    group: "1. Camisetas & Oversized (Unissex/Masc)",
    label: "Dimona Quality 30.1 — T-Shirt (P ao G4)",
    style: "T-Shirt",
    prefix: "QUAL",
    priceSinglePrint: 41.90,
    priceFrontBack: 59.90,
    plusSizePrice: 59.00,
    fabricSpec: "100% Algodão Fio 30.1 Penteado · 165g · Silk HD",
    colorsCount: 12,
    sizesRange: "P ao GG (XGG R$ 47,90 · G1-G4 R$ 59,00)",
    skuCount: 76,
  },
  {
    id: "dimona_classic_tshirt",
    group: "1. Camisetas & Oversized (Unissex/Masc)",
    label: "Dimona Classic 24.1 — T-Shirt",
    style: "T-Shirt",
    prefix: "CLAS",
    priceSinglePrint: 36.90,
    priceFrontBack: 54.90,
    plusSizePrice: 43.90,
    fabricSpec: "100% Algodão Fio 24.1 Cardado · 155g · Silk HD",
    colorsCount: 17,
    sizesRange: "P ao GG (XGG R$ 43,90)",
    skuCount: 85,
  },
  {
    id: "quality_manga_longa",
    group: "1. Camisetas & Oversized (Unissex/Masc)",
    label: "Quality Manga Longa 30.1",
    style: "Manga Longa",
    prefix: "MLONGA",
    priceSinglePrint: 55.90,
    priceFrontBack: 73.90,
    plusSizePrice: 58.00,
    fabricSpec: "100% Algodão Fio 30.1 Penteado · 165g · Silk HD",
    colorsCount: 3,
    sizesRange: "P ao GG (XGG R$ 58,00)",
    skuCount: 15,
  },

  // 2. Feminino (Baby Long & Cropped)
  {
    id: "dimona_prime_babylong",
    group: "2. Linha Feminina (Baby Long & Cropped)",
    label: "Dimona Prime (180g) — Baby Long Feminina",
    style: "Baby Long",
    prefix: "FEM-PRI",
    priceSinglePrint: 49.90,
    priceFrontBack: 67.90,
    fabricSpec: "100% Algodão 26.1 Pele de Pêssego · 180g · Silk HD",
    colorsCount: 2,
    sizesRange: "P ao GG",
    skuCount: 8,
  },
  {
    id: "dimona_pima_babylong",
    group: "2. Linha Feminina (Baby Long & Cropped)",
    label: "Dimona Pima — Baby Long Feminina",
    style: "Baby Long",
    prefix: "FEM-PIM",
    priceSinglePrint: 94.90,
    priceFrontBack: 112.90,
    fabricSpec: "97% Algodão Pima + 3% Elastano · 165g · DTF",
    colorsCount: 8,
    sizesRange: "P ao GG",
    skuCount: 32,
  },
  {
    id: "estonada_prime_babylong",
    group: "2. Linha Feminina (Baby Long & Cropped)",
    label: "Estonada Prime Vintage — Baby Long Feminina",
    style: "Baby Long",
    prefix: "FEM-EST",
    priceSinglePrint: 55.00,
    priceFrontBack: 73.00,
    fabricSpec: "100% Algodão 30.1 Lavagem Vintage · 170g · Silk HD",
    colorsCount: 5,
    sizesRange: "P ao GG",
    skuCount: 20,
  },
  {
    id: "dimona_quality_babylong",
    group: "2. Linha Feminina (Baby Long & Cropped)",
    label: "Dimona Quality 30.1 — Baby Long Feminina",
    style: "Baby Long",
    prefix: "FEM-QUA",
    priceSinglePrint: 41.90,
    priceFrontBack: 59.90,
    fabricSpec: "100% Algodão Fio 30.1 Penteado · 165g · Silk HD",
    colorsCount: 9,
    sizesRange: "P ao GG",
    skuCount: 36,
  },
  {
    id: "dimona_classic_babylong",
    group: "2. Linha Feminina (Baby Long & Cropped)",
    label: "Dimona Classic 24.1 — Baby Long Feminina",
    style: "Baby Long",
    prefix: "FEM-CLA",
    priceSinglePrint: 36.90,
    priceFrontBack: 54.90,
    fabricSpec: "100% Algodão Fio 24.1 Cardado · 155g · Silk HD",
    colorsCount: 13,
    sizesRange: "P ao GG",
    skuCount: 52,
  },
  {
    id: "cropped_quality",
    group: "2. Linha Feminina (Baby Long & Cropped)",
    label: "Cropped Quality 30.1 Feminino",
    style: "Cropped",
    prefix: "CROP",
    priceSinglePrint: 41.90,
    priceFrontBack: 59.90,
    fabricSpec: "100% Algodão Fio 30.1 Penteado · 165g · Silk HD",
    colorsCount: 2,
    sizesRange: "P ao GG",
    skuCount: 8,
  },

  // 3. Regatas & Linha Sport UV
  {
    id: "dimona_quality_regata",
    group: "3. Regatas & Linha Sport UV",
    label: "Dimona Quality 30.1 — Regata Algodão",
    style: "Regata",
    prefix: "REG-ALG",
    priceSinglePrint: 41.90,
    priceFrontBack: 59.90,
    plusSizePrice: 47.90,
    fabricSpec: "100% Algodão Fio 30.1 Penteado · 165g · Silk HD",
    colorsCount: 3,
    sizesRange: "P ao GG (XGG R$ 47,90)",
    skuCount: 15,
  },
  {
    id: "sport_uv_tshirt",
    group: "3. Regatas & Linha Sport UV",
    label: "Dimona Sport UV — T-Shirt Dry",
    style: "T-Shirt",
    prefix: "UV-TSH",
    priceSinglePrint: 62.90,
    priceFrontBack: 80.90,
    plusSizePrice: 72.90,
    fabricSpec: "92% Poliéster + 6% Elastano + 2% Poliamida · 130g · DTF",
    colorsCount: 7,
    sizesRange: "P ao XGG (G1/G2 R$ 72,90)",
    skuCount: 49,
  },
  {
    id: "sport_uv_regata_masc",
    group: "3. Regatas & Linha Sport UV",
    label: "Dimona Sport UV — Regata Masculina Dry",
    style: "Regata Masc",
    prefix: "UV-REGM",
    priceSinglePrint: 62.90,
    priceFrontBack: 80.90,
    plusSizePrice: 72.90,
    fabricSpec: "92% Poliéster + 6% Elastano + 2% Poliamida · 130g · DTF",
    colorsCount: 7,
    sizesRange: "P ao XGG (G1/G2 R$ 72,90)",
    skuCount: 49,
  },
  {
    id: "sport_uv_regata_fem",
    group: "3. Regatas & Linha Sport UV",
    label: "Dimona Sport UV — Regata Feminina Dry",
    style: "Reg Fem",
    prefix: "UV-REGF",
    priceSinglePrint: 62.90,
    priceFrontBack: 80.90,
    fabricSpec: "92% Poliéster + 6% Elastano + 2% Poliamida · 130g · DTF",
    colorsCount: 7,
    sizesRange: "P ao GG",
    skuCount: 28,
  },
  {
    id: "sport_uv_babylong",
    group: "3. Regatas & Linha Sport UV",
    label: "Dimona Sport UV — Baby Look Feminina Dry",
    style: "Baby Lk",
    prefix: "UV-FEM",
    priceSinglePrint: 62.90,
    priceFrontBack: 80.90,
    fabricSpec: "92% Poliéster + 6% Elastano + 2% Poliamida · 130g · DTF",
    colorsCount: 7,
    sizesRange: "P ao GG",
    skuCount: 28,
  },
  {
    id: "sport_uv_manga_longa",
    group: "3. Regatas & Linha Sport UV",
    label: "Dimona Sport UV — Manga Longa Unissex",
    style: "Manga Longa",
    prefix: "UV-ML",
    priceSinglePrint: 72.90,
    priceFrontBack: 90.90,
    plusSizePrice: 82.90,
    fabricSpec: "92% Poliéster + 6% Elastano + 2% Poliamida · 130g · DTF",
    colorsCount: 7,
    sizesRange: "P ao XGG (G1/G2 R$ 82,90)",
    skuCount: 49,
  },

  // 4. Moletons & Casacos Prime
  {
    id: "moletom_canguru_prime",
    group: "4. Moletons & Casacos Prime Unissex",
    label: "Moletom Canguru Prime (Capuz e Bolso 310g)",
    style: "Moletom",
    prefix: "MOL-CANG",
    priceSinglePrint: 127.00,
    priceFrontBack: 145.00,
    fabricSpec: "Moletom 2 Cabos (50% Algodão / 50% Poliéster) · 310g · DTF",
    colorsCount: 5,
    sizesRange: "P ao GG",
    skuCount: 20,
  },
  {
    id: "moletom_blusao_prime",
    group: "4. Moletons & Casacos Prime Unissex",
    label: "Moletom Blusão Prime (Gola Careca 310g)",
    style: "Moletom",
    prefix: "MOL-BLUS",
    priceSinglePrint: 97.00,
    priceFrontBack: 115.00,
    fabricSpec: "Moletom 2 Cabos (50% Algodão / 50% Poliéster) · 310g · DTF",
    colorsCount: 5,
    sizesRange: "P ao GG",
    skuCount: 20,
  },
  {
    id: "casaco_moletom_zipper",
    group: "4. Moletons & Casacos Prime Unissex",
    label: "Casaco Moletom Prime (Zíper, Capuz e Bolso 310g)",
    style: "Moletom",
    prefix: "MOL-ZIP",
    priceSinglePrint: 127.00,
    priceFrontBack: 145.00,
    fabricSpec: "Moletom 2 Cabos (50% Algodão / 50% Poliéster) · 310g · DTF",
    colorsCount: 5,
    sizesRange: "P ao GG",
    skuCount: 20,
  },

  // 5. Bonés
  {
    id: "bone_prime_confort_inteiro",
    group: "5. Bonés (Prime & Americano)",
    label: "Boné Prime Comfort Inteiro (Fivela Metal)",
    style: "Boné",
    prefix: "BONE-PRI",
    priceSinglePrint: 72.90,
    priceFrontBack: 72.90,
    fabricSpec: "Sarja 100% Algodão 5 Gomos + Fivela Metal · DTF",
    colorsCount: 6,
    sizesRange: "Tamanho Único",
    skuCount: 6,
  },
  {
    id: "bone_prime_tela",
    group: "5. Bonés (Prime & Americano)",
    label: "Boné Prime com Tela (Trucker Premium)",
    style: "Boné",
    prefix: "BONE-TEL",
    priceSinglePrint: 72.90,
    priceFrontBack: 72.90,
    fabricSpec: "Sarja Algodão Estruturada + Tela Poliéster · DTF",
    colorsCount: 9,
    sizesRange: "Tamanho Único",
    skuCount: 9,
  },
  {
    id: "bone_quality_inteiro",
    group: "5. Bonés (Prime & Americano)",
    label: "Boné Quality Americano Inteiro (Sem Tela)",
    style: "Boné",
    prefix: "BONE-QIN",
    priceSinglePrint: 33.00,
    priceFrontBack: 33.00,
    fabricSpec: "Sarja de Algodão Aba Anatômica · Snapback · DTF",
    colorsCount: 5,
    sizesRange: "Tamanho Único",
    skuCount: 5,
  },
  {
    id: "bone_quality_tela",
    group: "5. Bonés (Prime & Americano)",
    label: "Boné Quality Americano com Tela (Trucker)",
    style: "Boné",
    prefix: "BONE-QTE",
    priceSinglePrint: 33.00,
    priceFrontBack: 33.00,
    fabricSpec: "Sarja de Algodão + Tela Poliéster · Snapback · DTF",
    colorsCount: 5,
    sizesRange: "Tamanho Único",
    skuCount: 5,
  },

  // 6. Infantil, Pet & Acessórios Lifestyle
  {
    id: "quality_infantil",
    group: "6. Infantil, Pet & Acessórios Lifestyle",
    label: "Camiseta Quality 30.1 Infantil",
    style: "T-Shirt",
    prefix: "INF-QUA",
    priceSinglePrint: 36.00,
    priceFrontBack: 54.00,
    fabricSpec: "100% Algodão Fio 30.1 Penteado · 165g · Silk HD",
    colorsCount: 5,
    sizesRange: "2 a 14 anos",
    skuCount: 35,
  },
  {
    id: "classic_infantil",
    group: "6. Infantil, Pet & Acessórios Lifestyle",
    label: "Camiseta Classic 24.1 Infantil",
    style: "T-Shirt",
    prefix: "INF-CLA",
    priceSinglePrint: 32.90,
    priceFrontBack: 50.90,
    fabricSpec: "100% Algodão Fio 24.1 Cardado · 155g · Silk HD",
    colorsCount: 13,
    sizesRange: "2 a 14 anos",
    skuCount: 91,
  },
  {
    id: "body_bebe",
    group: "6. Infantil, Pet & Acessórios Lifestyle",
    label: "Body Bebê 100% Algodão 30.1",
    style: "Body Bebê",
    prefix: "BEBE",
    priceSinglePrint: 37.00,
    priceFrontBack: 55.00,
    fabricSpec: "Malha 100% Algodão Fio 30.1 · DTF",
    colorsCount: 4,
    sizesRange: "P ao GG",
    skuCount: 16,
  },
  {
    id: "pet_tshirt",
    group: "6. Infantil, Pet & Acessórios Lifestyle",
    label: "Camiseta Pet 100% Algodão",
    style: "Pet",
    prefix: "PET",
    priceSinglePrint: 29.50,
    priceFrontBack: 47.50,
    fabricSpec: "100% Algodão Cardado 24.1 · 155g · Silk HD",
    colorsCount: 3,
    sizesRange: "PP ao GG",
    skuCount: 15,
  },
  {
    id: "ecobag",
    group: "6. Infantil, Pet & Acessórios Lifestyle",
    label: "Ecobag 100% Algodão Cru",
    style: "Ecobag",
    prefix: "ECOBAG",
    priceSinglePrint: 19.90,
    priceFrontBack: 37.90,
    fabricSpec: "Lona 100% Algodão Cru · DTF (P R$ 18,90 · M R$ 19,90 · G R$ 20,90)",
    colorsCount: 1,
    sizesRange: "P, M e G",
    skuCount: 3,
  },
  {
    id: "avental_brim",
    group: "6. Infantil, Pet & Acessórios Lifestyle",
    label: "Avental de Brim 100% Algodão",
    style: "Avental",
    prefix: "AVENT",
    priceSinglePrint: 45.00,
    priceFrontBack: 63.00,
    fabricSpec: "Brim Pesado 100% Algodão com Alça Regulável · DTF",
    colorsCount: 4,
    sizesRange: "Único (60×78cm)",
    skuCount: 4,
  },
  {
    id: "copo_termico",
    group: "6. Infantil, Pet & Acessórios Lifestyle",
    label: "Copo Térmico Inox 502ml",
    style: "Copo",
    prefix: "COPO",
    priceSinglePrint: 64.90,
    priceFrontBack: 82.90,
    fabricSpec: "Aço Inox Parede Dupla Térmica · 502ml",
    colorsCount: 5,
    sizesRange: "502ml",
    skuCount: 5,
  },
  {
    id: "caneca_ceramica",
    group: "6. Infantil, Pet & Acessórios Lifestyle",
    label: "Caneca Porcelana Branca / Mágica (325ml)",
    style: "Caneca",
    prefix: "CANECA",
    priceSinglePrint: 29.90,
    priceFrontBack: 39.90,
    fabricSpec: "Porcelana Sublimação 325ml (Branca R$ 29,90 · Mágica Termossensível R$ 39,90)",
    colorsCount: 2,
    sizesRange: "325ml",
    skuCount: 2,
  },
  {
    id: "poster_fineart_canvas",
    group: "6. Infantil, Pet & Acessórios Lifestyle",
    label: "Pôster Fine Art 240g / Canvas 280g (A5 a A0)",
    style: "Poster",
    prefix: "POSTER",
    priceSinglePrint: 25.50,
    priceFrontBack: 31.50,
    fabricSpec: "Papel Fotográfico 240g ou Canvas 280g (A3 R$ 25,50 / Canvas A3 R$ 31,50 · A5 a A0)",
    colorsCount: 1,
    sizesRange: "A5, A4, A3, A2, A1, A0",
    skuCount: 12,
  },
];

export function createZeroDimonaCounts(): Record<string, number> {
  const map: Record<string, number> = {};
  for (const item of DIMONA_CATALOG_ITEMS) {
    map[item.id] = 0;
  }
  return map;
}

export interface CollectionMixPlan {
  dimonaCounts: Record<string, number>;
  totalPieces: number;
}

export const DEFAULT_COLLECTION_MIX_PLAN: CollectionMixPlan = {
  dimonaCounts: createZeroDimonaCounts(),
  totalPieces: 0,
};

export interface CollectionCharter {
  id: string;
  name: string;             // 1. Um Nome
  season: string;           // Estação
  year: number;             // Ano
  themeTrend: string;       // 2. Um Tema - Uma Tendência
  aesthetic: string;        // 3. Uma Estética
  brandMessage: string;     // 4. Uma Mensagem Clara e Bem Definida (Valores A·V·A)
  productMix?: CollectionMixPlan; // 5. Dimensionamento do Mix da Coleção (Catálogo Dimona · Default 0)
  proposedBy: string;       // Tripoint
  status: "RASCUNHO_SALVO" | "EM_VOTACAO_URNA" | "HOMOLOGADA_4_4";
  decisionId?: string;
  collectionDbId?: string;
  createdAt: string;
  approvedAt?: string;
}

export interface PilotArtworkFlow {
  id: string;
  code: string;
  title: string;
  collectionName: string;
  themeTrend: string;
  aesthetic: string;
  brandMessage: string;
  previewImageUrl: string;
  supplier: string;
  garmentModel: string;     // Ex: "T-Shirt Prime 180g (Pele de Pêssego)"
  garmentColor: string;     // Ex: "Preta"
  garmentSize: string;      // Ex: "G"
  baseCost: number;         // Ex: 67.90
  sha256: string;
  mutatedKeysCount: number;
  status:
    | "APPROVED_PENDING_BLOCKCHAIN"
    | "REGISTERED_ON_BLOCKCHAIN"
    | "PRICING_IN_URNA"
    | "PRICE_APPROVED"
    | "PUBLISHED_IN_STOREFRONT";
  otsReceipt?: string;
  blockchainTxId?: string;
  blockchainRegisteredAt?: string;
  proposedMarginPercent?: number;
  approvedSalePrice?: number;
  approvedNetProfit?: number;
  storefrontPublishedAt?: string;
}

export interface LivePipelineOrder {
  id: string;
  orderCode: string;
  category: "CLIENTE" | "AMOSTRA";
  customerName: string;
  customerEmail: string;
  salesChannel: string;
  collectionName: string;
  artworkCode: string;
  productTitle: string;
  garmentModel: string;
  color: string;
  size: string;
  qty: number;
  unitCost: number;
  totalCost: number;
  salePrice: number;
  taxSimples: number;
  gatewayFee: number;
  netProfit: number;
  nfeDocumentName: string | null; // Ex: "Vale_uma_NFe_AVA.pdf"
  nfeDocumentUrl: string | null;  // Ex: "/PDF/Vale_uma_NFe_AVA.pdf"
  nfeNumber: string | null;
  nfeAttachedInBoardroom: boolean;
  productionStep:
    | "1_AGUARDANDO_NFE"
    | "2_SILK_HD_PRODUCAO"
    | "3_CONTROLE_QUALIDADE"
    | "4_PRONTO_NA_DOCA"
    | "5_COLETADO_SAC"
    | "6_ENTREGUE_ARQUIVADO";
  sacTrackingStatus:
    | "AGUARDANDO_COLETA_DOCA"
    | "COLETADO_TRANSPORTADORA"
    | "EM_TRANSITO_FILIAL"
    | "ENTREGUE_AO_CLIENTE";
  carrierName: string;
  trackingCode: string;
  createdAt: string;
  updatedAt: string;
  archivedAt?: string;
}

export interface ArchivedSampleItem {
  item: string;
  qty: number;
  product: string;
  color: string;
  size: string;
  front: string;
  back: string;
  unitCost: number;
  totalCost: number;
}

export interface ArchivedOrderRecord {
  id: string;
  orderCode: string;
  category: "CLIENTE" | "AMOSTRA";
  title: string;
  customerOrTarget: string;
  salesChannel: string;
  supplier: string;
  collectionName: string;
  garmentModel: string;
  color: string;
  size: string;
  qtyTotal: number;
  grossRevenue: number;      // R$ 0 para Amostras, salePrice para Clientes
  productionCost: number;    // R$ 472.80 para Amostras Dimona, unitCost para Clientes
  taxSimples: number;
  gatewayFee: number;
  netResult: number;         // Lucro Líquido (Clientes) ou Investimento P&D (-472.80 Amostras)
  nfeNumber: string;
  nfeDocumentName: string;
  nfeDocumentUrl: string;
  carrierName: string;
  deliveredAt: string;
  archivedAt: string;
  itemsDetail?: ArchivedSampleItem[];
}

export interface WorkflowPersistentState {
  initializedCleanAt: string;
  // Fase 0: Os 4 Pilares da Coleção (Depto 07 -> Urna 4/4)
  activeCharter: CollectionCharter | null;
  // Fila de Decisões / Urna 4/4 (Começa 100% VAZIA: [])
  decisionsQueue: DecisionQueueItem[];
  // Fase 1 e 2: Peça Única transitando do Atelier (08) -> Jurídico Blockchain (01) -> Financeiro (02) -> Vitrine (07)
  pilotPiece: PilotArtworkFlow | null;
  // Fase 3 e 4: Esteira Viva de Pedidos de Clientes (Começa 100% VAZIA: [])
  liveOrders: LivePipelineOrder[];
  // Diretoria Executiva: Arquivo Central de Pedidos (Gaveta 1: Clientes = [] | Gaveta 2: Amostras = [#755-460-927])
  archivedClientOrders: ArchivedOrderRecord[];
  archivedSampleOrders: ArchivedOrderRecord[];
  // Pautas encerradas arquivadas automaticamente ao ultrapassar o limite de 5 concluídas na tela
  archivedPautas?: DecisionQueueItem[];
}

export const SAMPLE_TEST_PAUTAS: DecisionQueueItem[] = [
  {
    id: "pauta-sim-02",
    depto: "Diretoria · Governança",
    tag: "Votação Aberta",
    title: "Vamos trabalhar de modo indexado aos preços da Dimona? Qual critério?",
    description:
      "Pauta de simulação: definir se a precificação da AVA será indexada à tabela oficial da Dimona e qual critério/multiplicador adotar.",
    actionPrimary: "Registrar Decisão",
    timeAgo: "Agora",
    status: "OPEN",
    createdBy: "Armando",
    createdAt: "2026-12-03T16:15:00-03:00",
    votes: { Armando: "PENDING", Flavio: "PENDING", Tripoint: "PENDING", Gustavo: "PENDING" },
    voteTexts: {},
    decisionType: "GENERAL",
  },
  {
    id: "pauta-sim-01",
    depto: "Diretoria · Governança",
    tag: "Votação Aberta",
    title: "Uma Coleção, após a definição, pelo Tripoint, dos seus 4 pilares, deve ser votada?",
    description:
      "Pauta de simulação: alinhar se a Carta Conceitual da Coleção definida no Depto 07 passa por votação formal dos 4 sócios ou segue direto ao Atelier.",
    actionPrimary: "Registrar Decisão",
    timeAgo: "Agora",
    status: "OPEN",
    createdBy: "Armando",
    createdAt: "2026-12-03T16:14:00-03:00",
    votes: { Armando: "PENDING", Flavio: "PENDING", Tripoint: "PENDING", Gustavo: "PENDING" },
    voteTexts: {},
    decisionType: "GENERAL",
  },
];

export const REAL_DIMONA_SAMPLE_ARCHIVE: ArchivedOrderRecord = {
  id: "arch-dimona-755460927",
  orderCode: "#755-460-927",
  category: "AMOSTRA",
  title: "Lote Piloto Oficial de 6 Amostras Físicas Dimona (Silk HD & Bonés)",
  customerOrTarget: "Diretoria AVA Sem Limites (Amostragem & Homologação Fabril)",
  salesChannel: "Encomenda Interna P&D (Dimona Dropsimples)",
  supplier: "Dimona Silk E Malhas Ltda",
  collectionName: "Homologação Têxtil Pré-Operacional",
  garmentModel: "Mix 6 Peças (Oversized 220g, Prime 180g, Estonada, Quality e 2 Bonés)",
  color: "Preto / Branco / Cinza Chumbo / Vinho",
  size: "G / GG / Único",
  qtyTotal: 6,
  grossRevenue: 0,
  productionCost: 472.80,
  taxSimples: 0,
  gatewayFee: 0,
  netResult: -472.80,
  nfeNumber: "114273 (Série 1 — Olist ERP)",
  nfeDocumentName: "DANFE_Olist_NFe_114273_Dimona.pdf",
  nfeDocumentUrl: "https://erp.olist.com/doc.view?id=00058e6fe6e2a08458ab5e155887c864",
  carrierName: "J&T Express (Entregue em Vitória/ES)",
  deliveredAt: "25/11/2026",
  archivedAt: "25/11/2026",
  itemsDetail: [
    {
      item: "01",
      qty: 1,
      product: "Camiseta Dimona Oversized (220g)",
      color: "Preto",
      size: "G",
      front: "Arte Cubista (3435x4680)",
      back: "Selo AVA Branco 16cm (Nuca)",
      unitCost: 116.46,
      totalCost: 116.46,
    },
    {
      item: "02",
      qty: 1,
      product: "T-Shirt Prime 180g (Pele de Pêssego)",
      color: "Branco",
      size: "G",
      front: "Arte Coruja (3435x4680)",
      back: "Selo AVA Preto 16cm (Nuca)",
      unitCost: 90.54,
      totalCost: 90.54,
    },
    {
      item: "03",
      qty: 1,
      product: "Camiseta Estonada Vintage 30.1",
      color: "Cinza Chumbo",
      size: "GG",
      front: "Peito: Siga Fazendo o Bem",
      back: "Pôster: Siga Fazendo o Bem",
      unitCost: 92.46,
      totalCost: 92.46,
    },
    {
      item: "04",
      qty: 1,
      product: "Camiseta Quality 30.1",
      color: "Vinho",
      size: "GG",
      front: "Arte Cubista (3435x4680)",
      back: "Selo AVA Preto 16cm (Nuca)",
      unitCost: 72.46,
      totalCost: 72.46,
    },
    {
      item: "05",
      qty: 1,
      product: "Boné Prime Comfort (Fivela de Metal)",
      color: "Preto",
      size: "Único",
      front: "Selo AVA Branco Circular (1100px)",
      back: "Liso",
      unitCost: 68.14,
      totalCost: 68.14,
    },
    {
      item: "06",
      qty: 1,
      product: "Boné Americano / Trucker (Snapback)",
      color: "Branco",
      size: "Único",
      front: "Sem Limites AVA Preto Orgânico",
      back: "Liso",
      unitCost: 32.14,
      totalCost: 32.14,
    },
  ],
};

export function createCleanInitialWorkflowState(): WorkflowPersistentState {
  return {
    initializedCleanAt: new Date().toISOString(),
    activeCharter: null,
    decisionsQueue: [...SAMPLE_TEST_PAUTAS],
    pilotPiece: null,
    liveOrders: [],
    archivedClientOrders: [],
    archivedSampleOrders: [REAL_DIMONA_SAMPLE_ARCHIVE],
    archivedPautas: [],
  };
}
