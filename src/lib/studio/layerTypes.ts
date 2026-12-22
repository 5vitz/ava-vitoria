// Contrato puro e desacoplado do Motor Multicamadas do Studio AVA (Holding Multi-Lojas)

export type StudioSide = 'front' | 'back';

export type StudioColorTint = null | 'WHITE' | 'BLACK' | number;

export type StudioBlendMode =
  | 'source-over'
  | 'multiply'
  | 'overlay'
  | 'soft-light'
  | 'hard-light'
  | 'screen';

export interface StudioLayerBase {
  id: string;
  name: string;
  xPercent: number;
  yPercent: number;
  scalePercent: number;
  visible: boolean;
  locked: boolean;
  opacity: number; // 0..100
  blendMode: StudioBlendMode;
  colorTint: StudioColorTint;
}

export interface StudioImageLayer extends StudioLayerBase {
  kind: 'image';
  src: string;
  autoContrast: boolean;
  edgeFrameCm?: number; // 0..4 cm (moldura de recorte nas 4 bordas)
  edgeFeather?: number; // 0..100% (degradê suave nas 4 direções)
}

export interface StudioTextLayer extends StudioLayerBase {
  kind: 'text';
  text: string;
  fontFamily: string;
  fontWeight: 400 | 700 | 800 | 900;
  uppercase: boolean;
  letterSpacing: number; // px relativo ao fontSize base (0..40)
  arcCurvature: number; // -100..100 (0 = reto, >0 = arco para cima, <0 = arco para baixo)
  textColor: string; // hex padrão (ex.: '#111111' ou '#F2EFE6')
  autoContrast: boolean;
}

export type StudioLayer = StudioImageLayer | StudioTextLayer;

export type StudioLayersBySide = Record<StudioSide, StudioLayer[]>;

export interface StudioBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface StudioRect extends StudioBox {
  cx: number;
  cy: number;
}

export function createEmptyLayersBySide(): StudioLayersBySide {
  return { front: [], back: [] };
}

export function generateStudioLayerId(prefix: 'img' | 'txt' = 'img'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createImageLayer(params: {
  src: string;
  name?: string;
  xPercent?: number;
  yPercent?: number;
  scalePercent?: number;
  autoContrast?: boolean;
  colorTint?: StudioColorTint;
  blendMode?: StudioBlendMode;
}): StudioImageLayer {
  return {
    id: generateStudioLayerId('img'),
    kind: 'image',
    name: params.name?.trim() || 'Imagem',
    src: params.src,
    xPercent: params.xPercent ?? 50,
    yPercent: params.yPercent ?? 42,
    scalePercent: params.scalePercent ?? 44,
    visible: true,
    locked: false,
    opacity: 100,
    blendMode: params.blendMode ?? 'source-over',
    colorTint: params.colorTint ?? null,
    autoContrast: params.autoContrast ?? false,
  };
}

export function createTextLayer(params?: {
  text?: string;
  name?: string;
  fontFamily?: string;
  fontWeight?: 400 | 700 | 800 | 900;
  uppercase?: boolean;
  letterSpacing?: number;
  arcCurvature?: number;
  textColor?: string;
  autoContrast?: boolean;
  xPercent?: number;
  yPercent?: number;
  scalePercent?: number;
}): StudioTextLayer {
  const text = params?.text ?? 'VIX CITY';
  return {
    id: generateStudioLayerId('txt'),
    kind: 'text',
    name: params?.name?.trim() || text.slice(0, 24) || 'Texto',
    text,
    fontFamily: params?.fontFamily ?? 'Roboto Slab',
    fontWeight: params?.fontWeight ?? 900,
    uppercase: params?.uppercase ?? true,
    letterSpacing: params?.letterSpacing ?? 8,
    arcCurvature: params?.arcCurvature ?? 0,
    textColor: params?.textColor ?? '#111111',
    autoContrast: params?.autoContrast ?? true,
    xPercent: params?.xPercent ?? 50,
    yPercent: params?.yPercent ?? 32,
    scalePercent: params?.scalePercent ?? 62,
    visible: true,
    locked: false,
    opacity: 100,
    blendMode: 'source-over',
    colorTint: null,
  };
}

export function duplicateStudioLayer(layer: StudioLayer): StudioLayer {
  const offsetX = Math.min(90, Number((layer.xPercent + 4).toFixed(1)));
  const offsetY = Math.min(90, Number((layer.yPercent + 4).toFixed(1)));
  return {
    ...layer,
    id: generateStudioLayerId(layer.kind === 'text' ? 'txt' : 'img'),
    name: `${layer.name} (cópia)`,
    xPercent: offsetX,
    yPercent: offsetY,
    locked: false,
  };
}
