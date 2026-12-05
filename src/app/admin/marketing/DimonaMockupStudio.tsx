'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import styles from '../admin-cockpit.module.css';
import studioStyles from './marketing-studio.module.css';
import { DIMONA_CATALOG_ITEMS } from '@/lib/workflowState';
import {
  DimonaColorOption,
  getDimonaModelSpec,
  buildDimonaSkuId,
  buildAvaProductCode,
} from '@/lib/dimonaSkuCatalog';
import {
  PrimaryArtType,
  ProductGridItem,
  StudioPlacementConfig,
} from '@/lib/productGrid';

interface DimonaMockupStudioProps {
  collectionName: string;
  artworkId: string;
  artworkCode: string;
  artworkTitle: string;
  artType: PrimaryArtType;
  artworkImageUrl: string;
  sha256Hash: string;
  juridicoStatus: 'PENDING' | 'SENT' | 'REGISTERED_OTS';
  activeMixModelIds: string[];
  onGridSaved: (items: ProductGridItem[], message: string) => void;
}

// Dimensões lógicas do canvas do Studio (proporção 3:4)
const CANVAS_W = 600;
const CANVAS_H = 740;

// Retângulo Vermelho (Área Útil A3 Dimona dentro do molde)
const PRINT_BOX_TSHIRT = { x: 185, y: 180, w: 230, h: 325 };
const PRINT_BOX_CROPPED = { x: 190, y: 185, w: 220, h: 225 };
const PRINT_BOX_CAP = { x: 205, y: 270, w: 190, h: 105 };

function drawGarmentBase(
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
    // Silhueta Boné
    ctx.moveTo(150, 380);
    ctx.quadraticCurveTo(150, 195, 300, 190);
    ctx.quadraticCurveTo(450, 195, 450, 380);
    ctx.quadraticCurveTo(490, 420, 430, 445);
    ctx.quadraticCurveTo(300, 465, 170, 445);
    ctx.quadraticCurveTo(110, 420, 150, 380);
  } else {
    const hemY = silhouette === 'cropped' ? 495 : 675;
    // Silhueta Camiseta / Cropped / Moletom
    ctx.moveTo(235, 86);
    if (side === 'front') {
      // Gola frente (mais funda)
      ctx.quadraticCurveTo(300, 138, 365, 86);
    } else {
      // Gola costas (mais reta)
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

  // Preenchimento com a cor real da malha Dimona
  ctx.fillStyle = colorHex;
  ctx.fill();

  // Sombreamento sutil de volume/dobras (naturalidade têxtil)
  ctx.clip();
  const grad = ctx.createLinearGradient(80, 90, 520, 680);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
  grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.00)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Linha sutil de ribana na gola (para camisetas)
  if (silhouette !== 'cap') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(235, 86);
    ctx.quadraticCurveTo(300, side === 'front' ? 142 : 106, 365, 86);
    ctx.stroke();
  }

  ctx.restore();

  // Contorno externo sutil da peça
  ctx.save();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

export default function DimonaMockupStudio({
  collectionName,
  artworkId,
  artworkCode,
  artworkTitle,
  artType,
  artworkImageUrl,
  sha256Hash,
  juridicoStatus,
  activeMixModelIds,
  onGridSaved,
}: DimonaMockupStudioProps) {
  // Modelos disponíveis: prioriza os marcados no Pilar 4; se vazio, oferece os principais
  const availableModels =
    activeMixModelIds.length > 0
      ? DIMONA_CATALOG_ITEMS.filter((m) => activeMixModelIds.includes(m.id))
      : DIMONA_CATALOG_ITEMS.filter((m) =>
          [
            'estonada_prime_tshirt',
            'dimona_prime_tshirt',
            'dimona_oversized',
            'cropped_quality',
          ].includes(m.id)
        );

  const [selectedModelId, setSelectedModelId] = useState<string>(
    availableModels[0]?.id || 'estonada_prime_tshirt'
  );
  const selectedModel =
    DIMONA_CATALOG_ITEMS.find((m) => m.id === selectedModelId) || availableModels[0];
  const modelSpec = getDimonaModelSpec(selectedModelId);

  const [activeSide, setActiveSide] = useState<'front' | 'back'>('front');
  const [showRedGuide, setShowRedGuide] = useState<boolean>(true);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [previewColor, setPreviewColor] = useState<DimonaColorOption>(modelSpec.colors[0]);
  const [selectedColorCodes, setSelectedColorCodes] = useState<string[]>([
    modelSpec.colors[0]?.code || 'PRT',
  ]);
  const [selectedSizes, setSelectedSizes] = useState<string[]>(modelSpec.sizes);

  // Variações Adaptativas da Arte: Fundo Claro (padrão) | Fundo Escuro (padrão) | Variante Especial (opcional)
  const [artVariantMode, setArtVariantMode] = useState<'AUTO' | 'LIGHT_BG' | 'DARK_BG' | 'SPECIAL'>('AUTO');
  const [removeLightBg, setRemoveLightBg] = useState<boolean>(true);
  const [invertDarkBgArt, setInvertDarkBgArt] = useState<boolean>(false);
  const [specialArtDataUrl, setSpecialArtDataUrl] = useState<string | null>(null);
  const specialArtImgRef = useRef<HTMLImageElement | null>(null);
  const [specialArtTick, setSpecialArtTick] = useState(0);

  const isHexDark = (hex: string): boolean => {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return false;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return 0.299 * r + 0.587 * g + 0.114 * b < 140;
  };

  const resolveProfileForColor = useCallback(
    (colorHex: string): 'LIGHT_BG' | 'DARK_BG' | 'SPECIAL' => {
      if (artVariantMode === 'SPECIAL' && specialArtImgRef.current) return 'SPECIAL';
      if (artVariantMode === 'LIGHT_BG') return 'LIGHT_BG';
      if (artVariantMode === 'DARK_BG') return 'DARK_BG';
      return isHexDark(colorHex) ? 'DARK_BG' : 'LIGHT_BG';
    },
    [artVariantMode]
  );

  const getProcessedArtSource = useCallback(
    (profile: 'LIGHT_BG' | 'DARK_BG' | 'SPECIAL'): HTMLImageElement | HTMLCanvasElement | null => {
      const baseImg =
        profile === 'SPECIAL' && specialArtImgRef.current
          ? specialArtImgRef.current
          : loadedImgRef.current;
      if (!baseImg || baseImg.naturalWidth === 0) return null;

      // Se não há processamento de pixels necessário, retorna a imagem direta
      const shouldInvert = profile === 'DARK_BG' && invertDarkBgArt;
      const shouldKnockout = removeLightBg && profile !== 'SPECIAL';
      if (!shouldInvert && !shouldKnockout) return baseImg;

      try {
        const w = Math.min(baseImg.naturalWidth, 1400);
        const h = Math.round((baseImg.naturalHeight / baseImg.naturalWidth) * w);
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const cCtx = c.getContext('2d');
        if (!cCtx) return baseImg;
        cCtx.drawImage(baseImg, 0, 0, w, h);
        const imgData = cCtx.getImageData(0, 0, w, h);
        const d = imgData.data;

        // Detecta cor de fundo pelos 4 cantos (se forem claros, remove o fundo quadrado creme/branco)
        const sampleCorner = (px: number, py: number) => {
          const i = (py * w + px) * 4;
          return [d[i], d[i + 1], d[i + 2], d[i + 3]];
        };
        const corners = [
          sampleCorner(2, 2),
          sampleCorner(Math.max(2, w - 3), 2),
          sampleCorner(2, Math.max(2, h - 3)),
          sampleCorner(Math.max(2, w - 3), Math.max(2, h - 3)),
        ];
        const avgR = corners.reduce((s, v) => s + v[0], 0) / 4;
        const avgG = corners.reduce((s, v) => s + v[1], 0) / 4;
        const avgB = corners.reduce((s, v) => s + v[2], 0) / 4;
        const avgA = corners.reduce((s, v) => s + v[3], 0) / 4;
        const hasLightSolidBg = avgA > 200 && avgR > 215 && avgG > 208 && avgB > 195;

        for (let i = 0; i < d.length; i += 4) {
          const a = d[i + 3];
          if (a === 0) continue;
          const r = d[i];
          const g = d[i + 1];
          const b = d[i + 2];

          if (shouldKnockout && hasLightSolidBg) {
            const dist = Math.abs(r - avgR) + Math.abs(g - avgG) + Math.abs(b - avgB);
            if (dist < 42) {
              d[i + 3] = 0;
              continue;
            } else if (dist < 75) {
              d[i + 3] = Math.round(((dist - 42) / 33) * a);
            }
          }

          if (shouldInvert) {
            d[i] = 255 - r;
            d[i + 1] = 255 - g;
            d[i + 2] = 255 - b;
          }
        }

        cCtx.putImageData(imgData, 0, 0);
        return c;
      } catch {
        return baseImg;
      }
    },
    [invertDarkBgArt, removeLightBg, specialArtTick]
  );

  const [placement, setPlacement] = useState<StudioPlacementConfig>({
    front: { xPercent: 50, yPercent: 34, scalePercent: 84, enabled: true },
    back: { xPercent: 50, yPercent: 30, scalePercent: 84, enabled: false },
  });

  const [savingGrid, setSavingGrid] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImgRef = useRef<HTMLImageElement | null>(null);
  const baseFrontCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const baseBackCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [baseLoadedTick, setBaseLoadedTick] = useState(0);
  const draggingRef = useRef(false);

  // Recorta o fundo branco externo da foto da camiseta via BFS flood-fill das bordas (preserva 100% do interior da malha)
  const buildCutoutGarmentCanvas = (img: HTMLImageElement): HTMLCanvasElement | null => {
    try {
      const c = document.createElement('canvas');
      c.width = CANVAS_W;
      c.height = CANVAS_H;
      const ctx = c.getContext('2d');
      if (!ctx) return null;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      const srcW = img.naturalWidth;
      const srcH = img.naturalHeight;
      const cropY = Math.round(srcH * 0.21);
      const cropH = Math.round(srcH * 0.58);
      ctx.drawImage(img, 0, cropY, srcW, cropH, 10, 30, CANVAS_W - 20, CANVAS_H - 60);

      const imgData = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
      const d = imgData.data;
      const total = CANVAS_W * CANVAS_H;

      // Cor de fundo nos cantos superiores
      const bgR = d[0];
      const bgG = d[1];
      const bgB = d[2];

      const visited = new Uint8Array(total);
      const queue = new Int32Array(total);
      let head = 0;
      let tail = 0;

      const isBgPixel = (idx: number) => {
        const o = idx * 4;
        const dr = Math.abs(d[o] - bgR);
        const dg = Math.abs(d[o + 1] - bgG);
        const db = Math.abs(d[o + 2] - bgB);
        return dr + dg + db < 28 && d[o] > 235 && d[o + 1] > 235 && d[o + 2] > 235;
      };

      const enqueue = (idx: number) => {
        if (!visited[idx] && isBgPixel(idx)) {
          visited[idx] = 1;
          queue[tail++] = idx;
        }
      };

      for (let x = 0; x < CANVAS_W; x++) {
        enqueue(x);
        enqueue((CANVAS_H - 1) * CANVAS_W + x);
      }
      for (let y = 0; y < CANVAS_H; y++) {
        enqueue(y * CANVAS_W);
        enqueue(y * CANVAS_W + (CANVAS_W - 1));
      }

      while (head < tail) {
        const cur = queue[head++];
        d[cur * 4 + 3] = 0; // Transparente no fundo externo
        const x = cur % CANVAS_W;
        const y = (cur - x) / CANVAS_W;
        if (x > 0) enqueue(cur - 1);
        if (x < CANVAS_W - 1) enqueue(cur + 1);
        if (y > 0) enqueue(cur - CANVAS_W);
        if (y < CANVAS_H - 1) enqueue(cur + CANVAS_W);
      }

      ctx.putImageData(imgData, 0, 0);
      return c;
    } catch {
      return null;
    }
  };

  // Carrega moldes fotográficos reais limpos da camiseta AVA com fundo recortado transparente
  useEffect(() => {
    const frontImg = new Image();
    frontImg.crossOrigin = 'anonymous';
    frontImg.onload = () => {
      baseFrontCanvasRef.current = buildCutoutGarmentCanvas(frontImg);
      setBaseLoadedTick((t) => t + 1);
    };
    frontImg.src = '/imagens/mockups/tshirt_front_white.jpg';

    const backImg = new Image();
    backImg.crossOrigin = 'anonymous';
    backImg.onload = () => {
      baseBackCanvasRef.current = buildCutoutGarmentCanvas(backImg);
      setBaseLoadedTick((t) => t + 1);
    };
    backImg.src = '/imagens/mockups/tshirt_back_white.jpg';
  }, []);

  // Atualiza cores e tamanhos ao trocar o modelo
  useEffect(() => {
    const spec = getDimonaModelSpec(selectedModelId);
    setPreviewColor(spec.colors[0]);
    setSelectedColorCodes([spec.colors[0]?.code || 'PRT']);
    setSelectedSizes(spec.sizes);
  }, [selectedModelId]);

  const getPrintBox = useCallback(() => {
    if (modelSpec.garmentSilhouette === 'cap') return PRINT_BOX_CAP;
    if (modelSpec.garmentSilhouette === 'cropped') return PRINT_BOX_CROPPED;
    return PRINT_BOX_TSHIRT;
  }, [modelSpec.garmentSilhouette]);

  const drawScene = useCallback(
    (
      targetCtx: CanvasRenderingContext2D,
      colorHex: string,
      side: 'front' | 'back',
      renderRedGuide: boolean
    ) => {
      const cutoutBase =
        modelSpec.garmentSilhouette === 'tshirt'
          ? side === 'front'
            ? baseFrontCanvasRef.current
            : baseBackCanvasRef.current
          : null;

      if (cutoutBase) {
        // Palco SEMPRE claro e limpo (#F7F7FA) — somente a silhueta da camiseta recebe a cor da malha
        targetCtx.save();
        targetCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);
        targetCtx.fillStyle = '#F7F7FA';
        targetCtx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        const off = document.createElement('canvas');
        off.width = CANVAS_W;
        off.height = CANVAS_H;
        const offCtx = off.getContext('2d');
        if (offCtx) {
          // 1. Mascara a cor exatamente dentro do canal alpha da camiseta recortada
          offCtx.drawImage(cutoutBase, 0, 0);
          offCtx.globalCompositeOperation = 'source-in';
          offCtx.fillStyle = colorHex;
          offCtx.fillRect(0, 0, CANVAS_W, CANVAS_H);

          // 2. Aplica a textura/sombreamento original da malha sobre a cor
          offCtx.globalCompositeOperation = 'multiply';
          offCtx.drawImage(cutoutBase, 0, 0);

          // 3. Em cores escuras (ex.: Preto), aplica sutil luz de estúdio para destacar gola e ombros
          if (isHexDark(colorHex)) {
            offCtx.globalCompositeOperation = 'source-atop';
            const sheen = offCtx.createLinearGradient(0, 40, 0, CANVAS_H - 40);
            sheen.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
            sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.04)');
            sheen.addColorStop(1, 'rgba(0, 0, 0, 0.08)');
            offCtx.fillStyle = sheen;
            offCtx.fillRect(0, 0, CANVAS_W, CANVAS_H);
          }

          offCtx.globalCompositeOperation = 'source-over';
          targetCtx.drawImage(off, 0, 0);
        } else {
          targetCtx.drawImage(cutoutBase, 0, 0);
        }
        targetCtx.restore();
      } else {
        drawGarmentBase(targetCtx, colorHex, modelSpec.garmentSilhouette, side);
      }

      const box = getPrintBox();
      const sideCfg = placement[side];

      // Arte aplicada dentro da área útil (usando a Variação Adaptativa correspondente à cor da malha)
      const profile = resolveProfileForColor(colorHex);
      const artSource = getProcessedArtSource(profile);
      if (artSource && sideCfg.enabled) {
        const srcW = artSource instanceof HTMLImageElement ? artSource.naturalWidth : artSource.width;
        const srcH = artSource instanceof HTMLImageElement ? artSource.naturalHeight : artSource.height;
        const targetW = (box.w * sideCfg.scalePercent) / 100;
        const aspect = srcW > 0 ? srcH / srcW : 1.25;
        let targetH = targetW * aspect;
        let finalW = targetW;
        if (targetH > box.h) {
          targetH = box.h;
          finalW = targetH / aspect;
        }
        const cx = box.x + (box.w * sideCfg.xPercent) / 100;
        const cy = box.y + (box.h * sideCfg.yPercent) / 100;
        const drawX = Math.max(box.x, Math.min(box.x + box.w - finalW, cx - finalW / 2));
        const drawY = Math.max(box.y, Math.min(box.y + box.h - targetH, cy - targetH / 2));

        targetCtx.save();
        targetCtx.beginPath();
        targetCtx.rect(box.x, box.y, box.w, box.h);
        targetCtx.clip();
        targetCtx.drawImage(artSource, drawX, drawY, finalW, targetH);
        targetCtx.restore();
      }

      // Retângulo Vermelho Tracejado (Guia Dimona A3)
      if (renderRedGuide) {
        targetCtx.save();
        targetCtx.strokeStyle = '#DC2626';
        targetCtx.lineWidth = 2;
        targetCtx.setLineDash([7, 5]);
        targetCtx.strokeRect(box.x, box.y, box.w, box.h);
        targetCtx.setLineDash([]);
        targetCtx.fillStyle = 'rgba(220, 38, 38, 0.88)';
        targetCtx.font = '600 11px sans-serif';
        targetCtx.fillText(
          `Área Dimona (${side === 'front' ? 'Frente' : 'Costas'})`,
          box.x + 6,
          box.y - 6
        );
        targetCtx.restore();
      }
    },
    [getPrintBox, modelSpec.garmentSilhouette, placement, baseLoadedTick, resolveProfileForColor, getProcessedArtSource]
  );

  // Carrega a imagem da arte para o Canvas
  useEffect(() => {
    if (!artworkImageUrl) {
      loadedImgRef.current = null;
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) drawScene(ctx, previewColor.hex, activeSide, showRedGuide);
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      loadedImgRef.current = img;
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) drawScene(ctx, previewColor.hex, activeSide, showRedGuide);
    };
    img.src = artworkImageUrl;
  }, [artworkImageUrl, activeSide, drawScene, previewColor.hex, showRedGuide]);

  // Redesenha sempre que cor, lado, guia vermelho ou posicionamento mudarem
  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
      drawScene(ctx, previewColor.hex, activeSide, showRedGuide);
    }
  }, [previewColor.hex, activeSide, placement, showRedGuide, drawScene]);

  const updatePointerPosition = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_W / rect.width;
    const scaleY = CANVAS_H / rect.height;
    const x = (clientX - rect.left) * scaleX;
    const y = (clientY - rect.top) * scaleY;
    const box = getPrintBox();

    const relX = Math.max(0, Math.min(100, ((x - box.x) / box.w) * 100));
    const relY = Math.max(0, Math.min(100, ((y - box.y) / box.h) * 100));

    setPlacement((prev) => ({
      ...prev,
      [activeSide]: {
        ...prev[activeSide],
        enabled: true,
        xPercent: Math.round(relX),
        yPercent: Math.round(relY),
      },
    }));
  };

  // Padrão Studio Dimona / Reserva INK: clicar na bolinha troca a cor da camiseta na hora e foca nessa cor
  const selectColorSwatch = (color: DimonaColorOption) => {
    setPreviewColor(color);
    setSelectedColorCodes([color.code]);
    setStatusMsg(null);
  };

  // Botão "Limpar / Nova Cor": deixa o palco limpo para posicionar a próxima variação de cor
  const handleResetForNewColor = () => {
    const currentIdx = modelSpec.colors.findIndex((c) => c.code === previewColor.code);
    const nextColor =
      modelSpec.colors.length > 1
        ? modelSpec.colors[(currentIdx + 1) % modelSpec.colors.length]
        : modelSpec.colors[0];

    setPreviewColor(nextColor);
    setSelectedColorCodes([nextColor.code]);
    setActiveSide('front');
    setZoomLevel(1);
    setShowRedGuide(true);
    setArtVariantMode('AUTO');
    setPlacement({
      front: { xPercent: 50, yPercent: 34, scalePercent: 84, enabled: true },
      back: { xPercent: 50, yPercent: 30, scalePercent: 84, enabled: false },
    });
    setStatusMsg(`Palco limpo e pronto para a cor ${nextColor.name}.`);
  };

  const toggleSizeSelection = (size: string) => {
    setSelectedSizes((prev) =>
      prev.includes(size)
        ? prev.length > 1
          ? prev.filter((s) => s !== size)
          : prev
        : [...prev, size]
    );
  };

  // Gera PNG transparente no gabarito A3 Dimona para designs[] usando a Variação Adaptativa
  const renderDesignPngDataUrl = (
    side: 'front' | 'back',
    profile: 'LIGHT_BG' | 'DARK_BG' | 'SPECIAL'
  ): string | null => {
    const artSource = getProcessedArtSource(profile);
    const sideCfg = placement[side];
    if (!artSource || !sideCfg.enabled) return null;

    const srcW = artSource instanceof HTMLImageElement ? artSource.naturalWidth : artSource.width;
    const srcH = artSource instanceof HTMLImageElement ? artSource.naturalHeight : artSource.height;

    const outCanvas = document.createElement('canvas');
    // Exportação em alta definição proporcional ao gabarito Dimona
    const outW = 1754;
    const outH = Math.round((outW * modelSpec.printHeightPx) / modelSpec.printWidthPx);
    outCanvas.width = outW;
    outCanvas.height = outH;
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) return null;

    outCtx.clearRect(0, 0, outW, outH);
    const targetW = (outW * sideCfg.scalePercent) / 100;
    const aspect = srcW > 0 ? srcH / srcW : 1.25;
    let targetH = targetW * aspect;
    let finalW = targetW;
    if (targetH > outH) {
      targetH = outH;
      finalW = targetH / aspect;
    }
    const cx = (outW * sideCfg.xPercent) / 100;
    const cy = (outH * sideCfg.yPercent) / 100;
    const drawX = Math.max(0, Math.min(outW - finalW, cx - finalW / 2));
    const drawY = Math.max(0, Math.min(outH - targetH, cy - targetH / 2));

    outCtx.drawImage(artSource, drawX, drawY, finalW, targetH);
    return outCanvas.toDataURL('image/png');
  };

  // Gera PNG do Mockup Técnico (Fábrica) sem o retângulo vermelho para mocks[]
  const renderMockupPngDataUrl = (colorHex: string, side: 'front' | 'back'): string => {
    const outCanvas = document.createElement('canvas');
    outCanvas.width = CANVAS_W;
    outCanvas.height = CANVAS_H;
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) return '';
    drawScene(outCtx, colorHex, side, false);
    return outCanvas.toDataURL('image/png');
  };

  const uploadMediaPng = async (dataUrl: string, prefix: string): Promise<string> => {
    const res = await fetch('/api/admin/product-grid', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'UPLOAD_MEDIA', dataUrl, prefix }),
    });
    const data = await res.json();
    if (!data.success || !data.url) {
      throw new Error(data.error || 'Falha ao salvar mídia pública.');
    }
    return data.url;
  };

  const handleApplyToMixAndSaveGrid = async () => {
    if (!artworkImageUrl) {
      setStatusMsg('Gere ou selecione uma arte no Passo 6 antes de aplicar no Mix.');
      return;
    }

    setSavingGrid(true);
    setStatusMsg('Exportando gabarito Dimona 300 DPI (Variações Adaptativas) + Mockups Técnicos...');

    try {
      // Cache por perfil adaptativo para subir 1 única vez por perfil (Claro / Escuro / Especial)
      const designCache = new Map<
        string,
        { front: string; back?: string }
      >();

      const getUploadedDesignsForProfile = async (
        profile: 'LIGHT_BG' | 'DARK_BG' | 'SPECIAL'
      ) => {
        const cached = designCache.get(profile);
        if (cached) return cached;

        const frontDesignDataUrl = renderDesignPngDataUrl('front', profile);
        const backDesignDataUrl = renderDesignPngDataUrl('back', profile);

        const front = frontDesignDataUrl
          ? await uploadMediaPng(frontDesignDataUrl, `design_front_${artworkCode}_${profile.toLowerCase()}`)
          : artworkImageUrl;
        const back = backDesignDataUrl
          ? await uploadMediaPng(backDesignDataUrl, `design_back_${artworkCode}_${profile.toLowerCase()}`)
          : undefined;

        const pair = { front, back };
        designCache.set(profile, pair);
        return pair;
      };

      // 2. Para cada cor selecionada, gera e sobe o Mockup Técnico oficial (sem retângulo vermelho)
      const chosenColors = modelSpec.colors.filter((c) => selectedColorCodes.includes(c.code));
      const newGridItems: ProductGridItem[] = [];
      const now = new Date().toISOString();

      for (const color of chosenColors) {
        const profile = resolveProfileForColor(color.hex);
        const designs = await getUploadedDesignsForProfile(profile);

        const mockFrontData = renderMockupPngDataUrl(color.hex, 'front');
        const mockupFrontUrl = await uploadMediaPng(
          mockFrontData,
          `mock_front_${artworkCode}_${color.code}`
        );

        let mockupBackUrl: string | undefined;
        if (placement.back.enabled) {
          const mockBackData = renderMockupPngDataUrl(color.hex, 'back');
          mockupBackUrl = await uploadMediaPng(
            mockBackData,
            `mock_back_${artworkCode}_${color.code}`
          );
        }

        // 3. Gera 1 SKU individual por Tamanho (no visual ficam agrupados em 1 Card por Cor com Carrossel)
        for (const size of selectedSizes) {
          const dimonaSkuId = buildDimonaSkuId(selectedModelId, color, size);
          const avaCode = buildAvaProductCode(
            artworkCode,
            selectedModel?.prefix || 'MOD',
            color.code,
            size
          );

          newGridItems.push({
            id: `grid-${avaCode}`,
            collectionName,
            artworkId,
            artworkCode,
            artworkTitle,
            artType,
            productModelId: selectedModelId,
            productName: selectedModel?.label || selectedModelId,
            productPrefix: selectedModel?.prefix || 'MOD',
            colorCode: color.code,
            colorName: color.name,
            colorHex: color.hex,
            size,
            dimonaSkuId,
            avaCode,
            designFrontUrl: designs.front,
            designBackUrl: designs.back,
            mockupFrontUrl,
            mockupBackUrl,
            artVariantProfile: profile,
            sha256Hash,
            juridicoStatus,
            placement,
            unitCostBrl: placement.back.enabled
              ? selectedModel?.priceFrontBack || 73
              : selectedModel?.priceSinglePrint || 55,
            createdAt: now,
            updatedAt: now,
          });
        }
      }

      // 4. Persiste toda a Grade no PostgreSQL
      const saveRes = await fetch('/api/admin/product-grid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'UPSERT_GRID_ITEMS',
          items: newGridItems,
        }),
      });
      const saveData = await saveRes.json();
      if (!saveData.success) {
        throw new Error(saveData.error || 'Erro ao gravar Grade no banco.');
      }

      const msg = `${newGridItems.length} card(s) gerados na Grade (${chosenColors.length} cor(es) × ${selectedSizes.length} tamanho(s)) no padrão API v2 Dimona.`;
      setStatusMsg(msg);
      onGridSaved(saveData.items || [], msg);
    } catch (err: any) {
      setStatusMsg(err?.message || 'Erro ao gerar Mockups e Grade.');
    } finally {
      setSavingGrid(false);
    }
  };

  const currentSideCfg = placement[activeSide];
  const totalVariationsPreview = selectedColorCodes.length * selectedSizes.length;

  return (
    <div className={studioStyles.stepBlock}>
      <div className={studioStyles.stepHeader}>
        <h3 className={studioStyles.stepTitle}>
          7 - Studio de Mockup Técnico &amp; Variações Adaptativas (Guia de Fábrica Dimona)
        </h3>
        <span className={studioStyles.stepMeta}>{modelSpec.printAreaLabel}</span>
      </div>

      <div
        className={studioStyles.studioLayout}
        style={{
          gridTemplateColumns: `${Math.round(360 * zoomLevel)}px minmax(280px, 1fr)`,
        }}
      >
        {/* Palco Canvas com Retângulo Vermelho + Card Ampliável (100% a 150%) */}
        <div
          className={studioStyles.studioCanvasStage}
          style={{
            width: '100%',
            maxWidth: '100%',
            overflowX: 'auto',
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '100%',
              overflow: 'auto',
              borderRadius: '2px',
              background: '#F7F7FA',
            }}
            title="Clique na imagem e use as setas do teclado para ajuste fino"
          >
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              tabIndex={0}
              className={studioStyles.studioCanvas}
              style={{
                width: `${Math.round(340 * zoomLevel)}px`,
                maxWidth: 'none',
                height: 'auto',
                outline: 'none',
                margin: '0 auto',
              }}
              onPointerDown={(e) => {
                e.currentTarget.focus();
                draggingRef.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                updatePointerPosition(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (draggingRef.current) {
                  updatePointerPosition(e.clientX, e.clientY);
                }
              }}
              onPointerUp={(e) => {
                draggingRef.current = false;
                e.currentTarget.releasePointerCapture(e.pointerId);
              }}
              onKeyDown={(e) => {
                if (
                  e.key !== 'ArrowLeft' &&
                  e.key !== 'ArrowRight' &&
                  e.key !== 'ArrowUp' &&
                  e.key !== 'ArrowDown'
                ) {
                  return;
                }
                e.preventDefault();
                const step = e.shiftKey ? 2 : 0.5;
                setPlacement((prev) => {
                  const cur = prev[activeSide];
                  let nextX = cur.xPercent;
                  let nextY = cur.yPercent;
                  if (e.key === 'ArrowLeft') nextX = Math.max(0, Number((cur.xPercent - step).toFixed(2)));
                  if (e.key === 'ArrowRight') nextX = Math.min(100, Number((cur.xPercent + step).toFixed(2)));
                  if (e.key === 'ArrowUp') nextY = Math.max(0, Number((cur.yPercent - step).toFixed(2)));
                  if (e.key === 'ArrowDown') nextY = Math.min(100, Number((cur.yPercent + step).toFixed(2)));
                  return {
                    ...prev,
                    [activeSide]: {
                      ...cur,
                      enabled: true,
                      xPercent: nextX,
                      yPercent: nextY,
                    },
                  };
                });
              }}
            />
          </div>

          <div className={styles.flexRowBetween} style={{ width: '100%', gap: '6px' }}>
            <button
              type="button"
              onClick={() => {
                setShowRedGuide((v) => !v);
                canvasRef.current?.focus();
              }}
              className={styles.btnSecondary}
              style={{ padding: '4px 9px', fontSize: '11px' }}
            >
              {showRedGuide ? 'Ocultar Tracejado' : 'Exibir Tracejado'}
            </button>

            <div className={styles.flexRowStart} style={{ gap: '4px' }}>
              <button
                type="button"
                disabled={zoomLevel <= 1}
                onClick={() => {
                  setZoomLevel((prev) => Math.max(1, Number((prev - 0.1).toFixed(1))));
                  canvasRef.current?.focus();
                }}
                className={styles.btnSecondary}
                style={{ padding: '4px 9px', fontSize: '12px', fontWeight: 700 }}
                title="Reduzir zoom em 10%"
              >
                −
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoomLevel(1);
                  canvasRef.current?.focus();
                }}
                className={styles.btnSecondary}
                style={{ padding: '4px 8px', fontSize: '11px', minWidth: '50px' }}
                title="Voltar para 100%"
              >
                {Math.round(zoomLevel * 100)}%
              </button>
              <button
                type="button"
                disabled={zoomLevel >= 1.5}
                onClick={() => {
                  setZoomLevel((prev) => Math.min(1.5, Number((prev + 0.1).toFixed(1))));
                  canvasRef.current?.focus();
                }}
                className={styles.btnSecondary}
                style={{ padding: '4px 9px', fontSize: '12px', fontWeight: 700 }}
                title="Ampliar zoom em 10% (até 150%)"
              >
                +
              </button>
            </div>
          </div>

          <span className={studioStyles.stepMeta}>
            Arraste ou clique e use as setas do teclado (← → ↑ ↓) · Zoom fixo 100% a 150%
          </span>
        </div>

        {/* Controles do Studio */}
        <div className={studioStyles.studioControls}>
          <div>
            <label className={styles.formLabel}>Modelo do Mix</label>
            <select
              value={selectedModelId}
              onChange={(e) => setSelectedModelId(e.target.value)}
              className={styles.formSelect}
            >
              {availableModels.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} — R$ {m.priceSinglePrint.toFixed(2).replace('.', ',')}
                </option>
              ))}
            </select>
          </div>

          {/* Variações Adaptativas da Arte (Padrão Claro / Escuro + Variante Especial opcional) */}
          <div>
            <label className={styles.formLabel}>
              Variação Adaptativa da Arte ({resolveProfileForColor(previewColor.hex) === 'LIGHT_BG' ? 'Fundo Claro' : resolveProfileForColor(previewColor.hex) === 'DARK_BG' ? 'Fundo Escuro' : 'Especial'})
            </label>
            <div className={studioStyles.variantBar}>
              <button
                type="button"
                onClick={() => setArtVariantMode('AUTO')}
                className={`${studioStyles.artTypeBtn} ${
                  artVariantMode === 'AUTO' ? studioStyles.artTypeBtnActive : ''
                }`}
                title="Detecta automaticamente se a malha é clara ou escura"
              >
                Auto
              </button>
              <button
                type="button"
                onClick={() => setArtVariantMode('LIGHT_BG')}
                className={`${studioStyles.artTypeBtn} ${
                  artVariantMode === 'LIGHT_BG' ? studioStyles.artTypeBtnActive : ''
                }`}
              >
                Fundo Claro
              </button>
              <button
                type="button"
                onClick={() => setArtVariantMode('DARK_BG')}
                className={`${studioStyles.artTypeBtn} ${
                  artVariantMode === 'DARK_BG' ? studioStyles.artTypeBtnActive : ''
                }`}
              >
                Fundo Escuro
              </button>
              <label
                className={`${studioStyles.artTypeBtn} ${
                  artVariantMode === 'SPECIAL' ? studioStyles.artTypeBtnActive : ''
                }`}
                style={{ cursor: 'pointer' }}
                title="Opcional: carregar uma arte especial (ex.: Peito/Logo ou cor específica)"
              >
                {specialArtDataUrl ? 'Especial ✓' : '+ Variante Especial'}
                <input
                  type="file"
                  accept="image/png,image/webp,image/jpeg"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      const dataUrl = String(reader.result || '');
                      setSpecialArtDataUrl(dataUrl);
                      const img = new Image();
                      img.onload = () => {
                        specialArtImgRef.current = img;
                        setArtVariantMode('SPECIAL');
                        setSpecialArtTick((t) => t + 1);
                      };
                      img.src = dataUrl;
                    };
                    reader.readAsDataURL(file);
                  }}
                />
              </label>

              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '11px',
                  color: '#3F3F46',
                  marginLeft: '4px',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={removeLightBg}
                  onChange={(e) => setRemoveLightBg(e.target.checked)}
                />
                Remover fundo claro
              </label>

              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '11px',
                  color: '#3F3F46',
                  cursor: 'pointer',
                }}
                title="Ideal para artes P&B / Op-Art / Tipográficas aplicadas em malhas escuras"
              >
                <input
                  type="checkbox"
                  checked={invertDarkBgArt}
                  onChange={(e) => setInvertDarkBgArt(e.target.checked)}
                />
                Inverter P&amp;B no escuro
              </label>
            </div>
          </div>

          {/* Lado Frente / Costas */}
          <div>
            <label className={styles.formLabel}>Lado da Estampa</label>
            <div className={studioStyles.artTypeBar}>
              <button
                type="button"
                onClick={() => setActiveSide('front')}
                className={`${studioStyles.artTypeBtn} ${
                  activeSide === 'front' ? studioStyles.artTypeBtnActive : ''
                }`}
              >
                Frente {placement.front.enabled ? '✓' : ''}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveSide('back');
                  setPlacement((prev) => ({
                    ...prev,
                    back: { ...prev.back, enabled: true },
                  }));
                }}
                className={`${studioStyles.artTypeBtn} ${
                  activeSide === 'back' ? studioStyles.artTypeBtnActive : ''
                }`}
              >
                Costas {placement.back.enabled ? '✓' : '(Opcional)'}
              </button>
              {activeSide === 'back' && placement.back.enabled && (
                <button
                  type="button"
                  onClick={() =>
                    setPlacement((prev) => ({
                      ...prev,
                      back: { ...prev.back, enabled: false },
                    }))
                  }
                  className={styles.btnSecondary}
                >
                  Desativar Costas
                </button>
              )}
            </div>
          </div>

          {/* Escala e Atalhos */}
          <div>
            <label className={styles.formLabel}>
              Tamanho da Arte na Área Vermelha: {currentSideCfg.scalePercent}%
            </label>
            <input
              type="range"
              min={15}
              max={100}
              value={currentSideCfg.scalePercent}
              onChange={(e) =>
                setPlacement((prev) => ({
                  ...prev,
                  [activeSide]: {
                    ...prev[activeSide],
                    enabled: true,
                    scalePercent: Number(e.target.value),
                  },
                }))
              }
              className={styles.rangeSlider}
            />
            <div className={studioStyles.artTypeBar} style={{ marginTop: '6px' }}>
              <button
                type="button"
                onClick={() =>
                  setPlacement((prev) => ({
                    ...prev,
                    [activeSide]: { ...prev[activeSide], xPercent: 50 },
                  }))
                }
                className={styles.btnSecondary}
              >
                Centralizar
              </button>
              <button
                type="button"
                onClick={() =>
                  setPlacement((prev) => ({
                    ...prev,
                    [activeSide]: {
                      ...prev[activeSide],
                      enabled: true,
                      xPercent: 72,
                      yPercent: 20,
                      scalePercent: 32,
                    },
                  }))
                }
                className={styles.btnSecondary}
              >
                Peito / Logo
              </button>
              <button
                type="button"
                onClick={() =>
                  setPlacement((prev) => ({
                    ...prev,
                    [activeSide]: {
                      ...prev[activeSide],
                      enabled: true,
                      xPercent: 50,
                      yPercent: 38,
                      scalePercent: 92,
                    },
                  }))
                }
                className={styles.btnSecondary}
              >
                Full A3
              </button>
            </div>
          </div>

          {/* Cores da Malha (Bolinhas clicáveis padrão Studio Dimona / Reserva INK) */}
          <div>
            <div className={styles.flexRowBetween} style={{ marginBottom: '6px' }}>
              <label className={styles.formLabel} style={{ margin: 0 }}>
                Cor da Camiseta no Palco: <strong>{previewColor.name}</strong> ({selectedColorCodes.length} selecionada(s))
              </label>
              <button
                type="button"
                onClick={() =>
                  setSelectedColorCodes(
                    selectedColorCodes.length === modelSpec.colors.length
                      ? [previewColor.code]
                      : modelSpec.colors.map((c) => c.code)
                  )
                }
                className={styles.btnSecondary}
                style={{ padding: '2px 8px', fontSize: '10.5px' }}
              >
                {selectedColorCodes.length === modelSpec.colors.length
                  ? 'Usar só cor atual'
                  : `Selecionar todas (${modelSpec.colors.length})`}
              </button>
            </div>
            <div className={studioStyles.colorSwatchesRow}>
              {modelSpec.colors.map((color) => {
                const isSelected = selectedColorCodes.includes(color.code);
                const isActivePreview = previewColor.code === color.code;
                return (
                  <button
                    key={color.code}
                    type="button"
                    onClick={() => selectColorSwatch(color)}
                    className={`${studioStyles.colorSwatchBtn} ${
                      isSelected || isActivePreview ? studioStyles.colorSwatchBtnActive : ''
                    }`}
                    title={`Clique para vestir a camiseta na cor ${color.name}`}
                  >
                    <span
                      className={studioStyles.colorDot}
                      style={{
                        backgroundColor: color.hex,
                        width: '15px',
                        height: '15px',
                        boxShadow: isActivePreview ? '0 0 0 2px #991B1B' : undefined,
                      }}
                    />
                    {color.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Grade de Tamanhos (carregada automaticamente do catálogo oficial Dimona) */}
          <div>
            <label className={styles.formLabel}>
              Tamanhos disponíveis no modelo ({selectedSizes.length} selecionado(s))
            </label>
            <div className={studioStyles.sizeChipsRow}>
              {modelSpec.sizes.map((size) => {
                const isSelected = selectedSizes.includes(size);
                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => toggleSizeSelection(size)}
                    className={`${studioStyles.sizeChipBtn} ${
                      isSelected ? studioStyles.sizeChipBtnActive : ''
                    }`}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Botões: Aplicar na Grade + Limpar / Nova Cor */}
          <div className={styles.flexRowStart} style={{ marginTop: '4px', gap: '8px' }}>
            <button
              type="button"
              disabled={savingGrid || !artworkImageUrl}
              onClick={handleApplyToMixAndSaveGrid}
              className={styles.btnPrimary}
            >
              {savingGrid
                ? 'Gerando Mockups & Gravando Grade...'
                : `Aplicar no Mix & Gerar Grade (${totalVariationsPreview} variações)`}
            </button>

            <button
              type="button"
              disabled={savingGrid}
              onClick={handleResetForNewColor}
              className={styles.btnSecondary}
              title="Limpa o palco e avança para configurar uma nova cor de camiseta"
            >
              Limpar / Nova Cor
            </button>
          </div>

          {statusMsg && <div className={studioStyles.stepMeta}>{statusMsg}</div>}
        </div>
      </div>
    </div>
  );
}
