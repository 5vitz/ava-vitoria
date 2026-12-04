'use client';

import React, { useState, useMemo } from 'react';
import styles from '../admin-cockpit.module.css';
import studioStyles from './marketing-studio.module.css';
import { ProductGridItem, buildDimonaOrderPayload } from '@/lib/productGrid';

interface ProductGridGalleryProps {
  items: ProductGridItem[];
  onItemsChange: (items: ProductGridItem[]) => void;
  onNotify?: (msg: string) => void;
}

type CardViewMode = 'mockup' | 'arte' | 'lookbook';

export default function ProductGridGallery({
  items,
  onItemsChange,
  onNotify,
}: ProductGridGalleryProps) {
  const [filterModel, setFilterModel] = useState<string>('ALL');
  const [filterColor, setFilterColor] = useState<string>('ALL');
  const [viewModeByCard, setViewModeByCard] = useState<Record<string, CardViewMode>>({});
  const [inspectingJsonItem, setInspectingJsonItem] = useState<ProductGridItem | null>(null);
  const [generatingLookbookFor, setGeneratingLookbookFor] = useState<string | null>(null);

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

  const handleDeleteCard = async (id: string) => {
    try {
      const res = await fetch('/api/admin/product-grid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'DELETE_ITEM', id }),
      });
      const data = await res.json();
      if (data.success) {
        onItemsChange(data.items || []);
      }
    } catch {
      onNotify?.('Erro ao remover item da grade.');
    }
  };

  // Geração sob demanda do Lookbook 9:16 via Magnific IA
  const handleGenerateLookbook = async (item: ProductGridItem) => {
    setGeneratingLookbookFor(item.id);
    onNotify?.(`Solicitando Lookbook editorial 9:16 (${item.productName} · ${item.colorName}) na Magnific...`);
    try {
      const prompt = `High-fashion minimalist editorial lookbook photograph (Balenciaga studio aesthetic), full-body urban model wearing a ${item.colorName} ${item.productName} featuring the artwork "${item.artworkTitle}" cleanly printed on the chest. Clean ivory off-white studio backdrop (#FEFCF5), soft natural gallery lighting, crisp fabric drape, 9:16 vertical portrait, ultra-sharp editorial fashion photography.`;

      const res = await fetch('/api/atelier/magnific', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'GENERATE_MYSTIC_IMAGE',
          prompt,
          aspectRatio: 'social_story_9_16',
          resolution: '2k',
        }),
      });
      const data = await res.json();
      if (!data.success || !data.taskId) {
        throw new Error(data.error || 'Falha ao iniciar geração do Lookbook.');
      }

      // Polling leve até finalizar
      let finalImageUrl: string | null = null;
      for (let attempt = 0; attempt < 24; attempt++) {
        await new Promise((r) => setTimeout(r, 3500));
        const pollRes = await fetch(
          `/api/atelier/magnific?action=task_status&taskId=${encodeURIComponent(
            data.taskId
          )}&endpointType=mystic`,
          { cache: 'no-store' }
        );
        const pollData = await pollRes.json();
        if (pollData.status === 'COMPLETED' && (pollData.savedLocalUrl || pollData.generatedUrls?.[0])) {
          finalImageUrl = pollData.savedLocalUrl || pollData.generatedUrls[0];
          break;
        }
        if (pollData.status === 'FAILED') {
          throw new Error('Geração do Lookbook falhou na Magnific.');
        }
      }

      if (!finalImageUrl) {
        throw new Error('Tempo limite atingido na geração do Lookbook. Tente novamente.');
      }

      // Salva no /api/media/... para URL pública persistente
      const upRes = await fetch('/api/admin/product-grid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'UPLOAD_MEDIA',
          dataUrl: finalImageUrl,
          prefix: `lookbook_${item.artworkCode}_${item.colorCode}`,
        }),
      });
      const upData = await upRes.json();
      const publicLookbookUrl = upData.success && upData.url ? upData.url : finalImageUrl;

      // Vincula o Lookbook a todos os tamanhos desta mesma cor/modelo/arte
      const bindRes = await fetch('/api/admin/product-grid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'UPDATE_ITEM_LOOKBOOK',
          avaCode: item.avaCode,
          artworkCode: item.artworkCode,
          productModelId: item.productModelId,
          colorCode: item.colorCode,
          lookbookUrl: publicLookbookUrl,
        }),
      });
      const bindData = await bindRes.json();
      if (bindData.success) {
        onItemsChange(bindData.items || []);
        setViewModeByCard((prev) => ({ ...prev, [item.id]: 'lookbook' }));
        onNotify?.(`Lookbook 9:16 salvo e vinculado a todos os tamanhos de ${item.colorName}.`);
      }
    } catch (err: any) {
      onNotify?.(err?.message || 'Erro ao gerar Lookbook.');
    } finally {
      setGeneratingLookbookFor(null);
    }
  };

  return (
    <div className={studioStyles.stepBlock}>
      <div className={studioStyles.stepHeader}>
        <h3 className={studioStyles.stepTitle}>
          8 - Galeria / Grade de Produtos da Coleção ({filteredItems.length})
        </h3>

        {items.length > 0 && (
          <div className={styles.flexRowStart}>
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
          </div>
        )}
      </div>

      {filteredItems.length === 0 ? (
        <div className={studioStyles.stepMeta}>
          Nenhum card na Grade ainda. Posicione a arte no Passo 7 (Studio) e clique em &ldquo;Aplicar no Mix &amp; Gerar Grade&rdquo;.
        </div>
      ) : (
        <div className={studioStyles.galleryGrid}>
          {filteredItems.map((item) => {
            const mode: CardViewMode = viewModeByCard[item.id] || 'mockup';
            const displaySrc =
              mode === 'arte'
                ? item.designFrontUrl
                : mode === 'lookbook'
                ? item.lookbookUrl || item.mockupFrontUrl
                : item.mockupFrontUrl;

            return (
              <div key={item.id} className={studioStyles.galleryCard}>
                {/* TOPO: Bolinha de Cor + Nome do Produto + Tamanho */}
                <div className={studioStyles.galleryCardTop}>
                  <div className={studioStyles.galleryCardProductInfo}>
                    <span
                      className={studioStyles.colorDot}
                      style={{ backgroundColor: item.colorHex }}
                      title={item.colorName}
                    />
                    <span
                      className={studioStyles.galleryCardProductName}
                      title={`${item.productName} · ${item.colorName}`}
                    >
                      {item.productName}
                    </span>
                  </div>
                  <span className={studioStyles.galleryCardSizeBadge}>{item.size}</span>
                </div>

                {/* CENTRO: Palco da Arte / Mockup / Lookbook */}
                <div className={studioStyles.galleryCardMedia}>
                  {displaySrc ? (
                    <img
                      src={displaySrc}
                      alt={`${item.artworkTitle} - ${item.productName} ${item.colorName} ${item.size}`}
                      className={studioStyles.galleryCardImg}
                    />
                  ) : (
                    <span className={studioStyles.stepMeta}>Sem imagem</span>
                  )}
                </div>

                {/* Alternância discreta Arte | Mockup | Lookbook */}
                <div className={studioStyles.galleryViewTabs}>
                  <button
                    type="button"
                    onClick={() =>
                      setViewModeByCard((prev) => ({ ...prev, [item.id]: 'arte' }))
                    }
                    className={`${studioStyles.galleryViewTab} ${
                      mode === 'arte' ? studioStyles.galleryViewTabActive : ''
                    }`}
                  >
                    Arte
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setViewModeByCard((prev) => ({ ...prev, [item.id]: 'mockup' }))
                    }
                    className={`${studioStyles.galleryViewTab} ${
                      mode === 'mockup' ? studioStyles.galleryViewTabActive : ''
                    }`}
                  >
                    Mockup
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setViewModeByCard((prev) => ({ ...prev, [item.id]: 'lookbook' }))
                    }
                    className={`${studioStyles.galleryViewTab} ${
                      mode === 'lookbook' ? studioStyles.galleryViewTabActive : ''
                    }`}
                  >
                    Lookbook{item.lookbookUrl ? ' ✓' : ''}
                  </button>
                </div>

                {/* RODAPÉ: SKU Dimona + Cód. AVA */}
                <div className={studioStyles.galleryCardFooter}>
                  <div className={studioStyles.gallerySkuRow}>
                    <span className={studioStyles.gallerySkuLabel}>Dimona:</span>
                    <span>{item.dimonaSkuId}</span>
                  </div>
                  <div className={studioStyles.gallerySkuRow}>
                    <span className={studioStyles.gallerySkuLabel}>Cód. AVA:</span>
                    <span>{item.avaCode}</span>
                  </div>
                </div>

                {/* Ações discretas: Lookbook IA + JSON Dimona + Excluir */}
                <div className={studioStyles.galleryCardActions}>
                  <button
                    type="button"
                    disabled={generatingLookbookFor === item.id}
                    onClick={() => handleGenerateLookbook(item)}
                    className={studioStyles.miniActionBtn}
                    title="Gerar Lookbook 9:16 via Magnific"
                  >
                    {generatingLookbookFor === item.id ? 'Gerando...' : 'Lookbook'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectingJsonItem(item)}
                    className={studioStyles.miniActionBtn}
                    title="Ver JSON oficial API v2 Dimona (Depto 04)"
                  >
                    JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCard(item.id)}
                    className={studioStyles.miniActionBtn}
                    title="Remover da Grade"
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
              Payload Oficial API v2 Dimona (POST /api/v2/order) — {inspectingJsonItem.avaCode}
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
