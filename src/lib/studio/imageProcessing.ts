/**
 * Motor puro de tratamento de imagem local (Canvas 2D · R$ 0 · Client-side):
 * - Upscale 300 DPI (padrão Dimona A3 até 3508px + Unsharp Mask 3x3)
 * - Recorte transparente BFS + Despill + Smooth Alpha (Chroma-Key #FF00FF ou fundo sólido)
 * - Suavização de bordas (Gaussian 3x3 exclusivo no canal Alpha)
 * - Conversão P&B Alto Contraste preservando 100% da transparência
 */

function loadCrossOriginImage(src: string, errorMsg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(errorMsg));
    img.src = src;
  });
}

function applyGaussianAlphaSmooth(d: Uint8ClampedArray, w: number, h: number): void {
  const total = w * h;
  const alphaOrig = new Uint8Array(total);
  for (let i = 0; i < total; i++) alphaOrig[i] = d[i * 4 + 3];

  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      const a = alphaOrig[idx];
      if (a === 0) continue;
      const hasEdge =
        alphaOrig[idx - 1] < 250 ||
        alphaOrig[idx + 1] < 250 ||
        alphaOrig[idx - w] < 250 ||
        alphaOrig[idx + w] < 250;
      if (!hasEdge) continue;
      const smooth =
        (alphaOrig[idx - w - 1] +
          alphaOrig[idx - w] * 2 +
          alphaOrig[idx - w + 1] +
          alphaOrig[idx - 1] * 2 +
          a * 4 +
          alphaOrig[idx + 1] * 2 +
          alphaOrig[idx + w - 1] +
          alphaOrig[idx + w] * 2 +
          alphaOrig[idx + w + 1]) /
        16;
      d[idx * 4 + 3] = Math.round(smooth);
    }
  }
}

export async function upscaleImageTo300DpiDataUrl(srcImageUrl: string): Promise<string> {
  const img = await loadCrossOriginImage(
    srcImageUrl,
    'Não foi possível carregar a imagem atual para Upscale 300 DPI.'
  );
  const srcW = img.naturalWidth || 1024;
  const srcH = img.naturalHeight || 1024;
  const maxSide = Math.max(srcW, srcH);
  const targetMax = Math.min(3508, Math.max(maxSide * 2, 2400));
  const scale = targetMax / maxSide;
  const dstW = Math.round(srcW * scale);
  const dstH = Math.round(srcH * scale);

  const c = document.createElement('canvas');
  c.width = dstW;
  c.height = dstH;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Falha ao inicializar Canvas para Upscale 300 DPI.');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, dstW, dstH);

  // Nitidez controlada (Unsharp Mask leve 3x3) apenas nos pixels RGB opacos
  const imgData = ctx.getImageData(0, 0, dstW, dstH);
  const d = imgData.data;
  const orig = new Uint8ClampedArray(d);
  const amount = 0.35;
  for (let y = 1; y < dstH - 1; y++) {
    const row = y * dstW;
    for (let x = 1; x < dstW - 1; x++) {
      const idx = (row + x) * 4;
      if (orig[idx + 3] < 245) continue;
      const up = ((y - 1) * dstW + x) * 4;
      const dn = ((y + 1) * dstW + x) * 4;
      const lt = (row + x - 1) * 4;
      const rt = (row + x + 1) * 4;
      for (let ch = 0; ch < 3; ch++) {
        const blur =
          (orig[up + ch] + orig[dn + ch] + orig[lt + ch] + orig[rt + ch] + orig[idx + ch] * 4) / 8;
        const sharp = orig[idx + ch] + (orig[idx + ch] - blur) * amount;
        d[idx + ch] = Math.max(0, Math.min(255, Math.round(sharp)));
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);
  return c.toDataURL('image/png');
}

export async function extractTransparentPngOnCanvas(
  srcImageUrl: string,
  mode: 'chroma_magenta' | 'auto_corners'
): Promise<string> {
  const img = await loadCrossOriginImage(
    srcImageUrl,
    'Falha ao carregar imagem para remoção de fundo.'
  );
  const w = img.naturalWidth || 1024;
  const h = img.naturalHeight || 1024;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Falha ao inicializar Canvas para recorte de fundo.');

  ctx.drawImage(img, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const total = w * h;

  let bgR = 255;
  let bgG = 0;
  let bgB = 255;

  if (mode === 'auto_corners') {
    const pts = [
      [2, 2],
      [w - 3, 2],
      [2, h - 3],
      [w - 3, h - 3],
    ];
    let sr = 0;
    let sg = 0;
    let sb = 0;
    for (const [px, py] of pts) {
      const pIdx = (Math.max(0, py) * w + Math.max(0, px)) * 4;
      sr += d[pIdx];
      sg += d[pIdx + 1];
      sb += d[pIdx + 2];
    }
    bgR = sr / 4;
    bgG = sg / 4;
    bgB = sb / 4;
  }

  const isBgPixel = (idx4: number) => {
    const r = d[idx4];
    const g = d[idx4 + 1];
    const b = d[idx4 + 2];
    if (mode === 'chroma_magenta') {
      return r > 155 && b > 155 && g < 130 && r - g > 65 && b - g > 65;
    }
    return Math.hypot(r - bgR, g - bgG, b - bgB) < 44;
  };

  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const enqueueIfBg = (x: number, y: number) => {
    const idx = y * w + x;
    if (visited[idx]) return;
    if (isBgPixel(idx * 4)) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    enqueueIfBg(x, 0);
    enqueueIfBg(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    enqueueIfBg(0, y);
    enqueueIfBg(w - 1, y);
  }

  while (head < tail) {
    const cur = queue[head++];
    const cx = cur % w;
    const cy = (cur - cx) / w;
    d[cur * 4 + 3] = 0;
    if (cx > 0) enqueueIfBg(cx - 1, cy);
    if (cx < w - 1) enqueueIfBg(cx + 1, cy);
    if (cy > 0) enqueueIfBg(cx, cy - 1);
    if (cy < h - 1) enqueueIfBg(cx, cy + 1);
  }

  if (mode === 'chroma_magenta') {
    for (let i = 0; i < total; i++) {
      const i4 = i * 4;
      if (d[i4 + 3] === 0) continue;
      const r = d[i4];
      const g = d[i4 + 1];
      const b = d[i4 + 2];
      if (r > 190 && b > 190 && g < 95 && r - g > 105 && b - g > 105) {
        d[i4 + 3] = 0;
      }
    }
    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const idx = row + x;
        const i4 = idx * 4;
        if (d[i4 + 3] === 0) continue;
        const nearTrans =
          d[(idx - 1) * 4 + 3] === 0 ||
          d[(idx + 1) * 4 + 3] === 0 ||
          d[(idx - w) * 4 + 3] === 0 ||
          d[(idx + w) * 4 + 3] === 0;
        if (nearTrans) {
          const r = d[i4];
          const g = d[i4 + 1];
          const b = d[i4 + 2];
          const magentaExcess = Math.min(r, b) - g;
          if (magentaExcess > 25) {
            d[i4] = Math.max(0, r - Math.round(magentaExcess * 0.85));
            d[i4 + 2] = Math.max(0, b - Math.round(magentaExcess * 0.85));
            d[i4 + 3] = Math.round(d[i4 + 3] * 0.55);
          }
        }
      }
    }
  }

  applyGaussianAlphaSmooth(d, w, h);
  ctx.putImageData(imgData, 0, 0);
  return c.toDataURL('image/png');
}

export async function smoothImageEdgesDataUrl(srcImageUrl: string): Promise<string> {
  const img = await loadCrossOriginImage(
    srcImageUrl,
    'Não foi possível carregar a imagem atual para suavizar bordas.'
  );
  const w = img.naturalWidth || 1024;
  const h = img.naturalHeight || 1024;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Falha ao inicializar Canvas para suavização de bordas.');

  ctx.drawImage(img, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  applyGaussianAlphaSmooth(imgData.data, w, h);
  ctx.putImageData(imgData, 0, 0);
  return c.toDataURL('image/png');
}

export async function convertImageToHighContrastBwDataUrl(srcImageUrl: string): Promise<string> {
  const img = await loadCrossOriginImage(
    srcImageUrl,
    'Não foi possível carregar a imagem atual para conversão P&B.'
  );
  const w = img.naturalWidth || 1024;
  const h = img.naturalHeight || 1024;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Falha ao inicializar Canvas para conversão P&B.');

  ctx.drawImage(img, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const contrast = 1.32;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const adj = Math.max(0, Math.min(255, Math.round((lum - 128) * contrast + 128)));
    d[i] = adj;
    d[i + 1] = adj;
    d[i + 2] = adj;
  }
  ctx.putImageData(imgData, 0, 0);
  return c.toDataURL('image/png');
}
