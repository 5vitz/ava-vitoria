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

  const [placement, setPlacement] = useState<StudioPlacementConfig>({
    front: { xPercent: 50, yPercent: 34, scalePercent: 84, enabled: true },
    back: { xPercent: 50, yPercent: 30, scalePercent: 84, enabled: false },
  });

  const [savingGrid, setSavingGrid] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImgRef = useRef<HTMLImageElement | null>(null);
  const baseFrontImgRef = useRef<HTMLImageElement | null>(null);
  const baseBackImgRef = useRef<HTMLImageElement | null>(null);
  const [baseLoadedTick, setBaseLoadedTick] = useState(0);
  const draggingRef = useRef(false);

  // Carrega moldes fotográficos reais limpos da camiseta AVA (se disponíveis em public/imagens/mockups/)
  useEffect(() => {
    const frontImg = new Image();
    frontImg.crossOrigin = 'anonymous';
    frontImg.onload = () => {
      baseFrontImgRef.current = frontImg;
      setBaseLoadedTick((t) => t + 1);
    };
    frontImg.src = '/imagens/mockups/tshirt_front_white.jpg';

    const backImg = new Image();
    backImg.crossOrigin = 'anonymous';
    backImg.onload = () => {
      baseBackImgRef.current = backImg;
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
      const realBase =
        modelSpec.garmentSilhouette === 'tshirt'
          ? side === 'front'
            ? baseFrontImgRef.current
            : baseBackImgRef.current
          : null;

      if (realBase && realBase.naturalWidth > 0) {
        // Renderiza foto real da camiseta limpa com tingimento realista (multiply) preservando as dobras
        targetCtx.save();
        targetCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);
        targetCtx.fillStyle = '#FFFFFF';
        targetCtx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        // Recorte centralizado da camiseta 9:16 para preencher o palco sem sobras excessivas
        const srcW = realBase.naturalWidth;
        const srcH = realBase.naturalHeight;
        const cropY = Math.round(srcH * 0.21);
        const cropH = Math.round(srcH * 0.58);

        // Offscreen para tingir apenas a camiseta (mantendo fundo branco puro)
        const off = document.createElement('canvas');
        off.width = CANVAS_W;
        off.height = CANVAS_H;
        const offCtx = off.getContext('2d');
        if (offCtx) {
          offCtx.fillStyle = colorHex;
          offCtx.fillRect(0, 0, CANVAS_W, CANVAS_H);
          offCtx.globalCompositeOperation = 'multiply';
          offCtx.drawImage(realBase, 0, cropY, srcW, cropH, 10, 30, CANVAS_W - 20, CANVAS_H - 60);
          offCtx.globalCompositeOperation = 'source-over';
          targetCtx.drawImage(off, 0, 0);
        } else {
          targetCtx.drawImage(realBase, 0, cropY, srcW, cropH, 10, 30, CANVAS_W - 20, CANVAS_H - 60);
        }
        targetCtx.restore();
      } else {
        drawGarmentBase(targetCtx, colorHex, modelSpec.garmentSilhouette, side);
      }

      const box = getPrintBox();
      const sideCfg = placement[side];

      // Arte aplicada dentro da área útil
      const img = loadedImgRef.current;
      if (img && sideCfg.enabled) {
        const targetW = (box.w * sideCfg.scalePercent) / 100;
        const aspect = img.naturalHeight > 0 ? img.naturalHeight / img.naturalWidth : 1.25;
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
        targetCtx.drawImage(img, drawX, drawY, finalW, targetH);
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
    [getPrintBox, modelSpec.garmentSilhouette, placement, baseLoadedTick]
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

  const toggleColorSelection = (color: DimonaColorOption) => {
    setPreviewColor(color);
    setSelectedColorCodes((prev) =>
      prev.includes(color.code)
        ? prev.length > 1
          ? prev.filter((c) => c !== color.code)
          : prev
        : [...prev, color.code]
    );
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

  // Gera PNG transparente no gabarito A3 Dimona para designs[]
  const renderDesignPngDataUrl = (side: 'front' | 'back'): string | null => {
    const img = loadedImgRef.current;
    const sideCfg = placement[side];
    if (!img || !sideCfg.enabled) return null;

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
    const aspect = img.naturalHeight > 0 ? img.naturalHeight / img.naturalWidth : 1.25;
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

    outCtx.drawImage(img, drawX, drawY, finalW, targetH);
    return outCanvas.toDataURL('image/png');
  };

  // Gera PNG do Mockup sem o retângulo vermelho para mocks[]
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
    setStatusMsg('Exportando gabarito Dimona 300 DPI + Mockups por cor...');

    try {
      // 1. Exporta e sobe PNG transparente da estampa (Frente e Costas se ativa)
      const frontDesignDataUrl = renderDesignPngDataUrl('front');
      const backDesignDataUrl = renderDesignPngDataUrl('back');

      const designFrontUrl = frontDesignDataUrl
        ? await uploadMediaPng(frontDesignDataUrl, `design_front_${artworkCode}`)
        : artworkImageUrl;
      const designBackUrl = backDesignDataUrl
        ? await uploadMediaPng(backDesignDataUrl, `design_back_${artworkCode}`)
        : undefined;

      // 2. Para cada cor selecionada, gera e sobe o Mockup oficial (sem retângulo vermelho)
      const chosenColors = modelSpec.colors.filter((c) => selectedColorCodes.includes(c.code));
      const newGridItems: ProductGridItem[] = [];
      const now = new Date().toISOString();

      for (const color of chosenColors) {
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

        // 3. Gera 1 card da Grade por Tamanho selecionado com SKU oficial Dimona + Cód. AVA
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
            designFrontUrl,
            designBackUrl,
            mockupFrontUrl,
            mockupBackUrl,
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
          7 - Studio de Mockups &amp; Aplicação no Mix (Padrão Dimona)
        </h3>
        <span className={studioStyles.stepMeta}>{modelSpec.printAreaLabel}</span>
      </div>

      <div className={studioStyles.studioLayout}>
        {/* Palco Canvas com Retângulo Vermelho + Zoom Rodinha do Mouse */}
        <div className={studioStyles.studioCanvasStage}>
          <div
            style={{
              width: '100%',
              maxWidth: '340px',
              maxHeight: '460px',
              overflow: 'auto',
              borderRadius: '2px',
              background: '#FFFFFF',
            }}
            onWheel={(e) => {
              e.preventDefault();
              const delta = e.deltaY < 0 ? 0.15 : -0.15;
              setZoomLevel((prev) => Math.max(1, Math.min(2.6, Number((prev + delta).toFixed(2)))));
            }}
            title="Use a rodinha do mouse para ampliar ou reduzir o mockup"
          >
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              className={studioStyles.studioCanvas}
              style={{
                width: `${Math.round(zoomLevel * 100)}%`,
                maxWidth: 'none',
              }}
              onPointerDown={(e) => {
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
            />
          </div>

          <div className={styles.flexRowBetween} style={{ width: '100%', gap: '6px' }}>
            <button
              type="button"
              onClick={() => setShowRedGuide((v) => !v)}
              className={styles.btnSecondary}
              style={{ padding: '4px 9px', fontSize: '11px' }}
            >
              {showRedGuide ? 'Ocultar Tracejado' : 'Exibir Tracejado'}
            </button>

            <button
              type="button"
              onClick={() => setZoomLevel(1)}
              className={styles.btnSecondary}
              style={{ padding: '4px 9px', fontSize: '11px' }}
              title="Resetar zoom para 100%"
            >
              Zoom {Math.round(zoomLevel * 100)}%{zoomLevel > 1 ? ' · Reset' : ''}
            </button>
          </div>

          <span className={studioStyles.stepMeta}>
            Arraste a arte · Rodinha do mouse amplia/reduz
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

          {/* Cores da Malha (Multi-seleção para Grade) */}
          <div>
            <label className={styles.formLabel}>
              Cores da Malha ({selectedColorCodes.length} selecionada(s) — clique para pré-visualizar e incluir na Grade)
            </label>
            <div className={studioStyles.colorSwatchesRow}>
              {modelSpec.colors.map((color) => {
                const isSelected = selectedColorCodes.includes(color.code);
                return (
                  <button
                    key={color.code}
                    type="button"
                    onClick={() => toggleColorSelection(color)}
                    className={`${studioStyles.colorSwatchBtn} ${
                      isSelected ? studioStyles.colorSwatchBtnActive : ''
                    }`}
                  >
                    <span
                      className={studioStyles.colorDot}
                      style={{ backgroundColor: color.hex }}
                    />
                    {color.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Grade de Tamanhos */}
          <div>
            <label className={styles.formLabel}>
              Tamanhos ({selectedSizes.length} selecionado(s))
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

          {/* Botão Gerar Grade */}
          <div className={styles.flexRowStart} style={{ marginTop: '4px' }}>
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
          </div>

          {statusMsg && <div className={studioStyles.stepMeta}>{statusMsg}</div>}
        </div>
      </div>
    </div>
  );
}
