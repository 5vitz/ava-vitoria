/**
 * Motor puro de física de tecido, cor e renderização Canvas 2D do AvaMockupStudio.
 * 100% desacoplado do React — reaproveitável em futuras lojas da Holding.
 */

export interface LiveA3PreviewPayload {
  dataUrl: string;
  label: string;
  widthPx: number;
  heightPx: number;
  side: 'front' | 'back';
}


export type LayerColorTint = null | 'WHITE' | 'BLACK' | number;

export interface LogoLayerState {
  src: string;
  xPercent: number;
  yPercent: number;
  scalePercent: number;
  autoContrast: boolean;
  colorTint?: LayerColorTint;
}

export type ActiveStudioLayer = 'art' | 'logo' | 'both';

export interface EdgeFadeConfig {
  /** Largura da moldura de corte nas 4 bordas (0..4 cm na escala A3) */
  frameCm: number;
  /** Intensidade do degradê suave nas 4 direções (0..100%) */
  featherPercent: number;
}

/**
 * Aplica máscara retangular de recorte (frameCm) + degradê suave no canal Alpha nas 4 direções (featherPercent).
 * Usa curva smoothstep multiplicativa (fx * fy) para cantos organicamente arredondados sem costuras.
 * 100% não-destrutivo e transparente (funde com qualquer cor de camiseta).
 */
export function applyEdgeFadeMask(
  source: HTMLCanvasElement | HTMLImageElement,
  cfg?: EdgeFadeConfig | null
): HTMLCanvasElement | HTMLImageElement {
  const frameCm = Math.max(0, Math.min(4, Number(cfg?.frameCm) || 0));
  const featherPercent = Math.max(0, Math.min(100, Number(cfg?.featherPercent) || 0));
  if (frameCm <= 0 && featherPercent <= 0) return source;

  const w = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const h = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  if (w < 8 || h < 8) return source;

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');
  if (!ctx) return source;

  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(source, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  // 4 cm na escala A3 (~22..29 cm de largura útil) equivale a até ~18% de recorte em cada lado
  const insetRatio = Math.min(0.28, (frameCm / 4) * 0.18);
  const insetX = Math.round(w * insetRatio);
  const insetY = Math.round(h * insetRatio);

  const innerW = Math.max(2, w - insetX * 2);
  const innerH = Math.max(2, h - insetY * 2);
  const featherX = Math.max(0, Math.round(innerW * 0.44 * (featherPercent / 100)));
  const featherY = Math.max(0, Math.round(innerH * 0.44 * (featherPercent / 100)));

  // Pré-calcula curvas 1D (O(w + h) em vez de cálculos caros por pixel)
  const factorX = new Float32Array(w);
  for (let x = 0; x < w; x++) {
    if (x < insetX || x >= w - insetX) {
      factorX[x] = 0;
    } else if (featherX > 0) {
      const dist = Math.min(x - insetX, w - 1 - insetX - x);
      if (dist >= featherX) {
        factorX[x] = 1;
      } else {
        const t = dist / featherX;
        factorX[x] = t * t * (3 - 2 * t);
      }
    } else {
      factorX[x] = 1;
    }
  }

  const factorY = new Float32Array(h);
  for (let y = 0; y < h; y++) {
    if (y < insetY || y >= h - insetY) {
      factorY[y] = 0;
    } else if (featherY > 0) {
      const dist = Math.min(y - insetY, h - 1 - insetY - y);
      if (dist >= featherY) {
        factorY[y] = 1;
      } else {
        const t = dist / featherY;
        factorY[y] = t * t * (3 - 2 * t);
      }
    } else {
      factorY[y] = 1;
    }
  }

  for (let y = 0; y < h; y++) {
    const fy = factorY[y];
    const row = y * w;
    if (fy === 0) {
      for (let x = 0; x < w; x++) {
        d[(row + x) * 4 + 3] = 0;
      }
      continue;
    }
    for (let x = 0; x < w; x++) {
      const idx = (row + x) * 4 + 3;
      const a = d[idx];
      if (a === 0) continue;
      const m = factorX[x] * fy;
      if (m < 0.999) {
        d[idx] = Math.round(a * m);
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return out;
}

export function computeUnionRect(
  a: { x: number; y: number; w: number; h: number; cx: number; cy: number },
  b: { x: number; y: number; w: number; h: number; cx: number; cy: number }
) {
  const minX = Math.min(a.x, b.x);
  const minY = Math.min(a.y, b.y);
  const maxX = Math.max(a.x + a.w, b.x + b.w);
  const maxY = Math.max(a.y + a.h, b.y + b.h);
  const w = maxX - minX;
  const h = maxY - minY;
  return { x: minX, y: minY, w, h, cx: minX + w / 2, cy: minY + h / 2 };
}

// Converte HSL (h: 0-360, s: 0-1, l: 0-1) para RGB (0-255) — zero dependências
export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hue = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - c / 2;
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (hue < 60) [r1, g1, b1] = [c, x, 0];
  else if (hue < 120) [r1, g1, b1] = [x, c, 0];
  else if (hue < 180) [r1, g1, b1] = [0, c, x];
  else if (hue < 240) [r1, g1, b1] = [0, x, c];
  else if (hue < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];
  return [
    Math.round((r1 + m) * 255),
    Math.round((g1 + m) * 255),
    Math.round((b1 + m) * 255),
  ];
}

export function getSpectrumBandName(hue: number): string {
  const h = ((hue % 360) + 360) % 360;
  if (h < 18 || h >= 345) return 'Vermelho';
  if (h < 45) return 'Laranja';
  if (h < 72) return 'Amarelo / Ouro';
  if (h < 155) return 'Verde';
  if (h < 198) return 'Ciano / Turquesa';
  if (h < 252) return 'Azul';
  if (h < 292) return 'Índigo / Violeta';
  return 'Magenta / Rosa';
}

export type StudioMode = 'quadro' | 'technical' | 'artistic';
export type BlendModeOption =
  | 'source-over'
  | 'multiply'
  | 'overlay'
  | 'soft-light'
  | 'hard-light'
  | 'screen';
export type ArtisticBgOption = 'offwhite' | 'white' | 'transparent';

export const BLEND_MODE_OPTIONS: Array<{ value: BlendModeOption; label: string; hint: string }> = [
  { value: 'source-over', label: 'Normal', hint: 'Ideal para malhas escuras + Sombra do Tecido' },
  { value: 'multiply', label: 'Multiplicação', hint: 'Rei para malhas claras (branco some)' },
  { value: 'overlay', label: 'Sobreposição', hint: 'Realça contraste e textura das dobras' },
  { value: 'soft-light', label: 'Luz Indireta', hint: 'Integração suave e vintage na fibra' },
  { value: 'hard-light', label: 'Luz Direta', hint: 'Cores vibrantes com relevo pronunciado' },
  { value: 'screen', label: 'Divisão (Screen)', hint: 'Ilumina a estampa sobre malhas escuras' },
];

// Dimensões lógicas do canvas do Studio (proporção 3:4) + DPR 3x (1800×2220) para nitidez até 400%
export const CANVAS_W = 600;
export const CANVAS_H = 740;
export const CANVAS_DPR = 3;
export const ZOOM_STEPS = [1, 1.6, 2.2, 2.8, 3.4, 4] as const;
export const OFFICIAL_AVA_LOGO_URL = '/imagens/LOGO-SEM-LIMITES-PRETO.svg';

export const ARTISTIC_GARMENT_SCALE = 2; // 1200×1480 para máxima nitidez de gola canelada e trama

export interface ArtisticGarmentAsset {
  cutoutCanvas: HTMLCanvasElement; // 1200×1480 (2× Retina)
  displacementMap: Float32Array; // 600×740 normalizado -1..+1 (relevo das dobras)
  shadingCanvas: HTMLCanvasElement; // 1200×1480 mapa de luz/sombra centrado em 128
  isEditorialPhoto?: boolean; // true = foto real de modelo (não tinge e não sobrepõe etiqueta no pescoço)
}

export const EDITORIAL_ESTONADA_MODEL_PHOTOS: Record<string, { front: string; back: string }> = {
  CHM: {
    front: '/imagens/mockups/ava_model_estonada_chumbo_front.jpg',
    back: '/imagens/mockups/ava_model_estonada_chumbo_back.jpg',
  },
  MAR: {
    front: '/imagens/mockups/ava_model_estonada_marinho_front.jpg',
    back: '/imagens/mockups/ava_model_estonada_marinho_back.jpg',
  },
  MUS: {
    front: '/imagens/mockups/ava_model_estonada_verde_musgo_front.jpg',
    back: '/imagens/mockups/ava_model_estonada_verde_musgo_back.jpg',
  },
  MRM: {
    front: '/imagens/mockups/ava_model_estonada_marrom_front.jpg',
    back: '/imagens/mockups/ava_model_estonada_marrom_back.jpg',
  },
  VUV: {
    front: '/imagens/mockups/ava_model_estonada_uva_front.jpg',
    back: '/imagens/mockups/ava_model_estonada_uva_back.jpg',
  },
};

export interface EditorialModelPreset {
  id: string;
  label: string;
  subtitle: string;
  photos: Record<string, { front: string; back: string }>;
}

export const EDITORIAL_MODEL_PRESETS: EditorialModelPreset[] = [
  {
    id: 'surfista',
    label: 'Modelo 1 · Surfista',
    subtitle: 'Dreads · Óculos escuros',
    photos: EDITORIAL_ESTONADA_MODEL_PHOTOS,
  },
  {
    id: 'moco',
    label: 'Modelo 2 · Moço',
    subtitle: 'Dreads curtos · Tatuagens',
    photos: {
      CHM: {
        front: '/imagens/mockups/ava_model_moco_estonada_chumbo_front.jpg',
        back: '/imagens/mockups/ava_model_moco_estonada_chumbo_back.jpg',
      },
      MAR: {
        front: '/imagens/mockups/ava_model_moco_estonada_marinho_front.jpg',
        back: '/imagens/mockups/ava_model_moco_estonada_marinho_back.jpg',
      },
      MUS: {
        front: '/imagens/mockups/ava_model_moco_estonada_verde_musgo_front.jpg',
        back: '/imagens/mockups/ava_model_moco_estonada_verde_musgo_back.jpg',
      },
      MRM: {
        front: '/imagens/mockups/ava_model_moco_estonada_marrom_front.jpg',
        back: '/imagens/mockups/ava_model_moco_estonada_marrom_back.jpg',
      },
      VUV: {
        front: '/imagens/mockups/ava_model_moco_estonada_uva_front.jpg',
        back: '/imagens/mockups/ava_model_moco_estonada_uva_back.jpg',
      },
    },
  },
];

export function getEditorialModelPreset(id?: string): EditorialModelPreset {
  return EDITORIAL_MODEL_PRESETS.find((m) => m.id === id) || EDITORIAL_MODEL_PRESETS[0];
}

// Prepara foto editorial de modelo vestindo a camiseta (sem recorte de fundo, sem tingimento)
// gerando Displacement Map + Shading Canvas calibrados exclusivamente pela luminância do torso da camiseta
export function prepareEditorialPhotoAssets(img: HTMLImageElement): ArtisticGarmentAsset | null {
  const natW = img.naturalWidth || 900;
  const natH = img.naturalHeight || 1200;
  const hiW = CANVAS_W * ARTISTIC_GARMENT_SCALE;
  const hiH = CANVAS_H * ARTISTIC_GARMENT_SCALE;

  const cutoutCanvas = document.createElement('canvas');
  cutoutCanvas.width = hiW;
  cutoutCanvas.height = hiH;
  const cCtx = cutoutCanvas.getContext('2d');
  if (!cCtx) return null;

  cCtx.imageSmoothingEnabled = true;
  cCtx.imageSmoothingQuality = 'high';
  // Amostra a cor exata do fundo da foto (pixel superior esquerdo) para transição 100% invisível nas laterais
  let sampledBg = '#F3F1E8';
  try {
    const sampleC = document.createElement('canvas');
    sampleC.width = 4;
    sampleC.height = 4;
    const sampleCtx = sampleC.getContext('2d');
    if (sampleCtx) {
      sampleCtx.drawImage(img, 0, 0, 4, 4, 0, 0, 4, 4);
      const px = sampleCtx.getImageData(2, 2, 1, 1).data;
      sampledBg = `rgb(${px[0]}, ${px[1]}, ${px[2]})`;
    }
  } catch {
    // fallback #F3F1E8
  }
  cCtx.fillStyle = sampledBg;
  cCtx.fillRect(0, 0, hiW, hiH);

  // Conta geométrica exata para foto 864×1152 (3:4) em palco 600×740 (1:1 = 600×600):
  // Topo dos dreads (6.9%) -> y=13px | Gola (34.7%) -> y=212px | Barra (86.4%) -> y=582px (cabe inteira no 1:1!)
  const targetH = 715 * ARTISTIC_GARMENT_SCALE;
  const scale = targetH / natH;
  const drawW = Math.round(natW * scale);
  const drawH = Math.round(natH * scale);
  const drawX = Math.round((hiW - drawW) / 2);
  const drawY = -Math.round(36 * ARTISTIC_GARMENT_SCALE);
  cCtx.drawImage(img, drawX, drawY, drawW, drawH);

  // Calcula luminância média exclusivamente na área do torso da camiseta (x: 30%..70%, y: 34%..78%)
  const hiData = cCtx.getImageData(0, 0, hiW, hiH).data;
  const x0 = Math.floor(hiW * 0.30);
  const x1 = Math.floor(hiW * 0.70);
  const y0 = Math.floor(hiH * 0.34);
  const y1 = Math.floor(hiH * 0.78);
  let lumSum = 0;
  let lumCount = 0;
  for (let y = y0; y < y1; y += 2) {
    const row = y * hiW;
    for (let x = x0; x < x1; x += 2) {
      const p = (row + x) * 4;
      lumSum += 0.299 * hiData[p] + 0.587 * hiData[p + 1] + 0.114 * hiData[p + 2];
      lumCount++;
    }
  }
  const meanLum = lumCount > 0 ? lumSum / lumCount : 110;

  // Shading Canvas 2× Retina centrado em 128 (hard-light projeta luz e sombra das dobras reais sobre a tinta)
  const shadingCanvas = document.createElement('canvas');
  shadingCanvas.width = hiW;
  shadingCanvas.height = hiH;
  const sCtx = shadingCanvas.getContext('2d');
  if (sCtx) {
    const sImg = sCtx.createImageData(hiW, hiH);
    const sData = sImg.data;
    const hiTotal = hiW * hiH;
    for (let i = 0; i < hiTotal; i++) {
      const p = i * 4;
      const l = 0.299 * hiData[p] + 0.587 * hiData[p + 1] + 0.114 * hiData[p + 2];
      const normVal = Math.max(-1, Math.min(1, (l - meanLum) / 36));
      const v = Math.max(0, Math.min(255, Math.round(128 + normVal * 82)));
      sData[p] = v;
      sData[p + 1] = v;
      sData[p + 2] = v;
      sData[p + 3] = 255;
    }
    sCtx.putImageData(sImg, 0, 0);
  }

  // Displacement Map 600×740 suavizado (2 passadas box-blur 3×3) para dobras fluidas sem ruído
  const mapCanvas = document.createElement('canvas');
  mapCanvas.width = CANVAS_W;
  mapCanvas.height = CANVAS_H;
  const mCtx = mapCanvas.getContext('2d');
  const total = CANVAS_W * CANVAS_H;
  const norm = new Float32Array(total);
  if (mCtx) {
    mCtx.drawImage(cutoutCanvas, 0, 0, CANVAS_W, CANVAS_H);
    const mData = mCtx.getImageData(0, 0, CANVAS_W, CANVAS_H).data;
    for (let i = 0; i < total; i++) {
      const p = i * 4;
      const l = 0.299 * mData[p] + 0.587 * mData[p + 1] + 0.114 * mData[p + 2];
      norm[i] = Math.max(-1, Math.min(1, (l - meanLum) / 36));
    }
  }

  const blurPass = (src: Float32Array): Float32Array => {
    const out = new Float32Array(total);
    for (let y = 1; y < CANVAS_H - 1; y++) {
      const row = y * CANVAS_W;
      for (let x = 1; x < CANVAS_W - 1; x++) {
        const i = row + x;
        out[i] =
          (src[i - CANVAS_W - 1] +
            src[i - CANVAS_W] +
            src[i - CANVAS_W + 1] +
            src[i - 1] +
            src[i] +
            src[i + 1] +
            src[i + CANVAS_W - 1] +
            src[i + CANVAS_W] +
            src[i + CANVAS_W + 1]) /
          9;
      }
    }
    return out;
  };
  const displacementMap = blurPass(blurPass(norm));

  return { cutoutCanvas, displacementMap, shadingCanvas, isEditorialPhoto: true };
}

// Recorta fundo branco puro da foto artística (BFS das bordas), faz auto-trim alinhado ao molde técnico
// e gera cutoutCanvas 2× Retina + Displacement Map + Shading Canvas
export function prepareArtisticGarmentAssets(img: HTMLImageElement): ArtisticGarmentAsset | null {
  const natW = img.naturalWidth || 900;
  const natH = img.naturalHeight || 1200;

  // Passo A: Recorte BFS na resolução nativa (ou limitada a 1600px) para preservar 100% dos pixels originais
  const workScale = Math.min(1, 1600 / Math.max(natW, natH));
  const wW = Math.max(1, Math.round(natW * workScale));
  const wH = Math.max(1, Math.round(natH * workScale));

  const workCanvas = document.createElement('canvas');
  workCanvas.width = wW;
  workCanvas.height = wH;
  const wCtx = workCanvas.getContext('2d');
  if (!wCtx) return null;
  wCtx.drawImage(img, 0, 0, wW, wH);

  const wImgData = wCtx.getImageData(0, 0, wW, wH);
  const wData = wImgData.data;
  const wTotal = wW * wH;

  const visited = new Uint8Array(wTotal);
  const queue = new Int32Array(wTotal);
  let head = 0;
  let tail = 0;

  const isBgPixel = (idx: number) => {
    const p = idx * 4;
    const r = wData[p];
    const g = wData[p + 1];
    const b = wData[p + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    return minC > 240 && maxC - minC < 14;
  };

  for (let x = 0; x < wW; x++) {
    const topIdx = x;
    const botIdx = (wH - 1) * wW + x;
    if (isBgPixel(topIdx)) {
      visited[topIdx] = 1;
      queue[tail++] = topIdx;
    }
    if (isBgPixel(botIdx)) {
      visited[botIdx] = 1;
      queue[tail++] = botIdx;
    }
  }
  for (let y = 1; y < wH - 1; y++) {
    const leftIdx = y * wW;
    const rightIdx = y * wW + (wW - 1);
    if (isBgPixel(leftIdx)) {
      visited[leftIdx] = 1;
      queue[tail++] = leftIdx;
    }
    if (isBgPixel(rightIdx)) {
      visited[rightIdx] = 1;
      queue[tail++] = rightIdx;
    }
  }

  while (head < tail) {
    const curr = queue[head++];
    const cx = curr % wW;
    const cy = (curr - cx) / wW;
    wData[curr * 4 + 3] = 0;

    const neighbors = [
      cx > 0 ? curr - 1 : -1,
      cx < wW - 1 ? curr + 1 : -1,
      cy > 0 ? curr - wW : -1,
      cy < wH - 1 ? curr + wW : -1,
    ];
    for (let k = 0; k < 4; k++) {
      const nb = neighbors[k];
      if (nb >= 0 && !visited[nb] && isBgPixel(nb)) {
        visited[nb] = 1;
        queue[tail++] = nb;
      }
    }
  }

  // Recolhe 1px da borda (elimina artefatos JPEG quase-brancos) + 2 passadas Gaussian Smooth no Alpha
  const alpha0 = new Uint8Array(wTotal);
  for (let i = 0; i < wTotal; i++) alpha0[i] = wData[i * 4 + 3];

  const eroded = new Uint8Array(alpha0);
  for (let y = 1; y < wH - 1; y++) {
    const row = y * wW;
    for (let x = 1; x < wW - 1; x++) {
      const idx = row + x;
      if (alpha0[idx] > 0) {
        if (
          alpha0[idx - 1] === 0 ||
          alpha0[idx + 1] === 0 ||
          alpha0[idx - wW] === 0 ||
          alpha0[idx + wW] === 0
        ) {
          eroded[idx] = 0;
        }
      }
    }
  }

  const smoothAlphaPass = (src: Uint8Array): Uint8Array => {
    const out = new Uint8Array(src);
    for (let y = 1; y < wH - 1; y++) {
      const row = y * wW;
      for (let x = 1; x < wW - 1; x++) {
        const i = row + x;
        const c = src[i];
        // Só suaviza na zona de contorno (vizinhos mistos)
        const n1 = src[i - wW - 1];
        const n2 = src[i - wW];
        const n3 = src[i - wW + 1];
        const n4 = src[i - 1];
        const n6 = src[i + 1];
        const n7 = src[i + wW - 1];
        const n8 = src[i + wW];
        const n9 = src[i + wW + 1];
        if (
          c === n1 &&
          c === n2 &&
          c === n3 &&
          c === n4 &&
          c === n6 &&
          c === n7 &&
          c === n8 &&
          c === n9
        ) {
          continue;
        }
        // Kernel Gaussiano 3×3 (1,2,1 / 2,4,2 / 1,2,1) / 16
        out[i] = Math.round(
          (n1 + 2 * n2 + n3 + 2 * n4 + 4 * c + 2 * n6 + n7 + 2 * n8 + n9) / 16
        );
      }
    }
    return out;
  };

  const finalAlpha = smoothAlphaPass(smoothAlphaPass(eroded));

  let minX = wW;
  let minY = wH;
  let maxX = 0;
  let maxY = 0;
  for (let y = 1; y < wH - 1; y++) {
    const row = y * wW;
    for (let x = 1; x < wW - 1; x++) {
      const idx = row + x;
      const a = finalAlpha[idx];
      wData[idx * 4 + 3] = a;
      if (a > 160) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  wCtx.putImageData(wImgData, 0, 0);

  if (maxX <= minX || maxY <= minY) {
    minX = 0;
    minY = 0;
    maxX = wW - 1;
    maxY = wH - 1;
  }

  // Passo B: Re-enquadra a camiseta recortada em 2× Retina (1200×1480) alinhada à silhueta do molde técnico
  const trimW = maxX - minX + 1;
  const trimH = maxY - minY + 1;
  const hiW = CANVAS_W * ARTISTIC_GARMENT_SCALE;
  const hiH = CANVAS_H * ARTISTIC_GARMENT_SCALE;

  const cutoutCanvas = document.createElement('canvas');
  cutoutCanvas.width = hiW;
  cutoutCanvas.height = hiH;
  const hiCtx = cutoutCanvas.getContext('2d');
  if (!hiCtx) return null;
  hiCtx.imageSmoothingEnabled = true;
  hiCtx.imageSmoothingQuality = 'high';

  // Alinhamento preciso: gola no topo ~y=66, largura máxima ~548 e caimento alongado Estonada G (+8% vertical ≈ +2 dedos)
  const targetMaxW = 548 * ARTISTIC_GARMENT_SCALE;
  const targetMaxH = 610 * ARTISTIC_GARMENT_SCALE;
  const fitScale = Math.min(targetMaxW / trimW, targetMaxH / trimH);
  const dstW = trimW * fitScale;
  const dstH = Math.min(targetMaxH, trimH * fitScale * 1.08);
  const dstX = (hiW - dstW) / 2;
  const dstY = 66 * ARTISTIC_GARMENT_SCALE;
  hiCtx.drawImage(workCanvas, minX, minY, trimW, trimH, dstX, dstY, dstW, dstH);

  // Passo C: Shading Canvas 2× Retina (preserva micro-textura de malha e dobras sobre a tinta)
  const hiData = hiCtx.getImageData(0, 0, hiW, hiH).data;
  const hiTotal = hiW * hiH;
  let lumSum = 0;
  let lumCount = 0;
  for (let i = 0; i < hiTotal; i += 4) {
    const p = i * 4;
    if (hiData[p + 3] > 180) {
      lumSum += 0.299 * hiData[p] + 0.587 * hiData[p + 1] + 0.114 * hiData[p + 2];
      lumCount++;
    }
  }
  const meanLum = lumCount > 0 ? lumSum / lumCount : 225;

  const shadingCanvas = document.createElement('canvas');
  shadingCanvas.width = hiW;
  shadingCanvas.height = hiH;
  const sCtx = shadingCanvas.getContext('2d');
  if (sCtx) {
    const sImg = sCtx.createImageData(hiW, hiH);
    const sData = sImg.data;
    for (let i = 0; i < hiTotal; i++) {
      const p = i * 4;
      const a = hiData[p + 3];
      if (a > 0) {
        const l = 0.299 * hiData[p] + 0.587 * hiData[p + 1] + 0.114 * hiData[p + 2];
        const normVal = Math.max(-1, Math.min(1, (l - meanLum) / 34));
        const v = Math.max(0, Math.min(255, Math.round(128 + normVal * 78)));
        sData[p] = v;
        sData[p + 1] = v;
        sData[p + 2] = v;
        sData[p + 3] = a;
      }
    }
    sCtx.putImageData(sImg, 0, 0);
  }

  // Passo D: Displacement Map em 600×740 suavizado (box-blur 3×3 × 2 passadas) para dobras fluidas sem ruído
  const mapCanvas = document.createElement('canvas');
  mapCanvas.width = CANVAS_W;
  mapCanvas.height = CANVAS_H;
  const mCtx = mapCanvas.getContext('2d');
  const total = CANVAS_W * CANVAS_H;
  const norm = new Float32Array(total);
  if (mCtx) {
    mCtx.drawImage(cutoutCanvas, 0, 0, CANVAS_W, CANVAS_H);
    const mData = mCtx.getImageData(0, 0, CANVAS_W, CANVAS_H).data;
    for (let i = 0; i < total; i++) {
      const p = i * 4;
      if (mData[p + 3] > 180) {
        const l = 0.299 * mData[p] + 0.587 * mData[p + 1] + 0.114 * mData[p + 2];
        norm[i] = Math.max(-1, Math.min(1, (l - meanLum) / 34));
      }
    }
  }

  const blurPass = (src: Float32Array): Float32Array => {
    const out = new Float32Array(total);
    for (let y = 1; y < CANVAS_H - 1; y++) {
      const row = y * CANVAS_W;
      for (let x = 1; x < CANVAS_W - 1; x++) {
        const i = row + x;
        out[i] =
          (src[i - CANVAS_W - 1] +
            src[i - CANVAS_W] +
            src[i - CANVAS_W + 1] +
            src[i - 1] +
            src[i] +
            src[i + 1] +
            src[i + CANVAS_W - 1] +
            src[i + CANVAS_W] +
            src[i + CANVAS_W + 1]) /
          9;
      }
    }
    return out;
  };
  const displacementMap = blurPass(blurPass(norm));

  return { cutoutCanvas, displacementMap, shadingCanvas };
}

// Aplica Displacement Map (filtro Deslocamento estilo Photoshop) em 3× Retina (CANVAS_DPR) para nitidez navalha!
export function buildDisplacedLayerCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  rect: { x: number; y: number; w: number; h: number },
  displacementMap: Float32Array,
  strengthPercent: number
): { canvas: HTMLCanvasElement; drawX: number; drawY: number; drawW: number; drawH: number } {
  const pad = 14;
  const drawX = Math.floor(rect.x) - pad;
  const drawY = Math.floor(rect.y) - pad;
  const drawW = Math.max(4, Math.ceil(rect.w) + pad * 2);
  const drawH = Math.max(4, Math.ceil(rect.h) + pad * 2);

  // Renderiza em 3× Retina (CANVAS_DPR) para manter 100% da nitidez da Arte e da Logo até em zoom 400%
  const dpr = CANVAS_DPR;
  const outW = Math.round(drawW * dpr);
  const outH = Math.round(drawH * dpr);

  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = outW;
  srcCanvas.height = outH;
  const srcCtx = srcCanvas.getContext('2d');
  if (!srcCtx) return { canvas: srcCanvas, drawX, drawY, drawW, drawH };
  srcCtx.imageSmoothingEnabled = true;
  srcCtx.imageSmoothingQuality = 'high';
  srcCtx.drawImage(
    source,
    (rect.x - drawX) * dpr,
    (rect.y - drawY) * dpr,
    rect.w * dpr,
    rect.h * dpr
  );

  if (strengthPercent <= 0) {
    return { canvas: srcCanvas, drawX, drawY, drawW, drawH };
  }

  const srcData = srcCtx.getImageData(0, 0, outW, outH).data;
  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return { canvas: srcCanvas, drawX, drawY, drawW, drawH };

  const outImg = outCtx.createImageData(outW, outH);
  const dst = outImg.data;
  const maxShiftPx = (strengthPercent / 100) * 10 * dpr; // deslocamento proporcional em pixels 3× Retina
  const invDpr = 1 / dpr;

  for (let y = 0; y < outH; y++) {
    const cyF = drawY + y * invDpr;
    const cy = cyF < 0 ? 0 : cyF >= CANVAS_H - 1 ? CANVAS_H - 1 : Math.floor(cyF);
    const mapRow = cy * CANVAS_W;

    for (let x = 0; x < outW; x++) {
      const cxF = drawX + x * invDpr;
      const cx = cxF < 0 ? 0 : cxF >= CANVAS_W - 1 ? CANVAS_W - 1 : Math.floor(cxF);
      const disp = displacementMap[mapRow + cx];

      const sx = x + disp * maxShiftPx;
      const sy = y + disp * maxShiftPx * 0.75;

      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      if (x0 < 0 || y0 < 0 || x0 >= outW - 1 || y0 >= outH - 1) continue;

      const fx = sx - x0;
      const fy = sy - y0;
      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;

      const i00 = (y0 * outW + x0) * 4;
      const i10 = i00 + 4;
      const i01 = i00 + outW * 4;
      const i11 = i01 + 4;

      const a =
        srcData[i00 + 3] * w00 +
        srcData[i10 + 3] * w10 +
        srcData[i01 + 3] * w01 +
        srcData[i11 + 3] * w11;
      if (a < 1) continue;

      const dstIdx = (y * outW + x) * 4;
      dst[dstIdx] = Math.round(
        srcData[i00] * w00 + srcData[i10] * w10 + srcData[i01] * w01 + srcData[i11] * w11
      );
      dst[dstIdx + 1] = Math.round(
        srcData[i00 + 1] * w00 + srcData[i10 + 1] * w10 + srcData[i01 + 1] * w01 + srcData[i11 + 1] * w11
      );
      dst[dstIdx + 2] = Math.round(
        srcData[i00 + 2] * w00 + srcData[i10 + 2] * w10 + srcData[i01 + 2] * w01 + srcData[i11 + 2] * w11
      );
      dst[dstIdx + 3] = Math.round(a);
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  return { canvas: outCanvas, drawX, drawY, drawW, drawH };
}

export function drawGarmentBase(
  ctx: CanvasRenderingContext2D,
  colorHex: string,
  silhouette: 'tshirt' | 'cropped' | 'cap' | 'hoodie',
  side: 'front' | 'back'
) {
  ctx.save();
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

  // Fundo neutro de estúdio
  ctx.fillStyle = '#F7F7FA';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  ctx.beginPath();
  if (silhouette === 'cap') {
    ctx.moveTo(150, 380);
    ctx.quadraticCurveTo(150, 195, 300, 190);
    ctx.quadraticCurveTo(450, 195, 450, 380);
    ctx.quadraticCurveTo(490, 420, 430, 445);
    ctx.quadraticCurveTo(300, 465, 170, 445);
    ctx.quadraticCurveTo(110, 420, 150, 380);
  } else {
    const hemY = silhouette === 'cropped' ? 495 : 675;
    ctx.moveTo(235, 86);
    if (side === 'front') {
      ctx.quadraticCurveTo(300, 138, 365, 86);
    } else {
      ctx.quadraticCurveTo(300, 102, 365, 86);
    }
    ctx.lineTo(445, 112);
    ctx.lineTo(548, 222);
    ctx.lineTo(486, 286);
    ctx.lineTo(445, 245);
    ctx.lineTo(445, hemY);
    ctx.lineTo(155, hemY);
    ctx.lineTo(155, 245);
    ctx.lineTo(114, 286);
    ctx.lineTo(52, 222);
    ctx.lineTo(155, 112);
    ctx.closePath();
  }

  ctx.fillStyle = colorHex;
  ctx.fill();

  ctx.clip();
  const grad = ctx.createLinearGradient(80, 90, 520, 680);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
  grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.00)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  if (silhouette !== 'cap') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(235, 86);
    ctx.quadraticCurveTo(300, side === 'front' ? 142 : 106, 365, 86);
    ctx.stroke();
  }

  ctx.restore();

  ctx.save();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

// Cache único da textura procedural de lavagem estonada (determinística, 0 custo por frame)
let cachedStoneWashTexture: HTMLCanvasElement | null = null;

function getStoneWashTextureCanvas(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (cachedStoneWashTexture) return cachedStoneWashTexture;

  const w = 128;
  const h = 160;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(w, h);
  const d = img.data;

  // Value noise suave determinístico em 3 oitavas para simular nuvens orgânicas de lavagem estonada
  const hash = (ix: number, iy: number, seed: number) => {
    const n = Math.sin(ix * 127.1 + iy * 311.7 + seed * 74.7) * 43758.5453123;
    return n - Math.floor(n);
  };
  const smoothNoise = (x: number, y: number, seed: number) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy, seed);
    const b = hash(ix + 1, iy, seed);
    const c1 = hash(ix, iy + 1, seed);
    const d1 = hash(ix + 1, iy + 1, seed);
    return a + (b - a) * ux + (c1 - a) * uy + (a - b - c1 + d1) * ux * uy;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const n1 = smoothNoise(x / 22, y / 22, 1); // manchas grandes suaves
      const n2 = smoothNoise(x / 10, y / 10, 2); // micro-nuvens de lavagem
      const n3 = smoothNoise(x / 4.5, y / 4.5, 3); // trama/grão sutil de algodão lavado
      const v = n1 * 0.55 + n2 * 0.30 + n3 * 0.15; // 0..1 centrado em ~0.5
      // Centraliza em 128 com contraste controlado para soft-light
      const lum = Math.max(0, Math.min(255, Math.round(128 + (v - 0.5) * 150)));
      const idx = (y * w + x) * 4;
      d[idx] = lum;
      d[idx + 1] = lum;
      d[idx + 2] = lum;
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  cachedStoneWashTexture = c;
  return c;
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return [70, 71, 71];
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [
    Number.isFinite(r) ? r : 70,
    Number.isFinite(g) ? g : 71,
    Number.isFinite(b) ? b : 71,
  ];
}

/**
 * Tinge a camiseta técnica 4K preservando costuras/gola.
 * Para modelos Estonados (isStoneWash = true):
 * 1) Compensa o tom off-white da base 4K para bater 1:1 no hex oficial do Artístico;
 * 2) Aplica luz difusa de estúdio + microvariações sutis de lavagem estonada sem interferir na Arte.
 */
export function renderTintedTechnicalGarment(
  cutoutBase: HTMLCanvasElement,
  colorHex: string,
  options: {
    isStoneWash: boolean;
    isDark: boolean;
    isArtisticFallback?: boolean;
  }
): HTMLCanvasElement | null {
  const off = document.createElement('canvas');
  off.width = cutoutBase.width;
  off.height = cutoutBase.height;
  const offCtx = off.getContext('2d');
  if (!offCtx) return null;

  offCtx.drawImage(cutoutBase, 0, 0);
  offCtx.globalCompositeOperation = 'source-in';

  if (options.isStoneWash) {
    // Base 4K off-white tem média RGB ~[0.899, 0.880, 0.840]; compensamos para o resultado final
    // após multiply + screen(0.06) bater exatamente na cor real das fotos Artísticas da Dimona.
    const [tr, tg, tb] = parseHexRgb(colorHex);
    const baseMean: [number, number, number] = [0.899, 0.88, 0.84];
    const screenAmt = 0.06;
    const calibrate = (ch255: number, b: number) => {
      const t = ch255 / 255;
      const mReq = (t - screenAmt * b) / (1 - screenAmt * b);
      const cIn = Math.max(0, Math.min(1, mReq / b));
      return Math.round(cIn * 255);
    };
    const cr = calibrate(tr, baseMean[0]);
    const cg = calibrate(tg, baseMean[1]);
    const cb = calibrate(tb, baseMean[2]);

    offCtx.fillStyle = `rgb(${cr}, ${cg}, ${cb})`;
    offCtx.fillRect(0, 0, off.width, off.height);

    offCtx.globalCompositeOperation = 'multiply';
    offCtx.drawImage(cutoutBase, 0, 0);

    offCtx.globalCompositeOperation = 'screen';
    offCtx.globalAlpha = screenAmt;
    offCtx.drawImage(cutoutBase, 0, 0);
    offCtx.globalAlpha = 1;

    // Microvariações sutis de lavagem estonada + luz difusa de estúdio
    const washTex = getStoneWashTextureCanvas();
    if (washTex) {
      offCtx.save();
      offCtx.globalCompositeOperation = 'soft-light';
      offCtx.globalAlpha = 0.24;
      offCtx.imageSmoothingEnabled = true;
      offCtx.imageSmoothingQuality = 'high';
      offCtx.drawImage(washTex, 0, 0, off.width, off.height);

      // Luz difusa de estúdio (brilho suave no peito/ombros + queda delicada nas bordas)
      const lightGrad = offCtx.createRadialGradient(
        off.width * 0.5,
        off.height * 0.34,
        off.width * 0.06,
        off.width * 0.5,
        off.height * 0.48,
        off.width * 0.62
      );
      lightGrad.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
      lightGrad.addColorStop(0.55, 'rgba(128, 128, 128, 0.0)');
      lightGrad.addColorStop(1, 'rgba(0, 0, 0, 0.24)');
      offCtx.globalAlpha = 0.55;
      offCtx.fillStyle = lightGrad;
      offCtx.fillRect(0, 0, off.width, off.height);

      // Reaplica máscara alpha exata da camiseta para manter fundo 100% transparente
      offCtx.globalAlpha = 1;
      offCtx.globalCompositeOperation = 'destination-in';
      offCtx.drawImage(cutoutBase, 0, 0);
      offCtx.restore();
    }
  } else {
    offCtx.fillStyle = colorHex;
    offCtx.fillRect(0, 0, off.width, off.height);

    offCtx.globalCompositeOperation = 'multiply';
    offCtx.drawImage(cutoutBase, 0, 0);

    if (options.isDark) {
      offCtx.globalCompositeOperation = 'screen';
      offCtx.globalAlpha = options.isArtisticFallback ? 0.18 : 0.14;
      offCtx.drawImage(cutoutBase, 0, 0);
      offCtx.globalAlpha = 1;
    }
  }

  offCtx.globalCompositeOperation = 'source-over';
  return off;
}
