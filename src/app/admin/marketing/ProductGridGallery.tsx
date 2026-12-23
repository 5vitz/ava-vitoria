'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import styles from '../admin-cockpit.module.css';
import studioStyles from './marketing-studio.module.css';
import {
  ProductGridItem,
  buildDimonaOrderPayload,
  calculateAutoRetailPriceBrl,
} from '@/lib/productGrid';

interface ProductGridGalleryProps {
  items: ProductGridItem[];
  onItemsChange: (items: ProductGridItem[]) => void;
  onNotify?: (msg: string) => void;
  /**
   * 'technical' (Depto 07): 1 Card por Cor + Carrossel de Tamanhos/SKUs + Arte | Fábrica + JSON (Pronto para Produção)
   * 'atelier'   (Depto 08): 1 Card por Cor + Carrossel de Tamanhos/SKUs + Arte | Fábrica | Vitrine | Lookbook + Geração IA
   */
  mode?: 'technical' | 'atelier';
  title?: string;
  headerActions?: React.ReactNode;
}

type CardViewMode = 'arte' | 'mockup' | 'vitrine' | 'lookbook';

interface ColorCardGroup {
  groupKey: string;
  artworkCode: string;
  artworkTitle: string;
  productModelId: string;
  productName: string;
  colorCode: string;
  colorName: string;
  colorHex: string;
  sizes: ProductGridItem[];
}

const SIZE_ORDER = ['PP', 'P', 'M', 'G', 'GG', 'XG', 'XGG', 'G1', 'G2', 'G3', 'G4', 'U', 'UN'];

function sortSizes(a: ProductGridItem, b: ProductGridItem): number {
  const ia = SIZE_ORDER.indexOf(a.size.toUpperCase());
  const ib = SIZE_ORDER.indexOf(b.size.toUpperCase());
  if (ia !== -1 && ib !== -1) return ia - ib;
  if (ia !== -1) return -1;
  if (ib !== -1) return 1;
  return a.size.localeCompare(b.size);
}

export default function ProductGridGallery({
  items,
  onItemsChange,
  onNotify,
  mode = 'technical',
  title,
  headerActions,
}: ProductGridGalleryProps) {
  const [filterModel, setFilterModel] = useState<string>('ALL');
  const [filterColor, setFilterColor] = useState<string>('ALL');
  const [viewModeByGroup, setViewModeByGroup] = useState<Record<string, CardViewMode>>({});
  const [sizeIndexByGroup, setSizeIndexByGroup] = useState<Record<string, number>>({});
  const [inspectingJsonItem, setInspectingJsonItem] = useState<ProductGridItem | null>(null);
  const [generatingKey, setGeneratingKey] = useState<string | null>(null);

  const uniqueModels = useMemo(
    () => Array.from(new Map(items.map((i) => [i.productModelId, i.productName])).entries()),
    [items]
  );

  const uniqueColors = useMemo(
    () =>
      Array.from(
        new Map(items.map((i) => [i.colorCode, { name: i.colorName, hex: i.colorHex }])).entries()
      ),
    [items]
  );

  const filteredItems = useMemo(() => {
    return items.filter((it) => {
      if (filterModel !== 'ALL' && it.productModelId !== filterModel) return false;
      if (filterColor !== 'ALL' && it.colorCode !== filterColor) return false;
      return true;
    });
  }, [items, filterModel, filterColor]);

  // Agrupamento inteligente: 1 Card por Cor (Arte + Modelo + Cor), com todos os tamanhos no Carrossel interno
  const colorGroups = useMemo<ColorCardGroup[]>(() => {
    const map = new Map<string, ColorCardGroup>();
    for (const it of filteredItems) {
      const groupKey = `${it.artworkCode}__${it.productModelId}__${it.colorCode}`;
      const existing = map.get(groupKey);
      if (existing) {
        existing.sizes.push(it);
      } else {
        map.set(groupKey, {
          groupKey,
          artworkCode: it.artworkCode,
          artworkTitle: it.artworkTitle,
          productModelId: it.productModelId,
          productName: it.productName,
          colorCode: it.colorCode,
          colorName: it.colorName,
          colorHex: it.colorHex,
          sizes: [it],
        });
      }
    }
    const groups = Array.from(map.values());
    for (const g of groups) {
      g.sizes.sort(sortSizes);
    }
    return groups;
  }, [filteredItems]);

  const handleDeleteColorGroup = async (group: ColorCardGroup) => {
    try {
      const res = await fetch('/api/admin/product-grid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'DELETE_COLOR_GROUP',
          artworkCode: group.artworkCode,
          productModelId: group.productModelId,
          colorCode: group.colorCode,
        }),
      });
      const data = await res.json();
      if (data.success) {
        onItemsChange(data.items || []);
        onNotify?.(`Cor ${group.colorName} (${group.sizes.length} SKUs) removida da Grade.`);
      }
    } catch {
      onNotify?.('Erro ao remover cor da Grade.');
    }
  };

  // Geração sob demanda via Gemini IA (/api/studio/ai): 'vitrine' (Modelo vestindo com dobras reais) ou 'lookbook' (Pose elegante + cenário 9:16)
  const handleGenerateEditorial = async (
    group: ColorCardGroup,
    activeItem: ProductGridItem,
    kind: 'vitrine' | 'lookbook'
  ) => {
    const taskKey = `${group.groupKey}:${kind}`;
    setGeneratingKey(taskKey);
    const label = kind === 'vitrine' ? 'Mockup de Vitrine (Modelo)' : 'Lookbook 9:16 (Cenário)';
    onNotify?.(`Gerando ${label} para ${group.productName} · ${group.colorName}...`);

    try {
      const prompt =
        kind === 'vitrine'
          ? `High-fashion e-commerce studio photograph (Balenciaga / luxury streetwear lookbook), real fashion model wearing a ${group.colorName} ${group.productName} featuring the artwork "${group.artworkTitle}" naturally printed on the chest, realistic soft cotton fabric folds and drape following the artwork, clean neutral off-white ivory studio background (#FEFCF5), crisp natural gallery lighting, editorial realism, 3:4 portrait.`
          : `High-fashion luxury editorial lookbook photograph, stylish urban model in an elegant full-body pose wearing a ${group.colorName} ${group.productName} with the artwork "${group.artworkTitle}" cleanly printed on the chest, set inside a minimalist contemporary architectural concrete gallery scenario with dramatic soft natural light, ultra-sharp editorial fashion photography, 9:16 vertical portrait.`;

      const res = await fetch('/api/studio/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'GENERATE_IMAGE',
          prompt,
          aspectRatio: kind === 'lookbook' ? 'social_story_9_16' : 'classic_4_3',
        }),
      });
      const data = await res.json();
      const finalImageUrl: string | null = data?.dataUrl || null;
      if (!data.success || !finalImageUrl) {
        throw new Error(data.error || `Falha ao gerar ${label} via Gemini IA.`);
      }

      const upRes = await fetch('/api/admin/product-grid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'UPLOAD_MEDIA',
          dataUrl: finalImageUrl,
          prefix: `${kind}_${group.artworkCode}_${group.colorCode}`,
        }),
      });
      const upData = await upRes.json();
      const publicUrl = upData.success && upData.url ? upData.url : finalImageUrl;

      const bindRes = await fetch('/api/admin/product-grid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          kind === 'vitrine'
            ? {
                action: 'UPDATE_ITEM_VITRINE_MOCKUP',
                avaCode: activeItem.avaCode,
                artworkCode: group.artworkCode,
                productModelId: group.productModelId,
                colorCode: group.colorCode,
                vitrineMockupUrl: publicUrl,
              }
            : {
                action: 'UPDATE_ITEM_LOOKBOOK',
                avaCode: activeItem.avaCode,
                artworkCode: group.artworkCode,
                productModelId: group.productModelId,
                colorCode: group.colorCode,
                lookbookUrl: publicUrl,
              }
        ),
      });
      const bindData = await bindRes.json();
      if (bindData.success) {
        onItemsChange(bindData.items || []);
        setViewModeByGroup((prev) => ({ ...prev, [group.groupKey]: kind }));
        onNotify?.(
          `${label} salvo e vinculado automaticamente aos ${group.sizes.length} tamanhos de ${group.colorName}.`
        );
      }
    } catch (err: any) {
      onNotify?.(err?.message || `Erro ao gerar ${label}.`);
    } finally {
      setGeneratingKey(null);
    }
  };

  // Upload direto de foto real/externa de Lookbook (1:1 / 9:16) para todos os tamanhos da cor
  const handleImportLookbookFile = async (
    group: ColorCardGroup,
    activeItem: ProductGridItem,
    file: File
  ) => {
    const taskKey = `${group.groupKey}:import_lookbook`;
    setGeneratingKey(taskKey);
    onNotify?.(`Importando Lookbook para ${group.artworkTitle} · ${group.colorName}...`);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Falha ao ler arquivo de Lookbook.'));
        reader.readAsDataURL(file);
      });
      const upRes = await fetch('/api/admin/product-grid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'UPLOAD_MEDIA',
          dataUrl,
          prefix: `lookbook_${group.artworkCode}_${group.colorCode}`,
        }),
      });
      const upData = await upRes.json();
      if (!upData.success || !upData.url) {
        throw new Error(upData.error || 'Erro ao salvar Lookbook no servidor.');
      }
      const bindRes = await fetch('/api/admin/product-grid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'UPDATE_ITEM_LOOKBOOK',
          avaCode: activeItem.avaCode,
          artworkCode: group.artworkCode,
          productModelId: group.productModelId,
          colorCode: group.colorCode,
          lookbookUrl: upData.url,
          lookbook1x1Url: upData.url,
        }),
      });
      const bindData = await bindRes.json();
      if (bindData.success) {
        onItemsChange(bindData.items || []);
        setViewModeByGroup((prev) => ({ ...prev, [group.groupKey]: 'lookbook' }));
        onNotify?.(
          `Lookbook importado e vinculado aos ${group.sizes.length} tamanhos de ${group.colorName}!`
        );
      }
    } catch (err: unknown) {
      onNotify?.(err instanceof Error ? err.message : 'Erro ao importar Lookbook.');
    } finally {
      setGeneratingKey(null);
    }
  };

  const uniqueArtworksCount = new Set(items.map((i) => i.artworkCode)).size;
  const avgUnitCostBrl =
    items.length > 0
      ? items.reduce((acc, it) => acc + (Number(it.unitCostBrl) || 55), 0) / items.length
      : 0;

  const defaultTitle =
    mode === 'atelier'
      ? `Galeria Artística da Coleção (${colorGroups.length} ${colorGroups.length === 1 ? 'cor' : 'cores'} · ${filteredItems.length} SKUs)`
      : `Grade de Produtos (${colorGroups.length} ${colorGroups.length === 1 ? 'cor' : 'cores'} · ${filteredItems.length} SKUs)`;

  return (
    <div className={studioStyles.stepBlock}>
      <div className={studioStyles.stepHeader}>
        <h3 className={studioStyles.stepTitle}>{title || defaultTitle}</h3>

        <div className={styles.flexRowStart}>
          {items.length > 0 && (
            <>
              <select
                value={filterModel}
                onChange={(e) => setFilterModel(e.target.value)}
                className={styles.formSelect}
                style={{ width: 'auto' }}
              >
                <option value="ALL">Todos os modelos</option>
                {uniqueModels.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>

              <select
                value={filterColor}
                onChange={(e) => setFilterColor(e.target.value)}
                className={styles.formSelect}
                style={{ width: 'auto' }}
              >
                <option value="ALL">Todas as cores</option>
                {uniqueColors.map(([code, c]) => (
                  <option key={code} value={code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </>
          )}

          {headerActions}

          {mode === 'technical' && (
            <Link
              href="/admin/atelier"
              className={styles.btnPrimary}
              style={{ textDecoration: 'none', padding: '5px 10px', fontSize: '11px' }}
            >
              Apresentação Artística (Depto 08) ➔
            </Link>
          )}
        </div>
      </div>

      {/* Dimensionamento Real Automático da Coleção (calculado direto da Grade) */}
      {items.length > 0 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
            flexWrap: 'wrap',
            padding: '7px 10px',
            borderRadius: '4px',
            background: '#F5F5F8',
            border: '1px solid rgba(0,0,0,0.1)',
            fontSize: '11.5px',
            color: '#27272A',
          }}
        >
          <strong>Dimensionamento Real:</strong>
          <span>{uniqueArtworksCount} {uniqueArtworksCount === 1 ? 'arte' : 'artes'}</span>
          <span>·</span>
          <span>{uniqueModels.length} {uniqueModels.length === 1 ? 'modelo' : 'modelos'}</span>
          <span>·</span>
          <span>{colorGroups.length} {colorGroups.length === 1 ? 'cor' : 'cores'}</span>
          <span>·</span>
          <span><strong>{items.length} SKUs</strong> oficiais</span>
          <span>·</span>
          <span>Custo PoD médio: <strong>R$ {avgUnitCostBrl.toFixed(2)}</strong></span>
          <span>·</span>
          <span>
            Preço Vitrine (2,5×):{' '}
            <strong>R$ {calculateAutoRetailPriceBrl(avgUnitCostBrl).toFixed(2)}</strong>
          </span>
        </div>
      )}

      {colorGroups.length === 0 ? (
        <div className={studioStyles.stepMeta}>
          {mode === 'atelier'
            ? 'Nenhum produto técnico recebido ainda. Gere a arte e o Mockup Técnico no Depto 07 (Marketing de Produto) para montar a apresentação artística aqui.'
            : 'Nenhum card na Grade ainda. Vá em "5 · Palco (Técnico | Artístico)", clique em "Carregar no Palco" na sua Arte Final (bandeja inferior), selecione as cores/tamanhos e clique em "Gerar Grade".'}
        </div>
      ) : (
        <div className={studioStyles.galleryGrid}>
          {colorGroups.map((group) => {
            const rawIdx = sizeIndexByGroup[group.groupKey] ?? 0;
            const activeIdx = Math.min(Math.max(rawIdx, 0), group.sizes.length - 1);
            const activeItem = group.sizes[activeIdx];

            const defaultView: CardViewMode =
              mode === 'atelier'
                ? activeItem.vitrineMockupUrl
                  ? 'vitrine'
                  : activeItem.lookbookUrl
                  ? 'lookbook'
                  : 'mockup'
                : 'mockup';

            const currentView: CardViewMode = viewModeByGroup[group.groupKey] || defaultView;

            const displaySrc =
              currentView === 'arte'
                ? activeItem.designFrontUrl
                : currentView === 'vitrine'
                ? activeItem.vitrineMockupUrl || activeItem.mockupFrontUrl
                : currentView === 'lookbook'
                ? activeItem.lookbookUrl || activeItem.mockupFrontUrl
                : activeItem.mockupFrontUrl;

            const stepSize = (delta: number) => {
              const len = group.sizes.length;
              if (len <= 1) return;
              const next = (activeIdx + delta + len) % len;
              setSizeIndexByGroup((prev) => ({ ...prev, [group.groupKey]: next }));
            };

            return (
              <div key={group.groupKey} className={studioStyles.galleryCard}>
                {/* TOPO: Bolinha de Cor + Nome do Produto + Tamanho Atual */}
                <div className={studioStyles.galleryCardTop}>
                  <div className={studioStyles.galleryCardProductInfo}>
                    <span
                      className={studioStyles.colorDot}
                      style={{ backgroundColor: group.colorHex }}
                      title={group.colorName}
                    />
                    <span
                      className={studioStyles.galleryCardProductName}
                      title={`${group.productName} · ${group.colorName}`}
                    >
                      {group.productName}
                    </span>
                  </div>
                  <span className={studioStyles.galleryCardSizeBadge}>{activeItem.size}</span>
                </div>

                {/* CENTRO: Palco Visual (Mantém a mesma imagem ao navegar pelos tamanhos) */}
                <div className={studioStyles.galleryCardMedia}>
                  {displaySrc ? (
                    <img
                      src={displaySrc}
                      alt={`${group.artworkTitle} - ${group.productName} ${group.colorName}`}
                      className={studioStyles.galleryCardImg}
                    />
                  ) : (
                    <span className={studioStyles.stepMeta}>Sem imagem</span>
                  )}
                </div>

                {/* ABAS DO PALCO */}
                <div className={studioStyles.galleryViewTabs}>
                  <button
                    type="button"
                    onClick={() =>
                      setViewModeByGroup((prev) => ({ ...prev, [group.groupKey]: 'arte' }))
                    }
                    className={`${studioStyles.galleryViewTab} ${
                      currentView === 'arte' ? studioStyles.galleryViewTabActive : ''
                    }`}
                  >
                    Arte
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setViewModeByGroup((prev) => ({ ...prev, [group.groupKey]: 'mockup' }))
                    }
                    className={`${studioStyles.galleryViewTab} ${
                      currentView === 'mockup' ? studioStyles.galleryViewTabActive : ''
                    }`}
                  >
                    Fábrica
                  </button>
                  {mode === 'atelier' && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setViewModeByGroup((prev) => ({ ...prev, [group.groupKey]: 'vitrine' }))
                        }
                        className={`${studioStyles.galleryViewTab} ${
                          currentView === 'vitrine' ? studioStyles.galleryViewTabActive : ''
                        }`}
                      >
                        Vitrine{activeItem.vitrineMockupUrl ? ' ✓' : ''}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setViewModeByGroup((prev) => ({ ...prev, [group.groupKey]: 'lookbook' }))
                        }
                        className={`${studioStyles.galleryViewTab} ${
                          currentView === 'lookbook' ? studioStyles.galleryViewTabActive : ''
                        }`}
                      >
                        Lookbook{activeItem.lookbookUrl ? ' ✓' : ''}
                      </button>
                    </>
                  )}
                </div>

                {/* CARROSSEL DE TAMANHOS & SKUs (mesma imagem, troca SKUs instantaneamente) */}
                <div className={studioStyles.sizeCarouselBar}>
                  <button
                    type="button"
                    onClick={() => stepSize(-1)}
                    disabled={group.sizes.length <= 1}
                    className={studioStyles.sizeCarouselArrow}
                    title="Tamanho anterior"
                  >
                    ‹
                  </button>
                  <div className={studioStyles.sizeCarouselPills}>
                    {group.sizes.map((szItem, idx) => (
                      <button
                        key={szItem.id}
                        type="button"
                        onClick={() =>
                          setSizeIndexByGroup((prev) => ({ ...prev, [group.groupKey]: idx }))
                        }
                        className={`${studioStyles.sizeCarouselPill} ${
                          idx === activeIdx ? studioStyles.sizeCarouselPillActive : ''
                        }`}
                        title={`SKU Dimona: ${szItem.dimonaSkuId}`}
                      >
                        {szItem.size}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => stepSize(1)}
                    disabled={group.sizes.length <= 1}
                    className={studioStyles.sizeCarouselArrow}
                    title="Próximo tamanho"
                  >
                    ›
                  </button>
                </div>

                {/* RODAPÉ: SKU Dimona + Cód. AVA sincronizados com o Carrossel */}
                <div className={studioStyles.galleryCardFooter}>
                  <div className={studioStyles.gallerySkuRow}>
                    <span className={studioStyles.gallerySkuLabel}>Cor:</span>
                    <span>{group.colorName}</span>
                  </div>
                  <div className={studioStyles.gallerySkuRow}>
                    <span className={studioStyles.gallerySkuLabel}>Dimona:</span>
                    <span>{activeItem.dimonaSkuId}</span>
                  </div>
                  <div className={studioStyles.gallerySkuRow}>
                    <span className={studioStyles.gallerySkuLabel}>Cód. AVA:</span>
                    <span>{activeItem.avaCode}</span>
                  </div>
                </div>

                {/* AÇÕES: Técnicas no Depto 07 | Artísticas no Depto 08 */}
                <div className={studioStyles.galleryCardActions}>
                  {mode === 'atelier' && (
                    <>
                      <button
                        type="button"
                        disabled={generatingKey !== null}
                        onClick={() => handleGenerateEditorial(group, activeItem, 'vitrine')}
                        className={studioStyles.miniActionBtn}
                        title="Gerar Mockup de Vitrine (Modelo vestindo com dobras reais)"
                      >
                        {generatingKey === `${group.groupKey}:vitrine` ? 'Gerando...' : 'Vitrine'}
                      </button>
                      <button
                        type="button"
                        disabled={generatingKey !== null}
                        onClick={() => handleGenerateEditorial(group, activeItem, 'lookbook')}
                        className={studioStyles.miniActionBtn}
                        title="Gerar Lookbook 9:16 (Modelo em pose + cenário)"
                      >
                        {generatingKey === `${group.groupKey}:lookbook` ? 'Gerando...' : 'Lookbook'}
                      </button>
                    </>
                  )}
                  <label
                    className={studioStyles.miniActionBtn}
                    style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
                    title="Importar foto real/externa de Lookbook para esta cor (vincula em todos os tamanhos P–XGG)"
                  >
                    {generatingKey === `${group.groupKey}:import_lookbook`
                      ? 'Enviando...'
                      : activeItem.lookbookUrl
                      ? 'Trocar Lookbook'
                      : '+ Lookbook'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      style={{ display: 'none' }}
                      disabled={generatingKey !== null}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleImportLookbookFile(group, activeItem, file);
                        e.currentTarget.value = '';
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setInspectingJsonItem(activeItem)}
                    className={studioStyles.miniActionBtn}
                    title="Ver JSON oficial API v2 Dimona do tamanho selecionado (Depto 04)"
                  >
                    JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteColorGroup(group)}
                    className={studioStyles.miniActionBtn}
                    title={`Remover cor ${group.colorName} (${group.sizes.length} SKUs)`}
                  >
                    ×
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Inspetor rápido do JSON oficial POST /api/v2/order da Dimona */}
      {inspectingJsonItem && (
        <div className={styles.jsonInspectorDrawer}>
          <div className={styles.jsonInspectorHeader}>
            <span>
              Payload Oficial API v2 Dimona (POST /api/v2/order) — {inspectingJsonItem.avaCode} (Tamanho {inspectingJsonItem.size})
            </span>
            <button
              type="button"
              onClick={() => setInspectingJsonItem(null)}
              className={styles.btnSecondary}
              style={{ padding: '2px 8px', fontSize: '10px' }}
            >
              Fechar
            </button>
          </div>
          <pre style={{ margin: 0, whiteSpace: 'pre-wrap' }}>
            {JSON.stringify(
              buildDimonaOrderPayload({
                orderId: 'AVA-PREVIEW-001',
                customerName: 'Cliente Exemplo',
                customerDocument: '000.000.000-00',
                customerEmail: 'cliente@avasemlimites.com.br',
                address: {
                  name: 'Cliente Exemplo',
                  street: 'Rua Exemplo',
                  number: '100',
                  city: 'Vitória',
                  state: 'ES',
                  zipcode: '29000000',
                  neighborhood: 'Centro',
                  phone: '27 999999999',
                },
                items: [{ gridItem: inspectingJsonItem, qty: 1 }],
              }),
              null,
              2
            )}
          </pre>
        </div>
      )}
    </div>
  );
}
