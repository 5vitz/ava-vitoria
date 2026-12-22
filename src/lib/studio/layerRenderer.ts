// Motor puro de rasterização e cache offscreen para camadas de Imagem e Texto (reto ou arqueado)
// 100% client-side HTML5 Canvas 2D — zero dependência externa pesada

import type { StudioColorTint, StudioImageLayer, StudioTextLayer } from './layerTypes';
import { applyEdgeFadeMask } from './studioCanvasPhysics';

const loadedGoogleFonts = new Set<string>();
const readyGoogleFonts = new Set<string>();
const pendingGoogleFontCallbacks = new Map<string, Set<() => void>>();

export function ensureStudioGoogleFont(fontFamily: string, onLoaded?: () => void): void {
  if (typeof document === 'undefined' || !fontFamily || fontFamily === 'Exotc350') return;
  const cleanName = fontFamily.trim();
  if (!cleanName) return;

  // Se a fonte já foi carregada e validada anteriormente, não dispara novo ciclo de re-render (evita loop infinito no Canvas)
  if (readyGoogleFonts.has(cleanName)) return;

  if (!loadedGoogleFonts.has(cleanName)) {
    loadedGoogleFonts.add(cleanName);
    const id = `ava-studio-gfont-${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    if (!document.getElementById(id)) {
      const link = document.createElement('link');
      link.id = id;
      link.rel = 'stylesheet';
      const encoded = encodeURIComponent(cleanName).replace(/%20/g, '+');
      link.href = `https://fonts.googleapis.com/css2?family=${encoded}:wght@400;700;800;900&display=swap`;
      document.head.appendChild(link);
    }
  }

  if (!('fonts' in document)) {
    readyGoogleFonts.add(cleanName);
    return;
  }

  let listeners = pendingGoogleFontCallbacks.get(cleanName);
  const alreadyLoading = Boolean(listeners);
  if (!listeners) {
    listeners = new Set();
    pendingGoogleFontCallbacks.set(cleanName, listeners);
  }
  if (onLoaded) {
    listeners.add(onLoaded);
  }
  if (alreadyLoading) return;

  const finalize = () => {
    readyGoogleFonts.add(cleanName);
    const cbs = pendingGoogleFontCallbacks.get(cleanName);
    pendingGoogleFontCallbacks.delete(cleanName);
    if (cbs) {
      cbs.forEach((cb) => {
        try {
          cb();
        } catch {
          // silencioso
        }
      });
    }
  };

  Promise.all([
    document.fonts.load(`700 48px "${cleanName}"`),
    document.fonts.load(`900 48px "${cleanName}"`),
  ])
    .then(finalize)
    .catch(() => {
      document.fonts
        .load(`400 48px "${cleanName}"`)
        .then(finalize)
        .catch(finalize);
    });
}

function hslToHex(h: number, s: number, l: number): string {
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
  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r1)}${toHex(g1)}${toHex(b1)}`;
}

export function resolveTintColor(
  colorTint: StudioColorTint,
  fallbackColor: string,
  autoContrast: boolean,
  isGarmentDark: boolean
): string | null {
  if (colorTint === 'WHITE') return '#F5F4EE';
  if (colorTint === 'BLACK') return '#111111';
  if (typeof colorTint === 'number') return hslToHex(colorTint, 0.88, 0.52);
  if (autoContrast) return isGarmentDark ? '#F5F4EE' : '#111111';
  return fallbackColor || null;
}

function trimCanvasAlpha(source: HTMLCanvasElement, pad = 10): HTMLCanvasElement {
  const w = source.width;
  const h = source.height;
  const ctx = source.getContext('2d');
  if (!ctx) return source;
  const data = ctx.getImageData(0, 0, w, h).data;

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      if (data[(row + x) * 4 + 3] > 6) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return source;

  const cropX = Math.max(0, minX - pad);
  const cropY = Math.max(0, minY - pad);
  const cropW = Math.min(w - cropX, maxX - minX + 1 + pad * 2);
  const cropH = Math.min(h - cropY, maxY - minY + 1 + pad * 2);

  const out = document.createElement('canvas');
  out.width = Math.max(1, cropW);
  out.height = Math.max(1, cropH);
  const outCtx = out.getContext('2d');
  if (outCtx) {
    outCtx.drawImage(source, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
  }
  return out;
}

// Rasteriza uma camada de Texto Editável em alta resolução (pronta para 300 DPI Dimona)
export function rasterizeTextLayer(
  layer: StudioTextLayer,
  isGarmentDark: boolean
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const raw = (layer.text || '').trim();
  if (!raw) return null;

  const displayText = layer.uppercase ? raw.toUpperCase() : raw;
  const fontSize = 200;
  const fontSpec = `${layer.fontWeight} ${fontSize}px "${layer.fontFamily}", serif, sans-serif`;
  const trackingPx = (layer.letterSpacing || 0) * 1.4;
  const fillColor =
    resolveTintColor(layer.colorTint, layer.textColor || '#111111', layer.autoContrast, isGarmentDark) ||
    '#111111';

  // Medição precisa caractere a caractere
  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  if (!mCtx) return null;
  mCtx.font = fontSpec;

  const chars = Array.from(displayText);
  const charWidths = chars.map((ch) => Math.max(8, mCtx.measureText(ch).width));
  const totalWidth =
    charWidths.reduce((acc, w) => acc + w, 0) + Math.max(0, chars.length - 1) * trackingPx;

  const curvature = Math.max(-100, Math.min(100, layer.arcCurvature || 0));

  if (Math.abs(curvature) < 2) {
    // Texto reto
    const padX = 80;
    const padY = 90;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(64, Math.ceil(totalWidth + padX * 2));
    canvas.height = Math.ceil(fontSize * 1.6 + padY * 2);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.font = fontSpec;
    ctx.fillStyle = fillColor;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    let cursorX = padX;
    const midY = canvas.height / 2;
    for (let i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], cursorX, midY);
      cursorX += charWidths[i] + trackingPx;
    }

    return trimCanvasAlpha(canvas, 12);
  }

  // Texto arqueado (curvatura positiva = arco para cima estilo Collegiate, negativa = arco para baixo)
  const dir = curvature > 0 ? 1 : -1;
  const strength = Math.abs(curvature) / 100; // 0.02..1.0
  // Raio inversamente proporcional à curvatura (mínimo confortável para não embolar letras)
  const minRadius = Math.max(totalWidth * 0.42, fontSize * 1.6);
  const maxRadius = Math.max(totalWidth * 3.8, fontSize * 14);
  const radius = maxRadius - (maxRadius - minRadius) * Math.pow(strength, 0.7);

  const totalAngle = totalWidth / radius;
  const halfAngle = totalAngle / 2;
  const chordSpan = 2 * (radius + fontSize) * Math.sin(Math.min(Math.PI / 2, halfAngle)) + fontSize * 2.2;
  const sagitta = (radius + fontSize) * (1 - Math.cos(Math.min(Math.PI / 2, halfAngle)));
  const canvasW = Math.max(256, Math.ceil(Math.min(4200, chordSpan + 160)));
  const canvasH = Math.max(256, Math.ceil(Math.min(2800, sagitta + fontSize * 2.6 + 160)));

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.font = fontSpec;
  ctx.fillStyle = fillColor;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  const cx = canvasW / 2;
  const cy = dir > 0 ? fontSize * 1.2 + 80 + radius : canvasH - (fontSize * 1.2 + 80) - radius;

  let arcPos = -totalWidth / 2;
  for (let i = 0; i < chars.length; i++) {
    const cw = charWidths[i];
    const charCenterPos = arcPos + cw / 2;
    const angle = (charCenterPos / radius) * dir;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    if (dir > 0) {
      ctx.translate(0, -radius);
    } else {
      ctx.translate(0, radius);
    }
    ctx.fillText(chars[i], 0, 0);
    ctx.restore();

    arcPos += cw + trackingPx;
  }

  return trimCanvasAlpha(canvas, 12);
}

// Rasteriza uma camada de Imagem com suporte a colorTint, autoContrast e Moldura/Degradê preservando Alpha 100%
export function rasterizeImageLayer(
  img: HTMLImageElement,
  layer: StudioImageLayer,
  isGarmentDark: boolean
): HTMLCanvasElement | HTMLImageElement {
  const natW = img.naturalWidth || 1;
  const natH = img.naturalHeight || 1;
  const tint = resolveTintColor(layer.colorTint, '', layer.autoContrast, isGarmentDark);
  const edgeCfg =
    (layer.edgeFrameCm || 0) > 0 || (layer.edgeFeather || 0) > 0
      ? { frameCm: layer.edgeFrameCm || 0, featherPercent: layer.edgeFeather || 0 }
      : null;

  if (!tint) {
    return edgeCfg ? applyEdgeFadeMask(img, edgeCfg) : img;
  }

  const off = document.createElement('canvas');
  off.width = natW;
  off.height = natH;
  const ctx = off.getContext('2d');
  if (!ctx) return edgeCfg ? applyEdgeFadeMask(img, edgeCfg) : img;

  ctx.drawImage(img, 0, 0, natW, natH);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, natW, natH);
  ctx.globalCompositeOperation = 'source-over';
  return edgeCfg ? applyEdgeFadeMask(off, edgeCfg) : off;
}
