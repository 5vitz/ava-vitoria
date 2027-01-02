'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import Link from 'next/link';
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
import {
  SUPPLIER_STUDIO_TEMPLATES,
  getSupplierTemplateById,
} from '@/lib/supplierTemplates';
import type { SavedAppliedMockup } from '@/app/api/admin/product-grid/route';
import LayerPanel from './studio/LayerPanel';
import {
  StudioLayer,
  StudioLayersBySide,
  createEmptyLayersBySide,
  createImageLayer,
  createTextLayer,
  duplicateStudioLayer,
} from '@/lib/studio/layerTypes';
import {
  computeAnchorForCorner,
  computeRectFromAspect,
  computeResizedPlacement,
  hitTestCornerHandle,
  isPointInsideBox,
} from '@/lib/studio/layerGeometry';
import {
  ensureStudioGoogleFont,
  rasterizeImageLayer,
  rasterizeTextLayer,
} from '@/lib/studio/layerRenderer';
import {
  upscaleImageTo300DpiDataUrl,
  extractTransparentPngOnCanvas,
  smoothImageEdgesDataUrl,
  convertImageToHighContrastBwDataUrl,
} from '@/lib/studio/imageProcessing';
import { saveCanvasPngWithPicker } from '@/lib/studio/studioImageExport';
import {
  LiveA3PreviewPayload,
  LayerColorTint,
  LogoLayerState,
  ActiveStudioLayer,
  StudioMode,
  BlendModeOption,
  ArtisticBgOption,
  ArtisticGarmentAsset,
  BLEND_MODE_OPTIONS,
  CANVAS_W,
  CANVAS_H,
  CANVAS_DPR,
  ZOOM_STEPS,
  OFFICIAL_AVA_LOGO_URL,
  ARTISTIC_GARMENT_SCALE,
  EDITORIAL_ESTONADA_MODEL_PHOTOS,
  EDITORIAL_MODEL_PRESETS,
  getEditorialModelPreset,
  applyEdgeFadeMask,
  computeUnionRect,
  hslToRgb,
  getSpectrumBandName,
  prepareEditorialPhotoAssets,
  prepareArtisticGarmentAssets,
  buildDisplacedLayerCanvas,
  drawGarmentBase,
  renderTintedTechnicalGarment,
} from '@/lib/studio/studioCanvasPhysics';

export type { LiveA3PreviewPayload };

interface AvaMockupStudioProps {
  collectionName: string;
  artworkId: string;
  artworkCode: string;
  artworkTitle: string;
  artType: PrimaryArtType;
  artworkImageUrl: string;
  backArtworkImageUrl?: string;
  incomingOverlay?: { id: string; frontUrl?: string; backUrl?: string } | null;
  sha256Hash: string;
  juridicoStatus: 'PENDING' | 'SENT' | 'REGISTERED_OTS';
  activeMixModelIds: string[];
  onGridSaved: (items: ProductGridItem[], message: string) => void;
  onLiveA3Preview?: (preview: LiveA3PreviewPayload | null) => void;
  exportA3PngRef?: React.MutableRefObject<(() => void) | null>;
  onRegisterBlockchain?: (payload: {
    compositionDataUrl: string;
    side: 'front' | 'back';
  }) => Promise<void> | void;
  registeringBlockchain?: boolean;
  onRestoreMockupIdentity?: (info: { artworkTitle: string; artworkCode: string }) => void;
  identityPanelSlot?: React.ReactNode;
  layerCreationSlot?: React.ReactNode;
  aiTreatmentSlot?: React.ReactNode;
  onRequireArtworkName?: () => void;
  onBaseArtUrlUpdated?: (nextUrl: string) => void;
}


export default function AvaMockupStudio({
  collectionName,
  artworkId,
  artworkCode,
  artworkTitle,
  artType,
  artworkImageUrl,
  backArtworkImageUrl,
  incomingOverlay,
  sha256Hash,
  juridicoStatus,
  activeMixModelIds,
  onGridSaved,
  onLiveA3Preview,
  exportA3PngRef,
  onRegisterBlockchain,
  registeringBlockchain,
  onRestoreMockupIdentity,
  identityPanelSlot,
  layerCreationSlot,
  aiTreatmentSlot,
  onRequireArtworkName,
  onBaseArtUrlUpdated,
}: AvaMockupStudioProps) {
  // Template de Fornecedor (Altura, Largura, Resolução e Área Útil)
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>(
    SUPPLIER_STUDIO_TEMPLATES[0].id
  );
  const supplierTemplate = getSupplierTemplateById(selectedSupplierId);

  // Modelo oficial ativo no Palco: Estonada Prime Vintage (Dimona)
  const availableModels = DIMONA_CATALOG_ITEMS.filter(
    (m) => m.id === 'estonada_prime_tshirt'
  );

  const [selectedModelId, setSelectedModelId] = useState<string>(
    availableModels[0]?.id || 'estonada_prime_tshirt'
  );
  const selectedModel =
    DIMONA_CATALOG_ITEMS.find((m) => m.id === selectedModelId) || availableModels[0];
  const modelSpec = getDimonaModelSpec(selectedModelId);

  const [studioMode, setStudioMode] = useState<StudioMode>('technical');
  // Controle explícito de lados na aprovação/Grade: Só Frente vs. Frente e Costas
  const [printSidesMode, setPrintSidesMode] = useState<'front_only' | 'front_and_back'>('front_only');
  // Cards expansíveis da lateral do Palco (regra geral: sempre iniciam recolhidos · abertura livre · 4 Cards)
  const [expandedCards, setExpandedCards] = useState<{
    identity: boolean;
    layers: boolean;
    appearance: boolean;
    grade: boolean;
  }>({
    identity: false,
    layers: false,
    appearance: false,
    grade: false,
  });
  const toggleStudioCard = useCallback(
    (cardKey: 'identity' | 'layers' | 'appearance' | 'grade') => {
      setExpandedCards((prev) => {
        const willOpen = !prev[cardKey];
        return {
          identity: willOpen && cardKey === 'identity',
          layers: willOpen && cardKey === 'layers',
          appearance: willOpen && cardKey === 'appearance',
          grade: willOpen && cardKey === 'grade',
        };
      });
    },
    []
  );
  const [treatingLayerAction, setTreatingLayerAction] = useState<
    null | 'remove_bg_ai' | 'smooth_edges' | 'bw_high_contrast' | 'upscale_300dpi'
  >(null);
  const [finalApprovedSignature, setFinalApprovedSignature] = useState<string | null>(null);
  const [showIntermediatePicker, setShowIntermediatePicker] = useState(false);
  const [hasUnsavedStageChanges, setHasUnsavedStageChanges] = useState(false);
  const lastSavedIntermediateSigRef = useRef<string>('');
  const skipNextAutoSaveRef = useRef<boolean>(false);
  const autoSaveInFlightRef = useRef<boolean>(false);

  // Gate de Nome Obrigatório: impede importar imagem ou adicionar camada antes de nomear a Obra
  const ensureObraNamedBeforeImport = useCallback((): boolean => {
    const trimmed = (artworkTitle || '').trim();
    if (trimmed.length < 2 || /^sem\s*nome$/i.test(trimmed)) {
      window.alert(
        'Nomeie a Obra no Card "1 · Nome & Modelo" antes de importar imagens ou adicionar camadas no Palco.'
      );
      setExpandedCards({
        identity: true,
        layers: false,
        appearance: false,
        grade: false,
      });
      onRequireArtworkName?.();
      return false;
    }
    return true;
  }, [artworkTitle, onRequireArtworkName]);
  const [selectedEditorialModelId, setSelectedEditorialModelId] = useState<string>(
    EDITORIAL_MODEL_PRESETS[0].id
  );
  const [stageAspect, setStageAspect] = useState<'9:16' | '1:1'>('9:16');
  const stageLogicalH = stageAspect === '1:1' ? CANVAS_W : CANVAS_H;
  const [activeSide, setActiveSide] = useState<'front' | 'back'>('front');
  const [activeLayer, setActiveLayer] = useState<ActiveStudioLayer>('art');
  const [showRedGuide, setShowRedGuide] = useState<boolean>(true);
  // Parâmetros exclusivos do Modo Artístico (Photoshop: Displacement + Luz & Sombra + Mesclagem por Camada)
  const [artBlendMode, setArtBlendMode] = useState<BlendModeOption>('source-over');
  const [logoBlendMode, setLogoBlendMode] = useState<BlendModeOption>('source-over');
  const [displacementStrength, setDisplacementStrength] = useState<number>(48);
  const [fabricShading, setFabricShading] = useState<number>(58);
  const [inkOpacity, setInkOpacity] = useState<number>(94);
  const [artisticBg, setArtisticBg] = useState<ArtisticBgOption>('offwhite');
  const [showNeckLabel, setShowNeckLabel] = useState<boolean>(true);
  const neckLabelImgRef = useRef<HTMLImageElement | null>(null);
  const [isDraggingFileOver, setIsDraggingFileOver] = useState<boolean>(false);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [previewColor, setPreviewColor] = useState<DimonaColorOption>(modelSpec.colors[0]);
  const [selectedColorCodes, setSelectedColorCodes] = useState<string[]>([
    modelSpec.colors[0]?.code || 'PRT',
  ]);
  const [selectedSizes, setSelectedSizes] = useState<string[]>(modelSpec.sizes);

  // Camada 2 — Logo da Marca (independente para Frente e Costas)
  const [logoLayers, setLogoLayers] = useState<{
    front: LogoLayerState | null;
    back: LogoLayerState | null;
  }>({ front: null, back: null });
  const logoImgRefs = useRef<{
    front: HTMLImageElement | null;
    back: HTMLImageElement | null;
  }>({ front: null, back: null });
  const [logoTick, setLogoTick] = useState(0);

  // Motor Multicamadas Desacoplado (N Imagens + N Textos Editáveis por lado)
  const [extraLayersBySide, setExtraLayersBySide] = useState<StudioLayersBySide>(
    createEmptyLayersBySide
  );
  // Posição Z-index da Camada BASE (Arte Principal) na pilha de cada lado (0 = fundo, length = frente de tudo)
  const [baseLayerIndexBySide, setBaseLayerIndexBySide] = useState<{ front: number; back: number }>({
    front: 0,
    back: 0,
  });
  // Snapshot reversível de Unificar Camadas por lado (deletado automaticamente ao clicar em Desunificar)
  type PreFlattenSideSnapshot = {
    artworkImageUrl: string;
    placementSide: { xPercent: number; yPercent: number; scalePercent: number; enabled: boolean };
    extraLayers: StudioLayer[];
    baseLayerIndex: number;
    logoLayer: LogoLayerState | null;
    artColorTint: LayerColorTint;
    artOpacity: number;
    artEdgeFrameCm: number;
    artEdgeFeather: number;
    artBlendMode: BlendModeOption;
  };
  const [preFlattenSnapshotBySide, setPreFlattenSnapshotBySide] = useState<{
    front: PreFlattenSideSnapshot | null;
    back: PreFlattenSideSnapshot | null;
  }>({ front: null, back: null });
  const unifiedUrlBySideRef = useRef<{ front: string | null; back: string | null }>({
    front: null,
    back: null,
  });
  const [selectedExtraLayerId, setSelectedExtraLayerId] = useState<string | null>(null);
  // Multi-seleção de camadas (checkbox ☑ estilo Figma/Photoshop — move e redimensiona em conjunto sem achatar!)
  const [checkedLayerIdsBySide, setCheckedLayerIdsBySide] = useState<{ front: string[]; back: string[] }>({
    front: [],
    back: [],
  });
  const activeCheckedIds = checkedLayerIdsBySide[activeSide] || [];
  const extraLayerImgsRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const extraLayerCacheRef = useRef<Map<string, HTMLCanvasElement | HTMLImageElement>>(new Map());
  const [extraLayersTick, setExtraLayersTick] = useState(0);

  const selectedExtraLayer =
    (extraLayersBySide[activeSide] || []).find((l) => l.id === selectedExtraLayerId) || null;
  const hasAnyExtraLayers =
    extraLayersBySide.front.length > 0 || extraLayersBySide.back.length > 0;

  // Variações Adaptativas da Arte + Espectro Total (recorte/suavização agora ficam na sessão Tratamento)
  const [artVariantMode, setArtVariantMode] = useState<'AUTO' | 'LIGHT_BG' | 'DARK_BG' | 'SPECIAL'>('AUTO');
  const [artColorTint, setArtColorTint] = useState<LayerColorTint>(null);
  const [artOpacity, setArtOpacity] = useState<number>(100);
  const [artEdgeFrameCm, setArtEdgeFrameCm] = useState<number>(0);
  const [artEdgeFeather, setArtEdgeFeather] = useState<number>(0);
  const edgeFadeArtCacheRef = useRef<{ key: string; canvas: HTMLCanvasElement } | null>(null);
  const [removeLightBg, setRemoveLightBg] = useState<boolean>(false);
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

  const processedArtCacheRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const tintedArtCacheRef = useRef<{ key: string; canvas: HTMLCanvasElement } | null>(null);
  const processedLogoCacheRef = useRef<Map<string, HTMLCanvasElement>>(new Map());

  useEffect(() => {
    processedArtCacheRef.current.clear();
    tintedArtCacheRef.current = null;
  }, [artworkImageUrl, removeLightBg, invertDarkBgArt, specialArtTick]);

  useEffect(() => {
    processedLogoCacheRef.current.clear();
  }, [
    logoTick,
    logoLayers.front?.src,
    logoLayers.back?.src,
    logoLayers.front?.autoContrast,
    logoLayers.back?.autoContrast,
    logoLayers.front?.colorTint,
    logoLayers.back?.colorTint,
  ]);

  // Aplica tingimento do Espectro Total com calibração perceptual (funciona igual em frases planas e pinturas com volume)
  const applyArtTintOnCanvas = useCallback(
    (source: HTMLCanvasElement, baseKey: string, tint: LayerColorTint): HTMLCanvasElement => {
      if (tint === null) return source;
      const tintKey = `${baseKey}__tint_${tint}`;
      if (tintedArtCacheRef.current?.key === tintKey) {
        return tintedArtCacheRef.current.canvas;
      }
      const out = document.createElement('canvas');
      out.width = source.width;
      out.height = source.height;
      const ctx = out.getContext('2d');
      if (!ctx) return source;
      ctx.drawImage(source, 0, 0);
      const imgData = ctx.getImageData(0, 0, out.width, out.height);
      const d = imgData.data;

      // Analisa a faixa real de luminância para distinguir tipografia/arte plana de pintura com volume
      let minLum = 1;
      let maxLum = 0;
      let solidCount = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 40) continue;
        const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        if (lum < minLum) minLum = lum;
        if (lum > maxLum) maxLum = lum;
        solidCount++;
      }
      const lumRange = solidCount > 0 ? maxLum - minLum : 0;
      const isFlatArtwork = lumRange < 0.28;

      // Calibração perceptual de luminosidade/saturação por faixa do espectro (evita azul escuro/morto e amarelo amarronzado)
      const hueNorm = typeof tint === 'number' ? ((tint % 360) + 360) % 360 : 0;
      const spectrumSat = hueNorm >= 42 && hueNorm <= 74 ? 0.98 : 0.94;
      const spectrumBaseL =
        hueNorm >= 205 && hueNorm <= 278
          ? 0.58
          : hueNorm >= 42 && hueNorm <= 74
            ? 0.54
            : 0.52;

      for (let i = 0; i < d.length; i += 4) {
        const a = d[i + 3];
        if (a === 0) continue;
        const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        const normLum = lumRange > 0.01 ? Math.max(0, Math.min(1, (lum - minLum) / lumRange)) : 0.5;

        if (tint === 'WHITE') {
          const v = isFlatArtwork ? 250 : Math.round(208 + normLum * 47);
          d[i] = v;
          d[i + 1] = v;
          d[i + 2] = v;
        } else if (tint === 'BLACK') {
          const v = isFlatArtwork ? 14 : Math.round(12 + normLum * 76);
          d[i] = v;
          d[i + 1] = v;
          d[i + 2] = v;
        } else {
          const targetL = isFlatArtwork
            ? spectrumBaseL
            : Math.max(0.24, Math.min(0.82, spectrumBaseL - 0.24 + normLum * 0.52));
          const [nr, ng, nb] = hslToRgb(hueNorm, spectrumSat, targetL);
          d[i] = nr;
          d[i + 1] = ng;
          d[i + 2] = nb;
        }
      }
      ctx.putImageData(imgData, 0, 0);
      tintedArtCacheRef.current = { key: tintKey, canvas: out };
      return out;
    },
    []
  );

  const mipmapCacheRef = useRef<
    WeakMap<HTMLImageElement | HTMLCanvasElement, Map<number, HTMLCanvasElement>>
  >(new WeakMap());

  // Downsampling progressivo em degraus de 50% (Mipmap 2× com cache WeakMap) para nitidez de Photoshop no Canvas 2D
  const getCrispDrawableForWidth = useCallback(
    (
      source: HTMLImageElement | HTMLCanvasElement,
      targetLogicalW: number
    ): HTMLImageElement | HTMLCanvasElement => {
      const srcW = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
      const srcH = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
      if (srcW <= 0 || srcH <= 0) return source;
      const desiredW = Math.max(64, Math.round(targetLogicalW * CANVAS_DPR));
      if (srcW <= desiredW * 1.65) return source;

      // Degrau de potência de 2 acima de desiredW (ex.: 2400 -> 1200 -> 600)
      let bucketW = srcW;
      while (bucketW * 0.5 >= desiredW * 1.15) {
        bucketW = Math.round(bucketW * 0.5);
      }
      if (bucketW >= srcW) return source;

      let perSource = mipmapCacheRef.current.get(source);
      if (!perSource) {
        perSource = new Map<number, HTMLCanvasElement>();
        mipmapCacheRef.current.set(source, perSource);
      }
      const cached = perSource.get(bucketW);
      if (cached) return cached;

      let cur: HTMLImageElement | HTMLCanvasElement = source;
      let curW = srcW;
      let curH = srcH;
      while (curW > bucketW) {
        const nextW = Math.max(bucketW, Math.round(curW * 0.5));
        const nextH = Math.max(1, Math.round((curH / curW) * nextW));
        const stepCanvas = document.createElement('canvas');
        stepCanvas.width = nextW;
        stepCanvas.height = nextH;
        const stepCtx = stepCanvas.getContext('2d');
        if (!stepCtx) break;
        stepCtx.imageSmoothingEnabled = true;
        stepCtx.imageSmoothingQuality = 'high';
        stepCtx.drawImage(cur, 0, 0, curW, curH, 0, 0, nextW, nextH);
        cur = stepCanvas;
        curW = nextW;
        curH = nextH;
      }
      if (cur instanceof HTMLCanvasElement) {
        perSource.set(bucketW, cur);
      }
      return cur;
    },
    []
  );

  // Processa a Camada 1 (Arte) com Auto-Trim + Suavização de Borda (Alpha Feathering & Decontamination)
  const getProcessedArtSource = useCallback(
    (profile: 'LIGHT_BG' | 'DARK_BG' | 'SPECIAL'): HTMLImageElement | HTMLCanvasElement | null => {
      const baseImg =
        profile === 'SPECIAL' && specialArtImgRef.current
          ? specialArtImgRef.current
          : loadedImgRef.current;
      if (!baseImg || baseImg.naturalWidth === 0) return null;

      const cacheKey = `${profile}_${removeLightBg ? 1 : 0}_${invertDarkBgArt ? 1 : 0}_${specialArtTick}`;
      const applyPostEffects = (
        src: HTMLCanvasElement,
        baseCacheKey: string
      ): HTMLCanvasElement | HTMLImageElement => {
        const tinted = applyArtTintOnCanvas(src, baseCacheKey, artColorTint);
        if (artEdgeFrameCm <= 0 && artEdgeFeather <= 0) return tinted;
        const edgeKey = `${baseCacheKey}_${artColorTint ?? 'ORIG'}_F${artEdgeFrameCm.toFixed(1)}_D${artEdgeFeather}`;
        if (edgeFadeArtCacheRef.current?.key === edgeKey) {
          return edgeFadeArtCacheRef.current.canvas;
        }
        const masked = applyEdgeFadeMask(tinted, {
          frameCm: artEdgeFrameCm,
          featherPercent: artEdgeFeather,
        });
        if (masked instanceof HTMLCanvasElement) {
          edgeFadeArtCacheRef.current = { key: edgeKey, canvas: masked };
        }
        return masked;
      };

      const cached = processedArtCacheRef.current.get(cacheKey);
      if (cached) return applyPostEffects(cached, cacheKey);

      const shouldInvert = profile === 'DARK_BG' && invertDarkBgArt;
      const shouldKnockout = removeLightBg && profile !== 'SPECIAL';

      try {
        const w = Math.min(baseImg.naturalWidth, 2400);
        const h = Math.round((baseImg.naturalHeight / baseImg.naturalWidth) * w);
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const cCtx = c.getContext('2d');
        if (!cCtx) return baseImg;
        cCtx.drawImage(baseImg, 0, 0, w, h);
        const imgData = cCtx.getImageData(0, 0, w, h);
        const d = imgData.data;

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

        let minX = w;
        let minY = h;
        let maxX = 0;
        let maxY = 0;

        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            let a = d[i + 3];
            if (a === 0) continue;
            let r = d[i];
            let g = d[i + 1];
            let b = d[i + 2];

            if (shouldKnockout && hasLightSolidBg) {
              const dist = Math.abs(r - avgR) + Math.abs(g - avgG) + Math.abs(b - avgB);
              if (dist <= 30) {
                d[i + 3] = 0;
                continue;
              } else if (dist < 105) {
                // Curva suave (smoothstep) + descontaminação de halo branco nas bordas
                const t = (dist - 30) / 75;
                const smoothAlpha = t * t * (3 - 2 * t);
                a = Math.round(smoothAlpha * a);
                d[i + 3] = a;
                if (smoothAlpha > 0.12) {
                  r = Math.max(0, Math.min(255, Math.round((r - avgR * (1 - smoothAlpha)) / smoothAlpha)));
                  g = Math.max(0, Math.min(255, Math.round((g - avgG * (1 - smoothAlpha)) / smoothAlpha)));
                  b = Math.max(0, Math.min(255, Math.round((b - avgB * (1 - smoothAlpha)) / smoothAlpha)));
                  d[i] = r;
                  d[i + 1] = g;
                  d[i + 2] = b;
                }
              }
            }

            if (shouldInvert) {
              d[i] = 255 - d[i];
              d[i + 1] = 255 - d[i + 1];
              d[i + 2] = 255 - d[i + 2];
            }

            if (a > 24) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }

        // Filtro de Suavização de Bordas (Gaussian Alpha 3×3 somente no contorno, preservando 100% do miolo)
        if (shouldKnockout && hasLightSolidBg && maxX > minX && maxY > minY) {
          const alphaCopy = new Uint8Array(w * h);
          for (let idx = 0; idx < w * h; idx++) {
            alphaCopy[idx] = d[idx * 4 + 3];
          }
          const yStart = Math.max(1, minY - 1);
          const yEnd = Math.min(h - 2, maxY + 1);
          const xStart = Math.max(1, minX - 1);
          const xEnd = Math.min(w - 2, maxX + 1);

          for (let y = yStart; y <= yEnd; y++) {
            for (let x = xStart; x <= xEnd; x++) {
              const p = y * w + x;
              const centerA = alphaCopy[p];
              const aNW = alphaCopy[p - w - 1];
              const aN = alphaCopy[p - w];
              const aNE = alphaCopy[p - w + 1];
              const aW = alphaCopy[p - 1];
              const aE = alphaCopy[p + 1];
              const aSW = alphaCopy[p + w - 1];
              const aS = alphaCopy[p + w];
              const aSE = alphaCopy[p + w + 1];

              // Só suaviza pixels de borda (onde há transição entre transparente e opaco)
              const minNeigh = Math.min(centerA, aNW, aN, aNE, aW, aE, aSW, aS, aSE);
              const maxNeigh = Math.max(centerA, aNW, aN, aNE, aW, aE, aSW, aS, aSE);
              if (minNeigh === maxNeigh) continue;

              const blurred = Math.round(
                (aNW + aNE + aSW + aSE + (aN + aS + aW + aE) * 2 + centerA * 4) / 16
              );
              // Leve contração de halo branco (choking) nos pixels quase transparentes
              const finalA = blurred < 28 ? 0 : blurred < 230 ? Math.max(0, Math.round((blurred - 18) * 1.08)) : blurred;
              d[p * 4 + 3] = Math.min(255, finalA);
            }
          }
        }

        cCtx.putImageData(imgData, 0, 0);

        const cropW = maxX - minX + 1;
        const cropH = maxY - minY + 1;
        if (cropW >= 16 && cropH >= 16 && (minX > 2 || minY > 2 || maxX < w - 3 || maxY < h - 3)) {
          const pad = 2;
          const sx = Math.max(0, minX - pad);
          const sy = Math.max(0, minY - pad);
          const sw = Math.min(w - sx, cropW + pad * 2);
          const sh = Math.min(h - sy, cropH + pad * 2);
          const trimmed = document.createElement('canvas');
          trimmed.width = sw;
          trimmed.height = sh;
          const tCtx = trimmed.getContext('2d');
          if (tCtx) {
            tCtx.drawImage(c, sx, sy, sw, sh, 0, 0, sw, sh);
            processedArtCacheRef.current.set(cacheKey, trimmed);
            return applyPostEffects(trimmed, cacheKey);
          }
        }

        processedArtCacheRef.current.set(cacheKey, c);
        return applyPostEffects(c, cacheKey);
      } catch {
        return baseImg;
      }
    },
    [invertDarkBgArt, removeLightBg, specialArtTick, artColorTint, artEdgeFrameCm, artEdgeFeather, applyArtTintOnCanvas]
  );

  // Processa a Camada 2 (Logo da Marca): Auto-Trim + Espectro Total ou contraste automático Preto/Branco
  const getProcessedLogoSource = useCallback(
    (side: 'front' | 'back', colorHex: string): HTMLImageElement | HTMLCanvasElement | null => {
      const cfg = logoLayers[side];
      const baseImg = logoImgRefs.current[side];
      if (!cfg || !baseImg || baseImg.naturalWidth === 0) return null;

      const darkGarment = isHexDark(colorHex);
      const tintTag = cfg.colorTint !== undefined && cfg.colorTint !== null ? `T${cfg.colorTint}` : 'NONE';
      const cacheKey = `${side}_${cfg.src.slice(0, 40)}_${tintTag}_${cfg.autoContrast ? (darkGarment ? 'W' : 'B') : 'ORIG'}_${logoTick}`;
      const cached = processedLogoCacheRef.current.get(cacheKey);
      if (cached) return cached;

      try {
        const w = Math.min(Math.max(baseImg.naturalWidth, 400), 1200);
        const h = Math.round((baseImg.naturalHeight / baseImg.naturalWidth) * w);
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const cCtx = c.getContext('2d');
        if (!cCtx) return baseImg;
        cCtx.clearRect(0, 0, w, h);
        cCtx.drawImage(baseImg, 0, 0, w, h);

        const imgData = cCtx.getImageData(0, 0, w, h);
        const d = imgData.data;

        // Se a logo vier com fundo branco sólido (JPG/PNG sem transparência), remove o fundo branco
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
        const hasWhiteBg = avgA > 200 && avgR > 220 && avgG > 220 && avgB > 220;

        // Cor sólida alvo da Logo (se escolhida no Espectro Total / Branco / Preto)
        let solidRgb: [number, number, number] | null = null;
        if (cfg.colorTint === 'WHITE') {
          solidRgb = [255, 255, 255];
        } else if (cfg.colorTint === 'BLACK') {
          solidRgb = [12, 12, 14];
        } else if (typeof cfg.colorTint === 'number') {
          const hueNorm = ((cfg.colorTint % 360) + 360) % 360;
          const sat = hueNorm >= 42 && hueNorm <= 74 ? 0.98 : 0.94;
          const light =
            hueNorm >= 205 && hueNorm <= 278
              ? 0.58
              : hueNorm >= 42 && hueNorm <= 74
                ? 0.54
                : 0.52;
          solidRgb = hslToRgb(hueNorm, sat, light);
        } else if (cfg.autoContrast) {
          solidRgb = darkGarment ? [255, 255, 255] : [12, 12, 14];
        }

        let minX = w;
        let minY = h;
        let maxX = 0;
        let maxY = 0;

        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            let a = d[i + 3];
            if (a === 0) continue;

            if (hasWhiteBg) {
              const dist = Math.abs(d[i] - avgR) + Math.abs(d[i + 1] - avgG) + Math.abs(d[i + 2] - avgB);
              if (dist <= 35) {
                d[i + 3] = 0;
                continue;
              } else if (dist < 95) {
                const t = (dist - 35) / 60;
                a = Math.round(t * a);
                d[i + 3] = a;
              }
            }

            if (solidRgb) {
              d[i] = solidRgb[0];
              d[i + 1] = solidRgb[1];
              d[i + 2] = solidRgb[2];
            }

            if (a > 16) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }

        cCtx.putImageData(imgData, 0, 0);

        const cropW = maxX - minX + 1;
        const cropH = maxY - minY + 1;
        if (cropW >= 8 && cropH >= 8 && (minX > 2 || minY > 2 || maxX < w - 3 || maxY < h - 3)) {
          const pad = 2;
          const sx = Math.max(0, minX - pad);
          const sy = Math.max(0, minY - pad);
          const sw = Math.min(w - sx, cropW + pad * 2);
          const sh = Math.min(h - sy, cropH + pad * 2);
          const trimmed = document.createElement('canvas');
          trimmed.width = sw;
          trimmed.height = sh;
          const tCtx = trimmed.getContext('2d');
          if (tCtx) {
            tCtx.drawImage(c, sx, sy, sw, sh, 0, 0, sw, sh);
            processedLogoCacheRef.current.set(cacheKey, trimmed);
            return trimmed;
          }
        }

        processedLogoCacheRef.current.set(cacheKey, c);
        return c;
      } catch {
        return baseImg;
      }
    },
    [logoLayers, logoTick]
  );

  // Carrega uma imagem de Logo na Camada 2 do lado ativo
  const applyLogoToSide = useCallback(
    (
      side: 'front' | 'back',
      src: string,
      opts?: { xPercent?: number; yPercent?: number; scalePercent?: number; autoContrast?: boolean }
    ) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        logoImgRefs.current[side] = img;
        setLogoLayers((prev) => ({
          ...prev,
          [side]: {
            src,
            xPercent: opts?.xPercent ?? (side === 'back' ? 50 : 28),
            yPercent: opts?.yPercent ?? (side === 'back' ? 10 : 18),
            scalePercent: opts?.scalePercent ?? 26,
            autoContrast: opts?.autoContrast ?? true,
          },
        }));
        setActiveLayer('logo');
        setSelectedExtraLayerId(null);
        setLogoTick((t) => t + 1);
        setStatusMsg(`Logo da marca aplicada (${side === 'front' ? 'Frente' : 'Costas'}). Arraste ou ajuste pelos 4 cantos.`);
        canvasRef.current?.focus();
      };
      img.src = src;
    },
    []
  );

  // Resolve o Canvas/Imagem rasterizado de uma camada extra (Imagem ou Texto editável) com cache LRU 60 FPS
  const getProcessedExtraLayerSource = useCallback(
    (layer: StudioLayer, colorHex: string): HTMLCanvasElement | HTMLImageElement | null => {
      if (!layer.visible) return null;
      const darkGarment = isHexDark(colorHex);

      if (layer.kind === 'text') {
        const cacheKey = `txt_${layer.id}_${layer.text}_${layer.fontFamily}_${layer.fontWeight}_${layer.uppercase}_${layer.letterSpacing}_${layer.arcCurvature}_${layer.textColor}_${layer.autoContrast}_${layer.colorTint}_${darkGarment}`;
        const cached = extraLayerCacheRef.current.get(cacheKey);
        if (cached) return cached;

        ensureStudioGoogleFont(layer.fontFamily, () => {
          extraLayerCacheRef.current.clear();
          setExtraLayersTick((t) => t + 1);
        });

        const rendered = rasterizeTextLayer(layer, darkGarment);
        if (rendered) {
          if (extraLayerCacheRef.current.size > 64) extraLayerCacheRef.current.clear();
          extraLayerCacheRef.current.set(cacheKey, rendered);
        }
        return rendered;
      }

      // Camada de Imagem
      let img = extraLayerImgsRef.current.get(layer.src);
      if (!img) {
        img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          extraLayerCacheRef.current.clear();
          setExtraLayersTick((t) => t + 1);
        };
        img.src = layer.src;
        extraLayerImgsRef.current.set(layer.src, img);
        return null;
      }
      if (!img.complete || img.naturalWidth === 0) return null;

      const cacheKey = `img_${layer.id}_${layer.src.slice(0, 64)}_${layer.autoContrast}_${layer.colorTint}_${layer.edgeFrameCm || 0}_${layer.edgeFeather || 0}_${darkGarment}`;
      const cached = extraLayerCacheRef.current.get(cacheKey);
      if (cached) return cached;

      const rendered = rasterizeImageLayer(img, layer, darkGarment);
      if (extraLayerCacheRef.current.size > 64) extraLayerCacheRef.current.clear();
      extraLayerCacheRef.current.set(cacheKey, rendered);
      return rendered;
    },
    []
  );

  // Adiciona 1 ou vários arquivos de imagem como camadas independentes no lado ativo
  const handleAddExtraImageFiles = useCallback(
    (files: FileList) => {
      if (!ensureObraNamedBeforeImport()) return;
      const validFiles = Array.from(files).filter((f) => f.type.startsWith('image/'));
      if (validFiles.length === 0) {
        setStatusMsg('Selecione arquivos de imagem válidos (.png, .svg, .webp ou .jpg).');
        return;
      }

      validFiles.forEach((file, idx) => {
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result || '');
          if (!dataUrl) return;
          const cleanName = file.name.replace(/\.[^.]+$/, '').slice(0, 28) || 'Imagem';
          const newLayer = createImageLayer({
            src: dataUrl,
            name: cleanName,
            xPercent: 50,
            yPercent: Math.min(82, 22 + idx * 10),
            scalePercent: 100,
            autoContrast: false,
          });
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            extraLayerImgsRef.current.set(dataUrl, img);
            setExtraLayersTick((t) => t + 1);
          };
          img.src = dataUrl;

          setExtraLayersBySide((prev) => ({
            ...prev,
            [activeSide]: [...prev[activeSide], newLayer],
          }));
          if (activeSide === 'back') setPrintSidesMode('front_and_back');
          setSelectedExtraLayerId(newLayer.id);
        };
        reader.readAsDataURL(file);
      });

      setStatusMsg(
        validFiles.length === 1
          ? `Camada de imagem adicionada (${activeSide === 'front' ? 'Frente' : 'Costas'}).`
          : `${validFiles.length} camadas de imagem adicionadas (${activeSide === 'front' ? 'Frente' : 'Costas'}).`
      );
      canvasRef.current?.focus();
    },
    [activeSide, ensureObraNamedBeforeImport]
  );

  // Adiciona uma nova camada de Texto Editável (reto ou arqueado) direto no Palco
  const handleAddExtraTextLayer = useCallback(() => {
    if (!ensureObraNamedBeforeImport()) return;
    const existingCount = extraLayersBySide[activeSide].length;
    const newLayer = createTextLayer({
      text: 'VIX CITY',
      fontFamily: 'Roboto Slab',
      fontWeight: 900,
      uppercase: true,
      letterSpacing: 8,
      arcCurvature: 0,
      autoContrast: true,
      xPercent: 50,
      yPercent: Math.min(82, 24 + (existingCount % 5) * 12),
      scalePercent: 60,
    });
    ensureStudioGoogleFont(newLayer.fontFamily, () => {
      extraLayerCacheRef.current.clear();
      setExtraLayersTick((t) => t + 1);
    });
    setExtraLayersBySide((prev) => ({
      ...prev,
      [activeSide]: [...prev[activeSide], newLayer],
    }));
    if (activeSide === 'back') setPrintSidesMode('front_and_back');
    setSelectedExtraLayerId(newLayer.id);
    setStatusMsg('Camada de Texto adicionada! Edite o texto, fonte, espaçamento ou arco no painel de Camadas.');
    canvasRef.current?.focus();
  }, [activeSide, extraLayersBySide, ensureObraNamedBeforeImport]);

  const handleUpdateExtraLayer = useCallback(
    (id: string, patch: Partial<StudioLayer>) => {
      extraLayerCacheRef.current.clear();
      setExtraLayersBySide((prev) => ({
        ...prev,
        [activeSide]: prev[activeSide].map((l) =>
          l.id === id ? ({ ...l, ...patch } as StudioLayer) : l
        ),
      }));
    },
    [activeSide]
  );

  const handleDuplicateExtraLayer = useCallback(
    (id: string) => {
      setExtraLayersBySide((prev) => {
        const list = prev[activeSide];
        const target = list.find((l) => l.id === id);
        if (!target) return prev;
        const copy = duplicateStudioLayer(target);
        setSelectedExtraLayerId(copy.id);
        return { ...prev, [activeSide]: [...list, copy] };
      });
      setStatusMsg('Camada duplicada!');
    },
    [activeSide]
  );

  const handleDeleteExtraLayer = useCallback(
    (id: string) => {
    setCheckedLayerIdsBySide((prev) => ({
      ...prev,
      [activeSide]: prev[activeSide].filter((cid) => cid !== id),
    }));
    const curList = extraLayersBySide[activeSide] || [];
    const removedIdx = curList.findIndex((l) => l.id === id);
      setExtraLayersBySide((prev) => ({
        ...prev,
        [activeSide]: prev[activeSide].filter((l) => l.id !== id),
      }));
      if (removedIdx !== -1) {
        setBaseLayerIndexBySide((prev) => {
          const curBase = prev[activeSide] ?? 0;
          const nextBase = removedIdx < curBase ? Math.max(0, curBase - 1) : Math.min(Math.max(0, curList.length - 1), curBase);
          return { ...prev, [activeSide]: nextBase };
        });
      }
      if (selectedExtraLayerId === id) setSelectedExtraLayerId(null);
      setStatusMsg('Camada removida do Palco.');
    },
    [activeSide, extraLayersBySide, selectedExtraLayerId]
  );

  const handleCenterExtraLayer = useCallback(
    (id: string) => {
      handleUpdateExtraLayer(id, { xPercent: 50 });
      setStatusMsg('Camada centralizada horizontalmente.');
    },
    [handleUpdateExtraLayer]
  );

  const handleLogoFile = useCallback(
    (file: File, dropCoords?: { xPercent: number; yPercent: number }) => {
      if (!file.type.startsWith('image/')) {
        setStatusMsg('Envie um arquivo de imagem válido (.svg, .png, .webp ou .jpg) para a Logo.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        if (!dataUrl) return;
        applyLogoToSide(activeSide, dataUrl, {
          xPercent: dropCoords?.xPercent,
          yPercent: dropCoords?.yPercent,
        });
      };
      reader.readAsDataURL(file);
    },
    [activeSide, applyLogoToSide]
  );

  const handleRemoveLogoFromActiveSide = useCallback(() => {
    logoImgRefs.current[activeSide] = null;
    setLogoLayers((prev) => ({ ...prev, [activeSide]: null }));
    setActiveLayer('art');
    setLogoTick((t) => t + 1);
    setStatusMsg(`Logo removida (${activeSide === 'front' ? 'Frente' : 'Costas'}).`);
  }, [activeSide]);

  const handleRemoveArtFromActiveSide = useCallback(() => {
    setPlacement((prev) => ({
      ...prev,
      [activeSide]: { ...prev[activeSide], enabled: false },
    }));
    setActiveLayer(logoLayers[activeSide] ? 'logo' : 'art');
    setStatusMsg(
      `Arte removida (${activeSide === 'front' ? 'Frente' : 'Costas'}). Clique em "+ Reexibir Arte" para restaurar.`
    );
  }, [activeSide, logoLayers]);

  const [placement, setPlacement] = useState<StudioPlacementConfig>({
    front: { xPercent: 50, yPercent: 34, scalePercent: 100, enabled: true },
    back: { xPercent: 50, yPercent: 30, scalePercent: 100, enabled: false },
  });

  const [savingGrid, setSavingGrid] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [canvasCursor, setCanvasCursor] = useState<string>('default');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImgRef = useRef<HTMLImageElement | null>(null);
  const loadedBaseImgCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const baseFrontCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const baseBackCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const artisticFrontAssetRef = useRef<ArtisticGarmentAsset | null>(null);
  const artisticBackAssetRef = useRef<ArtisticGarmentAsset | null>(null);
  const editorialAssetsCacheRef = useRef<Map<string, ArtisticGarmentAsset>>(new Map());
  const lastEditorialAssetRef = useRef<ArtisticGarmentAsset | null>(null);
  const editorialLoadingRef = useRef<Set<string>>(new Set());
  const tintedGarmentCacheRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const snapGuideXRef = useRef<boolean>(false);
  const [baseLoadedTick, setBaseLoadedTick] = useState(0);
  const interactionRef = useRef<{
    mode: 'none' | 'move' | 'resize';
    layer: ActiveStudioLayer;
    extraLayerId?: string;
    corner?: 'nw' | 'ne' | 'sw' | 'se';
    startCanvasX: number;
    startCanvasY: number;
    startXPercent: number;
    startYPercent: number;
    rectW: number;
    rectH: number;
    anchorX: number;
    anchorY: number;
    aspect: number;
    groupInit?: {
      artCx: number;
      artCy: number;
      artW: number;
      logoCx: number;
      logoCy: number;
      logoW: number;
      unionW: number;
      unionH: number;
    };
    multiGroupInit?: {
      unionW: number;
      unionH: number;
      members: Array<{
        id: string;
        kind: 'base' | 'extra';
        cx: number;
        cy: number;
        w: number;
      }>;
    };
  }>({
    mode: 'none',
    layer: 'art',
    startCanvasX: 0,
    startCanvasY: 0,
    startXPercent: 50,
    startYPercent: 34,
    rectW: 100,
    rectH: 100,
    anchorX: 300,
    anchorY: 300,
    aspect: 1,
  });

  // Carrega os Moldes Mestres definitivos AVA (Frente e Costas 9:16 em 2× Retina com recorte limpo + tingimento Estonada)
  useEffect(() => {
    const frontImg = new Image();
    frontImg.crossOrigin = 'anonymous';
    frontImg.onload = () => {
      const asset = prepareArtisticGarmentAssets(frontImg);
      if (asset) {
        baseFrontCanvasRef.current = asset.cutoutCanvas;
        artisticFrontAssetRef.current = asset;
        tintedGarmentCacheRef.current.clear();
        setBaseLoadedTick((t) => t + 1);
      }
    };
    frontImg.src = '/imagens/AvaNovaEra/AVA_Mockup_Mestre_4K_Frente_RGBA.png';

    const backImg = new Image();
    backImg.crossOrigin = 'anonymous';
    backImg.onload = () => {
      const asset = prepareArtisticGarmentAssets(backImg);
      if (asset) {
        baseBackCanvasRef.current = asset.cutoutCanvas;
        artisticBackAssetRef.current = asset;
        tintedGarmentCacheRef.current.clear();
        setBaseLoadedTick((t) => t + 1);
      }
    };
    backImg.src = '/imagens/AvaNovaEra/AVA_Mockup_Mestre_4K_Costas_RGBA.png';

    const labelImg = new Image();
    labelImg.crossOrigin = 'anonymous';
    labelImg.onload = () => {
      neckLabelImgRef.current = labelImg;
      setBaseLoadedTick((t) => t + 1);
    };
    labelImg.src = '/imagens/AMOSTRAS/LOGOS/ETIQUETA_GOLA_AVA_PRATA_300DPI.png';
  }, []);

  // Pré-carrega e mantém em cache as fotos editoriais dos modelos disponíveis para a cor/lado ativos (troca instantânea sem flash do técnico)
  useEffect(() => {
    const colorCode = previewColor.code || 'CHM';
    EDITORIAL_MODEL_PRESETS.forEach((preset) => {
      const resolvedColor = preset.photos[colorCode] ? colorCode : 'CHM';
      const key = `${preset.id}_${resolvedColor}_${activeSide}`;
      if (editorialAssetsCacheRef.current.has(key) || editorialLoadingRef.current.has(key)) return;

      editorialLoadingRef.current.add(key);
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const asset = prepareEditorialPhotoAssets(img);
        if (asset) {
          editorialAssetsCacheRef.current.set(key, asset);
          if (preset.id === selectedEditorialModelId) {
            lastEditorialAssetRef.current = asset;
          }
          setBaseLoadedTick((t) => t + 1);
        }
        editorialLoadingRef.current.delete(key);
      };
      img.onerror = () => {
        editorialLoadingRef.current.delete(key);
      };
      img.src = preset.photos[resolvedColor][activeSide];
    });
  }, [studioMode, selectedEditorialModelId, previewColor.code, activeSide]);

  // Lista de Camisas / Artes Aplicadas Salvas (limite 10 ativas + busca rápida)
  const [effectiveArtworkImageUrl, setEffectiveArtworkImageUrl] = useState<string>(artworkImageUrl);

  const handleMoveBaseLayerOrder = useCallback(
    (direction: 'up' | 'down') => {
      const maxIdx = (extraLayersBySide[activeSide] || []).length;
      setBaseLayerIndexBySide((prev) => {
        const cur = Math.max(0, Math.min(maxIdx, prev[activeSide] ?? 0));
        const next = direction === 'up' ? Math.min(maxIdx, cur + 1) : Math.max(0, cur - 1);
        if (next === cur) return prev;
        return { ...prev, [activeSide]: next };
      });
    },
    [activeSide, extraLayersBySide]
  );

  const handleMoveExtraLayerOrder = useCallback(
    (id: string, direction: 'up' | 'down') => {
      const list = extraLayersBySide[activeSide] || [];
      const idx = list.findIndex((l) => l.id === id);
      if (idx === -1) return;

      const hasBase = Boolean(effectiveArtworkImageUrl && placement[activeSide].enabled);
      const clampedBase = Math.max(0, Math.min(list.length, baseLayerIndexBySide[activeSide] ?? 0));

      // Se a camada extra está imediatamente adjacente à BASE, ela cruza a BASE (como no Photoshop)
      if (hasBase && direction === 'down' && idx === clampedBase) {
        setBaseLayerIndexBySide((prev) => ({
          ...prev,
          [activeSide]: Math.min(list.length, clampedBase + 1),
        }));
        return;
      }
      if (hasBase && direction === 'up' && idx === clampedBase - 1) {
        setBaseLayerIndexBySide((prev) => ({
          ...prev,
          [activeSide]: Math.max(0, clampedBase - 1),
        }));
        return;
      }

      // Caso normal: troca de posição com a camada extra vizinha
      const targetIdx = direction === 'up' ? idx + 1 : idx - 1;
      if (targetIdx < 0 || targetIdx >= list.length) return;
      setExtraLayersBySide((prev) => {
        const nextList = [...prev[activeSide]];
        const curIdx = nextList.findIndex((l) => l.id === id);
        if (curIdx === -1) return prev;
        const swapIdx = direction === 'up' ? curIdx + 1 : curIdx - 1;
        if (swapIdx < 0 || swapIdx >= nextList.length) return prev;
        const [item] = nextList.splice(curIdx, 1);
        nextList.splice(swapIdx, 0, item);
        return { ...prev, [activeSide]: nextList };
      });
    },
    [activeSide, extraLayersBySide, baseLayerIndexBySide, effectiveArtworkImageUrl, placement]
  );
  const [savedMockups, setSavedMockups] = useState<SavedAppliedMockup[]>([]);
  const [savedMockupName, setSavedMockupName] = useState<string>('');
  const [selectedSavedMockupId, setSelectedSavedMockupId] = useState<string>('');
  const [savedMockupSearch, setSavedMockupSearch] = useState<string>('');
  const [savingAppliedMockup, setSavingAppliedMockup] = useState<boolean>(false);
  const skipNextModelResetRef = useRef<boolean>(false);
  const draftHydratedRef = useRef<boolean>(false);

  // Nova instância do site nasce sempre com a bancada limpa (obras salvas são recuperadas via "Camisas Salvas")
  useEffect(() => {
    draftHydratedRef.current = true;
  }, []);

  // Auto-save contínuo da bancada no localStorage (volta idêntico após F5 ou deploy!)
  useEffect(() => {
    if (!draftHydratedRef.current) return;
    try {
      const payload = {
        supplierId: selectedSupplierId,
        modelId: selectedModelId,
        previewColorCode: previewColor?.code,
        selectedColorCodes,
        selectedSizes,
        activeSide,
        placement,
        logoLayers,
        artColorTint,
        removeLightBg,
        showRedGuide,
        savedMockupName,
        updatedAt: Date.now(),
      };
      window.localStorage.setItem('ava_mockup_studio_draft_v1', JSON.stringify(payload));
    } catch {
      // Silencioso se exceder cota do navegador
    }
  }, [
    selectedSupplierId,
    selectedModelId,
    previewColor,
    selectedColorCodes,
    selectedSizes,
    activeSide,
    placement,
    logoLayers,
    artColorTint,
    removeLightBg,
    showRedGuide,
    savedMockupName,
  ]);

  const lastAppliedOverlayIdRef = useRef<string | null>(null);

  useEffect(() => {
    const unifiedForSide = unifiedUrlBySideRef.current[activeSide];
    const sideUrl =
      unifiedForSide ||
      (activeSide === 'back' && backArtworkImageUrl
        ? backArtworkImageUrl
        : artworkImageUrl || backArtworkImageUrl || '');
    processedArtCacheRef.current.clear();
    tintedArtCacheRef.current = null;
    edgeFadeArtCacheRef.current = null;
    setEffectiveArtworkImageUrl(sideUrl);
    // Sempre que uma nova Arte Inicial chega do Tratamento/Origem, garante que ela fique visível e ativa no Palco
    if (artworkImageUrl && !unifiedForSide) {
      setPlacement((prev) =>
        prev.front.enabled
          ? prev
          : { ...prev, front: { ...prev.front, enabled: true } }
      );
      setActiveLayer('art');
      setSelectedExtraLayerId(null);
    }
  }, [artworkImageUrl, backArtworkImageUrl, activeSide]);

  // Nova Arte Inicial chegando invalida qualquer snapshot de unificação anterior
  useEffect(() => {
    unifiedUrlBySideRef.current = { front: null, back: null };
    setPreFlattenSnapshotBySide({ front: null, back: null });
  }, [artworkImageUrl, backArtworkImageUrl]);

  useEffect(() => {
    if (backArtworkImageUrl) {
      setPlacement((prev) => ({
        ...prev,
        front: { ...prev.front, enabled: Boolean(artworkImageUrl) },
        back: { ...prev.back, enabled: true },
      }));
      if (!artworkImageUrl) {
        setActiveSide('back');
      }
    }
  }, [backArtworkImageUrl, artworkImageUrl]);

  useEffect(() => {
    if (!incomingOverlay || !incomingOverlay.id) return;
    if (lastAppliedOverlayIdRef.current === incomingOverlay.id) return;
    lastAppliedOverlayIdRef.current = incomingOverlay.id;

    if (incomingOverlay.frontUrl) {
      applyLogoToSide('front', incomingOverlay.frontUrl, {
        xPercent: 50,
        yPercent: 72,
        scalePercent: 68,
        autoContrast: false,
      });
    }
    if (incomingOverlay.backUrl) {
      applyLogoToSide('back', incomingOverlay.backUrl, {
        xPercent: 50,
        yPercent: 50,
        scalePercent: 74,
        autoContrast: false,
      });
      setPlacement((prev) => ({ ...prev, back: { ...prev.back, enabled: true } }));
      if (!incomingOverlay.frontUrl) {
        setActiveSide('back');
      }
    }
  }, [incomingOverlay, applyLogoToSide]);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/product-grid', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.success && Array.isArray(d.savedMockups)) {
          setSavedMockups(d.savedMockups);
        }
      })
      .catch(() => {});

    const handleCascadeRename = (ev: Event) => {
      const detail = (ev as CustomEvent<{ code: string; name: string; savedMockups?: SavedAppliedMockup[] | null }>).detail;
      if (!detail?.code || !detail?.name) return;
      if (Array.isArray(detail.savedMockups)) {
        setSavedMockups(detail.savedMockups);
      } else {
        setSavedMockups((prev) =>
          prev.map((m) =>
            (m.artworkCode || '').toUpperCase() === detail.code.toUpperCase()
              ? {
                  ...m,
                  artworkTitle: detail.name,
                  name: m.previewColorName ? `${detail.name} · ${m.previewColorName}` : detail.name,
                }
              : m
          )
        );
      }
      setSavedMockupName((prev) => {
        const parts = prev.split(' · ');
        return parts.length > 1 ? `${detail.name} · ${parts.slice(1).join(' · ')}` : detail.name;
      });
    };
    window.addEventListener('ava:artwork-renamed', handleCascadeRename);
    return () => {
      active = false;
      window.removeEventListener('ava:artwork-renamed', handleCascadeRename);
    };
  }, []);

  // Atualiza cores e tamanhos ao trocar o modelo (exceto quando restaurando uma Camisa Salva)
  useEffect(() => {
    if (skipNextModelResetRef.current) {
      skipNextModelResetRef.current = false;
      return;
    }
    const spec = getDimonaModelSpec(selectedModelId);
    setPreviewColor(spec.colors[0]);
    setSelectedColorCodes([spec.colors[0]?.code || 'PRT']);
    setSelectedSizes(spec.sizes);
  }, [selectedModelId]);

  const getPrintBoxForSide = useCallback(
    (side: 'front' | 'back', modeOverride?: StudioMode) => {
      const effectiveMode = modeOverride ?? studioMode;
      if (effectiveMode === 'quadro') {
        // Prancha A3 29×42 cm (razão 29/42) 100% visível dentro do palco (600×740 em 3:4 ou 600×600 em 1:1)
        const topPad = 32;
        const bottomPad = 24;
        const h = Math.max(200, stageLogicalH - topPad - bottomPad);
        const w = Math.round(h * (29 / 42));
        const x = Math.round((CANVAS_W - w) / 2);
        return { x, y: topPad, w, h };
      }
      if (effectiveMode === 'artistic' && modelSpec.garmentSilhouette === 'tshirt') {
        // Proporção exata Dimona A3 (29×42 cm = 0.6905) na escala 5.28 px/cm:
        // 4 dedos (~40px) abaixo da gola (212px -> 252px) e base em 475px (100% dentro do 1:1 de 600px!)
        return side === 'front'
          ? { x: 223, y: 252, w: 154, h: 223 }
          : { x: 223, y: 218, w: 154, h: 223 };
      }
      if (modelSpec.garmentSilhouette === 'cap') return supplierTemplate.boxes.cap[side];
      if (modelSpec.garmentSilhouette === 'cropped') return supplierTemplate.boxes.cropped[side];
      return supplierTemplate.boxes.tshirt[side];
    },
    [studioMode, stageLogicalH, modelSpec.garmentSilhouette, supplierTemplate]
  );

  const computeLayerRect = useCallback(
    (
      box: { x: number; y: number; w: number; h: number },
      source: HTMLImageElement | HTMLCanvasElement,
      cfg: { xPercent: number; yPercent: number; scalePercent: number }
    ) => {
      const srcW = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
      const srcH = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
      const targetW = (box.w * cfg.scalePercent) / 100;
      const aspect = srcW > 0 ? srcH / srcW : 1;
      let targetH = targetW * aspect;
      let finalW = targetW;
      if (targetH > box.h) {
        targetH = box.h;
        finalW = targetH / aspect;
      }
      const cx = box.x + (box.w * cfg.xPercent) / 100;
      const cy = box.y + (box.h * cfg.yPercent) / 100;
      const drawX = Math.max(box.x, Math.min(box.x + box.w - finalW, cx - finalW / 2));
      const drawY = Math.max(box.y, Math.min(box.y + box.h - targetH, cy - targetH / 2));
      return {
        x: drawX,
        y: drawY,
        w: finalW,
        h: targetH,
        cx: drawX + finalW / 2,
        cy: drawY + targetH / 2,
      };
    },
    []
  );

  const drawSelectionHandles = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      rect: { x: number; y: number; w: number; h: number },
      strokeColor: string,
      isActive: boolean
    ) => {
      ctx.save();
      const invZoom = 1 / Math.sqrt(Math.max(1, zoomLevel));
      ctx.strokeStyle = isActive ? strokeColor : 'rgba(113, 113, 122, 0.35)';
      ctx.lineWidth = (isActive ? 1.25 : 1) * invZoom;
      ctx.setLineDash([4 * invZoom, 3 * invZoom]);
      ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
      ctx.setLineDash([]);

      if (isActive) {
        const handleSize = Math.max(5, Math.min(10, 10 * invZoom));
        const half = handleSize / 2;
        const corners = [
          { x: rect.x, y: rect.y },
          { x: rect.x + rect.w, y: rect.y },
          { x: rect.x, y: rect.y + rect.h },
          { x: rect.x + rect.w, y: rect.y + rect.h },
        ];
        for (const pt of corners) {
          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = Math.max(1.2, 2 * invZoom);
          ctx.fillRect(pt.x - half, pt.y - half, handleSize, handleSize);
          ctx.strokeRect(pt.x - half, pt.y - half, handleSize, handleSize);
        }
      }
      ctx.restore();
    },
    [zoomLevel]
  );

  const drawScene = useCallback(
    (
      targetCtx: CanvasRenderingContext2D,
      colorHex: string,
      side: 'front' | 'back',
      renderRedGuide: boolean,
      forceMode?: StudioMode,
      forceColorCode?: string
    ) => {
      const effectiveMode = forceMode ?? studioMode;
      const editorialPreset = getEditorialModelPreset(selectedEditorialModelId);
      const targetColorCode = forceColorCode || previewColor.code;
      const editorialColorKey = editorialPreset.photos[targetColorCode]
        ? targetColorCode
        : 'CHM';
      const editorialAsset =
        effectiveMode === 'artistic' && modelSpec.garmentSilhouette === 'tshirt'
          ? editorialAssetsCacheRef.current.get(`${editorialPreset.id}_${editorialColorKey}_${side}`) || null
          : null;
      if (editorialAsset) {
        lastEditorialAssetRef.current = editorialAsset;
      }
      // No Modo Artístico, evita piscar a camiseta técnica enquanto a foto do modelo termina de baixar
      const artisticAsset =
        editorialAsset ||
        (effectiveMode === 'artistic' && modelSpec.garmentSilhouette === 'tshirt'
          ? lastEditorialAssetRef.current ||
            (side === 'front'
              ? artisticFrontAssetRef.current
              : artisticBackAssetRef.current)
          : null);

      const cutoutBase =
        effectiveMode === 'quadro'
          ? null
          : artisticAsset
            ? artisticAsset.cutoutCanvas
            : modelSpec.garmentSilhouette === 'tshirt'
              ? side === 'front'
                ? baseFrontCanvasRef.current
                : baseBackCanvasRef.current
              : null;

      if (effectiveMode === 'quadro') {
        targetCtx.save();
        targetCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);
        if (renderRedGuide) {
          const cell = 16;
          for (let y = 0; y < CANVAS_H; y += cell) {
            for (let x = 0; x < CANVAS_W; x += cell) {
              targetCtx.fillStyle = ((x / cell + y / cell) % 2 === 0) ? '#E4E4E7' : '#F4F4F5';
              targetCtx.fillRect(x, y, cell, cell);
            }
          }
        }
        targetCtx.restore();
      } else if (cutoutBase) {
        targetCtx.save();
        targetCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);
        if (artisticAsset?.isEditorialPhoto) {
          // Foto editorial real do modelo AVA: desenha direto sem tingir e sem sobrepor etiqueta
          targetCtx.drawImage(cutoutBase, 0, 0, CANVAS_W, CANVAS_H);
          targetCtx.restore();
        } else {
        if (effectiveMode === 'artistic') {
          if (artisticBg === 'offwhite') {
            targetCtx.fillStyle = '#FEFCF5';
            targetCtx.fillRect(0, 0, CANVAS_W, CANVAS_H);
          } else if (artisticBg === 'white') {
            targetCtx.fillStyle = '#FFFFFF';
            targetCtx.fillRect(0, 0, CANVAS_W, CANVAS_H);
          }
          // Se artisticBg === 'transparent', mantém fundo 100% transparente
        } else {
          targetCtx.fillStyle = renderRedGuide ? '#F7F7FA' : '#FFFFFF';
          targetCtx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        }

        const isStoneWashModel = selectedModelId.startsWith('estonada');
        const tintKey = `${effectiveMode}_${side}_${colorHex}_${isStoneWashModel ? 'sw' : 'std'}_${baseLoadedTick}`;
        let tinted = tintedGarmentCacheRef.current.get(tintKey);
        if (!tinted) {
          const built = renderTintedTechnicalGarment(cutoutBase, colorHex, {
            isStoneWash: isStoneWashModel,
            isDark: isHexDark(colorHex),
            isArtisticFallback: effectiveMode === 'artistic',
          });
          if (built) {
            tinted = built;
            if (tintedGarmentCacheRef.current.size > 32) {
              tintedGarmentCacheRef.current.clear();
            }
            tintedGarmentCacheRef.current.set(tintKey, tinted);
          }
        }
        targetCtx.drawImage(tinted || cutoutBase, 0, 0, CANVAS_W, CANVAS_H);

        // Etiqueta Interna Silkada na Gola (Kit único Dimona ≤ 8×8 cm em Cinza Prata #BDBDBD — visível no escuro e sutil no claro)
        if (side === 'front' && showNeckLabel && modelSpec.garmentSilhouette === 'tshirt' && !artisticAsset?.isEditorialPhoto) {
          const labelImg = neckLabelImgRef.current;
          if (labelImg && labelImg.naturalWidth > 0) {
            const labelCx = CANVAS_W / 2;
            const logoW = 44; // ~6.5 cm na escala real da Estonada G (dentro do limite oficial Dimona 8×8 cm)
            const logoH = logoW * (labelImg.naturalHeight / labelImg.naturalWidth);
            const labelTopY = 104;

            targetCtx.save();
            targetCtx.globalAlpha = isHexDark(colorHex) ? 0.86 : 0.72;
            targetCtx.drawImage(labelImg, labelCx - logoW / 2, labelTopY, logoW, logoH);
            targetCtx.restore();
          }
        }

        targetCtx.restore();
        }
      } else {
        drawGarmentBase(targetCtx, colorHex, modelSpec.garmentSilhouette, side);
      }

      const box = getPrintBoxForSide(side, effectiveMode);
      const sideCfg = placement[side];

      // Helper para desenhar uma camada no modo Técnico ou Artístico (Displacement 3× Retina + Blend Mode + Luz/Sombra)
      const drawLayerWithPhysics = (
        source: HTMLImageElement | HTMLCanvasElement,
        rect: { x: number; y: number; w: number; h: number },
        blendMode: BlendModeOption,
        layerOpacityPercent = 100
      ) => {
        const layerAlpha = Math.max(0.05, Math.min(1, layerOpacityPercent / 100));
        const crispSource = getCrispDrawableForWidth(source, rect.w);
        if (!artisticAsset) {
          targetCtx.save();
          targetCtx.imageSmoothingEnabled = true;
          targetCtx.imageSmoothingQuality = 'high';
          targetCtx.globalCompositeOperation = blendMode;
          targetCtx.globalAlpha = layerAlpha;
          targetCtx.drawImage(crispSource, rect.x, rect.y, rect.w, rect.h);
          targetCtx.restore();
          return;
        }

        const displaced = buildDisplacedLayerCanvas(
          crispSource,
          rect,
          artisticAsset.displacementMap,
          displacementStrength
        );

        // 1) Aplica a camada deslocada (3× Retina) com o Modo de Mesclagem escolhido e Opacidade combinada (Camada × Tinta)
        targetCtx.save();
        targetCtx.globalCompositeOperation = blendMode;
        targetCtx.globalAlpha = Math.max(0.05, Math.min(1, (inkOpacity / 100) * layerAlpha));
        targetCtx.drawImage(
          displaced.canvas,
          displaced.drawX,
          displaced.drawY,
          displaced.drawW,
          displaced.drawH
        );
        targetCtx.restore();

        // 2) Passagem de Luz & Sombra do Tecido (3× Retina) recortada exclusivamente no contorno da estampa
        if (fabricShading > 0) {
          const shadeMask = document.createElement('canvas');
          shadeMask.width = displaced.canvas.width;
          shadeMask.height = displaced.canvas.height;
          const smCtx = shadeMask.getContext('2d');
          if (smCtx) {
            smCtx.imageSmoothingEnabled = true;
            smCtx.imageSmoothingQuality = 'high';
            smCtx.drawImage(displaced.canvas, 0, 0);
            smCtx.globalCompositeOperation = 'source-in';
            smCtx.drawImage(
              artisticAsset.shadingCanvas,
              -displaced.drawX * CANVAS_DPR,
              -displaced.drawY * CANVAS_DPR,
              CANVAS_W * CANVAS_DPR,
              CANVAS_H * CANVAS_DPR
            );
            targetCtx.save();
            targetCtx.globalCompositeOperation = 'hard-light';
            targetCtx.globalAlpha = (fabricShading / 100) * 0.85 * layerAlpha;
            targetCtx.drawImage(
              shadeMask,
              displaced.drawX,
              displaced.drawY,
              displaced.drawW,
              displaced.drawH
            );
            targetCtx.restore();
          }
        }
      };

      // Pilha unificada respeitando o Z-index da Camada BASE (Arte Principal) entre as Camadas Extras
      const profile = resolveProfileForColor(colorHex);
      const artSource = getProcessedArtSource(profile);
      let drawnArtRect: { x: number; y: number; w: number; h: number } | null = null;

      const logoCfg = logoLayers[side];
      const logoSource = getProcessedLogoSource(side, colorHex);
      let drawnLogoRect: { x: number; y: number; w: number; h: number } | null = null;

      const drawnExtraRects: Array<{ id: string; rect: { x: number; y: number; w: number; h: number } }> = [];
      const sideExtras = extraLayersBySide[side] || [];
      const clampedBaseIdx = Math.max(0, Math.min(sideExtras.length, baseLayerIndexBySide[side] ?? 0));

      const drawExtraItem = (extraLayer: StudioLayer) => {
        if (!extraLayer.visible) return;
        const extraSource = getProcessedExtraLayerSource(extraLayer, colorHex);
        if (!extraSource) return;
        const natW =
          extraSource instanceof HTMLImageElement ? extraSource.naturalWidth : extraSource.width;
        const natH =
          extraSource instanceof HTMLImageElement ? extraSource.naturalHeight : extraSource.height;
        const r = computeRectFromAspect(box, natW, natH, extraLayer);
        drawnExtraRects.push({ id: extraLayer.id, rect: r });
        drawLayerWithPhysics(extraSource, r, extraLayer.blendMode, extraLayer.opacity);
      };

      targetCtx.save();
      targetCtx.beginPath();
      targetCtx.rect(box.x, box.y, box.w, box.h);
      targetCtx.clip();

      // 1) Camadas extras posicionadas ATRÁS da Arte Principal (BASE)
      for (let i = 0; i < clampedBaseIdx; i++) {
        drawExtraItem(sideExtras[i]);
      }

      // 2) Camada BASE (Arte Principal) + Logo legada (se houver)
      if (artSource && sideCfg.enabled) {
        const r = computeLayerRect(box, artSource, sideCfg);
        drawnArtRect = r;
        drawLayerWithPhysics(artSource, r, artBlendMode, artOpacity);
      }

      if (logoCfg && logoSource) {
        const r = computeLayerRect(box, logoSource, logoCfg);
        drawnLogoRect = r;
        drawLayerWithPhysics(logoSource, r, logoBlendMode, 100);
      }

      // 3) Camadas extras posicionadas À FRENTE da Arte Principal (BASE)
      for (let i = clampedBaseIdx; i < sideExtras.length; i++) {
        drawExtraItem(sideExtras[i]);
      }

      targetCtx.restore();

      // Retângulo Vermelho Tracejado (Área Útil do Template do Fornecedor) + Guia Central + Alças
      if (renderRedGuide) {
        targetCtx.save();
        if (isDraggingFileOver) {
          targetCtx.fillStyle = 'rgba(220, 38, 38, 0.10)';
          targetCtx.fillRect(box.x, box.y, box.w, box.h);
        }
        targetCtx.strokeStyle = '#DC2626';
        targetCtx.lineWidth = isDraggingFileOver ? 3 : 2;
        targetCtx.setLineDash([7, 5]);
        targetCtx.strokeRect(box.x, box.y, box.w, box.h);
        targetCtx.setLineDash([]);

        // Linha guia magnética de centro horizontal (padrão Studio Dimona / Canva)
        if (snapGuideXRef.current) {
          const midX = box.x + box.w / 2;
          targetCtx.strokeStyle = 'rgba(37, 99, 235, 0.85)';
          targetCtx.lineWidth = 1.2;
          targetCtx.setLineDash([4, 4]);
          targetCtx.beginPath();
          targetCtx.moveTo(midX, box.y);
          targetCtx.lineTo(midX, box.y + box.h);
          targetCtx.stroke();
          targetCtx.setLineDash([]);
        }

        targetCtx.fillStyle = 'rgba(220, 38, 38, 0.90)';
        targetCtx.font = '600 11px sans-serif';
        targetCtx.fillText(
          `${supplierTemplate.shortName} ${supplierTemplate.printWidthCm}×${supplierTemplate.printHeightCm}cm (${side === 'front' ? 'Frente' : 'Costas'})`,
          box.x + 6,
          box.y - 6
        );

        const checkedOnSide = checkedLayerIdsBySide[side] || [];
        const checkedRects: Array<{ x: number; y: number; w: number; h: number }> = [];
        if (checkedOnSide.length >= 2) {
          if (checkedOnSide.includes('__BASE__') && drawnArtRect) {
            checkedRects.push(drawnArtRect);
          }
          for (const item of drawnExtraRects) {
            if (checkedOnSide.includes(item.id)) {
              checkedRects.push(item.rect);
            }
          }
        }

        if (checkedRects.length >= 2) {
          let minX = Infinity;
          let minY = Infinity;
          let maxX = -Infinity;
          let maxY = -Infinity;
          for (const r of checkedRects) {
            drawSelectionHandles(targetCtx, r, 'rgba(124, 58, 237, 0.55)', false);
            if (r.x < minX) minX = r.x;
            if (r.y < minY) minY = r.y;
            if (r.x + r.w > maxX) maxX = r.x + r.w;
            if (r.y + r.h > maxY) maxY = r.y + r.h;
          }
          const groupUnion = {
            x: minX,
            y: minY,
            w: maxX - minX,
            h: maxY - minY,
            cx: (minX + maxX) / 2,
            cy: (minY + maxY) / 2,
          };
          drawSelectionHandles(targetCtx, groupUnion, '#7C3AED', true);
        } else if (selectedExtraLayerId) {
          for (const item of drawnExtraRects) {
            if (item.id === selectedExtraLayerId) {
              drawSelectionHandles(targetCtx, item.rect, '#DC2626', true);
            }
          }
        } else if (drawnArtRect && drawnLogoRect && activeLayer === 'both') {
          drawSelectionHandles(targetCtx, drawnArtRect, '#DC2626', false);
          drawSelectionHandles(targetCtx, drawnLogoRect, '#2563EB', false);
          const union = computeUnionRect(
            { ...drawnArtRect, cx: drawnArtRect.x + drawnArtRect.w / 2, cy: drawnArtRect.y + drawnArtRect.h / 2 },
            { ...drawnLogoRect, cx: drawnLogoRect.x + drawnLogoRect.w / 2, cy: drawnLogoRect.y + drawnLogoRect.h / 2 }
          );
          drawSelectionHandles(targetCtx, union, '#7C3AED', true);
        } else {
          if (drawnArtRect) {
            drawSelectionHandles(targetCtx, drawnArtRect, '#DC2626', activeLayer === 'art');
          }
          if (drawnLogoRect) {
            drawSelectionHandles(targetCtx, drawnLogoRect, '#2563EB', activeLayer === 'logo');
          }
        }
        targetCtx.restore();
      }
    },
    [
      studioMode,
      selectedEditorialModelId,
      previewColor.code,
      artisticBg,
      showNeckLabel,
      artBlendMode,
      logoBlendMode,
      displacementStrength,
      fabricShading,
      inkOpacity,
      artOpacity,
      getPrintBoxForSide,
      selectedModelId,
      modelSpec.garmentSilhouette,
      placement,
      baseLoadedTick,
      resolveProfileForColor,
      getProcessedArtSource,
      logoLayers,
      getProcessedLogoSource,
      computeLayerRect,
      supplierTemplate,
      activeLayer,
      extraLayersBySide,
      baseLayerIndexBySide,
      selectedExtraLayerId,
      checkedLayerIdsBySide,
      extraLayersTick,
      getProcessedExtraLayerSource,
      isDraggingFileOver,
      drawSelectionHandles,
    ]
  );

  const stageScrollRef = useRef<HTMLDivElement | null>(null);

  const renderToStageCanvas = useCallback(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    drawScene(ctx, previewColor.hex, activeSide, showRedGuide);
    ctx.restore();
  }, [drawScene, previewColor.hex, activeSide, showRedGuide]);

  const buildFramedMockupCanvas = useCallback(
    (mode: StudioMode, aspect: '9:16' | '1:1'): HTMLCanvasElement | null => {
      const outW = CANVAS_W * CANVAS_DPR; // 1800px
      const outH = aspect === '1:1' ? CANVAS_W * CANVAS_DPR : Math.round((outW * 16) / 9); // 1800×1800 ou 1800×3200
      const off = document.createElement('canvas');
      off.width = outW;
      off.height = outH;
      const ctx = off.getContext('2d');
      if (!ctx) return null;

      ctx.save();
      if (mode === 'artistic') {
        if (artisticBg === 'offwhite') {
          ctx.fillStyle = '#FEFCF5';
          ctx.fillRect(0, 0, outW, outH);
        } else if (artisticBg === 'white') {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, outW, outH);
        } else {
          ctx.clearRect(0, 0, outW, outH);
        }
      } else {
        ctx.fillStyle = '#F7F7FA';
        ctx.fillRect(0, 0, outW, outH);
      }

      // Em 9:16 (Vitrine), posiciona a camiseta no terço superior deixando o respiro inferior limpo para preço/tamanho/cor
      const offsetY = aspect === '9:16' ? Math.round(outH * 0.08) : 0;
      ctx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, offsetY);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      drawScene(ctx, previewColor.hex, activeSide, false, mode);
      ctx.restore();
      return off;
    },
    [artisticBg, drawScene, previewColor.hex, activeSide]
  );

  const handleDownloadFramedMockupPng = useCallback(
    async (mode: StudioMode = studioMode) => {
      const safeCode = (artworkCode || 'AVA').replace(/[^a-zA-Z0-9_-]/g, '');
      const aspectTag = stageAspect === '1:1' ? '1x1' : '9x16';
      const modeTag = mode === 'artistic' ? 'artistico' : 'tecnico';
      const dimsLabel = stageAspect === '1:1' ? '1800×1800' : '1800×3200';
      const fileName = `mockup-${modeTag}-${safeCode}-${previewColor.code}-${activeSide}-${aspectTag}.png`;
      const result = await saveCanvasPngWithPicker(
        () => buildFramedMockupCanvas(mode, stageAspect),
        fileName
      );
      if (result === 'cancelled' || result === 'empty') return;
      setStatusMsg(
        result === 'saved'
          ? `Mockup ${mode === 'artistic' ? 'Artístico' : 'Técnico'} ${stageAspect} (${dimsLabel} PNG) salvo na pasta escolhida!`
          : `Mockup ${stageAspect} (${dimsLabel} PNG) salvo em Downloads.`
      );
    },
    [
      studioMode,
      artworkCode,
      stageAspect,
      previewColor.code,
      activeSide,
      saveCanvasPngWithPicker,
      buildFramedMockupCanvas,
    ]
  );

  // Renderiza a Prancha A3 Dimona (PNG 100% transparente, sem dobras) refletindo Arte + Logo + Cores + Posição do Passo 7
  const renderA3SheetCanvas = useCallback(
    (targetW: number, targetH: number): HTMLCanvasElement | null => {
      const box = getPrintBoxForSide(activeSide);
      const sideCfg = placement[activeSide];
      const profile = resolveProfileForColor(previewColor.hex);
      const artSource = sideCfg.enabled ? getProcessedArtSource(profile) : null;
      const logoCfg = logoLayers[activeSide];
      const logoSource = logoCfg ? getProcessedLogoSource(activeSide, previewColor.hex) : null;
      const sideExtras = (extraLayersBySide[activeSide] || []).filter((l) => l.visible);

      if (!artSource && !logoSource && sideExtras.length === 0) return null;

      const sheet = document.createElement('canvas');
      sheet.width = targetW;
      sheet.height = targetH;
      const sCtx = sheet.getContext('2d');
      if (!sCtx) return null;
      sCtx.clearRect(0, 0, targetW, targetH);
      sCtx.imageSmoothingEnabled = true;
      sCtx.imageSmoothingQuality = 'high';

      const scaleX = targetW / box.w;
      const scaleY = targetH / box.h;
      const rawSideExtras = extraLayersBySide[activeSide] || [];
      const clampedBaseIdx = Math.max(0, Math.min(rawSideExtras.length, baseLayerIndexBySide[activeSide] ?? 0));

      const drawSheetExtra = (extraLayer: StudioLayer) => {
        if (!extraLayer.visible) return;
        const extraSource = getProcessedExtraLayerSource(extraLayer, previewColor.hex);
        if (!extraSource) return;
        const natW =
          extraSource instanceof HTMLImageElement ? extraSource.naturalWidth : extraSource.width;
        const natH =
          extraSource instanceof HTMLImageElement ? extraSource.naturalHeight : extraSource.height;
        const r = computeRectFromAspect(box, natW, natH, extraLayer);
        sCtx.save();
        if (extraLayer.opacity < 100) {
          sCtx.globalAlpha = Math.max(0.05, Math.min(1, extraLayer.opacity / 100));
        }
        sCtx.drawImage(
          extraSource,
          (r.x - box.x) * scaleX,
          (r.y - box.y) * scaleY,
          r.w * scaleX,
          r.h * scaleY
        );
        sCtx.restore();
      };

      for (let i = 0; i < clampedBaseIdx; i++) {
        drawSheetExtra(rawSideExtras[i]);
      }

      if (artSource && sideCfg.enabled) {
        const r = computeLayerRect(box, artSource, sideCfg);
        sCtx.save();
        if (artOpacity < 100) {
          sCtx.globalAlpha = Math.max(0.05, Math.min(1, artOpacity / 100));
        }
        sCtx.drawImage(
          artSource,
          (r.x - box.x) * scaleX,
          (r.y - box.y) * scaleY,
          r.w * scaleX,
          r.h * scaleY
        );
        sCtx.restore();
      }

      if (logoCfg && logoSource) {
        const r = computeLayerRect(box, logoSource, logoCfg);
        sCtx.drawImage(
          logoSource,
          (r.x - box.x) * scaleX,
          (r.y - box.y) * scaleY,
          r.w * scaleX,
          r.h * scaleY
        );
      }

      for (let i = clampedBaseIdx; i < rawSideExtras.length; i++) {
        drawSheetExtra(rawSideExtras[i]);
      }

      return sheet;
    },
    [
      getPrintBoxForSide,
      activeSide,
      placement,
      resolveProfileForColor,
      previewColor.hex,
      getProcessedArtSource,
      logoLayers,
      getProcessedLogoSource,
      extraLayersBySide,
      baseLayerIndexBySide,
      extraLayersTick,
      artOpacity,
      getProcessedExtraLayerSource,
      computeLayerRect,
    ]
  );

  // Download direto da arte da fábrica: PNG 100% transparente no gabarito A3 300 DPI (sem camiseta)
  const handleFlattenActiveSideLayers = useCallback(() => {
    try {
      const sheetW = 2400;
      const sheetH = Math.round(
        sheetW *
          ((supplierTemplate.exportHeightPx || 4961) / (supplierTemplate.exportWidthPx || 3508))
      );
      const sheet = renderA3SheetCanvas(sheetW, sheetH);
      if (!sheet) {
        setStatusMsg('Nenhuma camada visível no Palco para unificar.');
        return;
      }

      const sCtx = sheet.getContext('2d');
      if (!sCtx) return;
      const imgData = sCtx.getImageData(0, 0, sheetW, sheetH).data;

      let minX = sheetW;
      let minY = sheetH;
      let maxX = -1;
      let maxY = -1;
      for (let y = 0; y < sheetH; y++) {
        const row = y * sheetW;
        for (let x = 0; x < sheetW; x++) {
          if (imgData[(row + x) * 4 + 3] > 6) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      if (maxX < minX || maxY < minY) {
        setStatusMsg('Nenhuma camada visível com conteúdo para unificar.');
        return;
      }

      const pad = 8;
      const cropX = Math.max(0, minX - pad);
      const cropY = Math.max(0, minY - pad);
      const cropW = Math.min(sheetW - cropX, maxX - minX + 1 + pad * 2);
      const cropH = Math.min(sheetH - cropY, maxY - minY + 1 + pad * 2);

      const trimmed = document.createElement('canvas');
      trimmed.width = Math.max(1, cropW);
      trimmed.height = Math.max(1, cropH);
      const tCtx = trimmed.getContext('2d');
      if (!tCtx) return;
      tCtx.drawImage(sheet, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

      const unifiedDataUrl = trimmed.toDataURL('image/png');
      const centerXPercent = Number((((cropX + cropW / 2) / sheetW) * 100).toFixed(1));
      const centerYPercent = Number((((cropY + cropH / 2) / sheetH) * 100).toFixed(1));
      const scalePercent = Math.max(
        8,
        Math.min(100, Number(((cropW / sheetW) * 100).toFixed(1)))
      );

      // Garante a imagem original em cache antes de trocar (restauração instantânea em 0ms ao Desunificar / Ctrl+Z)
      if (effectiveArtworkImageUrl && loadedImgRef.current && loadedImgRef.current.naturalWidth > 0) {
        loadedBaseImgCacheRef.current.set(effectiveArtworkImageUrl, loadedImgRef.current);
      }

      const snapshotForSide = {
        artworkImageUrl: effectiveArtworkImageUrl,
        placementSide: { ...placement[activeSide] },
        extraLayers: (extraLayersBySide[activeSide] || []).map((l) => ({ ...l })),
        baseLayerIndex: baseLayerIndexBySide[activeSide] ?? 0,
        logoLayer: logoLayers[activeSide] ? { ...logoLayers[activeSide]! } : null,
        artColorTint,
        artOpacity,
        artEdgeFrameCm,
        artEdgeFeather,
        artBlendMode,
      };

      // Pré-carrega a imagem unificada ANTES de limpar as camadas (impossível sumir a arte!)
      const unifiedImg = new Image();
      unifiedImg.onload = () => {
        loadedBaseImgCacheRef.current.set(unifiedDataUrl, unifiedImg);
        loadedImgRef.current = unifiedImg;
        unifiedUrlBySideRef.current[activeSide] = unifiedDataUrl;
        setPreFlattenSnapshotBySide((prev) => ({ ...prev, [activeSide]: snapshotForSide }));

        processedArtCacheRef.current.clear();
        tintedArtCacheRef.current = null;
        edgeFadeArtCacheRef.current = null;
        extraLayerCacheRef.current.clear();
        setArtColorTint(null);
        setArtOpacity(100);
        setArtEdgeFrameCm(0);
        setArtEdgeFeather(0);
        setEffectiveArtworkImageUrl(unifiedDataUrl);
        setPlacement((prev) => ({
          ...prev,
          [activeSide]: {
            xPercent: centerXPercent,
            yPercent: centerYPercent,
            scalePercent,
            enabled: true,
          },
        }));
        setExtraLayersBySide((prev) => ({ ...prev, [activeSide]: [] }));
        setBaseLayerIndexBySide((prev) => ({ ...prev, [activeSide]: 0 }));
        setLogoLayers((prev) => ({ ...prev, [activeSide]: null }));
        logoImgRefs.current[activeSide] = null;
        setSelectedExtraLayerId(null);
        setActiveLayer('art');
        setExtraLayersTick((t) => t + 1);
        setArtLoadedTick((t) => t + 1);
        setStatusMsg(
          'Camadas unificadas em 1 única Arte 300 DPI! Clique em "Desunificar" se quiser voltar às camadas separadas.'
        );
        canvasRef.current?.focus();
      };
      unifiedImg.onerror = () => {
        setStatusMsg('Não foi possível gerar a imagem unificada. Nenhuma camada foi alterada.');
      };
      unifiedImg.src = unifiedDataUrl;
    } catch {
      setStatusMsg('Não foi possível unificar (bloqueio de leitura da imagem). Nenhuma camada foi alterada.');
    }
  }, [
    activeSide,
    renderA3SheetCanvas,
    supplierTemplate,
    effectiveArtworkImageUrl,
    placement,
    extraLayersBySide,
    baseLayerIndexBySide,
    logoLayers,
    artColorTint,
    artOpacity,
    artEdgeFrameCm,
    artEdgeFeather,
    artBlendMode,
  ]);

  const handleUnflattenActiveSideLayers = useCallback(() => {
    const snap = preFlattenSnapshotBySide[activeSide];
    if (!snap) return;

    unifiedUrlBySideRef.current[activeSide] = null;
    const cachedOrigImg = snap.artworkImageUrl
      ? loadedBaseImgCacheRef.current.get(snap.artworkImageUrl) || null
      : null;
    loadedImgRef.current = cachedOrigImg && cachedOrigImg.naturalWidth > 0 ? cachedOrigImg : null;
    processedArtCacheRef.current.clear();
    tintedArtCacheRef.current = null;
    edgeFadeArtCacheRef.current = null;
    extraLayerCacheRef.current.clear();

    setEffectiveArtworkImageUrl(snap.artworkImageUrl);
    setPlacement((prev) => ({
      ...prev,
      [activeSide]: { ...snap.placementSide },
    }));
    setExtraLayersBySide((prev) => ({
      ...prev,
      [activeSide]: snap.extraLayers.map((l) => ({ ...l })),
    }));
    setBaseLayerIndexBySide((prev) => ({
      ...prev,
      [activeSide]: snap.baseLayerIndex,
    }));
    setLogoLayers((prev) => ({
      ...prev,
      [activeSide]: snap.logoLayer ? { ...snap.logoLayer } : null,
    }));
    if (snap.logoLayer?.src) {
      const logoImg = new Image();
      logoImg.crossOrigin = 'anonymous';
      logoImg.onload = () => {
        logoImgRefs.current[activeSide] = logoImg;
        setLogoTick((t) => t + 1);
      };
      logoImg.src = snap.logoLayer.src;
    } else {
      logoImgRefs.current[activeSide] = null;
      setLogoTick((t) => t + 1);
    }
    setArtColorTint(snap.artColorTint);
    setArtOpacity(snap.artOpacity);
    setArtEdgeFrameCm(snap.artEdgeFrameCm);
    setArtEdgeFeather(snap.artEdgeFeather);
    setArtBlendMode(snap.artBlendMode);

    // Recarrega imagens das camadas extras caso alguma não esteja no cache em memória
    snap.extraLayers.forEach((layer) => {
      if (layer.kind === 'image' && layer.src && !extraLayerImgsRef.current.has(layer.src)) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          extraLayerImgsRef.current.set(layer.src, img);
          setExtraLayersTick((t) => t + 1);
        };
        img.src = layer.src;
      }
    });

    // Deleta imediatamente o snapshot (zero lixo residual)
    setPreFlattenSnapshotBySide((prev) => ({ ...prev, [activeSide]: null }));
    setSelectedExtraLayerId(null);
    setActiveLayer('art');
    setExtraLayersTick((t) => t + 1);
    setArtLoadedTick((t) => t + 1);
    setStatusMsg('Camadas desunificadas! Snapshot removido automaticamente.');
    canvasRef.current?.focus();
  }, [activeSide, preFlattenSnapshotBySide]);

  const handleDownloadFactoryA3Png = useCallback(async () => {
    const hasSomething = Boolean(
      (placement[activeSide].enabled && effectiveArtworkImageUrl) ||
        logoLayers[activeSide] ||
        (extraLayersBySide[activeSide] || []).some((l) => l.visible)
    );
    if (!hasSomething) {
      setStatusMsg(
        `Nenhuma arte ou logo ativa na ${activeSide === 'front' ? 'Frente' : 'Costas'} para exportar.`
      );
      return;
    }
    const w = supplierTemplate.exportWidthPx || 3508;
    const h = supplierTemplate.exportHeightPx || 4961;
    const safeCode = (artworkCode || 'AVA').replace(/[^a-zA-Z0-9_-]/g, '');
    const sideTag = activeSide === 'front' ? 'frente' : 'costas';
    const fileName = `arte-fabrica-${supplierTemplate.shortName.toLowerCase()}-300dpi-${safeCode}-${sideTag}.png`;
    const result = await saveCanvasPngWithPicker(() => renderA3SheetCanvas(w, h), fileName);
    if (result === 'cancelled') return;
    if (result === 'empty') {
      setStatusMsg(
        `Nenhuma arte ou logo ativa na ${activeSide === 'front' ? 'Frente' : 'Costas'} para exportar.`
      );
      return;
    }
    setStatusMsg(
      result === 'saved'
        ? `Arte da fábrica salva na pasta escolhida (${supplierTemplate.shortName} ${w}×${h} px · ${supplierTemplate.dpi} DPI · PNG transparente · ${activeSide === 'front' ? 'Frente' : 'Costas'}).`
        : `Arte da fábrica salva em Downloads (${supplierTemplate.shortName} ${w}×${h} px · ${supplierTemplate.dpi} DPI). Para escolher a pasta neste navegador, ative "Perguntar onde salvar cada arquivo" nas Configurações.`
    );
  }, [
    placement,
    activeSide,
    effectiveArtworkImageUrl,
    logoLayers,
    supplierTemplate,
    artworkCode,
    saveCanvasPngWithPicker,
    renderA3SheetCanvas,
  ]);

  // Expõe download real A3 300 DPI (3508×4961 px · PNG transparente) para o botão do Passo 6
  useEffect(() => {
    if (!exportA3PngRef) return;
    exportA3PngRef.current = () => {
      void handleDownloadFactoryA3Png();
    };
    return () => {
      exportA3PngRef.current = null;
    };
  }, [exportA3PngRef, handleDownloadFactoryA3Png]);

  const [artLoadedTick, setArtLoadedTick] = useState(0);

  // Envia Espelho Ao Vivo (debounced 120ms) da Prancha A3 Dimona para a Aba Acabamento
  useEffect(() => {
    if (!onLiveA3Preview) return;
    const timer = window.setTimeout(() => {
      const w = supplierTemplate.exportWidthPx || 3508;
      const h = supplierTemplate.exportHeightPx || 4961;
      const previewW = 480;
      const previewH = Math.round(previewW * (h / w));
      const sheet = renderA3SheetCanvas(previewW, previewH);
      if (!sheet) {
        onLiveA3Preview(null);
        return;
      }
      onLiveA3Preview({
        dataUrl: sheet.toDataURL('image/png'),
        label: `${supplierTemplate.shortName} ${supplierTemplate.printWidthCm}×${supplierTemplate.printHeightCm}cm · ${supplierTemplate.dpi} DPI (${activeSide === 'front' ? 'Frente' : 'Costas'})`,
        widthPx: w,
        heightPx: h,
        side: activeSide,
      });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [
    onLiveA3Preview,
    renderA3SheetCanvas,
    supplierTemplate,
    activeSide,
    artColorTint,
    removeLightBg,
    logoTick,
    specialArtTick,
    artLoadedTick,
    effectiveArtworkImageUrl,
  ]);

  // Carrega a imagem da arte para o Canvas (cache em memória 0ms + blindagem CORS para URLs R2)
  useEffect(() => {
    let cancelled = false;
    if (!effectiveArtworkImageUrl) {
      loadedImgRef.current = null;
      processedArtCacheRef.current.clear();
      tintedArtCacheRef.current = null;
      edgeFadeArtCacheRef.current = null;
      setArtLoadedTick((t) => t + 1);
      return;
    }

    const cached = loadedBaseImgCacheRef.current.get(effectiveArtworkImageUrl);
    if (cached && cached.complete && cached.naturalWidth > 0) {
      loadedImgRef.current = cached;
      processedArtCacheRef.current.clear();
      tintedArtCacheRef.current = null;
      edgeFadeArtCacheRef.current = null;
      setArtLoadedTick((t) => t + 1);
      return;
    }

    const isInline =
      effectiveArtworkImageUrl.startsWith('data:') || effectiveArtworkImageUrl.startsWith('blob:');
    const isRemote =
      effectiveArtworkImageUrl.startsWith('http://') || effectiveArtworkImageUrl.startsWith('https://');

    const commitLoaded = (img: HTMLImageElement) => {
      if (cancelled) return;
      loadedBaseImgCacheRef.current.set(effectiveArtworkImageUrl, img);
      loadedImgRef.current = img;
      processedArtCacheRef.current.clear();
      tintedArtCacheRef.current = null;
      edgeFadeArtCacheRef.current = null;
      setArtLoadedTick((t) => t + 1);
    };

    const loadAttempt = (src: string, useCors: boolean, onFail?: () => void) => {
      const img = new Image();
      if (useCors) img.crossOrigin = 'anonymous';
      img.onload = () => commitLoaded(img);
      img.onerror = () => {
        if (cancelled) return;
        if (onFail) {
          onFail();
        } else {
          loadedImgRef.current = null;
          setArtLoadedTick((t) => t + 1);
        }
      };
      img.src = src;
    };

    if (isInline) {
      loadAttempt(effectiveArtworkImageUrl, false);
    } else if (isRemote) {
      // 1) Tenta CORS direto; 2) Se falhar por cache HTTP sem CORS de miniatura <img>, fura cache com ?_cors=1; 3) Fallback visual sem CORS
      const bustUrl = `${effectiveArtworkImageUrl}${effectiveArtworkImageUrl.includes('?') ? '&' : '?'}_cors=1`;
      loadAttempt(effectiveArtworkImageUrl, true, () =>
        loadAttempt(bustUrl, true, () => loadAttempt(effectiveArtworkImageUrl, false))
      );
    } else {
      loadAttempt(effectiveArtworkImageUrl, true, () => loadAttempt(effectiveArtworkImageUrl, false));
    }

    return () => {
      cancelled = true;
    };
  }, [effectiveArtworkImageUrl]);

  // Redesenha sempre que qualquer estado visual, imagem carregada ou enquadramento (9:16 | 1:1) mudar
  useEffect(() => {
    renderToStageCanvas();
  }, [placement, logoLayers, activeLayer, extraLayersBySide, baseLayerIndexBySide, selectedExtraLayerId, extraLayersTick, artLoadedTick, artOpacity, stageAspect, renderToStageCanvas]);

  // Ao aumentar o zoom, centraliza o scroll na área do tracejado vermelho (peito)
  useEffect(() => {
    const scroller = stageScrollRef.current;
    if (!scroller || zoomLevel <= 1) return;
    const raf = window.requestAnimationFrame(() => {
      const maxScrollX = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
      const maxScrollY = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
      scroller.scrollLeft = Math.round(maxScrollX * 0.5);
      scroller.scrollTop = Math.round(maxScrollY * 0.32);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [zoomLevel]);

  const getCanvasCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) * (CANVAS_W / rect.width),
      y: (clientY - rect.top) * (stageLogicalH / rect.height),
    };
  };

  const getLayerRectsOnActiveSide = () => {
    const box = getPrintBoxForSide(activeSide);
    const sideCfg = placement[activeSide];
    const profile = resolveProfileForColor(previewColor.hex);
    const artSource = getProcessedArtSource(profile);
    const artRect =
      artSource && sideCfg.enabled ? computeLayerRect(box, artSource, sideCfg) : null;

    const logoCfg = logoLayers[activeSide];
    const logoSource = getProcessedLogoSource(activeSide, previewColor.hex);
    const logoRect =
      logoCfg && logoSource ? computeLayerRect(box, logoSource, logoCfg) : null;

    return { box, artRect, logoRect };
  };

  const hitTestHandlesOnly = (
    canvasX: number,
    canvasY: number,
    rect: { x: number; y: number; w: number; h: number } | null
  ): 'nw' | 'ne' | 'sw' | 'se' | null => {
    if (!rect) return null;
    // Raio adaptativo: confortável para clicar no canto, mas nunca engole o miolo de logos pequenas
    const zoomAdjusted = 13 / Math.sqrt(Math.max(1, zoomLevel));
    const maxCornerRadius = Math.min(rect.w, rect.h) * 0.28;
    const hitRadius = Math.max(5, Math.min(zoomAdjusted, Math.max(6, maxCornerRadius)));

    const corners: Array<{ key: 'nw' | 'ne' | 'sw' | 'se'; x: number; y: number }> = [
      { key: 'nw', x: rect.x, y: rect.y },
      { key: 'ne', x: rect.x + rect.w, y: rect.y },
      { key: 'sw', x: rect.x, y: rect.y + rect.h },
      { key: 'se', x: rect.x + rect.w, y: rect.y + rect.h },
    ];
    for (const c of corners) {
      if (Math.abs(canvasX - c.x) <= hitRadius && Math.abs(canvasY - c.y) <= hitRadius) {
        return c.key;
      }
    }
    return null;
  };

  const isInsideRect = (
    canvasX: number,
    canvasY: number,
    rect: { x: number; y: number; w: number; h: number } | null
  ): boolean => {
    if (!rect) return false;
    return (
      canvasX >= rect.x &&
      canvasX <= rect.x + rect.w &&
      canvasY >= rect.y &&
      canvasY <= rect.y + rect.h
    );
  };

  const getMultiGroupMetrics = () => {
    if (activeCheckedIds.length < 2) return null;
    const { box, artRect } = getLayerRectsOnActiveSide();
    const sideExtras = extraLayersBySide[activeSide] || [];
    const members: Array<{
      id: string;
      kind: 'base' | 'extra';
      cx: number;
      cy: number;
      w: number;
      x: number;
      y: number;
      h: number;
    }> = [];

    if (activeCheckedIds.includes('__BASE__') && artRect) {
      members.push({
        id: '__BASE__',
        kind: 'base',
        x: artRect.x,
        y: artRect.y,
        w: artRect.w,
        h: artRect.h,
        cx: artRect.cx,
        cy: artRect.cy,
      });
    }
    for (const extra of sideExtras) {
      if (!activeCheckedIds.includes(extra.id) || !extra.visible || extra.locked) continue;
      const src = getProcessedExtraLayerSource(extra, previewColor.hex);
      if (!src) continue;
      const natW = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
      const natH = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
      const r = computeRectFromAspect(box, natW, natH, extra);
      members.push({
        id: extra.id,
        kind: 'extra',
        x: r.x,
        y: r.y,
        w: r.w,
        h: r.h,
        cx: r.cx,
        cy: r.cy,
      });
    }

    if (members.length < 2) return null;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const m of members) {
      if (m.x < minX) minX = m.x;
      if (m.y < minY) minY = m.y;
      if (m.x + m.w > maxX) maxX = m.x + m.w;
      if (m.y + m.h > maxY) maxY = m.y + m.h;
    }

    return {
      unionRect: {
        x: minX,
        y: minY,
        w: maxX - minX,
        h: maxY - minY,
        cx: (minX + maxX) / 2,
        cy: (minY + maxY) / 2,
      },
      members,
    };
  };

  const detectHitTarget = (
    canvasX: number,
    canvasY: number
  ): {
    layer: ActiveStudioLayer;
    extraLayerId?: string;
    isMultiGroup?: boolean;
    target: 'none' | 'move' | 'resize';
    corner?: 'nw' | 'ne' | 'sw' | 'se';
    rect: { x: number; y: number; w: number; h: number; cx: number; cy: number } | null;
  } => {
    const { box, artRect, logoRect } = getLayerRectsOnActiveSide();
    const sideExtras = extraLayersBySide[activeSide] || [];
    const clampedBaseIdx = Math.max(0, Math.min(sideExtras.length, baseLayerIndexBySide[activeSide] ?? 0));

    // -2. Prioridade máxima: Grupo Multi-Selecionado (2+ camadas marcadas com checkbox ☑)
    const multiGroup = getMultiGroupMetrics();
    if (multiGroup) {
      const corner = hitTestCornerHandle(canvasX, canvasY, multiGroup.unionRect, zoomLevel);
      if (corner) {
        return {
          layer: 'both',
          isMultiGroup: true,
          target: 'resize',
          corner,
          rect: multiGroup.unionRect,
        };
      }
      if (isPointInsideBox(canvasX, canvasY, multiGroup.unionRect)) {
        return {
          layer: 'both',
          isMultiGroup: true,
          target: 'move',
          rect: multiGroup.unionRect,
        };
      }
    }

    // -1. Prioridade absoluta: alças da camada extra selecionada (se visível e desbloqueada)
    if (selectedExtraLayerId) {
      const selLayer = sideExtras.find((l) => l.id === selectedExtraLayerId);
      if (selLayer && selLayer.visible && !selLayer.locked) {
        const src = getProcessedExtraLayerSource(selLayer, previewColor.hex);
        if (src) {
          const natW = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
          const natH = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
          const r = computeRectFromAspect(box, natW, natH, selLayer);
          const corner = hitTestCornerHandle(canvasX, canvasY, r, zoomLevel);
          if (corner) {
            return { layer: 'art', extraLayerId: selLayer.id, target: 'resize', corner, rect: r };
          }
        }
      }
    } else if (activeLayer === 'art' && artRect) {
      const corner = hitTestHandlesOnly(canvasX, canvasY, artRect);
      if (corner) return { layer: 'art', target: 'resize', corner, rect: artRect };
    } else if (activeLayer === 'logo' && logoRect) {
      const corner = hitTestHandlesOnly(canvasX, canvasY, logoRect);
      if (corner) return { layer: 'logo', target: 'resize', corner, rect: logoRect };
    }

    // 0. Se ambos estiverem agrupados ('both'), testa os 4 cantos e o corpo do grupo unificado
    if (!selectedExtraLayerId && activeLayer === 'both' && artRect && logoRect) {
      const union = computeUnionRect(artRect, logoRect);
      const corner = hitTestHandlesOnly(canvasX, canvasY, union);
      if (corner) return { layer: 'both', target: 'resize', corner, rect: union };
      if (isInsideRect(canvasX, canvasY, union)) {
        return { layer: 'both', target: 'move', rect: union };
      }
    }

    // 1. Corpo das camadas extras À FRENTE da BASE (do topo até clampedBaseIdx)
    for (let i = sideExtras.length - 1; i >= clampedBaseIdx; i--) {
      const extra = sideExtras[i];
      if (!extra.visible || extra.locked) continue;
      const src = getProcessedExtraLayerSource(extra, previewColor.hex);
      if (!src) continue;
      const natW = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
      const natH = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
      const r = computeRectFromAspect(box, natW, natH, extra);
      if (isPointInsideBox(canvasX, canvasY, r)) {
        return { layer: 'art', extraLayerId: extra.id, target: 'move', rect: r };
      }
    }

    // 2. Corpo da Logo legada (se existir) e da Camada BASE (Arte Principal)
    if (logoRect && isInsideRect(canvasX, canvasY, logoRect)) {
      return { layer: 'logo', target: 'move', rect: logoRect };
    }
    if (artRect && isInsideRect(canvasX, canvasY, artRect)) {
      return { layer: 'art', target: 'move', rect: artRect };
    }

    // 3. Corpo das camadas extras ATRÁS da BASE (de clampedBaseIdx - 1 até 0)
    for (let i = clampedBaseIdx - 1; i >= 0; i--) {
      const extra = sideExtras[i];
      if (!extra.visible || extra.locked) continue;
      const src = getProcessedExtraLayerSource(extra, previewColor.hex);
      if (!src) continue;
      const natW = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
      const natH = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
      const r = computeRectFromAspect(box, natW, natH, extra);
      if (isPointInsideBox(canvasX, canvasY, r)) {
        return { layer: 'art', extraLayerId: extra.id, target: 'move', rect: r };
      }
    }

    return { layer: activeLayer, target: 'none', rect: null };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.focus();
    const pt = getCanvasCoords(e.clientX, e.clientY);
    if (!pt) return;

    const { box, artRect, logoRect } = getLayerRectsOnActiveSide();
    let hit = detectHitTarget(pt.x, pt.y);

    // Shift + Clique na Arte ou na Logo (padrão Photoshop) seleciona e agrupa AMBAS as camadas juntas!
    if (e.shiftKey && hit.target !== 'none' && artRect && logoRect) {
      const union = computeUnionRect(artRect, logoRect);
      hit = { layer: 'both', target: 'move', rect: union };
      setActiveLayer('both');
      setStatusMsg('Arte + Logo agrupadas (Shift+Clique)! Arraste, redimensione ou use as setas para mover juntas.');
    } else if (hit.target === 'none' && activeLayer === 'both') {
      // Clicar fora do grupo desagrupa de volta para a Arte
      setActiveLayer('art');
      return;
    }

    if (hit.target !== 'none' && hit.rect) {
      const multiGroupMetrics = hit.isMultiGroup ? getMultiGroupMetrics() : null;
      const multiGroupInit = multiGroupMetrics
        ? {
            unionW: multiGroupMetrics.unionRect.w,
            unionH: multiGroupMetrics.unionRect.h,
            members: multiGroupMetrics.members.map((m) => ({
              id: m.id,
              kind: m.kind,
              cx: m.cx,
              cy: m.cy,
              w: m.w,
            })),
          }
        : undefined;

      if (!hit.isMultiGroup) {
        if (hit.extraLayerId) {
          setSelectedExtraLayerId(hit.extraLayerId);
        } else {
          setSelectedExtraLayerId(null);
          setActiveLayer(hit.layer);
        }
      }

      const groupInit =
        !hit.isMultiGroup && !hit.extraLayerId && hit.layer === 'both' && artRect && logoRect
          ? {
              artCx: artRect.cx,
              artCy: artRect.cy,
              artW: artRect.w,
              logoCx: logoRect.cx,
              logoCy: logoRect.cy,
              logoW: logoRect.w,
              unionW: hit.rect.w,
              unionH: hit.rect.h,
            }
          : undefined;

      // Posição central REAL desenhada (elimina 100% de zona morta nas bordas!)
      const realXPercent = ((hit.rect.cx - box.x) / box.w) * 100;
      const realYPercent = ((hit.rect.cy - box.y) / box.h) * 100;

      if (hit.target === 'resize' && hit.corner) {
        // Âncora no canto OPOSTO (padrão Dimona / Canva / Photoshop)
        const { anchorX, anchorY } = computeAnchorForCorner(hit.rect, hit.corner);
        const aspect = hit.rect.w > 0 ? hit.rect.h / hit.rect.w : 1;

        interactionRef.current = {
          mode: 'resize',
          layer: hit.layer,
          extraLayerId: hit.extraLayerId,
          corner: hit.corner,
          startCanvasX: pt.x,
          startCanvasY: pt.y,
          startXPercent: realXPercent,
          startYPercent: realYPercent,
          rectW: hit.rect.w,
          rectH: hit.rect.h,
          anchorX,
          anchorY,
          aspect,
          groupInit,
          multiGroupInit,
        };
        setCanvasCursor(hit.corner === 'nw' || hit.corner === 'se' ? 'nwse-resize' : 'nesw-resize');
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }

      interactionRef.current = {
        mode: 'move',
        layer: hit.layer,
        extraLayerId: hit.extraLayerId,
        startCanvasX: pt.x,
        startCanvasY: pt.y,
        startXPercent: realXPercent,
        startYPercent: realYPercent,
        rectW: hit.rect.w,
        rectH: hit.rect.h,
        anchorX: hit.rect.cx,
        anchorY: hit.rect.cy,
        aspect: hit.rect.w > 0 ? hit.rect.h / hit.rect.w : 1,
        groupInit,
        multiGroupInit,
      };
      setCanvasCursor('grabbing');
      e.currentTarget.setPointerCapture(e.pointerId);
    } else if (selectedExtraLayerId) {
      setSelectedExtraLayerId(null);
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasCoords(e.clientX, e.clientY);
    if (!pt) return;

    const inter = interactionRef.current;
    const box = getPrintBoxForSide(activeSide);

    if (inter.mode === 'resize' && inter.corner) {
      if (inter.extraLayerId) {
        const resized = computeResizedPlacement({
          px: pt.x,
          py: pt.y,
          box,
          corner: inter.corner,
          anchorX: inter.anchorX,
          anchorY: inter.anchorY,
          aspect: inter.aspect,
          minWidthRatio: 0.06,
        });
        snapGuideXRef.current = false;
        const targetId = inter.extraLayerId;
        setExtraLayersBySide((prev) => ({
          ...prev,
          [activeSide]: prev[activeSide].map((l) =>
            l.id === targetId
              ? {
                  ...l,
                  scalePercent: resized.scalePercent,
                  xPercent: resized.xPercent,
                  yPercent: resized.yPercent,
                }
              : l
          ),
        }));
        return;
      }

      const signX = inter.corner === 'ne' || inter.corner === 'se' ? 1 : -1;
      const signY = inter.corner === 'sw' || inter.corner === 'se' ? 1 : -1;

      // Distância desejada a partir da âncora fixa na direção do canto puxado
      const rawW = (pt.x - inter.anchorX) * signX;
      const rawH = (pt.y - inter.anchorY) * signY;
      const aspect = Math.max(0.05, inter.aspect);

      // Usa a dimensão que melhor acompanha o ponteiro preservando a proporção exata
      const candidateW = Math.max(rawW, rawH / aspect);

      // Limites máximos disponíveis a partir da âncora sem sair do tracejado vermelho
      const maxAvailW = signX > 0 ? box.x + box.w - inter.anchorX : inter.anchorX - box.x;
      const maxAvailH = signY > 0 ? box.y + box.h - inter.anchorY : inter.anchorY - box.y;
      const maxW = Math.max(12, Math.min(box.w, maxAvailW, maxAvailH / aspect));
      const minW = Math.max(12, box.w * (inter.layer === 'logo' ? 0.08 : 0.12));

      const nextW = Math.max(minW, Math.min(maxW, candidateW));
      const nextH = nextW * aspect;

      snapGuideXRef.current = false;

      // Redimensionamento proporcional em GRUPO MULTI-SELECIONADO (2+ camadas marcadas com checkbox ☑)
      if (inter.multiGroupInit && inter.multiGroupInit.unionW > 0) {
        const mg = inter.multiGroupInit;
        const ratio = nextW / mg.unionW;
        const baseMember = mg.members.find((m) => m.kind === 'base');
        const extraMap = new Map(
          mg.members
            .filter((m) => m.kind === 'extra')
            .map((m) => {
              const nextCx = inter.anchorX + (m.cx - inter.anchorX) * ratio;
              const nextCy = inter.anchorY + (m.cy - inter.anchorY) * ratio;
              return [
                m.id,
                {
                  scalePercent: Math.max(5, Math.min(100, Number((((m.w * ratio) / box.w) * 100).toFixed(1)))),
                  xPercent: Number((((nextCx - box.x) / box.w) * 100).toFixed(1)),
                  yPercent: Number((((nextCy - box.y) / box.h) * 100).toFixed(1)),
                },
              ];
            })
        );

        if (baseMember) {
          const nextBaseCx = inter.anchorX + (baseMember.cx - inter.anchorX) * ratio;
          const nextBaseCy = inter.anchorY + (baseMember.cy - inter.anchorY) * ratio;
          setPlacement((prev) => ({
            ...prev,
            [activeSide]: {
              ...prev[activeSide],
              enabled: true,
              scalePercent: Math.max(5, Math.min(100, Number((((baseMember.w * ratio) / box.w) * 100).toFixed(1)))),
              xPercent: Number((((nextBaseCx - box.x) / box.w) * 100).toFixed(1)),
              yPercent: Number((((nextBaseCy - box.y) / box.h) * 100).toFixed(1)),
            },
          }));
        }

        if (extraMap.size > 0) {
          setExtraLayersBySide((prev) => ({
            ...prev,
            [activeSide]: prev[activeSide].map((l) => {
              const upd = extraMap.get(l.id);
              return upd ? { ...l, ...upd } : l;
            }),
          }));
        }
        return;
      }

      // Redimensionamento proporcional em GRUPO (Arte + Logo juntas como 1 única imagem!)
      if (inter.layer === 'both' && inter.groupInit && inter.groupInit.unionW > 0) {
        const g = inter.groupInit;
        const ratio = nextW / g.unionW;

        const nextArtCx = inter.anchorX + (g.artCx - inter.anchorX) * ratio;
        const nextArtCy = inter.anchorY + (g.artCy - inter.anchorY) * ratio;
        const nextArtScale = Math.max(8, Math.min(100, Number(((g.artW * ratio) / box.w * 100).toFixed(1))));
        const nextArtX = Number((((nextArtCx - box.x) / box.w) * 100).toFixed(1));
        const nextArtY = Number((((nextArtCy - box.y) / box.h) * 100).toFixed(1));

        const nextLogoCx = inter.anchorX + (g.logoCx - inter.anchorX) * ratio;
        const nextLogoCy = inter.anchorY + (g.logoCy - inter.anchorY) * ratio;
        const nextLogoScale = Math.max(6, Math.min(100, Number(((g.logoW * ratio) / box.w * 100).toFixed(1))));
        const nextLogoX = Number((((nextLogoCx - box.x) / box.w) * 100).toFixed(1));
        const nextLogoY = Number((((nextLogoCy - box.y) / box.h) * 100).toFixed(1));

        setPlacement((prev) => ({
          ...prev,
          [activeSide]: {
            ...prev[activeSide],
            enabled: true,
            scalePercent: nextArtScale,
            xPercent: nextArtX,
            yPercent: nextArtY,
          },
        }));
        setLogoLayers((prev) => {
          const cur = prev[activeSide];
          if (!cur) return prev;
          return {
            ...prev,
            [activeSide]: {
              ...cur,
              scalePercent: nextLogoScale,
              xPercent: nextLogoX,
              yPercent: nextLogoY,
            },
          };
        });
        return;
      }

      const nextCx = inter.anchorX + signX * (nextW / 2);
      const nextCy = inter.anchorY + signY * (nextH / 2);

      const nextScale = Number(((nextW / box.w) * 100).toFixed(1));
      const nextX = Number((((nextCx - box.x) / box.w) * 100).toFixed(1));
      const nextY = Number((((nextCy - box.y) / box.h) * 100).toFixed(1));

      if (inter.layer === 'logo') {
        setLogoLayers((prev) => {
          const cur = prev[activeSide];
          if (!cur) return prev;
          return {
            ...prev,
            [activeSide]: { ...cur, scalePercent: nextScale, xPercent: nextX, yPercent: nextY },
          };
        });
      } else {
        setPlacement((prev) => ({
          ...prev,
          [activeSide]: {
            ...prev[activeSide],
            enabled: true,
            scalePercent: nextScale,
            xPercent: nextX,
            yPercent: nextY,
          },
        }));
      }
      return;
    }

    if (inter.mode === 'move') {
      const dxPct = ((pt.x - inter.startCanvasX) / box.w) * 100;
      const dyPct = ((pt.y - inter.startCanvasY) / box.h) * 100;

      // Clamp exato nos limites físicos onde o retângulo (ou grupo) cabe (zero zona morta!)
      const halfWPct = ((inter.rectW / 2) / box.w) * 100;
      const halfHPct = ((inter.rectH / 2) / box.h) * 100;
      const minX = Math.min(50, halfWPct);
      const maxX = Math.max(50, 100 - halfWPct);
      const minY = Math.min(50, halfHPct);
      const maxY = Math.max(50, 100 - halfHPct);

      let nextX = Math.max(minX, Math.min(maxX, inter.startXPercent + dxPct));
      const nextY = Math.max(minY, Math.min(maxY, inter.startYPercent + dyPct));

      // Imã suave no centro horizontal (50%) — segure Shift para desativar o imã quando não estiver agrupando
      if ((!e.shiftKey || inter.layer === 'both') && Math.abs(nextX - 50) <= 1.4) {
        nextX = 50;
        snapGuideXRef.current = true;
      } else {
        snapGuideXRef.current = false;
      }

      // Movimento em GRUPO MULTI-SELECIONADO (2+ camadas marcadas com checkbox ☑)
      if (inter.multiGroupInit) {
        const mg = inter.multiGroupInit;
        const appliedDxPx = ((nextX - inter.startXPercent) / 100) * box.w;
        const appliedDyPx = ((nextY - inter.startYPercent) / 100) * box.h;

        const baseMember = mg.members.find((m) => m.kind === 'base');
        const extraMap = new Map(
          mg.members
            .filter((m) => m.kind === 'extra')
            .map((m) => [
              m.id,
              {
                xPercent: Number((((m.cx + appliedDxPx - box.x) / box.w) * 100).toFixed(1)),
                yPercent: Number((((m.cy + appliedDyPx - box.y) / box.h) * 100).toFixed(1)),
              },
            ])
        );

        if (baseMember) {
          setPlacement((prev) => ({
            ...prev,
            [activeSide]: {
              ...prev[activeSide],
              enabled: true,
              xPercent: Number((((baseMember.cx + appliedDxPx - box.x) / box.w) * 100).toFixed(1)),
              yPercent: Number((((baseMember.cy + appliedDyPx - box.y) / box.h) * 100).toFixed(1)),
            },
          }));
        }

        if (extraMap.size > 0) {
          setExtraLayersBySide((prev) => ({
            ...prev,
            [activeSide]: prev[activeSide].map((l) => {
              const upd = extraMap.get(l.id);
              return upd ? { ...l, ...upd } : l;
            }),
          }));
        }
        return;
      }

      // Movimento em GRUPO (Arte + Logo juntas preservando distância relativa exata!)
      if (inter.layer === 'both' && inter.groupInit) {
        const g = inter.groupInit;
        const appliedDxPx = ((nextX - inter.startXPercent) / 100) * box.w;
        const appliedDyPx = ((nextY - inter.startYPercent) / 100) * box.h;

        const nextArtX = Number((((g.artCx + appliedDxPx - box.x) / box.w) * 100).toFixed(1));
        const nextArtY = Number((((g.artCy + appliedDyPx - box.y) / box.h) * 100).toFixed(1));
        const nextLogoX = Number((((g.logoCx + appliedDxPx - box.x) / box.w) * 100).toFixed(1));
        const nextLogoY = Number((((g.logoCy + appliedDyPx - box.y) / box.h) * 100).toFixed(1));

        setPlacement((prev) => ({
          ...prev,
          [activeSide]: { ...prev[activeSide], enabled: true, xPercent: nextArtX, yPercent: nextArtY },
        }));
        setLogoLayers((prev) => {
          const cur = prev[activeSide];
          if (!cur) return prev;
          return { ...prev, [activeSide]: { ...cur, xPercent: nextLogoX, yPercent: nextLogoY } };
        });
        return;
      }

      const roundedX = Number(nextX.toFixed(1));
      const roundedY = Number(nextY.toFixed(1));

      if (inter.extraLayerId) {
        const targetId = inter.extraLayerId;
        setExtraLayersBySide((prev) => ({
          ...prev,
          [activeSide]: prev[activeSide].map((l) =>
            l.id === targetId ? { ...l, xPercent: roundedX, yPercent: roundedY } : l
          ),
        }));
        return;
      }

      if (inter.layer === 'logo') {
        setLogoLayers((prev) => {
          const cur = prev[activeSide];
          if (!cur) return prev;
          return { ...prev, [activeSide]: { ...cur, xPercent: roundedX, yPercent: roundedY } };
        });
      } else {
        setPlacement((prev) => ({
          ...prev,
          [activeSide]: {
            ...prev[activeSide],
            enabled: true,
            xPercent: roundedX,
            yPercent: roundedY,
          },
        }));
      }
      return;
    }

    const hit = detectHitTarget(pt.x, pt.y);
    if (hit.target === 'resize') {
      setCanvasCursor(hit.corner === 'nw' || hit.corner === 'se' ? 'nwse-resize' : 'nesw-resize');
    } else if (hit.target === 'move') {
      setCanvasCursor('grab');
    } else {
      setCanvasCursor('default');
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (interactionRef.current.mode !== 'none') {
      interactionRef.current.mode = 'none';
      const hadSnap = snapGuideXRef.current;
      snapGuideXRef.current = false;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Silencioso
      }
      const pt = getCanvasCoords(e.clientX, e.clientY);
      if (pt) {
        const hit = detectHitTarget(pt.x, pt.y);
        if (hit.target === 'resize') {
          setCanvasCursor(hit.corner === 'nw' || hit.corner === 'se' ? 'nwse-resize' : 'nesw-resize');
        } else if (hit.target === 'move') {
          setCanvasCursor('grab');
        } else {
          setCanvasCursor('default');
        }
      } else {
        setCanvasCursor('default');
      }
      if (hadSnap) renderToStageCanvas();
    }
  };

  // Drag & Drop de arquivo de Logo direto para dentro do tracejado vermelho
  const handleCanvasDragOver = (e: React.DragEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (!isDraggingFileOver) setIsDraggingFileOver(true);
  };

  const handleCanvasDragLeave = () => {
    if (isDraggingFileOver) setIsDraggingFileOver(false);
  };

  const handleCanvasDrop = (e: React.DragEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    setIsDraggingFileOver(false);
    if (!ensureObraNamedBeforeImport()) return;
    const files = e.dataTransfer.files;
    if (!files || files.length === 0) return;
    handleAddExtraImageFiles(files);
  };

  // Multi-seleção livre de cores: clique marca/desmarca mantendo ao menos 1 cor ativa + veste no palco
  const selectColorSwatch = (color: DimonaColorOption) => {
    setSelectedColorCodes((prev) => {
      if (prev.includes(color.code)) {
        if (prev.length <= 1) {
          setPreviewColor(color);
          return prev;
        }
        const remaining = prev.filter((c) => c !== color.code);
        if (previewColor.code === color.code) {
          const fallback = modelSpec.colors.find((c) => c.code === remaining[0]) || modelSpec.colors[0];
          if (fallback) setPreviewColor(fallback);
        }
        return remaining;
      }
      setPreviewColor(color);
      return [...prev, color.code];
    });
    setStatusMsg(null);
  };

  // Assinatura viva do Palco: se qualquer camada/lado/cor mudar após Aprovar Arte Final, pede reaprovação do SHA-256
  const currentStageApprovalSignature = JSON.stringify({
    code: artworkCode,
    title: artworkTitle,
    sides: printSidesMode,
    base: effectiveArtworkImageUrl ? `${effectiveArtworkImageUrl.slice(0, 64)}:${effectiveArtworkImageUrl.length}` : '',
    placement,
    baseIdx: baseLayerIndexBySide,
    logos: {
      front: logoLayers.front ? `${logoLayers.front.xPercent}:${logoLayers.front.yPercent}:${logoLayers.front.scalePercent}` : null,
      back: logoLayers.back ? `${logoLayers.back.xPercent}:${logoLayers.back.yPercent}:${logoLayers.back.scalePercent}` : null,
    },
    extras: {
      front: extraLayersBySide.front.map((l) => ({
        id: l.id,
        kind: l.kind,
        v: l.visible,
        x: l.xPercent,
        y: l.yPercent,
        s: l.scalePercent,
        o: l.opacity,
        t: l.colorTint,
        b: l.blendMode,
        srcLen: l.kind === 'image' ? l.src.length : l.text,
      })),
      back: extraLayersBySide.back.map((l) => ({
        id: l.id,
        kind: l.kind,
        v: l.visible,
        x: l.xPercent,
        y: l.yPercent,
        s: l.scalePercent,
        o: l.opacity,
        t: l.colorTint,
        b: l.blendMode,
        srcLen: l.kind === 'image' ? l.src.length : l.text,
      })),
    },
    tint: artColorTint,
    op: artOpacity,
    ef: artEdgeFrameCm,
    efe: artEdgeFeather,
    rb: removeLightBg,
    inv: invertDarkBgArt,
  });

  const hasAnyStageContent = Boolean(
    effectiveArtworkImageUrl || logoLayers.front || logoLayers.back || hasAnyExtraLayers
  );
  const isFinalApprovedForCurrentStage =
    hasAnyStageContent &&
    finalApprovedSignature !== null &&
    finalApprovedSignature === currentStageApprovalSignature;

  // Tratamento de Imagem Universal — atua sobre QUALQUER camada de imagem selecionada (Camada 1, 2, N ou BASE legada)
  const handleTreatActiveImageLayer = async (
    actionType: 'remove_bg_ai' | 'smooth_edges' | 'bw_high_contrast' | 'upscale_300dpi'
  ) => {
    const isExtraImg = selectedExtraLayer?.kind === 'image';
    const isBaseImg = !selectedExtraLayer && activeLayer === 'art' && Boolean(effectiveArtworkImageUrl);
    if (!isExtraImg && !isBaseImg) {
      setStatusMsg('Selecione uma camada de Imagem no Card 3 (Camadas) para aplicar tratamento.');
      return;
    }

    const sourceUrl = isExtraImg ? selectedExtraLayer.src : effectiveArtworkImageUrl;
    const layerLabel = isExtraImg ? selectedExtraLayer.name : artworkTitle || 'Arte Principal';
    setTreatingLayerAction(actionType);

    try {
      let nextDataUrl = '';
      if (actionType === 'remove_bg_ai') {
        setStatusMsg(`Removendo fundo da camada "${layerLabel}"...`);
        try {
          const res = await fetch('/api/studio/ai', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'REMOVE_BACKGROUND', imageUrl: sourceUrl }),
          });
          const data = await res.json();
          if (!res.ok || !data.success || !data.dataUrl) {
            throw new Error('Fallback local');
          }
          nextDataUrl = await extractTransparentPngOnCanvas(data.dataUrl, 'chroma_magenta');
        } catch {
          nextDataUrl = await extractTransparentPngOnCanvas(sourceUrl, 'auto_corners');
        }
      } else if (actionType === 'smooth_edges') {
        setStatusMsg(`Suavizando bordas da camada "${layerLabel}"...`);
        nextDataUrl = await smoothImageEdgesDataUrl(sourceUrl);
      } else if (actionType === 'bw_high_contrast') {
        setStatusMsg(`Convertendo camada "${layerLabel}" para P&B Alto Contraste...`);
        nextDataUrl = await convertImageToHighContrastBwDataUrl(sourceUrl);
      } else if (actionType === 'upscale_300dpi') {
        setStatusMsg(`Aplicando Upscale 300 DPI na camada "${layerLabel}"...`);
        nextDataUrl = await upscaleImageTo300DpiDataUrl(sourceUrl);
      }

      if (!nextDataUrl) return;

      if (isExtraImg && selectedExtraLayer) {
        const preloaded = new Image();
        preloaded.crossOrigin = 'anonymous';
        await new Promise<void>((resolve) => {
          preloaded.onload = () => {
            extraLayerImgsRef.current.set(nextDataUrl, preloaded);
            resolve();
          };
          preloaded.onerror = () => resolve();
          preloaded.src = nextDataUrl;
        });
        extraLayerCacheRef.current.clear();
        handleUpdateExtraLayer(selectedExtraLayer.id, { src: nextDataUrl });
        setExtraLayersTick((t) => t + 1);
      } else {
        processedArtCacheRef.current.clear();
        tintedArtCacheRef.current = null;
        edgeFadeArtCacheRef.current = null;
        setEffectiveArtworkImageUrl(nextDataUrl);
        onBaseArtUrlUpdated?.(nextDataUrl);
      }

      setStatusMsg(`Tratamento aplicado na camada "${layerLabel}" com sucesso! (Ctrl+Z desfaz.)`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro ao processar tratamento da camada.';
      setStatusMsg(msg);
    } finally {
      setTreatingLayerAction(null);
    }
  };

  const handleSaveAppliedMockup = async (
    stage: 'intermediate' | 'final' = 'final',
    options?: {
      allowEmpty?: boolean;
      silent?: boolean;
      overrideCode?: string;
      overrideTitle?: string;
    }
  ) => {
    const stageLabel = stage === 'intermediate' ? 'Arte Intermediária' : 'Arte Final';
    const effectiveCode = (options?.overrideCode || artworkCode || '').trim();
    const effectiveTitle = (options?.overrideTitle || artworkTitle || '').trim();

    if (
      !options?.allowEmpty &&
      !effectiveArtworkImageUrl &&
      !logoLayers.front &&
      !logoLayers.back &&
      !hasAnyExtraLayers
    ) {
      if (!options?.silent) {
        setStatusMsg(`Aplique uma arte, texto ou camada no Palco antes de salvar a ${stageLabel}.`);
      }
      return;
    }

    const hasBackContentNow = Boolean(
      ((effectiveArtworkImageUrl || backArtworkImageUrl || artworkImageUrl) && placement.back.enabled) ||
        logoLayers.back ||
        extraLayersBySide.back.some((l) => l.visible)
    );
    if (stage === 'final' && printSidesMode === 'front_and_back' && !hasBackContentNow) {
      setStatusMsg(
        'Você marcou "Frente e Costas", mas ainda não há estampa nas Costas. Aplique a arte nas Costas ou selecione "Só Frente".'
      );
      return;
    }

    const effectivePlacementToSave =
      printSidesMode === 'front_only'
        ? { ...placement, back: { ...placement.back, enabled: false } }
        : placement;
    const effectiveLogosToSave =
      printSidesMode === 'front_only' ? { ...logoLayers, back: null } : logoLayers;
    const effectiveExtrasToSave =
      printSidesMode === 'front_only' ? { ...extraLayersBySide, back: [] } : extraLayersBySide;

    if (options?.silent) {
      if (autoSaveInFlightRef.current) return;
      autoSaveInFlightRef.current = true;
    } else {
      setSavingAppliedMockup(true);
    }
    try {
      const defaultName = `${effectiveTitle || effectiveCode} · ${previewColor.name}`;
      const finalName = options?.overrideTitle ? defaultName : savedMockupName.trim() || defaultName;
      const previewThumbDataUrl = renderMockupPngDataUrl(previewColor.hex, activeSide);

      const res = await fetch('/api/admin/product-grid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'SAVE_APPLIED_MOCKUP',
          previewThumbDataUrl,
          preset: {
            stage,
            name: finalName,
            artworkId,
            artworkCode: effectiveCode,
            artworkTitle: effectiveTitle,
            artworkImageUrl: effectiveArtworkImageUrl,
            supplierId: selectedSupplierId,
            modelId: selectedModelId,
            modelLabel: selectedModel?.label || selectedModelId,
            previewColorCode: previewColor.code,
            previewColorName: previewColor.name,
            selectedColorCodes,
            selectedSizes,
            activeSide: printSidesMode === 'front_only' ? 'front' : activeSide,
            placement: effectivePlacementToSave,
            logoLayers: effectiveLogosToSave,
            extraLayers: effectiveExtrasToSave,
            baseLayerIndexBySide,
            editorialModelId: selectedEditorialModelId,
            artVariantMode,
            artColorTint,
            artOpacity,
            artEdgeFrameCm,
            artEdgeFeather,
            removeLightBg,
            invertDarkBgArt,
          },
        }),
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.savedMockups)) {
        setSavedMockups(data.savedMockups);
        if (data.savedMockup?.id) setSelectedSavedMockupId(data.savedMockup.id);
        setSavedMockupName(finalName);
        lastSavedIntermediateSigRef.current = currentStageApprovalSignature;
        setHasUnsavedStageChanges(false);

        // Processo jurídico automático APENAS na aprovação da Arte Final (nunca em rascunho Intermediário)
        if (stage === 'final') {
          setFinalApprovedSignature(currentStageApprovalSignature);
          if (onRegisterBlockchain) {
            const w = supplierTemplate.exportWidthPx || 3508;
            const h = supplierTemplate.exportHeightPx || 4961;
            const sheet = renderA3SheetCanvas(w, h);
            if (sheet) {
              void onRegisterBlockchain({
                compositionDataUrl: sheet.toDataURL('image/png'),
                side: activeSide,
              });
            }
          }
        }

        if (options?.silent) {
          const hhmm = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
          setStatusMsg(`✓ Arte Intermediária "${effectiveCode || finalName}" salva automaticamente às ${hhmm}.`);
        } else {
          setStatusMsg(
            data.message ||
              (stage === 'intermediate'
                ? `Arte Intermediária "${finalName}" salva (rascunho editável — pronto para continuar depois).`
                : `Arte Final "${finalName}" aprovada e protocolada no Jurídico com SHA-256.`)
          );
        }
      } else if (!options?.silent) {
        setStatusMsg(data.error || `Erro ao salvar ${stageLabel}.`);
      }
    } catch {
      if (!options?.silent) {
        setStatusMsg(`Erro de conexão ao salvar ${stageLabel}.`);
      }
    } finally {
      if (options?.silent) {
        autoSaveInFlightRef.current = false;
      } else {
        setSavingAppliedMockup(false);
      }
    }
  };

  // Mantém referência atualizada para os hooks de Save ao Nomear e Auto-Save (nunca interfere no Undo/Redo)
  const saveAppliedMockupRef = useRef(handleSaveAppliedMockup);
  saveAppliedMockupRef.current = handleSaveAppliedMockup;

  // 1. Ao clicar em "Salvar Nome" (novo índice atribuído), grava imediatamente a camisa padrão Dimona em branco na lista de Intermediárias
  useEffect(() => {
    const onArtworkNamed = (ev: Event) => {
      const detail = (ev as CustomEvent<{ code?: string; name?: string }>).detail;
      if (!detail?.code || !detail?.name) return;
      void saveAppliedMockupRef.current('intermediate', {
        allowEmpty: true,
        silent: true,
        overrideCode: detail.code,
        overrideTitle: detail.name,
      });
    };
    window.addEventListener('ava:artwork-named', onArtworkNamed);
    return () => window.removeEventListener('ava:artwork-named', onArtworkNamed);
  }, []);

  // 2. Auto-Save silencioso (debounce 4.5s após editar no Palco) — atualiza a Arte Intermediária sem tocar na pilha de Undo/Redo
  useEffect(() => {
    const trimmedTitle = (artworkTitle || '').trim();
    const isNamed =
      Boolean((artworkCode || '').trim()) &&
      trimmedTitle.length >= 2 &&
      !/^sem\s*nome$/i.test(trimmedTitle);
    if (!isNamed) {
      setHasUnsavedStageChanges(false);
      return;
    }
    if (skipNextAutoSaveRef.current) {
      skipNextAutoSaveRef.current = false;
      lastSavedIntermediateSigRef.current = currentStageApprovalSignature;
      setHasUnsavedStageChanges(false);
      return;
    }
    if (!lastSavedIntermediateSigRef.current) {
      lastSavedIntermediateSigRef.current = currentStageApprovalSignature;
      return;
    }
    if (currentStageApprovalSignature === lastSavedIntermediateSigRef.current) {
      return;
    }

    setHasUnsavedStageChanges(true);
    const timer = window.setTimeout(() => {
      void saveAppliedMockupRef.current('intermediate', {
        allowEmpty: true,
        silent: true,
      });
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [currentStageApprovalSignature, artworkCode, artworkTitle]);

  // 3. Proteção ao sair/recarregar enquanto houver alteração não salva ou geração de Grade em andamento
  useEffect(() => {
    if (!hasUnsavedStageChanges && !savingGrid) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasUnsavedStageChanges, savingGrid]);

  const handleRestoreAppliedMockup = (mockupId: string) => {
    skipNextAutoSaveRef.current = true;
    setSelectedSavedMockupId(mockupId);
    const target = savedMockups.find((m) => m.id === mockupId);
    if (!target) return;

    setSelectedSupplierId(target.supplierId || SUPPLIER_STUDIO_TEMPLATES[0].id);

    const spec = getDimonaModelSpec(target.modelId);
    if (target.modelId !== selectedModelId) {
      skipNextModelResetRef.current = true;
      setSelectedModelId(target.modelId);
    }

    const restoredPreviewColor =
      spec.colors.find((c) => c.code === target.previewColorCode) || spec.colors[0];
    if (restoredPreviewColor) setPreviewColor(restoredPreviewColor);

    const validColorCodes = (target.selectedColorCodes || []).filter((code) =>
      spec.colors.some((c) => c.code === code)
    );
    setSelectedColorCodes(
      validColorCodes.length > 0 ? validColorCodes : [restoredPreviewColor?.code || 'PRT']
    );

    const validSizes = (target.selectedSizes || []).filter((s) => spec.sizes.includes(s));
    setSelectedSizes(validSizes.length > 0 ? validSizes : spec.sizes);

    setActiveSide(target.activeSide || 'front');
    setArtVariantMode(target.artVariantMode || 'AUTO');
    setArtColorTint(target.artColorTint ?? null);
    setArtOpacity(typeof target.artOpacity === 'number' ? Math.max(5, Math.min(100, target.artOpacity)) : 100);
    setArtEdgeFrameCm(typeof target.artEdgeFrameCm === 'number' ? Math.max(0, Math.min(4, target.artEdgeFrameCm)) : 0);
    setArtEdgeFeather(typeof target.artEdgeFeather === 'number' ? Math.max(0, Math.min(100, target.artEdgeFeather)) : 0);
    edgeFadeArtCacheRef.current = null;
    setRemoveLightBg(Boolean(target.removeLightBg));
    setInvertDarkBgArt(Boolean(target.invertDarkBgArt));

    if (target.artworkImageUrl) {
      setEffectiveArtworkImageUrl(target.artworkImageUrl);
    }
    if (target.placement) {
      setPlacement(target.placement);
    }

    // Restaura Camada 2 (Logos Frente e Costas) recarregando as imagens em memória
    const restoredLogos = target.logoLayers || { front: null, back: null };
    setLogoLayers(restoredLogos);
    (['front', 'back'] as const).forEach((side) => {
      const cfg = restoredLogos[side];
      if (!cfg?.src) {
        logoImgRefs.current[side] = null;
        return;
      }
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        logoImgRefs.current[side] = img;
        setLogoTick((t) => t + 1);
      };
      img.src = cfg.src;
    });

    // Restaura Camadas Extras (Imagens + Textos Editáveis)
    const restoredExtras: StudioLayersBySide =
      target.extraLayers && typeof target.extraLayers === 'object'
        ? {
            front: Array.isArray(target.extraLayers.front) ? target.extraLayers.front : [],
            back: Array.isArray(target.extraLayers.back) ? target.extraLayers.back : [],
          }
        : createEmptyLayersBySide();
    extraLayerCacheRef.current.clear();
    setExtraLayersBySide(restoredExtras);
    setBaseLayerIndexBySide(
      target.baseLayerIndexBySide && typeof target.baseLayerIndexBySide === 'object'
        ? {
            front: Math.max(0, Number(target.baseLayerIndexBySide.front) || 0),
            back: Math.max(0, Number(target.baseLayerIndexBySide.back) || 0),
          }
        : { front: 0, back: 0 }
    );
    setSelectedExtraLayerId(null);
    const restoredHasBack = Boolean(
      target.placement?.back?.enabled ||
        restoredLogos.back ||
        (restoredExtras.back && restoredExtras.back.length > 0)
    );
    setPrintSidesMode(restoredHasBack ? 'front_and_back' : 'front_only');
    unifiedUrlBySideRef.current = { front: null, back: null };
    setPreFlattenSnapshotBySide({ front: null, back: null });
    ([...restoredExtras.front, ...restoredExtras.back]).forEach((layer) => {
      if (layer.kind === 'image' && layer.src && !extraLayerImgsRef.current.has(layer.src)) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          extraLayerImgsRef.current.set(layer.src, img);
          setExtraLayersTick((t) => t + 1);
        };
        img.src = layer.src;
      } else if (layer.kind === 'text') {
        ensureStudioGoogleFont(layer.fontFamily, () => {
          extraLayerCacheRef.current.clear();
          setExtraLayersTick((t) => t + 1);
        });
      }
    });

    setSavedMockupName(target.name);
    if (target.editorialModelId) {
      setSelectedEditorialModelId(getEditorialModelPreset(target.editorialModelId).id);
    }
    onRestoreMockupIdentity?.({
      artworkTitle: (target.artworkTitle || target.name || '').trim(),
      artworkCode: (target.artworkCode || '').trim(),
    });
    setActiveLayer(restoredLogos[target.activeSide || 'front'] ? 'logo' : 'art');
    setStatusMsg(`Camisa "${target.name}" restaurada no palco. Escolha as cores/tamanhos e clique em "Gerar Grade".`);
  };

  const handleDeleteAppliedMockup = async (mockupId: string) => {
    const target = savedMockups.find((m) => m.id === mockupId);
    if (!target) return;
    if (!window.confirm(`Excluir "${target.name}" da lista de Camisas Salvas?`)) return;
    try {
      const res = await fetch('/api/admin/product-grid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'DELETE_APPLIED_MOCKUP', id: mockupId }),
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.savedMockups)) {
        setSavedMockups(data.savedMockups);
        if (selectedSavedMockupId === mockupId) setSelectedSavedMockupId('');
        setStatusMsg(data.message || 'Camisa removida.');
      }
    } catch {
      setStatusMsg('Erro ao excluir camisa salva.');
    }
  };

  const handleClearMockup = () => {
    setActiveSide('front');
    setPrintSidesMode('front_only');
    setActiveLayer('art');
    setZoomLevel(1);
    setShowRedGuide(true);
    setArtVariantMode('AUTO');
    setArtColorTint(null);
    setArtOpacity(100);
    setArtEdgeFrameCm(0);
    setArtEdgeFeather(0);
    edgeFadeArtCacheRef.current = null;
    loadedImgRef.current = null;
    processedArtCacheRef.current.clear();
    tintedArtCacheRef.current = null;
    setEffectiveArtworkImageUrl('');
    setArtLoadedTick((t) => t + 1);
    logoImgRefs.current = { front: null, back: null };
    setLogoLayers({ front: null, back: null });
    setLogoTick((t) => t + 1);
    extraLayerCacheRef.current.clear();
    setExtraLayersBySide(createEmptyLayersBySide());
    setBaseLayerIndexBySide({ front: 0, back: 0 });
    unifiedUrlBySideRef.current = { front: null, back: null };
    setPreFlattenSnapshotBySide({ front: null, back: null });
    setSelectedExtraLayerId(null);
    setCheckedLayerIdsBySide({ front: [], back: [] });
    setExtraLayersTick((t) => t + 1);
    setSavedMockupName('');
    setSelectedSavedMockupId('');
    setFinalApprovedSignature(null);
    setPlacement({
      front: { xPercent: 50, yPercent: 34, scalePercent: 100, enabled: false },
      back: { xPercent: 50, yPercent: 30, scalePercent: 100, enabled: false },
    });
    try {
      window.localStorage.removeItem('ava_mockup_studio_draft_v1');
    } catch {
      // Silencioso
    }
    setStatusMsg('Mockup limpo! Selecione uma arte, recupere uma Camisa Salva ou aplique a Logo.');
    resetUndoHistory();
  };

  // ======================== HISTÓRICO UNDO / REDO (ATÉ 15 PASSOS) ========================
  const MAX_UNDO_STEPS = 15;
  type StudioUndoSnapshot = {
    placement: StudioPlacementConfig;
    extraLayersBySide: StudioLayersBySide;
    baseLayerIndexBySide: { front: number; back: number };
    logoLayers: { front: LogoLayerState | null; back: LogoLayerState | null };
    artColorTint: LayerColorTint;
    artOpacity: number;
    artEdgeFrameCm: number;
    artEdgeFeather: number;
    artBlendMode: BlendModeOption;
    logoBlendMode: BlendModeOption;
    artVariantMode: 'AUTO' | 'LIGHT_BG' | 'DARK_BG' | 'SPECIAL';
    displacementStrength: number;
    fabricShading: number;
    inkOpacity: number;
    effectiveArtworkImageUrl: string;
    preFlattenSnapshotBySide: {
      front: PreFlattenSideSnapshot | null;
      back: PreFlattenSideSnapshot | null;
    };
  };

  const undoHistoryRef = useRef<{ stack: StudioUndoSnapshot[]; index: number; lastKey: string }>({
    stack: [],
    index: -1,
    lastKey: '',
  });
  const isApplyingHistoryRef = useRef<boolean>(false);
  const [undoCounts, setUndoCounts] = useState<{ undo: number; redo: number }>({ undo: 0, redo: 0 });

  const syncUndoCounts = useCallback(() => {
    const h = undoHistoryRef.current;
    setUndoCounts({
      undo: Math.max(0, h.index),
      redo: Math.max(0, h.stack.length - 1 - h.index),
    });
  }, []);

  const resetUndoHistory = useCallback(() => {
    undoHistoryRef.current = { stack: [], index: -1, lastKey: '' };
    setUndoCounts({ undo: 0, redo: 0 });
  }, []);

  const buildCurrentSnapshot = useCallback((): StudioUndoSnapshot => ({
    placement: {
      front: { ...placement.front },
      back: { ...placement.back },
    },
    extraLayersBySide: {
      front: extraLayersBySide.front.map((l) => ({ ...l })),
      back: extraLayersBySide.back.map((l) => ({ ...l })),
    },
    baseLayerIndexBySide: { ...baseLayerIndexBySide },
    logoLayers: {
      front: logoLayers.front ? { ...logoLayers.front } : null,
      back: logoLayers.back ? { ...logoLayers.back } : null,
    },
    artColorTint,
    artOpacity,
    artEdgeFrameCm,
    artEdgeFeather,
    artBlendMode,
    logoBlendMode,
    artVariantMode,
    displacementStrength,
    fabricShading,
    inkOpacity,
    effectiveArtworkImageUrl,
    preFlattenSnapshotBySide: {
      front: preFlattenSnapshotBySide.front ? { ...preFlattenSnapshotBySide.front } : null,
      back: preFlattenSnapshotBySide.back ? { ...preFlattenSnapshotBySide.back } : null,
    },
  }), [
    placement,
    extraLayersBySide,
    baseLayerIndexBySide,
    logoLayers,
    artColorTint,
    artOpacity,
    artEdgeFrameCm,
    artEdgeFeather,
    artBlendMode,
    logoBlendMode,
    artVariantMode,
    displacementStrength,
    fabricShading,
    inkOpacity,
    effectiveArtworkImageUrl,
    preFlattenSnapshotBySide,
  ]);

  // Grava snapshot automaticamente com debounce curto (350ms) para agrupar arrastes/sliders em 1 único passo
  useEffect(() => {
    if (isApplyingHistoryRef.current) {
      isApplyingHistoryRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      const snap = buildCurrentSnapshot();
      const key = JSON.stringify(snap);
      const h = undoHistoryRef.current;
      if (key === h.lastKey) return;

      const nextStack = h.stack.slice(0, h.index + 1);
      nextStack.push(snap);
      if (nextStack.length > MAX_UNDO_STEPS + 1) {
        nextStack.shift();
      }
      undoHistoryRef.current = {
        stack: nextStack,
        index: nextStack.length - 1,
        lastKey: key,
      };
      syncUndoCounts();
    }, 350);
    return () => window.clearTimeout(timer);
  }, [buildCurrentSnapshot, syncUndoCounts]);

  const applyHistorySnapshot = useCallback((snap: StudioUndoSnapshot) => {
    isApplyingHistoryRef.current = true;
    edgeFadeArtCacheRef.current = null;
    tintedArtCacheRef.current = null;
    extraLayerCacheRef.current.clear();

    setPlacement({
      front: { ...snap.placement.front },
      back: { ...snap.placement.back },
    });
    setExtraLayersBySide({
      front: snap.extraLayersBySide.front.map((l) => ({ ...l })),
      back: snap.extraLayersBySide.back.map((l) => ({ ...l })),
    });
    setBaseLayerIndexBySide({ ...snap.baseLayerIndexBySide });
    setLogoLayers({
      front: snap.logoLayers.front ? { ...snap.logoLayers.front } : null,
      back: snap.logoLayers.back ? { ...snap.logoLayers.back } : null,
    });
    setArtColorTint(snap.artColorTint);
    setArtOpacity(snap.artOpacity);
    setArtEdgeFrameCm(snap.artEdgeFrameCm);
    setArtEdgeFeather(snap.artEdgeFeather);
    setArtBlendMode(snap.artBlendMode);
    setLogoBlendMode(snap.logoBlendMode);
    setArtVariantMode(snap.artVariantMode);
    setDisplacementStrength(snap.displacementStrength);
    setFabricShading(snap.fabricShading);
    setInkOpacity(snap.inkOpacity);
    unifiedUrlBySideRef.current = {
      front: snap.preFlattenSnapshotBySide.front ? snap.effectiveArtworkImageUrl : null,
      back: snap.preFlattenSnapshotBySide.back ? snap.effectiveArtworkImageUrl : null,
    };
    setPreFlattenSnapshotBySide({
      front: snap.preFlattenSnapshotBySide.front ? { ...snap.preFlattenSnapshotBySide.front } : null,
      back: snap.preFlattenSnapshotBySide.back ? { ...snap.preFlattenSnapshotBySide.back } : null,
    });
    const cachedUndoImg = snap.effectiveArtworkImageUrl
      ? loadedBaseImgCacheRef.current.get(snap.effectiveArtworkImageUrl) || null
      : null;
    loadedImgRef.current = cachedUndoImg && cachedUndoImg.naturalWidth > 0 ? cachedUndoImg : null;
    processedArtCacheRef.current.clear();
    setEffectiveArtworkImageUrl(snap.effectiveArtworkImageUrl);
    setExtraLayersTick((t) => t + 1);
    setLogoTick((t) => t + 1);
    setArtLoadedTick((t) => t + 1);
  }, []);

  const handleUndo = useCallback(() => {
    const h = undoHistoryRef.current;
    if (h.index <= 0) return;
    const targetIdx = h.index - 1;
    const snap = h.stack[targetIdx];
    if (!snap) return;
    h.index = targetIdx;
    h.lastKey = JSON.stringify(snap);
    applyHistorySnapshot(snap);
    syncUndoCounts();
    setStatusMsg(`↶ Desfeito (${targetIdx}/${h.stack.length - 1})`);
  }, [applyHistorySnapshot, syncUndoCounts]);

  const handleRedo = useCallback(() => {
    const h = undoHistoryRef.current;
    if (h.index >= h.stack.length - 1) return;
    const targetIdx = h.index + 1;
    const snap = h.stack[targetIdx];
    if (!snap) return;
    h.index = targetIdx;
    h.lastKey = JSON.stringify(snap);
    applyHistorySnapshot(snap);
    syncUndoCounts();
    setStatusMsg(`↷ Refeito (${targetIdx}/${h.stack.length - 1})`);
  }, [applyHistorySnapshot, syncUndoCounts]);

  // Atalhos globais Ctrl+Z (Desfazer) e Ctrl+Shift+Z / Ctrl+Y (Refazer)
  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || target?.isContentEditable) {
        return;
      }
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        if (undoHistoryRef.current.index > 0) {
          e.preventDefault();
          handleUndo();
        }
      } else if ((key === 'z' && e.shiftKey) || key === 'y') {
        if (undoHistoryRef.current.index < undoHistoryRef.current.stack.length - 1) {
          e.preventDefault();
          handleRedo();
        }
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [handleUndo, handleRedo]);

  const toggleSizeSelection = (size: string) => {
    setSelectedSizes((prev) =>
      prev.includes(size)
        ? prev.length > 1
          ? prev.filter((s) => s !== size)
          : prev
        : [...prev, size]
    );
  };

  // Gera PNG transparente 300 DPI unificado (Camada 1 + Camada 2 Logo) no gabarito do Fornecedor selecionado
  const renderDesignPngDataUrl = (
    side: 'front' | 'back',
    profile: 'LIGHT_BG' | 'DARK_BG' | 'SPECIAL',
    colorHex: string
  ): string | null => {
    const artSource = getProcessedArtSource(profile);
    const sideCfg = placement[side];
    const hasArt = Boolean(artSource && sideCfg.enabled);

    const logoCfg = logoLayers[side];
    const logoSource = getProcessedLogoSource(side, colorHex);
    const hasLogo = Boolean(logoCfg && logoSource);
    const sideExtras = (extraLayersBySide[side] || []).filter((l) => l.visible);

    if (!hasArt && !hasLogo && sideExtras.length === 0) return null;

    const outCanvas = document.createElement('canvas');
    const outW = supplierTemplate.exportWidthPx || modelSpec.printWidthPx || 3508;
    const outH = supplierTemplate.exportHeightPx || modelSpec.printHeightPx || 4961;
    outCanvas.width = outW;
    outCanvas.height = outH;
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) return null;

    outCtx.clearRect(0, 0, outW, outH);
    const fullBox = { x: 0, y: 0, w: outW, h: outH };
    const rawSideExtras = extraLayersBySide[side] || [];
    const clampedBaseIdx = Math.max(0, Math.min(rawSideExtras.length, baseLayerIndexBySide[side] ?? 0));

    const drawDesignExtra = (extraLayer: StudioLayer) => {
      if (!extraLayer.visible) return;
      const extraSource = getProcessedExtraLayerSource(extraLayer, colorHex);
      if (!extraSource) return;
      const natW =
        extraSource instanceof HTMLImageElement ? extraSource.naturalWidth : extraSource.width;
      const natH =
        extraSource instanceof HTMLImageElement ? extraSource.naturalHeight : extraSource.height;
      const r = computeRectFromAspect(fullBox, natW, natH, extraLayer);
      outCtx.save();
      if (extraLayer.opacity < 100) {
        outCtx.globalAlpha = Math.max(0.05, Math.min(1, extraLayer.opacity / 100));
      }
      outCtx.drawImage(extraSource, r.x, r.y, r.w, r.h);
      outCtx.restore();
    };

    for (let i = 0; i < clampedBaseIdx; i++) {
      drawDesignExtra(rawSideExtras[i]);
    }

    if (hasArt && artSource) {
      const r = computeLayerRect(fullBox, artSource, sideCfg);
      outCtx.save();
      if (artOpacity < 100) {
        outCtx.globalAlpha = Math.max(0.05, Math.min(1, artOpacity / 100));
      }
      outCtx.drawImage(artSource, r.x, r.y, r.w, r.h);
      outCtx.restore();
    }

    if (hasLogo && logoSource && logoCfg) {
      const r = computeLayerRect(fullBox, logoSource, logoCfg);
      outCtx.drawImage(logoSource, r.x, r.y, r.w, r.h);
    }

    for (let i = clampedBaseIdx; i < rawSideExtras.length; i++) {
      drawDesignExtra(rawSideExtras[i]);
    }

    return outCanvas.toDataURL('image/png');
  };

  const renderMockupPngDataUrl = (colorHex: string, side: 'front' | 'back'): string => {
    const outCanvas = document.createElement('canvas');
    outCanvas.width = CANVAS_W;
    outCanvas.height = CANVAS_H;
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) return '';
    drawScene(outCtx, colorHex, side, false);
    return outCanvas.toDataURL('image/png');
  };

  // Exporta Mockup padronizado: 3:4 (Biblioteca / Vitrine & Feed), 9:16 (Atelier / Stories & Reels) ou 1:1 (Tela de Compra)
  const renderStandardMockupDataUrl = (
    colorHex: string,
    side: 'front' | 'back',
    mode: 'technical' | 'artistic',
    aspect: '3:4' | '9:16' | '1:1',
    colorCode?: string
  ): string => {
    const baseCanvas = document.createElement('canvas');
    baseCanvas.width = CANVAS_W * 2;
    baseCanvas.height = CANVAS_H * 2;
    const baseCtx = baseCanvas.getContext('2d');
    if (!baseCtx) return '';
    baseCtx.scale(2, 2);
    drawScene(baseCtx, colorHex, side, false, mode, colorCode);

    const outCanvas = document.createElement('canvas');
    if (aspect === '1:1') {
      outCanvas.width = 1200;
      outCanvas.height = 1200;
      const outCtx = outCanvas.getContext('2d');
      if (!outCtx) return '';
      outCtx.fillStyle = '#FFFFFF';
      outCtx.fillRect(0, 0, 1200, 1200);
      if (mode === 'technical') {
        // Camiseta solo 1:1: encaixa 100% da peça centralizada (gola + mangas + barra intactas, zero corte)
        const scale = Math.min(1200 / baseCanvas.width, 1200 / baseCanvas.height);
        const dw = Math.round(baseCanvas.width * scale);
        const dh = Math.round(baseCanvas.height * scale);
        outCtx.drawImage(
          baseCanvas,
          0,
          0,
          baseCanvas.width,
          baseCanvas.height,
          Math.round((1200 - dw) / 2),
          Math.round((1200 - dh) / 2),
          dw,
          dh
        );
      } else {
        // Artístico 1:1: enquadra os 1200×1200 superiores (cabeça, gola e estampa 100% visíveis)
        outCtx.drawImage(baseCanvas, 0, 0, 1200, 1200, 0, 0, 1200, 1200);
      }
      return outCanvas.toDataURL('image/png');
    }

    if (aspect === '3:4') {
      // 3:4 Biblioteca / Card Vitrine & Feed Instagram (900×1200) — proporção nativa do palco (1200×1600), zero espaço morto
      outCanvas.width = 900;
      outCanvas.height = 1200;
      const outCtx = outCanvas.getContext('2d');
      if (!outCtx) return '';
      outCtx.fillStyle = '#FFFFFF';
      outCtx.fillRect(0, 0, 900, 1200);
      outCtx.drawImage(baseCanvas, 0, 0, baseCanvas.width, baseCanvas.height, 0, 0, 900, 1200);
      return outCanvas.toDataURL('image/png');
    }

    // 9:16 Atelier / Instagram Stories & Reels (900×1600) — fundo totalmente branco (#FFFFFF) sem faixa morta
    outCanvas.width = 900;
    outCanvas.height = 1600;
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) return '';
    outCtx.fillStyle = '#FFFFFF';
    outCtx.fillRect(0, 0, 900, 1600);
    if (mode === 'artistic') {
      // Foto editorial preenche 100% da altura 9:16 (cover centralizado — ombros/mangas 100% dentro, zero faixa)
      const drawH = 1600;
      const drawW = Math.round((baseCanvas.width / baseCanvas.height) * drawH);
      const drawX = Math.round((900 - drawW) / 2);
      outCtx.drawImage(baseCanvas, 0, 0, baseCanvas.width, baseCanvas.height, drawX, 0, drawW, drawH);
    } else {
      // Camiseta técnica centralizada verticalmente sobre fundo branco puro (#FFFFFF)
      const drawW = 900;
      const drawH = Math.round((baseCanvas.height / baseCanvas.width) * drawW);
      const drawY = Math.round((1600 - drawH) / 2);
      outCtx.drawImage(baseCanvas, 0, 0, baseCanvas.width, baseCanvas.height, 0, drawY, drawW, drawH);
    }
    return outCanvas.toDataURL('image/png');
  };

  // Visão Quadro A3 em destaque 1:1 (1200×1200) com nitidez nativa 300 DPI (nunca estica miniatura reduzida!)
  const renderQuadro1x1DataUrl = (side: 'front' | 'back'): string | null => {
    const sideCfg = placement[side];
    const profile = resolveProfileForColor(previewColor.hex);
    const artSource = sideCfg.enabled ? getProcessedArtSource(profile) : null;
    const logoCfg = logoLayers[side];
    const visibleExtras = (extraLayersBySide[side] || []).filter((l) => l.visible);

    // Se houver apenas a Arte Principal (BASE) visível, renderiza direto da matriz 300 DPI original (zero serrilhado!)
    const isSingleBaseOnly = Boolean(artSource && !logoCfg && visibleExtras.length === 0);
    let sourceCanvas: HTMLCanvasElement | HTMLImageElement | null = null;
    let cropX = 0;
    let cropY = 0;
    let cropW = 0;
    let cropH = 0;
    let avgLum = 0;

    if (isSingleBaseOnly && artSource) {
      const natW = artSource instanceof HTMLImageElement ? artSource.naturalWidth : artSource.width;
      const natH = artSource instanceof HTMLImageElement ? artSource.naturalHeight : artSource.height;
      if (natW > 0 && natH > 0) {
        const tmp = document.createElement('canvas');
        tmp.width = natW;
        tmp.height = natH;
        const tCtx = tmp.getContext('2d');
        if (tCtx) {
          tCtx.drawImage(artSource, 0, 0, natW, natH);
          const d = tCtx.getImageData(0, 0, natW, natH).data;
          let minX = natW;
          let minY = natH;
          let maxX = -1;
          let maxY = -1;
          let lumSum = 0;
          let lumCount = 0;
          for (let y = 0; y < natH; y += 2) {
            for (let x = 0; x < natW; x += 2) {
              const idx = (y * natW + x) * 4;
              if (d[idx + 3] > 16) {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
                lumSum += 0.299 * d[idx] + 0.587 * d[idx + 1] + 0.114 * d[idx + 2];
                lumCount++;
              }
            }
          }
          if (maxX > minX && maxY > minY) {
            sourceCanvas = tmp;
            cropX = minX;
            cropY = minY;
            cropW = maxX - minX + 2;
            cropH = maxY - minY + 2;
            avgLum = lumCount > 0 ? lumSum / lumCount : 0;
          }
        }
      }
    }

    if (!sourceCanvas) {
      // Composição multicamadas: renderiza na resolução cheia 300 DPI (3508×4961) para manter nitidez mesmo em logos pequenas
      const sheet = renderA3SheetCanvas(3508, 4961);
      if (!sheet) return null;
      const sCtx = sheet.getContext('2d');
      if (!sCtx) return null;
      const imgData = sCtx.getImageData(0, 0, sheet.width, sheet.height).data;
      let minX = sheet.width;
      let minY = sheet.height;
      let maxX = -1;
      let maxY = -1;
      let lumSum = 0;
      let lumCount = 0;
      for (let y = 0; y < sheet.height; y += 3) {
        for (let x = 0; x < sheet.width; x += 3) {
          const idx = (y * sheet.width + x) * 4;
          if (imgData[idx + 3] > 16) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
            lumSum += 0.299 * imgData[idx] + 0.587 * imgData[idx + 1] + 0.114 * imgData[idx + 2];
            lumCount++;
          }
        }
      }
      if (maxX <= minX || maxY <= minY) return null;
      sourceCanvas = sheet;
      cropX = minX;
      cropY = minY;
      cropW = maxX - minX + 3;
      cropH = maxY - minY + 3;
      avgLum = lumCount > 0 ? lumSum / lumCount : 0;
    }

    const isLightArt = avgLum >= 165;
    const out = document.createElement('canvas');
    out.width = 1200;
    out.height = 1200;
    const ctx = out.getContext('2d');
    if (!ctx) return null;
    // Contraste automático: fundo escuro elegante (#18181B) para artes claras/brancas; branco puro (#FFFFFF) para artes escuras
    ctx.fillStyle = isLightArt ? '#18181B' : '#FFFFFF';
    ctx.fillRect(0, 0, 1200, 1200);
    const maxBox = 920;
    const scale = Math.min(maxBox / cropW, maxBox / cropH);
    const dw = Math.round(cropW * scale);
    const dh = Math.round(cropH * scale);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      sourceCanvas,
      cropX,
      cropY,
      cropW,
      cropH,
      Math.round((1200 - dw) / 2),
      Math.round((1200 - dh) / 2),
      dw,
      dh
    );
    return out.toDataURL('image/png');
  };

  const uploadMediaPng = async (
    dataUrl: string,
    prefix: string,
    folder?: string
  ): Promise<string> => {
    let lastError = 'Falha ao salvar mídia pública.';
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const res = await fetch('/api/admin/product-grid', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'UPLOAD_MEDIA',
            dataUrl,
            prefix,
            ...(folder ? { folder } : {}),
          }),
        });
        if (!res.ok) {
          lastError = `HTTP ${res.status} ao enviar ${prefix}`;
          if (attempt < 3) {
            await new Promise((r) => setTimeout(r, 800 * attempt));
            continue;
          }
          throw new Error(lastError);
        }
        const data = await res.json();
        if (!data.success || !data.url) {
          lastError = data.error || `Falha ao salvar ${prefix}.`;
          if (attempt < 3) {
            await new Promise((r) => setTimeout(r, 800 * attempt));
            continue;
          }
          throw new Error(lastError);
        }
        return data.url;
      } catch (err: any) {
        lastError = err?.message || lastError;
        if (attempt < 3) {
          await new Promise((r) => setTimeout(r, 800 * attempt));
          continue;
        }
        throw new Error(lastError);
      }
    }
    throw new Error(lastError);
  };

  const handleApplyToMixAndSaveGrid = async () => {
    const hasFrontBase = Boolean((effectiveArtworkImageUrl || artworkImageUrl) && placement.front.enabled);
    const hasBackBase = Boolean((effectiveArtworkImageUrl || backArtworkImageUrl || artworkImageUrl) && placement.back.enabled);
    const hasFrontAnything = Boolean(
      hasFrontBase ||
        logoLayers.front ||
        extraLayersBySide.front.some((l) => l.visible)
    );
    const hasBackAnything =
      printSidesMode === 'front_and_back' &&
      Boolean(
        hasBackBase ||
          logoLayers.back ||
          extraLayersBySide.back.some((l) => l.visible)
      );
    if (!hasFrontAnything && !hasBackAnything) {
      setStatusMsg('Carregue uma arte ou adicione camadas no Palco antes de gerar a Grade.');
      return;
    }

    setSavingGrid(true);
    setStatusMsg(
      `Exportando ${supplierTemplate.shortName} ${supplierTemplate.dpi} DPI (Produção) + 3:4 & 1:1 (Biblioteca) + 9:16 (Atelier/Instagram)...`
    );

    const codeSlug = (artworkCode || 'ava')
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '')
      .slice(0, 24) || 'ava';
    const r2ProdFolder = `05-grade/${codeSlug}/producao`;
    const r2BibFolder = `05-grade/${codeSlug}/biblioteca`;
    const r2AtelierFolder = `05-grade/${codeSlug}/atelier`;

    try {
      const designCache = new Map<string, { front: string; back?: string }>();

      const getUploadedDesignsForProfile = async (
        profile: 'LIGHT_BG' | 'DARK_BG' | 'SPECIAL',
        colorHex: string
      ) => {
        const darkTag = isHexDark(colorHex) ? 'dark' : 'light';
        const cacheKey = `${profile}_${darkTag}`;
        const cached = designCache.get(cacheKey);
        if (cached) return cached;

        const frontDesignDataUrl = renderDesignPngDataUrl('front', profile, colorHex);
        const backDesignDataUrl = renderDesignPngDataUrl('back', profile, colorHex);

        const front = frontDesignDataUrl
          ? await uploadMediaPng(frontDesignDataUrl, `design_front_${artworkCode}_${cacheKey.toLowerCase()}`, r2ProdFolder)
          : artworkImageUrl;
        const back = backDesignDataUrl
          ? await uploadMediaPng(backDesignDataUrl, `design_back_${artworkCode}_${cacheKey.toLowerCase()}`, r2ProdFolder)
          : undefined;

        const pair = { front, back };
        designCache.set(cacheKey, pair);
        return pair;
      };

      // Visão Quadro A3 em destaque 1:1 (gerada 1 vez para a arte)
      let quadro1x1Url: string | undefined;
      try {
        const quadroData = renderQuadro1x1DataUrl(activeSide);
        if (quadroData) {
          quadro1x1Url = await uploadMediaPng(quadroData, `quadro_1x1_${artworkCode}`, r2BibFolder);
        }
      } catch {
        // opcional
      }

      // Garante pré-carregamento das fotos editoriais de TODAS as cores selecionadas antes de renderizar a Grade
      const ensureEditorialAssetLoaded = (colorCode: string, side: 'front' | 'back'): Promise<void> =>
        new Promise((resolve) => {
          const preset = getEditorialModelPreset(selectedEditorialModelId);
          const resolvedColor = preset.photos[colorCode] ? colorCode : 'CHM';
          const key = `${preset.id}_${resolvedColor}_${side}`;
          if (editorialAssetsCacheRef.current.has(key)) {
            resolve();
            return;
          }
          const srcUrl = preset.photos[resolvedColor]?.[side];
          if (!srcUrl) {
            resolve();
            return;
          }
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            const asset = prepareEditorialPhotoAssets(img);
            if (asset) {
              editorialAssetsCacheRef.current.set(key, asset);
            }
            resolve();
          };
          img.onerror = () => resolve();
          img.src = srcUrl;
        });

      const chosenColors = modelSpec.colors.filter((c) => selectedColorCodes.includes(c.code));
      const newGridItems: ProductGridItem[] = [];
      const now = new Date().toISOString();

      for (let colorIdx = 0; colorIdx < chosenColors.length; colorIdx++) {
        const color = chosenColors[colorIdx];
        setStatusMsg(
          `Gerando Grade no R2 — Cor ${colorIdx + 1}/${chosenColors.length} (${color.name})... aguarde concluir.`
        );
        await ensureEditorialAssetLoaded(color.code, 'front');
        if (hasBackAnything) {
          await ensureEditorialAssetLoaded(color.code, 'back');
        }
        const profile = resolveProfileForColor(color.hex);
        const designs = await getUploadedDesignsForProfile(profile, color.hex);

        const mockFront3x4 = renderStandardMockupDataUrl(color.hex, 'front', 'technical', '3:4', color.code);
        const mockFront9x16 = renderStandardMockupDataUrl(color.hex, 'front', 'technical', '9:16', color.code);
        const mockFront1x1 = renderStandardMockupDataUrl(color.hex, 'front', 'technical', '1:1', color.code);
        const artFront3x4 = renderStandardMockupDataUrl(color.hex, 'front', 'artistic', '3:4', color.code);
        const artFront9x16 = renderStandardMockupDataUrl(color.hex, 'front', 'artistic', '9:16', color.code);
        const artFront1x1 = renderStandardMockupDataUrl(color.hex, 'front', 'artistic', '1:1', color.code);

        const [
          mockupFront3x4Url,
          mockupFrontUrl,
          mockupFront1x1Url,
          artisticFront3x4Url,
          artisticFront9x16Url,
          artisticFront1x1Url,
        ] = await Promise.all([
          uploadMediaPng(mockFront3x4, `mock_front_3x4_${artworkCode}_${color.code}`, r2BibFolder),
          uploadMediaPng(mockFront9x16, `mock_front_9x16_${artworkCode}_${color.code}`, r2AtelierFolder),
          uploadMediaPng(mockFront1x1, `mock_front_1x1_${artworkCode}_${color.code}`, r2BibFolder),
          uploadMediaPng(artFront3x4, `artistic_front_3x4_${artworkCode}_${color.code}`, r2BibFolder),
          uploadMediaPng(artFront9x16, `artistic_front_9x16_${artworkCode}_${color.code}`, r2AtelierFolder),
          uploadMediaPng(artFront1x1, `artistic_front_1x1_${artworkCode}_${color.code}`, r2BibFolder),
        ]);

        let mockupBack3x4Url: string | undefined;
        let mockupBackUrl: string | undefined;
        let mockupBack1x1Url: string | undefined;
        let artisticBack3x4Url: string | undefined;
        let artisticBack9x16Url: string | undefined;
        let artisticBack1x1Url: string | undefined;
        if (hasBackAnything) {
          const mockBack3x4 = renderStandardMockupDataUrl(color.hex, 'back', 'technical', '3:4', color.code);
          const mockBack9x16 = renderStandardMockupDataUrl(color.hex, 'back', 'technical', '9:16', color.code);
          const mockBack1x1 = renderStandardMockupDataUrl(color.hex, 'back', 'technical', '1:1', color.code);
          const artBack3x4 = renderStandardMockupDataUrl(color.hex, 'back', 'artistic', '3:4', color.code);
          const artBack9x16 = renderStandardMockupDataUrl(color.hex, 'back', 'artistic', '9:16', color.code);
          const artBack1x1 = renderStandardMockupDataUrl(color.hex, 'back', 'artistic', '1:1', color.code);
          [
            mockupBack3x4Url,
            mockupBackUrl,
            mockupBack1x1Url,
            artisticBack3x4Url,
            artisticBack9x16Url,
            artisticBack1x1Url,
          ] = await Promise.all([
            uploadMediaPng(mockBack3x4, `mock_back_3x4_${artworkCode}_${color.code}`, r2BibFolder),
            uploadMediaPng(mockBack9x16, `mock_back_9x16_${artworkCode}_${color.code}`, r2AtelierFolder),
            uploadMediaPng(mockBack1x1, `mock_back_1x1_${artworkCode}_${color.code}`, r2BibFolder),
            uploadMediaPng(artBack3x4, `artistic_back_3x4_${artworkCode}_${color.code}`, r2BibFolder),
            uploadMediaPng(artBack9x16, `artistic_back_9x16_${artworkCode}_${color.code}`, r2AtelierFolder),
            uploadMediaPng(artBack1x1, `artistic_back_1x1_${artworkCode}_${color.code}`, r2BibFolder),
          ]);
        }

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
            mockupFront3x4Url,
            mockupBack3x4Url,
            mockupFront1x1Url,
            mockupBack1x1Url,
            artisticFront9x16Url,
            artisticFront3x4Url,
            artisticFront1x1Url,
            artisticBack9x16Url,
            artisticBack3x4Url,
            artisticBack1x1Url,
            quadro1x1Url,
            vitrineMockupUrl: artisticFront3x4Url || artisticFront9x16Url,
            artVariantProfile: profile,
            sha256Hash,
            juridicoStatus,
            placement,
            unitCostBrl: hasBackAnything
              ? selectedModel?.priceFrontBack || 73
              : selectedModel?.priceSinglePrint || 55,
            createdAt: now,
            updatedAt: now,
          });
        }
      }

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

      const msg = `${newGridItems.length} card(s) gerados na Grade (${chosenColors.length} cor(es) × ${selectedSizes.length} tamanho(s)) no template ${supplierTemplate.shortName} ${supplierTemplate.dpi} DPI.`;
      setStatusMsg(msg);
      onGridSaved(saveData.items || [], msg);
    } catch (err: any) {
      const errMsg = err?.message || 'Erro ao gerar Mockups e Grade.';
      setStatusMsg(`Erro na Grade: ${errMsg}`);
      if (typeof window !== 'undefined') {
        window.alert(`Não foi possível concluir a geração da Grade:\n\n${errMsg}\n\nTente clicar em "Gerar Grade" novamente.`);
      }
    } finally {
      setSavingGrid(false);
    }
  };

  const currentSideCfg = placement[activeSide];
  const currentLogoCfg = logoLayers[activeSide];
  const isEditingLogo = activeLayer === 'logo' && Boolean(currentLogoCfg);
  const activeScalePercent = isEditingLogo
    ? currentLogoCfg!.scalePercent
    : currentSideCfg.scalePercent;
  const totalVariationsPreview = selectedColorCodes.length * selectedSizes.length;

  return (
    <div className={studioStyles.stepBlock}>
      <div className={studioStyles.stepHeader}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => {
              setStudioMode('quadro');
              setShowRedGuide(true);
            }}
            className={`${studioStyles.artTypeBtn} ${
              studioMode === 'quadro' ? studioStyles.artTypeBtnActive : ''
            }`}
            style={{ padding: '4px 14px', fontSize: '12px', fontWeight: 700 }}
            title="Palco limpo transparente em tamanho grande para tratar e compor a obra em 300 DPI"
          >
            Quadro
          </button>
          <button
            type="button"
            onClick={() => {
              setStudioMode('technical');
              setShowRedGuide(true);
            }}
            className={`${studioStyles.artTypeBtn} ${
              studioMode === 'technical' ? studioStyles.artTypeBtnActive : ''
            }`}
            style={{ padding: '4px 14px', fontSize: '12px', fontWeight: 700 }}
          >
            Técnico
          </button>
          <button
            type="button"
            onClick={() => {
              setStudioMode('artistic');
              setShowRedGuide(false);
            }}
            className={`${studioStyles.artTypeBtn} ${
              studioMode === 'artistic' ? studioStyles.artTypeBtnActive : ''
            }`}
            style={{ padding: '4px 14px', fontSize: '12px', fontWeight: 700 }}
          >
            Artístico
          </button>

          <span style={{ width: '1px', height: '18px', background: 'rgba(0,0,0,0.16)', margin: '0 4px' }} />

          <button
            type="button"
            onClick={() => setStageAspect('9:16')}
            className={`${studioStyles.artTypeBtn} ${
              stageAspect === '9:16' ? studioStyles.artTypeBtnActive : ''
            }`}
            style={{ padding: '4px 11px', fontSize: '11.5px', fontWeight: 700 }}
            title="Formato vertical 3:4 para o Card da Vitrine (e 9:16 preservado no Atelier/Instagram)"
          >
            3:4 · Vitrine
          </button>
          <button
            type="button"
            onClick={() => setStageAspect('1:1')}
            className={`${studioStyles.artTypeBtn} ${
              stageAspect === '1:1' ? studioStyles.artTypeBtnActive : ''
            }`}
            style={{ padding: '4px 11px', fontSize: '11.5px', fontWeight: 700 }}
            title="Formato quadrado 1:1 justo na camiseta para a galeria da Página de Compra"
          >
            1:1 · Compra
          </button>

          <span style={{ width: '1px', height: '18px', background: 'rgba(0,0,0,0.16)', margin: '0 4px' }} />

          <button
            type="button"
            onClick={handleUndo}
            disabled={undoCounts.undo === 0}
            className={studioStyles.artTypeBtn}
            style={{
              padding: '4px 10px',
              fontSize: '11.5px',
              fontWeight: 700,
              opacity: undoCounts.undo === 0 ? 0.42 : 1,
              cursor: undoCounts.undo === 0 ? 'not-allowed' : 'pointer',
            }}
            title={`Desfazer última alteração (Ctrl+Z) · ${undoCounts.undo} passo(s) disponível(is)`}
          >
            ↶ Desfazer{undoCounts.undo > 0 ? ` (${undoCounts.undo})` : ''}
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={undoCounts.redo === 0}
            className={studioStyles.artTypeBtn}
            style={{
              padding: '4px 10px',
              fontSize: '11.5px',
              fontWeight: 700,
              opacity: undoCounts.redo === 0 ? 0.42 : 1,
              cursor: undoCounts.redo === 0 ? 'not-allowed' : 'pointer',
            }}
            title={`Refazer alteração (Ctrl+Shift+Z ou Ctrl+Y) · ${undoCounts.redo} passo(s)`}
          >
            ↷ Refazer{undoCounts.redo > 0 ? ` (${undoCounts.redo})` : ''}
          </button>
        </div>
        <span className={studioStyles.stepMeta}>
          {studioMode === 'quadro'
            ? 'Modo Quadro A3 · Composição Transparente 300 DPI (29×42 cm)'
            : studioMode === 'technical'
              ? supplierTemplate.label
              : 'Estonada Prime Vintage · Displacement Map & Mesclagem por Camada'}
        </span>
      </div>

      <div
        className={studioStyles.studioLayout}
        style={{
          gridTemplateColumns: '560px minmax(280px, 1fr)',
        }}
      >
        {/* Palco Canvas com Retângulo Vermelho + Chaveador F / C no Mockup + Drag & Drop da Logo + Zoom 100% a 400% */}
        <div
          className={studioStyles.studioCanvasStage}
          style={{
            width: '100%',
            maxWidth: '100%',
            overflowX: 'auto',
          }}
        >
          <div style={{ position: 'relative', width: '100%', maxWidth: '100%' }}>
            {/* Caixinhas F / C direto no Mockup para chavear Frente e Costas em 1 clique */}
            <div
              style={{
                position: 'absolute',
                top: '10px',
                left: '10px',
                zIndex: 15,
                display: 'inline-flex',
                gap: '4px',
              }}
              role="group"
              aria-label="Alternar Frente e Costas"
            >
              <button
                type="button"
                onClick={() => {
                  setActiveSide('front');
                  canvasRef.current?.focus();
                }}
                title="Frente"
                aria-label="Frente"
                aria-pressed={activeSide === 'front'}
                className={`${studioStyles.studioChipBtn} ${
                  activeSide === 'front' ? studioStyles.studioChipBtnActive : ''
                }`}
                style={{
                  width: '28px',
                  height: '28px',
                  padding: 0,
                  justifyContent: 'center',
                  fontSize: '12px',
                  fontWeight: 700,
                  background:
                    activeSide === 'front'
                      ? 'rgba(220, 38, 38, 0.14)'
                      : 'rgba(255, 255, 255, 0.88)',
                  backdropFilter: 'blur(6px)',
                }}
              >
                F
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveSide('back');
                  canvasRef.current?.focus();
                }}
                title="Costas"
                aria-label="Costas"
                aria-pressed={activeSide === 'back'}
                className={`${studioStyles.studioChipBtn} ${
                  activeSide === 'back' ? studioStyles.studioChipBtnActive : ''
                }`}
                style={{
                  width: '28px',
                  height: '28px',
                  padding: 0,
                  justifyContent: 'center',
                  fontSize: '12px',
                  fontWeight: 700,
                  background:
                    activeSide === 'back'
                      ? 'rgba(220, 38, 38, 0.14)'
                      : 'rgba(255, 255, 255, 0.88)',
                  backdropFilter: 'blur(6px)',
                }}
              >
                C
              </button>
            </div>

            <div
              ref={stageScrollRef}
              style={{
                width: '100%',
                maxWidth: '100%',
                maxHeight: zoomLevel > 1 ? '660px' : undefined,
                overflow: 'auto',
                borderRadius: '2px',
                background: '#F7F7FA',
              }}
              title="Clique na Arte ou na Logo e use as setas do teclado para ajuste fino. Arraste uma Logo para dentro do tracejado vermelho."
            >
            <canvas
              ref={canvasRef}
              width={CANVAS_W * CANVAS_DPR}
              height={stageLogicalH * CANVAS_DPR}
              tabIndex={0}
              className={studioStyles.studioCanvas}
              style={{
                width: `${Math.round(540 * zoomLevel)}px`,
                maxWidth: 'none',
                height: 'auto',
                outline: 'none',
                margin: '0 auto',
                cursor: canvasCursor,
                touchAction: 'none',
                userSelect: 'none',
              }}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerUp}
              onDragOver={handleCanvasDragOver}
              onDragLeave={handleCanvasDragLeave}
              onDrop={handleCanvasDrop}
              onKeyDown={(e) => {
                if (e.key === 'Delete' || e.key === 'Backspace') {
                  if (selectedExtraLayerId) {
                    e.preventDefault();
                    handleDeleteExtraLayer(selectedExtraLayerId);
                    return;
                  }
                  if (activeLayer === 'both') {
                    e.preventDefault();
                    handleRemoveArtFromActiveSide();
                    if (currentLogoCfg) handleRemoveLogoFromActiveSide();
                    return;
                  }
                  if (isEditingLogo) {
                    e.preventDefault();
                    handleRemoveLogoFromActiveSide();
                    return;
                  }
                  if (currentSideCfg.enabled && effectiveArtworkImageUrl) {
                    e.preventDefault();
                    handleRemoveArtFromActiveSide();
                    return;
                  }
                }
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
                if (activeCheckedIds.length >= 2) {
                  const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
                  const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
                  if (activeCheckedIds.includes('__BASE__')) {
                    setPlacement((prev) => {
                      const cur = prev[activeSide];
                      return {
                        ...prev,
                        [activeSide]: {
                          ...cur,
                          enabled: true,
                          xPercent: Math.max(0, Math.min(100, Number((cur.xPercent + dx).toFixed(2)))),
                          yPercent: Math.max(0, Math.min(100, Number((cur.yPercent + dy).toFixed(2)))),
                        },
                      };
                    });
                  }
                  setExtraLayersBySide((prev) => ({
                    ...prev,
                    [activeSide]: prev[activeSide].map((l) =>
                      activeCheckedIds.includes(l.id) && !l.locked
                        ? {
                            ...l,
                            xPercent: Math.max(0, Math.min(100, Number((l.xPercent + dx).toFixed(2)))),
                            yPercent: Math.max(0, Math.min(100, Number((l.yPercent + dy).toFixed(2)))),
                          }
                        : l
                    ),
                  }));
                  return;
                }
                if (selectedExtraLayerId) {
                  const target = (extraLayersBySide[activeSide] || []).find(
                    (l) => l.id === selectedExtraLayerId
                  );
                  if (target && !target.locked) {
                    let nextX = target.xPercent;
                    let nextY = target.yPercent;
                    if (e.key === 'ArrowLeft') nextX = Math.max(0, Number((target.xPercent - step).toFixed(2)));
                    if (e.key === 'ArrowRight') nextX = Math.min(100, Number((target.xPercent + step).toFixed(2)));
                    if (e.key === 'ArrowUp') nextY = Math.max(0, Number((target.yPercent - step).toFixed(2)));
                    if (e.key === 'ArrowDown') nextY = Math.min(100, Number((target.yPercent + step).toFixed(2)));
                    handleUpdateExtraLayer(target.id, { xPercent: nextX, yPercent: nextY });
                  }
                  return;
                }
                const moveArt = activeLayer === 'art' || activeLayer === 'both';
                const moveLogo = (activeLayer === 'logo' || activeLayer === 'both') && Boolean(currentLogoCfg);

                if (moveLogo) {
                  setLogoLayers((prev) => {
                    const cur = prev[activeSide];
                    if (!cur) return prev;
                    let nextX = cur.xPercent;
                    let nextY = cur.yPercent;
                    if (e.key === 'ArrowLeft') nextX = Math.max(0, Number((cur.xPercent - step).toFixed(2)));
                    if (e.key === 'ArrowRight') nextX = Math.min(100, Number((cur.xPercent + step).toFixed(2)));
                    if (e.key === 'ArrowUp') nextY = Math.max(0, Number((cur.yPercent - step).toFixed(2)));
                    if (e.key === 'ArrowDown') nextY = Math.min(100, Number((cur.yPercent + step).toFixed(2)));
                    return { ...prev, [activeSide]: { ...cur, xPercent: nextX, yPercent: nextY } };
                  });
                }
                if (moveArt) {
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
                      [activeSide]: { ...cur, enabled: true, xPercent: nextX, yPercent: nextY },
                    };
                  });
                }
              }}
            />
            </div>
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

            {/* Bolinhas padrão de cor (estilo Vitrine) centralizadas para testar variação no Palco */}
            <div
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
              }}
              role="group"
              aria-label="Testar cor da camiseta no Palco"
            >
              {modelSpec.colors.map((color) => {
                const isActive = previewColor.code === color.code;
                return (
                  <button
                    key={color.code}
                    type="button"
                    onClick={() => {
                      setPreviewColor(color);
                      canvasRef.current?.focus();
                    }}
                    title={`Testar cor: ${color.name}`}
                    aria-label={`Testar cor ${color.name} no Palco`}
                    aria-pressed={isActive}
                    style={{
                      width: '13px',
                      height: '13px',
                      borderRadius: '50%',
                      backgroundColor: color.hex,
                      border: isActive ? '1.5px solid #111111' : '1px solid rgba(0,0,0,0.28)',
                      boxShadow: isActive ? '0 0 0 1.5px #F5F5F8, 0 0 0 3px #111111' : 'none',
                      padding: 0,
                      cursor: 'pointer',
                      flexShrink: 0,
                      transition: 'transform 0.15s ease, box-shadow 0.15s ease',
                    }}
                  />
                );
              })}
            </div>

            <div className={styles.flexRowStart} style={{ gap: '4px' }}>
              <button
                type="button"
                disabled={zoomLevel <= ZOOM_STEPS[0]}
                onClick={() => {
                  setZoomLevel((prev) => {
                    const idx = ZOOM_STEPS.findIndex((z) => z >= prev - 0.01);
                    const nextIdx = Math.max(0, (idx === -1 ? ZOOM_STEPS.length - 1 : idx) - 1);
                    return ZOOM_STEPS[nextIdx];
                  });
                  canvasRef.current?.focus();
                }}
                className={styles.btnSecondary}
                style={{ padding: '4px 9px', fontSize: '12px', fontWeight: 700 }}
                title="Reduzir zoom em 60%"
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
                style={{ padding: '4px 8px', fontSize: '11px', minWidth: '52px' }}
                title="100% · 160% · 220% · 280% · 340% · 400% (clique para voltar a 100%)"
              >
                {Math.round(zoomLevel * 100)}%
              </button>
              <button
                type="button"
                disabled={zoomLevel >= ZOOM_STEPS[ZOOM_STEPS.length - 1]}
                onClick={() => {
                  setZoomLevel((prev) => {
                    const idx = ZOOM_STEPS.findIndex((z) => z >= prev - 0.01);
                    const nextIdx = Math.min(ZOOM_STEPS.length - 1, (idx === -1 ? 0 : idx) + 1);
                    return ZOOM_STEPS[nextIdx];
                  });
                  canvasRef.current?.focus();
                }}
                className={styles.btnSecondary}
                style={{ padding: '4px 9px', fontSize: '12px', fontWeight: 700 }}
                title="Ampliar zoom em 60% (até 400%)"
              >
                +
              </button>
            </div>
          </div>
        </div>

        {/* Área das Propriedades do AvaMockupStudio — 4 Cards Expansíveis (Estilo Cockpit · Centralizados · Início Recolhido) */}
        <div className={studioStyles.studioControls}>
          <div className={studioStyles.studioAccordionStack}>
          {/* CARD 1 · NOME & MODELO (Índice + Nome + Salvar/Renomear + Rascunho + Fornecedor + Modelo) */}
          <div
            className={`${studioStyles.studioAccordionCard} ${
              expandedCards.identity ? studioStyles.studioAccordionCardOpen : ''
            }`}
          >
            <button
              type="button"
              onClick={() => toggleStudioCard('identity')}
              aria-expanded={expandedCards.identity}
              className={studioStyles.studioAccordionHeader}
            >
              <span className={studioStyles.studioAccordionTitle}>
                <span className={studioStyles.studioAccordionChevron}>
                  {expandedCards.identity ? '▾' : '▸'}
                </span>
                1 · Nome &amp; Modelo
              </span>
              <span className={studioStyles.studioAccordionMeta}>
                {artworkCode ? `${artworkCode} · ` : ''}
                {artworkTitle || 'Sem nome'}
              </span>
            </button>

            {expandedCards.identity && (
              <div className={studioStyles.studioAccordionBody}>
                {identityPanelSlot}

                <div
                  style={{
                    borderTop: identityPanelSlot ? '1px solid rgba(0,0,0,0.08)' : 'none',
                    paddingTop: identityPanelSlot ? '8px' : '0px',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '6px',
                  }}
                >
                  <button
                    type="button"
                    disabled={savingAppliedMockup || savingGrid || !hasAnyStageContent}
                    onClick={() => void handleSaveAppliedMockup('intermediate')}
                    className={studioStyles.studioChipBtn}
                    title="Salva o rascunho completo com todas as camadas editáveis para continuar depois (sem protocolar no Jurídico)"
                  >
                    {savingAppliedMockup ? 'Salvando...' : 'Salvar Rascunho'}
                  </button>
                </div>

                {/* Fornecedor & Modelo da Peça */}
                <div
                  className={styles.autoGridSmall}
                  style={{
                    borderTop: '1px solid rgba(0,0,0,0.08)',
                    paddingTop: '8px',
                  }}
                >
                  <div>
                    <label className={styles.formLabel}>Fornecedor</label>
                    <select
                      value={selectedSupplierId}
                      onChange={(e) => setSelectedSupplierId(e.target.value)}
                      className={styles.formSelect}
                    >
                      {SUPPLIER_STUDIO_TEMPLATES.filter((tpl) => tpl.id === 'dimona_a3').map((tpl) => (
                        <option key={tpl.id} value={tpl.id}>
                          Dimona
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className={styles.formLabel}>Modelo</label>
                    <select
                      value={selectedModelId}
                      onChange={(e) => setSelectedModelId(e.target.value)}
                      className={styles.formSelect}
                    >
                      {availableModels.map((m) => (
                        <option key={m.id} value={m.id}>
                          Estonada
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Modelo Editorial (exclusivo do Modo Artístico) */}
                {studioMode === 'artistic' && (
                  <div>
                    <label className={styles.formLabel}>Modelo Editorial</label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {EDITORIAL_MODEL_PRESETS.map((preset) => {
                        const isActive = selectedEditorialModelId === preset.id;
                        const thumbSrc = (preset.photos[previewColor.code] || preset.photos.CHM).front;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => setSelectedEditorialModelId(preset.id)}
                            className={`${studioStyles.studioChipBtn} ${
                              isActive ? studioStyles.studioChipBtnActive : ''
                            }`}
                            style={{ paddingLeft: '5px' }}
                            title={preset.subtitle}
                          >
                            <img
                              src={thumbSrc}
                              alt={preset.label}
                              style={{
                                width: '18px',
                                height: '20px',
                                objectFit: 'cover',
                                objectPosition: 'top center',
                                borderRadius: '2px',
                                border: '1px solid rgba(0,0,0,0.16)',
                              }}
                            />
                            <span>{preset.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* CARD 2 · CAMADAS (Pilha Photoshop + Frente/Costas + Multi-Seleção + Limpar Palco) */}
          <div
            className={`${studioStyles.studioAccordionCard} ${
              expandedCards.layers ? studioStyles.studioAccordionCardOpen : ''
            }`}
          >
            <button
              type="button"
              onClick={() => toggleStudioCard('layers')}
              aria-expanded={expandedCards.layers}
              className={studioStyles.studioAccordionHeader}
            >
              <span className={studioStyles.studioAccordionTitle}>
                <span className={studioStyles.studioAccordionChevron}>
                  {expandedCards.layers ? '▾' : '▸'}
                </span>
                2 · Camadas
              </span>
              <span className={studioStyles.studioAccordionMeta}>
                {activeSide === 'front' ? 'Frente' : 'Costas'} ·{' '}
                {(extraLayersBySide[activeSide] || []).length +
                  (effectiveArtworkImageUrl && placement[activeSide].enabled ? 1 : 0)}{' '}
                camada(s)
              </span>
            </button>

            {expandedCards.layers && (
              <div className={studioStyles.studioAccordionBody}>
                <LayerPanel
                  embedded
                  side={activeSide}
                  layers={extraLayersBySide[activeSide] || []}
                  selectedLayerId={selectedExtraLayerId}
                  hasBaseArt={Boolean(effectiveArtworkImageUrl && placement[activeSide].enabled)}
                  isBaseArtSelected={!selectedExtraLayerId && activeLayer === 'art'}
                  baseLayerIndex={baseLayerIndexBySide[activeSide] ?? 0}
                  onSelectBaseArt={() => {
                    setSelectedExtraLayerId(null);
                    setActiveLayer('art');
                    canvasRef.current?.focus();
                  }}
                  onMoveBaseLayerOrder={handleMoveBaseLayerOrder}
                  onSelectLayer={(id) => {
                    setSelectedExtraLayerId(id);
                    canvasRef.current?.focus();
                  }}
                  onAddImageFiles={handleAddExtraImageFiles}
                  onAddTextLayer={handleAddExtraTextLayer}
                  onUpdateLayer={handleUpdateExtraLayer}
                  onMoveLayerOrder={handleMoveExtraLayerOrder}
                  onDuplicateLayer={handleDuplicateExtraLayer}
                  onDeleteLayer={handleDeleteExtraLayer}
                  onCenterLayer={handleCenterExtraLayer}
                  checkedLayerIds={activeCheckedIds}
                  onToggleCheckLayer={(layerId) => {
                    setCheckedLayerIdsBySide((prev) => {
                      const cur = prev[activeSide] || [];
                      const exists = cur.includes(layerId);
                      const next = exists ? cur.filter((id) => id !== layerId) : [...cur, layerId];
                      return { ...prev, [activeSide]: next };
                    });
                  }}
                  onToggleCheckAll={() => {
                    const hasBase = Boolean(effectiveArtworkImageUrl && placement[activeSide].enabled);
                    const allIds = [
                      ...(hasBase ? ['__BASE__'] : []),
                      ...(extraLayersBySide[activeSide] || []).map((l) => l.id),
                    ];
                    setCheckedLayerIdsBySide((prev) => {
                      const cur = prev[activeSide] || [];
                      const next = cur.length >= allIds.length ? [] : allIds;
                      return { ...prev, [activeSide]: next };
                    });
                  }}
                  onClearStage={handleClearMockup}
                  clearStageDisabled={savingGrid}
                  beforeImportCheck={ensureObraNamedBeforeImport}
                  extraCreationActions={layerCreationSlot}
                />
              </div>
            )}
          </div>

          {/* CARD 3 · APARÊNCIA DA CAMADA SELECIONADA (Atua EXCLUSIVAMENTE na camada ativa · Igual nos 2 modos) */}
          {(() => {
            const hasBaseOnSide = Boolean(effectiveArtworkImageUrl && placement[activeSide].enabled);
            const hasActiveTarget = Boolean(selectedExtraLayer || isEditingLogo || hasBaseOnSide);
            const targetLayerLabel = selectedExtraLayer
              ? `${selectedExtraLayer.kind === 'text' ? 'Texto' : 'Imagem'} · ${selectedExtraLayer.name}`
              : isEditingLogo
                ? '2ª Camada · Logo'
                : hasBaseOnSide
                  ? 'BASE · Arte Principal'
                  : 'Nenhuma camada ativa';

            const activeTint: LayerColorTint = selectedExtraLayer
              ? selectedExtraLayer.colorTint
              : isEditingLogo
                ? currentLogoCfg?.colorTint ?? null
                : artColorTint;
            const sliderHue = typeof activeTint === 'number' ? activeTint : 210;

            const setActiveLayerTint = (next: LayerColorTint) => {
              if (selectedExtraLayer) {
                handleUpdateExtraLayer(selectedExtraLayer.id, {
                  colorTint: next,
                  autoContrast: next === null ? selectedExtraLayer.autoContrast : false,
                });
                return;
              }
              if (isEditingLogo) {
                setLogoLayers((prev) => {
                  const cur = prev[activeSide];
                  if (!cur) return prev;
                  return {
                    ...prev,
                    [activeSide]: {
                      ...cur,
                      colorTint: next,
                      autoContrast: next === null ? cur.autoContrast : false,
                    },
                  };
                });
              } else {
                setArtColorTint(next);
              }
            };

            const activeOpacity = selectedExtraLayer ? selectedExtraLayer.opacity : artOpacity;
            const setActiveOpacity = (next: number) => {
              const clamped = Math.max(5, Math.min(100, Math.round(next)));
              if (selectedExtraLayer) {
                handleUpdateExtraLayer(selectedExtraLayer.id, { opacity: clamped });
              } else {
                setArtOpacity(clamped);
              }
            };

            const activeScalePercent = Math.round(
              selectedExtraLayer
                ? selectedExtraLayer.scalePercent
                : isEditingLogo
                  ? currentLogoCfg?.scalePercent ?? 100
                  : placement[activeSide].scalePercent
            );
            const setActiveScalePercent = (next: number) => {
              const clamped = Math.max(5, Math.min(100, Math.round(next)));
              if (selectedExtraLayer) {
                handleUpdateExtraLayer(selectedExtraLayer.id, { scalePercent: clamped });
                return;
              }
              if (isEditingLogo) {
                setLogoLayers((prev) => {
                  const cur = prev[activeSide];
                  if (!cur) return prev;
                  return { ...prev, [activeSide]: { ...cur, scalePercent: clamped } };
                });
                return;
              }
              setPlacement((prev) => ({
                ...prev,
                [activeSide]: { ...prev[activeSide], scalePercent: clamped },
              }));
            };

            const activeBlend: BlendModeOption = selectedExtraLayer
              ? selectedExtraLayer.blendMode
              : isEditingLogo
                ? logoBlendMode
                : artBlendMode;
            const setActiveBlend = (next: BlendModeOption) => {
              if (selectedExtraLayer) {
                handleUpdateExtraLayer(selectedExtraLayer.id, { blendMode: next });
              } else if (isEditingLogo) {
                setLogoBlendMode(next);
              } else {
                setArtBlendMode(next);
              }
            };
            const activeBlendMeta =
              BLEND_MODE_OPTIONS.find((b) => b.value === activeBlend) || BLEND_MODE_OPTIONS[0];

            const swatchBg =
              activeTint === 'WHITE'
                ? '#FFFFFF'
                : activeTint === 'BLACK'
                  ? '#111111'
                  : typeof activeTint === 'number'
                    ? `hsl(${activeTint}, 88%, 54%)`
                    : 'conic-gradient(#FF0000, #FFFF00, #00D040, #00C8FF, #2050FF, #8F00FF, #FF0000)';

            const tintLabel =
              activeTint === null
                ? 'Original'
                : activeTint === 'WHITE'
                  ? 'Branco'
                  : activeTint === 'BLACK'
                    ? 'Preto'
                    : `${getSpectrumBandName(activeTint)} (${activeTint}°)`;

            const solidColorForOpacityBar =
              activeTint === 'WHITE'
                ? '#E4E4E7'
                : activeTint === 'BLACK'
                  ? '#111111'
                  : typeof activeTint === 'number'
                    ? `hsl(${activeTint}, 88%, 48%)`
                    : '#27272A';

            const canEditEdgeFade = (!selectedExtraLayer || selectedExtraLayer.kind === 'image') && !isEditingLogo;
            const isExtraImg = selectedExtraLayer?.kind === 'image';
            const activeFrameCm = isExtraImg ? (selectedExtraLayer.edgeFrameCm || 0) : artEdgeFrameCm;
            const activeFeather = isExtraImg ? (selectedExtraLayer.edgeFeather || 0) : artEdgeFeather;
            const setEdgeValues = (nextFrameCm: number, nextFeather: number) => {
              const clampedFrame = Math.max(0, Math.min(4, Number(nextFrameCm.toFixed(1))));
              const clampedFeather = Math.max(0, Math.min(100, Math.round(nextFeather)));
              if (isExtraImg && selectedExtraLayer) {
                handleUpdateExtraLayer(selectedExtraLayer.id, {
                  edgeFrameCm: clampedFrame,
                  edgeFeather: clampedFeather,
                } as Partial<StudioLayer>);
              } else {
                setArtEdgeFrameCm(clampedFrame);
                setArtEdgeFeather(clampedFeather);
              }
            };

            return (
              <div
                className={`${studioStyles.studioAccordionCard} ${
                  expandedCards.appearance ? studioStyles.studioAccordionCardOpen : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleStudioCard('appearance')}
                  aria-expanded={expandedCards.appearance}
                  className={studioStyles.studioAccordionHeader}
                >
                  <span className={studioStyles.studioAccordionTitle}>
                    <span className={studioStyles.studioAccordionChevron}>
                      {expandedCards.appearance ? '▾' : '▸'}
                    </span>
                    3 · Editar Camada
                  </span>
                  <span
                    style={{
                      fontSize: '10.5px',
                      fontWeight: 700,
                      color: '#991B1B',
                      background: 'rgba(220, 38, 38, 0.12)',
                      border: '1px solid rgba(220, 38, 38, 0.40)',
                      padding: '2px 8px',
                      borderRadius: '3px',
                    }}
                  >
                    {hasActiveTarget ? `${targetLayerLabel} · ${activeScalePercent}%` : targetLayerLabel}
                  </span>
                </button>

                {expandedCards.appearance && (
                  <div className={studioStyles.studioAccordionBody}>
                    {/* Tamanho proporcional da Camada (100% = tamanho total importado; acompanha as alças em tempo real) */}
                    {hasActiveTarget && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', paddingBottom: '6px', borderBottom: '1px solid rgba(0,0,0,0.07)' }}>
                        <div className={styles.flexRowBetween} style={{ gap: '6px' }}>
                          <span style={{ fontSize: '11px', fontWeight: 600, color: '#27272A' }}>
                            Tamanho: <strong>{activeScalePercent}%</strong>
                          </span>
                          {activeScalePercent !== 100 && (
                            <button
                              type="button"
                              onClick={() => setActiveScalePercent(100)}
                              className={styles.btnSecondary}
                              style={{ padding: '1px 6px', fontSize: '10px' }}
                            >
                              100%
                            </button>
                          )}
                        </div>
                        <input
                          type="range"
                          min={5}
                          max={100}
                          step={1}
                          value={activeScalePercent}
                          onChange={(e) => setActiveScalePercent(Number(e.target.value))}
                          className={styles.rangeSlider}
                          title="Escala proporcional da camada selecionada (100% = tamanho original na área útil)"
                        />
                      </div>
                    )}

                    {/* Cor */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                      <div className={styles.flexRowBetween} style={{ gap: '6px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '11px', fontWeight: 600, color: '#1D1D1F', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          <span
                            style={{
                              width: '12px',
                              height: '12px',
                              borderRadius: '50%',
                              border: '1px solid rgba(0,0,0,0.28)',
                              background: swatchBg,
                              display: 'inline-block',
                            }}
                          />
                          Cor: {tintLabel}
                        </span>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button
                            type="button"
                            onClick={() => setActiveLayerTint(null)}
                            className={`${studioStyles.studioChipBtn} ${activeTint === null ? studioStyles.studioChipBtnActive : ''}`}
                          >
                            Original
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveLayerTint('WHITE')}
                            className={`${studioStyles.studioChipBtn} ${activeTint === 'WHITE' ? studioStyles.studioChipBtnActive : ''}`}
                          >
                            Branco
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveLayerTint('BLACK')}
                            className={`${studioStyles.studioChipBtn} ${activeTint === 'BLACK' ? studioStyles.studioChipBtnActive : ''}`}
                          >
                            Preto
                          </button>
                        </div>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={360}
                        step={1}
                        value={sliderHue}
                        onChange={(e) => setActiveLayerTint(Number(e.target.value))}
                        style={{
                          width: '100%',
                          height: '6px',
                          borderRadius: '999px',
                          appearance: 'none',
                          WebkitAppearance: 'none',
                          cursor: 'pointer',
                          border: '1px solid rgba(0,0,0,0.20)',
                          background:
                            'linear-gradient(90deg, #FF0000 0%, #FFFF00 16.67%, #00E040 33.33%, #00D4FF 50%, #245BFF 66.67%, #D400FF 83.33%, #FF0000 100%)',
                        }}
                        title="Recolore exclusivamente a camada selecionada"
                      />
                    </div>

                    {/* Opacidade */}
                    {!isEditingLogo && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', paddingTop: '5px', borderTop: '1px solid rgba(0,0,0,0.07)' }}>
                        <div className={styles.flexRowBetween} style={{ gap: '6px' }}>
                          <span style={{ fontSize: '11px', fontWeight: 600, color: '#27272A' }}>
                            Opacidade: <strong>{activeOpacity}%</strong>
                          </span>
                          {activeOpacity < 100 && (
                            <button
                              type="button"
                              onClick={() => setActiveOpacity(100)}
                              className={styles.btnSecondary}
                              style={{ padding: '1px 6px', fontSize: '10px' }}
                            >
                              100%
                            </button>
                          )}
                        </div>
                        <input
                          type="range"
                          min={5}
                          max={100}
                          step={1}
                          value={activeOpacity}
                          onChange={(e) => setActiveOpacity(Number(e.target.value))}
                          style={{
                            width: '100%',
                            height: '6px',
                            borderRadius: '999px',
                            appearance: 'none',
                            WebkitAppearance: 'none',
                            cursor: 'pointer',
                            border: '1px solid rgba(0,0,0,0.20)',
                            background: `linear-gradient(90deg, rgba(255,255,255,0.15) 0%, ${solidColorForOpacityBar} 100%)`,
                          }}
                        />
                      </div>
                    )}

                    {/* Moldura & Degradê das Bordas (somente para BASE ou IMG selecionada) */}
                    {canEditEdgeFade && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', paddingTop: '5px', borderTop: '1px solid rgba(0,0,0,0.07)' }}>
                        <div className={styles.flexRowBetween} style={{ gap: '6px' }}>
                          <span style={{ fontSize: '11px', fontWeight: 600, color: '#27272A' }}>
                            Moldura &amp; Degradê das Bordas (4 lados)
                          </span>
                          {(activeFrameCm > 0 || activeFeather > 0) && (
                            <button
                              type="button"
                              onClick={() => setEdgeValues(0, 0)}
                              className={styles.btnSecondary}
                              style={{ padding: '1px 6px', fontSize: '10px' }}
                            >
                              Zerar
                            </button>
                          )}
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                          <div>
                            <div className={styles.flexRowBetween} style={{ marginBottom: '2px' }}>
                              <span style={{ fontSize: '10.5px', color: '#3F3F46' }}>Largura</span>
                              <span style={{ fontSize: '10.5px', fontWeight: 600, color: '#52525B' }}>
                                {activeFrameCm.toFixed(1)} cm
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={4}
                              step={0.1}
                              value={activeFrameCm}
                              onChange={(e) => setEdgeValues(Number(e.target.value), activeFeather)}
                              className={styles.rangeSlider}
                            />
                          </div>
                          <div>
                            <div className={styles.flexRowBetween} style={{ marginBottom: '2px' }}>
                              <span style={{ fontSize: '10.5px', color: '#3F3F46' }}>Degradê</span>
                              <span style={{ fontSize: '10.5px', fontWeight: 600, color: '#52525B' }}>
                                {activeFeather}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              step={1}
                              value={activeFeather}
                              onChange={(e) => setEdgeValues(activeFrameCm, Number(e.target.value))}
                              className={styles.rangeSlider}
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Modo de Mesclagem da Camada (sempre visível e ativo nos dois modos: Técnico & Artístico) */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', paddingTop: '5px', borderTop: '1px solid rgba(0,0,0,0.07)' }}>
                      <span style={{ fontSize: '11px', fontWeight: 600, color: '#27272A' }}>
                        Modo de Mesclagem: <strong>{activeBlendMeta.label}</strong>
                      </span>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {BLEND_MODE_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setActiveBlend(opt.value)}
                            className={`${studioStyles.studioChipBtn} ${
                              activeBlend === opt.value ? studioStyles.studioChipBtnActive : ''
                            }`}
                            title={opt.hint}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Tratamento de Imagem — herdado por QUALQUER camada de imagem selecionada (Camada 1, 2, N ou BASE) */}
                    {(selectedExtraLayer?.kind === 'image' || (!selectedExtraLayer && hasBaseOnSide)) && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', paddingTop: '7px', borderTop: '1px solid rgba(0,0,0,0.10)' }}>
                        <span style={{ fontSize: '11px', fontWeight: 700, color: '#27272A' }}>
                          Tratamento de Imagem · {selectedExtraLayer ? selectedExtraLayer.name : 'Arte Principal'}
                        </span>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          <button
                            type="button"
                            disabled={treatingLayerAction !== null}
                            onClick={() => void handleTreatActiveImageLayer('remove_bg_ai')}
                            className={studioStyles.studioChipBtn}
                            title="Recorte profissional de fundo com transparência real na camada selecionada"
                          >
                            {treatingLayerAction === 'remove_bg_ai' ? 'Removendo Fundo...' : 'Remover Fundo (IA)'}
                          </button>
                          <button
                            type="button"
                            disabled={treatingLayerAction !== null}
                            onClick={() => void handleTreatActiveImageLayer('smooth_edges')}
                            className={studioStyles.studioChipBtn}
                            title="Suaviza bordas do contorno transparente para eliminar serrilhado em malhas escuras"
                          >
                            {treatingLayerAction === 'smooth_edges' ? 'Suavizando...' : 'Suavizar Bordas'}
                          </button>
                          <button
                            type="button"
                            disabled={treatingLayerAction !== null}
                            onClick={() => void handleTreatActiveImageLayer('bw_high_contrast')}
                            className={studioStyles.studioChipBtn}
                            title="Converte esta camada para Preto & Branco Alto Contraste preservando transparência"
                          >
                            {treatingLayerAction === 'bw_high_contrast' ? 'Convertendo...' : 'P&B Alto Contraste'}
                          </button>
                          <button
                            type="button"
                            disabled={treatingLayerAction !== null}
                            onClick={() => void handleTreatActiveImageLayer('upscale_300dpi')}
                            className={studioStyles.studioChipBtn}
                            title="Upscale 300 DPI local (padrão Dimona A3) nesta camada"
                          >
                            {treatingLayerAction === 'upscale_300dpi' ? 'Processando 300 DPI...' : 'Upscale 300 DPI'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setRemoveLightBg((v) => !v)}
                            className={`${studioStyles.studioChipBtn} ${
                              removeLightBg ? studioStyles.studioChipBtnActive : ''
                            }`}
                            title="Remove fundo branco/claro instantaneamente no Canvas"
                          >
                            {removeLightBg ? '✓ Remover Fundo Claro' : 'Remover Fundo Claro'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setInvertDarkBgArt((v) => !v)}
                            className={`${studioStyles.studioChipBtn} ${
                              invertDarkBgArt ? studioStyles.studioChipBtnActive : ''
                            }`}
                            title="Inverte automaticamente tons escuros para claros em malhas escuras"
                          >
                            {invertDarkBgArt ? '✓ Inverter p/ Malha Escura' : 'Inverter p/ Malha Escura'}
                          </button>
                        </div>
                        {aiTreatmentSlot}
                      </div>
                    )}

                    {/* Física do Tecido (incorporada em 3 · Editar Camada — atua no Modo Artístico) */}
                    <div
                      style={{
                        borderTop: '1px solid rgba(0,0,0,0.08)',
                        paddingTop: '8px',
                        marginTop: '4px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                      }}
                    >
                      <div className={styles.flexRowBetween}>
                        <span style={{ fontSize: '10.5px', fontWeight: 700, color: '#27272A', textTransform: 'uppercase' }}>
                          Física do Tecido
                        </span>
                        <span style={{ fontSize: '10px', color: '#71717A' }}>
                          {studioMode === 'artistic' ? 'Ativa' : 'Atua no Artístico'}
                        </span>
                      </div>
                      <div>
                        <div className={styles.flexRowBetween} style={{ marginBottom: '2px' }}>
                          <span style={{ fontSize: '10.5px', fontWeight: 600, color: '#27272A' }}>Dobra / Relevo</span>
                          <span style={{ fontSize: '10.5px', fontWeight: 600, color: '#52525B' }}>{displacementStrength}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={displacementStrength}
                          onChange={(e) => setDisplacementStrength(Number(e.target.value))}
                          className={styles.rangeSlider}
                        />
                      </div>
                      <div>
                        <div className={styles.flexRowBetween} style={{ marginBottom: '2px' }}>
                          <span style={{ fontSize: '10.5px', fontWeight: 600, color: '#27272A' }}>Luz &amp; Sombra do Tecido</span>
                          <span style={{ fontSize: '10.5px', fontWeight: 600, color: '#52525B' }}>{fabricShading}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={fabricShading}
                          onChange={(e) => setFabricShading(Number(e.target.value))}
                          className={styles.rangeSlider}
                        />
                      </div>
                      <div>
                        <div className={styles.flexRowBetween} style={{ marginBottom: '2px' }}>
                          <span style={{ fontSize: '10.5px', fontWeight: 600, color: '#27272A' }}>Absorção da Tinta</span>
                          <span style={{ fontSize: '10.5px', fontWeight: 600, color: '#52525B' }}>{inkOpacity}%</span>
                        </div>
                        <input
                          type="range"
                          min={70}
                          max={100}
                          step={1}
                          value={inkOpacity}
                          onChange={(e) => setInkOpacity(Number(e.target.value))}
                          className={styles.rangeSlider}
                        />
                      </div>
                    </div>

                    {/* Salvar / Recuperar Arte Intermediária (salva estado completo antes de gerar a Grade) */}
                    {(() => {
                      const intermediateCount = savedMockups.filter((m) => m.stage === 'intermediate').length;
                      return (
                        <div
                          style={{
                            borderTop: '1px solid rgba(0,0,0,0.08)',
                            paddingTop: '8px',
                            marginTop: '4px',
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: '6px',
                          }}
                        >
                          <button
                            type="button"
                            disabled={savingAppliedMockup || savingGrid || !hasAnyStageContent}
                            onClick={() => void handleSaveAppliedMockup('intermediate')}
                            className={studioStyles.studioChipBtn}
                            title="Salva o estado completo da arte (todas as camadas e ajustes) para continuar depois antes de gerar a Grade"
                          >
                            {savingAppliedMockup ? 'Salvando...' : 'Salvar Arte Intermediária'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowIntermediatePicker((v) => !v)}
                            className={`${studioStyles.studioChipBtn} ${
                              showIntermediatePicker ? studioStyles.studioChipBtnActive : ''
                            }`}
                            title="Abre a bandeja de Artes Intermediárias salvas abaixo do Palco"
                          >
                            Recuperar Arte Intermediária ({intermediateCount})
                          </button>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
            );
          })()}

          {/* CARD 4 · GERAR GRADE (Linha de Montagem em 2 Passos: Passo 1 Aprovar Arte Final SHA-256 -> Passo 2 Gerar Grade + Downloads Avulsos) */}
          <div
            className={`${studioStyles.studioAccordionCard} ${
              expandedCards.grade ? studioStyles.studioAccordionCardOpen : ''
            }`}
          >
            <button
              type="button"
              onClick={() => toggleStudioCard('grade')}
              aria-expanded={expandedCards.grade}
              className={studioStyles.studioAccordionHeader}
            >
              <span className={studioStyles.studioAccordionTitle}>
                <span className={studioStyles.studioAccordionChevron}>
                  {expandedCards.grade ? '▾' : '▸'}
                </span>
                4 · Gerar Grade
              </span>
              <span className={studioStyles.studioAccordionMeta}>
                {printSidesMode === 'front_and_back' ? 'Frente e Costas' : 'Só Frente'} · {totalVariationsPreview} var.
              </span>
            </button>

            {expandedCards.grade && (
              <div className={studioStyles.studioAccordionBody}>
                {/* Seletor explícito de Lados */}
                <div className={styles.flexRowBetween} style={{ gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: '#27272A' }}>
                    Estampa na Grade / Produção
                  </span>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <button
                      type="button"
                      onClick={() => setPrintSidesMode('front_only')}
                      className={`${studioStyles.studioChipBtn} ${
                        printSidesMode === 'front_only' ? studioStyles.studioChipBtnActive : ''
                      }`}
                      title="Salva e gera Grade/Biblioteca/Dimona somente com a Frente (1 estampa)"
                    >
                      Só Frente
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrintSidesMode('front_and_back')}
                      className={`${studioStyles.studioChipBtn} ${
                        printSidesMode === 'front_and_back' ? studioStyles.studioChipBtnActive : ''
                      }`}
                      title="Salva e gera Grade/Biblioteca/Dimona com Frente e Costas (2 estampas)"
                    >
                      Frente e Costas
                    </button>
                  </div>
                </div>

                {/* Cores da Grade */}
                <div>
                  <div className={styles.flexRowBetween} style={{ marginBottom: '5px' }}>
                    <label className={styles.formLabel} style={{ margin: 0 }}>
                      Cores da Grade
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
                        ? 'Usar só atual'
                        : `Todas (${modelSpec.colors.length})`}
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
                          title={
                            isSelected
                              ? `Clique para desmarcar ${color.name} (mantém ao menos 1 cor)`
                              : `Clique para incluir e vestir ${color.name}`
                          }
                        >
                          <span
                            className={studioStyles.colorDot}
                            style={{
                              backgroundColor: color.hex,
                              boxShadow: isActivePreview ? '0 0 0 2px #991B1B' : undefined,
                            }}
                          />
                          {color.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Tamanhos da Grade */}
                <div>
                  <label className={styles.formLabel}>Tamanhos da Grade</label>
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

                <div style={{ fontSize: '10.5px', color: '#52525B' }}>
                  Resumo: <strong>{selectedColorCodes.length} cor(es)</strong> ×{' '}
                  <strong>{selectedSizes.length} tamanho(s)</strong> ={' '}
                  <strong>{totalVariationsPreview} SKUs</strong> · R2 (Produção + Biblioteca + Atelier)
                </div>

                {/* PASSO 1 · APROVAR ARTE FINAL (SHA-256 · JURÍDICO) */}
                <div
                  style={{
                    borderTop: '1px solid rgba(0,0,0,0.08)',
                    paddingTop: '8px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                  }}
                >
                  <div className={styles.flexRowBetween} style={{ gap: '6px' }}>
                    <span style={{ fontSize: '10.5px', fontWeight: 700, color: '#27272A', textTransform: 'uppercase' }}>
                      Passo 1 · Fechamento &amp; Registro
                    </span>
                    <span
                      style={{
                        fontSize: '10px',
                        fontWeight: 700,
                        color: isFinalApprovedForCurrentStage ? '#065F46' : '#991B1B',
                      }}
                    >
                      {isFinalApprovedForCurrentStage
                        ? '✓ Arte Final Aprovada (SHA-256)'
                        : finalApprovedSignature
                          ? 'Alterada · Reaprovar'
                          : 'Pendente'}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={savingAppliedMockup || savingGrid || !hasAnyStageContent}
                    onClick={() => void handleSaveAppliedMockup('final')}
                    className={`${studioStyles.studioChipBtn} ${
                      isFinalApprovedForCurrentStage ? '' : studioStyles.studioChipBtnActive
                    }`}
                    style={{ width: '100%', justifyContent: 'center', height: '32px', fontWeight: 700 }}
                    title="Finaliza as camadas, gera o SHA-256 da prancha A3 300 DPI, protocola no Jurídico e habilita o Passo 2 (Gerar Grade)"
                  >
                    {savingAppliedMockup
                      ? 'Aprovando e gerando SHA-256...'
                      : isFinalApprovedForCurrentStage
                        ? '✓ Arte Final Aprovada (Reaprovar se necessário)'
                        : '✓ Aprovar Arte Final (Gerar SHA-256)'}
                  </button>
                </div>

                {/* PASSO 2 · GERAR GRADE (HABILITADO SOMENTE APÓS PASSO 1) */}
                <div
                  style={{
                    borderTop: '1px solid rgba(0,0,0,0.08)',
                    paddingTop: '8px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                  }}
                >
                  <span style={{ fontSize: '10.5px', fontWeight: 700, color: '#27272A', textTransform: 'uppercase' }}>
                    Passo 2 · Produção, Biblioteca &amp; Atelier
                  </span>
                  <button
                    type="button"
                    disabled={savingGrid || !isFinalApprovedForCurrentStage}
                    onClick={() => void handleApplyToMixAndSaveGrid()}
                    className={
                      isFinalApprovedForCurrentStage
                        ? `${studioStyles.studioChipBtn} ${studioStyles.studioChipBtnActive}`
                        : studioStyles.studioChipBtn
                    }
                    style={{
                      width: '100%',
                      justifyContent: 'center',
                      height: '34px',
                      fontWeight: 700,
                      opacity: isFinalApprovedForCurrentStage ? 1 : 0.48,
                    }}
                    title={
                      isFinalApprovedForCurrentStage
                        ? 'Gera todos os arquivos 300 DPI, 3:4, 1:1, 9:16 e SKUs da Grade'
                        : 'Complete o Passo 1 (Aprovar Arte Final) para habilitar a geração da Grade'
                    }
                  >
                    {savingGrid
                      ? 'Gerando Grade no R2...'
                      : `⚡ Gerar Grade (${totalVariationsPreview} variações)`}
                  </button>
                </div>

                {/* DOWNLOADS AVULSOS DO PALCO + ATALHO DIRETO PARA A BIBLIOTECA */}
                <div
                  style={{
                    borderTop: '1px solid rgba(0,0,0,0.08)',
                    paddingTop: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '6px',
                  }}
                >
                  {studioMode === 'quadro' ? (
                    <button
                      type="button"
                      disabled={!hasAnyStageContent}
                      onClick={() => handleDownloadFactoryA3Png()}
                      className={studioStyles.studioChipBtn}
                      title="Exporta a composição do Quadro em 300 DPI transparente (prancha A3 Dimona)"
                    >
                      Baixar Quadro A3 (300 DPI)
                    </button>
                  ) : studioMode === 'technical' ? (
                    <button
                      type="button"
                      disabled={!hasAnyStageContent}
                      onClick={() => handleDownloadFramedMockupPng('technical')}
                      className={studioStyles.studioChipBtn}
                      title={`Exporta o mockup técnico no formato ${stageAspect} sem o tracejado`}
                    >
                      Baixar Mockup ({stageAspect === '9:16' ? '3:4' : '1:1'})
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!hasAnyStageContent}
                      onClick={() => handleDownloadFramedMockupPng('artistic')}
                      className={studioStyles.studioChipBtn}
                      title={`Exporta o mockup artístico no formato ${stageAspect} sem o tracejado`}
                    >
                      Baixar Artístico ({stageAspect === '9:16' ? '3:4' : '1:1'})
                    </button>
                  )}

                  <Link
                    href="/admin/media"
                    onClick={(e) => {
                      if (savingGrid) {
                        e.preventDefault();
                        window.alert('Aguarde terminar a geração da Grade antes de sair para a Biblioteca.');
                      }
                    }}
                    className={studioStyles.studioChipBtn}
                    style={{
                      textDecoration: 'none',
                      opacity: savingGrid ? 0.45 : 1,
                      cursor: savingGrid ? 'not-allowed' : 'pointer',
                    }}
                    title="Abrir Biblioteca de Mídias (/admin/media)"
                  >
                    Ir para Biblioteca →
                  </Link>
                </div>
              </div>
            )}
          </div>
          </div>

          {statusMsg && <div className={studioStyles.stepMeta}>{statusMsg}</div>}
        </div>
      </div>

      {/* BANDEJA FULL-WIDTH DE ARTES INTERMEDIÁRIAS (ao final de tudo, aberta via "Recuperar Arte Intermediária") */}
      {showIntermediatePicker && (() => {
        const intermediateList = savedMockups.filter((m) => m.stage === 'intermediate');
        return (
          <div
            style={{
              width: '100%',
              marginTop: '14px',
              padding: '12px 14px',
              background: '#F5F5F8',
              border: '1px solid rgba(0,0,0,0.12)',
              borderRadius: '4px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            <div className={styles.flexRowBetween} style={{ gap: '8px' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#1D1D1F', textTransform: 'uppercase' }}>
                Artes Intermediárias Salvas ({intermediateList.length}/10)
              </span>
              <button
                type="button"
                onClick={() => setShowIntermediatePicker(false)}
                className={studioStyles.studioChipBtn}
              >
                Fechar
              </button>
            </div>

            {intermediateList.length === 0 ? (
              <span style={{ fontSize: '11.5px', color: '#71717A' }}>
                Nenhuma Arte Intermediária salva ainda.
              </span>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {intermediateList.slice(0, 10).map((m) => {
                  const isActive = selectedSavedMockupId === m.id;
                  const savedDate = new Date(m.savedAt).toLocaleString('pt-BR', {
                    day: '2-digit',
                    month: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  return (
                    <div
                      key={m.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                        flexWrap: 'wrap',
                        padding: '7px 10px',
                        borderRadius: '4px',
                        background: isActive ? 'rgba(220, 38, 38, 0.06)' : '#FFFFFF',
                        border: isActive
                          ? '1px solid rgba(220, 38, 38, 0.40)'
                          : '1px solid rgba(0,0,0,0.09)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                        {m.previewThumbUrl && (
                          <img
                            src={m.previewThumbUrl}
                            alt={m.name}
                            style={{
                              width: '34px',
                              height: '42px',
                              objectFit: 'contain',
                              borderRadius: '3px',
                              border: '1px solid rgba(0,0,0,0.12)',
                              background: '#F5F5F8',
                              flexShrink: 0,
                            }}
                          />
                        )}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
                          <span style={{ fontSize: '12px', fontWeight: 700, color: '#1D1D1F' }}>
                            {m.name}
                          </span>
                          <span style={{ fontSize: '11px', color: '#52525B' }}>
                            Rascunho Editável · {m.artworkCode} · {m.previewColorName} · {savedDate}
                          </span>
                        </div>
                      </div>

                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <button
                          type="button"
                          onClick={() => {
                            handleRestoreAppliedMockup(m.id);
                            setShowIntermediatePicker(false);
                          }}
                          className={styles.btnSecondary}
                          style={{ padding: '4px 10px', fontSize: '11px' }}
                        >
                          Continuar no Palco
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAppliedMockup(m.id)}
                          className={studioStyles.studioChipBtn}
                          style={{ color: '#991B1B', borderColor: 'rgba(220, 38, 38, 0.35)' }}
                        >
                          Excluir
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
}
