/**
 * Estrutura persistente da Grade de Produtos da Coleção (Depto 07 -> Depto 01 -> Depto 04)
 * e montador oficial do payload JSON da API v2 da Dimona (POST /api/v2/order).
 */

export type PrimaryArtType =
  | 'GEOMETRIC'
  | 'ABSTRACT'
  | 'HUMAN'
  | 'ORGANIC'
  | 'NATURE'
  | 'TYPOGRAPHY';

export const PRIMARY_ART_TYPES: Array<{ id: PrimaryArtType; label: string }> = [
  { id: 'GEOMETRIC', label: 'Geométrica' },
  { id: 'ABSTRACT', label: 'Abstrata' },
  { id: 'HUMAN', label: 'Figura Humana' },
  { id: 'ORGANIC', label: 'Ser Vivo' },
  { id: 'NATURE', label: 'Orgânica' },
  { id: 'TYPOGRAPHY', label: 'Tipográfica' },
];

export interface StudioPlacementSide {
  xPercent: number;      // Posição horizontal (0 a 100 dentro do retângulo vermelho A3)
  yPercent: number;      // Posição vertical (0 a 100 dentro do retângulo vermelho A3)
  scalePercent: number;  // Escala da arte em % da largura do retângulo vermelho (10 a 100)
  enabled: boolean;
}

export interface StudioPlacementConfig {
  front: StudioPlacementSide;
  back: StudioPlacementSide;
}

export interface ProductGridItem {
  id: string;
  collectionName: string;
  artworkId: string;
  artworkCode: string;
  artworkTitle: string;
  artType: PrimaryArtType;
  productModelId: string;
  productName: string;
  productPrefix: string;
  colorCode: string;
  colorName: string;
  colorHex: string;
  size: string;
  dimonaSkuId: string;        // SKU oficial Dimona (dimona_sku_id)
  avaCode: string;            // Cód. AVA interno (sku)
  designFrontUrl: string;     // URL pública HTTPS da arte 300 DPI Frente (designs[0])
  designBackUrl?: string;     // URL pública HTTPS da arte 300 DPI Costas (designs[1])
  mockupFrontUrl: string;     // URL pública HTTPS do mockup Técnico Frente 9:16 (Atelier / Instagram + Fábrica mocks[0])
  mockupBackUrl?: string;     // URL pública HTTPS do mockup Técnico Costas 9:16 (Atelier / Instagram + Fábrica mocks[1])
  mockupFront3x4Url?: string; // Mockup Técnico Frente 3:4 (Biblioteca / Card Vitrine)
  mockupBack3x4Url?: string;  // Mockup Técnico Costas 3:4 (Biblioteca / Card Vitrine)
  mockupFront1x1Url?: string; // Mockup Técnico Frente 1:1 (Tela de Compra)
  mockupBack1x1Url?: string;  // Mockup Técnico Costas 1:1 (Tela de Compra)
  artisticFront9x16Url?: string; // Mockup Artístico Frente 9:16 (Atelier / Stories & Reels Instagram)
  artisticFront3x4Url?: string;  // Mockup Artístico Frente 3:4 (Biblioteca / Card Vitrine & Feed)
  artisticFront1x1Url?: string;  // Mockup Artístico Frente 1:1 (Tela de Compra)
  artisticBack9x16Url?: string;  // Mockup Artístico Costas 9:16 (Atelier / Stories & Reels Instagram)
  artisticBack3x4Url?: string;   // Mockup Artístico Costas 3:4 (Biblioteca / Card Vitrine & Feed)
  artisticBack1x1Url?: string;   // Mockup Artístico Costas 1:1 (Tela de Compra)
  quadro1x1Url?: string;         // Visão Quadro A3 em destaque 1:1 (Tela de Compra)
  vitrineMockupUrl?: string;  // URL pública HTTPS do Mockup Editorial (Modelo vestindo — Vitrine / Instagram)
  lookbookUrl?: string;       // URL pública HTTPS do Lookbook 9:16 (Modelo em cena — Vitrine)
  lookbook1x1Url?: string;    // URL pública HTTPS do Lookbook 1:1 (Modelo em cena — Tela de Compra)
  artVariantProfile?: 'LIGHT_BG' | 'DARK_BG' | 'SPECIAL'; // Perfil adaptativo da arte (Claro / Escuro / Especial)
  publishedInStorefront?: boolean; // Publicado na Vitrine Oficial (/) pelo Depto 08
  storefrontCoverMode?: 'vitrine' | 'lookbook' | 'mockup'; // Imagem escolhida como capa na Vitrine (/)
  sha256Hash: string;         // Hash SHA-256 imutável da arte
  juridicoStatus: 'PENDING' | 'SENT' | 'REGISTERED_OTS';
  placement: StudioPlacementConfig;
  unitCostBrl: number;
  suggestedPriceBrl?: number; // Preço automático da Vitrine (Custo × 2,5 arredondado para múltiplo de R$ 10,00)
  createdAt: string;
  updatedAt: string;
}

export const DEFAULT_PRICE_MARKUP_MULTIPLIER = 2.5;

/**
 * Calcula o Preço de Venda automático da Vitrine indexado ao Custo Dimona:
 *   raw = unitCostBrl * multiplier (padrão 2.5)
 *   arredondamento limpo para múltiplo de R$ 10,00 (sem finais x,99):
 *   70,00..74,99 -> 70,00 | 75,00..79,99 -> 80,00
 *   Ex.: R$ 55,00 -> R$ 137,50 -> R$ 140,00 | R$ 73,00 -> R$ 182,50 -> R$ 180,00
 */
export function calculateAutoRetailPriceBrl(
  unitCostBrl: number,
  multiplier: number = DEFAULT_PRICE_MARKUP_MULTIPLIER
): number {
  const cost = Math.max(0, Number(unitCostBrl) || 0);
  if (cost <= 0) return 0;
  return Math.round((cost * multiplier) / 10) * 10;
}

export interface CollectionMediaFolderEntry {
  id: string;
  collectionName: string;
  artworkCode: string;
  artworkTitle: string;
  folderName: string; // Ex: "A002 · Amigos... para sempre!"
  updatedAt: string;
  subfolders: {
    producao: {
      label: string;
      assets: Array<{ label: string; url: string; colorName: string; side?: 'front' | 'back' }>;
      skus: Array<{ avaCode: string; dimonaSkuId: string; colorName: string; size: string; unitCostBrl: number }>;
    };
    vitrine: {
      label: string;
      cardData: {
        name: string;
        artworkCode: string;
        unitCostBrl: number;
        suggestedPriceBrl: number;
        markupMultiplier: number;
        colors: Array<{ code: string; name: string; hex: string }>;
        sizes: string[];
        dimonaSkus: Array<{ colorName: string; size: string; dimonaSkuId: string; avaCode: string }>;
      };
      assets: Array<{ label: string; url: string; colorName: string; format: '3:4' | '9:16' | '1:1' }>;
    };
    atelier: {
      label: string;
      assets: Array<{ label: string; url: string; colorName: string; side?: 'front' | 'back' }>;
    };
  };
}

export interface DimonaOrderCustomerAddress {
  name: string;
  street: string;
  number: string;
  complement?: string;
  city: string;
  state: string;
  zipcode: string;
  neighborhood: string;
  phone: string;
  country?: string;
}

export interface DimonaApiV2OrderPayload {
  shipping_speed: 'pac' | 'sedex' | string;
  delivery_method_id: string;
  order_id: string;
  customer_name: string;
  customer_document: string;
  customer_email: string;
  webhook_url: string;
  items: Array<{
    name: string;
    sku: string;
    qty: number;
    dimona_sku_id: string;
    designs: string[];
    mocks: string[];
  }>;
  address: DimonaOrderCustomerAddress;
}

/**
 * Converte uma venda/pedido + itens da Grade salvos no PostgreSQL
 * no payload JSON oficial da API v2 da Dimona (POST /api/v2/order).
 */
export function buildDimonaOrderPayload(params: {
  orderId: string;
  customerName: string;
  customerDocument: string;
  customerEmail: string;
  address: DimonaOrderCustomerAddress;
  items: Array<{ gridItem: ProductGridItem; qty: number }>;
  shippingSpeed?: 'pac' | 'sedex';
  deliveryMethodId?: string;
  publicBaseUrl?: string;
}): DimonaApiV2OrderPayload {
  const baseUrl = (params.publicBaseUrl || 'https://avasemlimites.com.br').replace(/\/+$/, '');

  const toAbsoluteUrl = (url?: string): string | null => {
    if (!url || !url.trim()) return null;
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    if (url.startsWith('/')) return `${baseUrl}${url}`;
    return `${baseUrl}/${url}`;
  };

  return {
    shipping_speed: params.shippingSpeed || 'pac',
    delivery_method_id: params.deliveryMethodId || '177',
    order_id: params.orderId,
    customer_name: params.customerName,
    customer_document: params.customerDocument,
    customer_email: params.customerEmail,
    webhook_url: `${baseUrl}/api/webhooks/dimona`,
    items: params.items.map(({ gridItem, qty }) => {
      const designs = [
        toAbsoluteUrl(gridItem.designFrontUrl),
        toAbsoluteUrl(gridItem.designBackUrl),
      ].filter((u): u is string => Boolean(u));

      const mocks = [
        toAbsoluteUrl(gridItem.mockupFrontUrl),
        toAbsoluteUrl(gridItem.mockupBackUrl),
      ].filter((u): u is string => Boolean(u));

      return {
        name: `${gridItem.productName} ${gridItem.colorName} ${gridItem.size} — ${gridItem.artworkTitle}`,
        sku: gridItem.avaCode,
        qty: Math.max(1, qty),
        dimona_sku_id: gridItem.dimonaSkuId,
        designs,
        mocks,
      };
    }),
    address: {
      ...params.address,
      country: params.address.country || 'BR',
    },
  };
}
