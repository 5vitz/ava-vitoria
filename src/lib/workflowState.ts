export type VoteState = "APPROVED" | "PENDING" | "REJECTED";

export interface PartnerVotes {
  Armando: VoteState;
  Flavio: VoteState;
  Tripoint: VoteState;
  Gustavo: VoteState;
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
}

// Catálogo Oficial Completo da Dimona (Extraído de Dropsimples _ Catálogo de SKU's .xlsx — 975 SKUs)
export const DIMONA_CATALOG_ITEMS: DimonaCatalogProductType[] = [
  // 1. Camisetas Masculinas / Unissex (T-Shirt & Oversized)
  { id: "dimona_oversized", group: "1. Camisetas & Oversized (Unissex/Masc)", label: "Dimona Oversized (Heavy 220g)", style: "Oversized", prefix: "OVER" },
  { id: "dimona_prime_tshirt", group: "1. Camisetas & Oversized (Unissex/Masc)", label: "Dimona Prime (180g Pele de Pêssego) — T-Shirt", style: "T-Shirt", prefix: "PRIME" },
  { id: "dimona_pima_tshirt", group: "1. Camisetas & Oversized (Unissex/Masc)", label: "Dimona Pima (Algodão Peruano) — T-Shirt", style: "T-Shirt", prefix: "PIMA" },
  { id: "estonada_prime_tshirt", group: "1. Camisetas & Oversized (Unissex/Masc)", label: "Estonada Prime Vintage — T-Shirt", style: "T-Shirt", prefix: "ESTON" },
  { id: "dimona_quality_tshirt", group: "1. Camisetas & Oversized (Unissex/Masc)", label: "Dimona Quality 30.1 — T-Shirt", style: "T-Shirt", prefix: "QUAL" },
  { id: "dimona_classic_tshirt", group: "1. Camisetas & Oversized (Unissex/Masc)", label: "Dimona Classic 30.1 — T-Shirt", style: "T-Shirt", prefix: "CLAS" },
  { id: "quality_manga_longa", group: "1. Camisetas & Oversized (Unissex/Masc)", label: "Quality Manga Longa", style: "Manga Longa", prefix: "MLONGA" },

  // 2. Feminino (Baby Long & Cropped)
  { id: "dimona_prime_babylong", group: "2. Linha Feminina (Baby Long & Cropped)", label: "Dimona Prime — Baby Long Feminina", style: "Baby Long", prefix: "FEM-PRI" },
  { id: "dimona_pima_babylong", group: "2. Linha Feminina (Baby Long & Cropped)", label: "Dimona Pima — Baby Long Feminina", style: "Baby Long", prefix: "FEM-PIM" },
  { id: "estonada_prime_babylong", group: "2. Linha Feminina (Baby Long & Cropped)", label: "Estonada Prime — Baby Long Feminina", style: "Baby Long", prefix: "FEM-EST" },
  { id: "dimona_quality_babylong", group: "2. Linha Feminina (Baby Long & Cropped)", label: "Dimona Quality — Baby Long Feminina", style: "Baby Long", prefix: "FEM-QUA" },
  { id: "dimona_classic_babylong", group: "2. Linha Feminina (Baby Long & Cropped)", label: "Dimona Classic — Baby Long Feminina", style: "Baby Long", prefix: "FEM-CLA" },
  { id: "cropped_quality", group: "2. Linha Feminina (Baby Long & Cropped)", label: "Cropped Quality Feminino", style: "Cropped", prefix: "CROP" },

  // 3. Regatas & Linha Sport UV
  { id: "dimona_quality_regata", group: "3. Regatas & Linha Sport UV", label: "Dimona Quality — Regata Algodão", style: "Regata", prefix: "REG-ALG" },
  { id: "sport_uv_tshirt", group: "3. Regatas & Linha Sport UV", label: "Dimona Sport UV — T-Shirt Dry", style: "T-Shirt", prefix: "UV-TSH" },
  { id: "sport_uv_regata_masc", group: "3. Regatas & Linha Sport UV", label: "Dimona Sport UV — Regata Masculina", style: "Regata Masc", prefix: "UV-REGM" },
  { id: "sport_uv_regata_fem", group: "3. Regatas & Linha Sport UV", label: "Dimona Sport UV — Regata Feminina", style: "Reg Fem", prefix: "UV-REGF" },
  { id: "sport_uv_babylong", group: "3. Regatas & Linha Sport UV", label: "Dimona Sport UV — Baby Look Long Leg", style: "Baby Lk", prefix: "UV-FEM" },
  { id: "sport_uv_manga_longa", group: "3. Regatas & Linha Sport UV", label: "Dimona Sport UV — Manga Longa", style: "Manga Longa", prefix: "UV-ML" },

  // 4. Moletons & Casacos Prime
  { id: "moletom_canguru_prime", group: "4. Moletons & Casacos Prime Unissex", label: "Moletom Canguru Prime (Capuz e Bolso)", style: "Moletom", prefix: "MOL-CANG" },
  { id: "moletom_blusao_prime", group: "4. Moletons & Casacos Prime Unissex", label: "Moletom Blusão Prime (Gola Careca)", style: "Moletom", prefix: "MOL-BLUS" },
  { id: "casaco_moletom_zipper", group: "4. Moletons & Casacos Prime Unissex", label: "Casaco Moletom Prime (Zíper, Capuz e Bolso)", style: "Moletom", prefix: "MOL-ZIP" },

  // 5. Bonés
  { id: "bone_prime_confort_inteiro", group: "5. Bonés (Prime & Americano)", label: "Boné Prime Comfort Inteiro (Fivela Metal)", style: "Boné", prefix: "BONE-PRI" },
  { id: "bone_prime_tela", group: "5. Bonés (Prime & Americano)", label: "Boné Prime com Tela (Trucker)", style: "Boné", prefix: "BONE-TEL" },
  { id: "bone_quality_inteiro", group: "5. Bonés (Prime & Americano)", label: "Boné Quality Americano Inteiro", style: "Boné", prefix: "BONE-QIN" },
  { id: "bone_quality_tela", group: "5. Bonés (Prime & Americano)", label: "Boné Quality Americano Tela", style: "Boné", prefix: "BONE-QTE" },

  // 6. Infantil, Pet & Acessórios Lifestyle
  { id: "quality_infantil", group: "6. Infantil, Pet & Acessórios Lifestyle", label: "Camiseta Quality Infantil", style: "T-Shirt", prefix: "INF-QUA" },
  { id: "classic_infantil", group: "6. Infantil, Pet & Acessórios Lifestyle", label: "Camiseta Classic Infantil", style: "T-Shirt", prefix: "INF-CLA" },
  { id: "body_bebe", group: "6. Infantil, Pet & Acessórios Lifestyle", label: "Body Bebê", style: "Body Bebê", prefix: "BEBE" },
  { id: "pet_tshirt", group: "6. Infantil, Pet & Acessórios Lifestyle", label: "Camiseta Pet", style: "Pet", prefix: "PET" },
  { id: "ecobag", group: "6. Infantil, Pet & Acessórios Lifestyle", label: "Ecobag Algodão", style: "Ecobag", prefix: "ECOBAG" },
  { id: "avental_brim", group: "6. Infantil, Pet & Acessórios Lifestyle", label: "Avental de Brim", style: "Avental", prefix: "AVENT" },
  { id: "copo_termico", group: "6. Infantil, Pet & Acessórios Lifestyle", label: "Copo Térmico Inox", style: "Copo", prefix: "COPO" },
  { id: "caneca_ceramica", group: "6. Infantil, Pet & Acessórios Lifestyle", label: "Caneca Branca / Mágica", style: "Caneca", prefix: "CANECA" },
  { id: "poster_fineart_canvas", group: "6. Infantil, Pet & Acessórios Lifestyle", label: "Pôster Fine Art / Canvas (A5 a A0)", style: "Poster", prefix: "POSTER" },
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
}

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
    decisionsQueue: [],
    pilotPiece: null,
    liveOrders: [],
    archivedClientOrders: [],
    archivedSampleOrders: [REAL_DIMONA_SAMPLE_ARCHIVE],
  };
}
