'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import AdminHeader from '../AdminHeader';
import styles from '../admin-cockpit.module.css';
import studioStyles from '../marketing/marketing-studio.module.css';
import ProductGridGallery from '../marketing/ProductGridGallery';
import { ProductGridItem } from '@/lib/productGrid';

interface StorefrontColorEntry {
  groupKey: string;
  artworkCode: string;
  artworkTitle: string;
  productModelId: string;
  productName: string;
  colorCode: string;
  colorName: string;
  colorHex: string;
  sizesCount: number;
  sample: ProductGridItem;
}

export default function AtelierPage() {
  const [gridItems, setGridItems] = useState<ProductGridItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [savingPublishKey, setSavingPublishKey] = useState<string | null>(null);

  // Accordions no padrão exato dos Deptos 01, 02 e 07
  const [openGradeArtistica, setOpenGradeArtistica] = useState(true);
  const [openVitrineCuradoria, setOpenVitrineCuradoria] = useState(false);

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 7000);
  };

  const fetchGrid = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/product-grid', { cache: 'no-store' });
      const data = await res.json();
      if (data.success && Array.isArray(data.items)) {
        setGridItems(data.items);
      }
    } catch {
      showToast('Erro ao carregar Grade Artística do banco de dados.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchGrid();
  }, [fetchGrid]);

  // Agrupamento 1 entrada por Cor para curadoria da Vitrine Oficial (/)
  const colorEntries = useMemo<StorefrontColorEntry[]>(() => {
    const map = new Map<string, StorefrontColorEntry>();
    for (const it of gridItems) {
      const groupKey = `${it.artworkCode}__${it.productModelId}__${it.colorCode}`;
      const existing = map.get(groupKey);
      if (existing) {
        existing.sizesCount += 1;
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
          sizesCount: 1,
          sample: it,
        });
      }
    }
    return Array.from(map.values());
  }, [gridItems]);

  const publishedColorsCount = colorEntries.filter((e) => e.sample.publishedInStorefront).length;

  const handleToggleStorefrontPublish = async (
    entry: StorefrontColorEntry,
    nextPublished: boolean,
    coverMode?: 'vitrine' | 'lookbook' | 'mockup'
  ) => {
    setSavingPublishKey(entry.groupKey);
    try {
      const res = await fetch('/api/admin/product-grid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'UPDATE_STOREFRONT_PUBLISH',
          artworkCode: entry.artworkCode,
          productModelId: entry.productModelId,
          colorCode: entry.colorCode,
          publishedInStorefront: nextPublished,
          storefrontCoverMode: coverMode || entry.sample.storefrontCoverMode || 'lookbook',
        }),
      });
      const data = await res.json();
      if (data.success) {
        setGridItems(data.items || []);
        showToast(
          nextPublished
            ? `${entry.productName} · ${entry.colorName} publicado na Vitrine Oficial (/).`
            : `${entry.productName} · ${entry.colorName} retirado da Vitrine Oficial (/).`
        );
      }
    } catch {
      showToast('Erro ao atualizar status de publicação na Vitrine.');
    } finally {
      setSavingPublishKey(null);
    }
  };

  return (
    <div className={styles.adminLayout}>
      <AdminHeader />

      <main className={styles.mainContainer}>
        <div className={styles.deptModuleHeader}>
          <h1 className={styles.moduleTitle}>Depto 08 · Atelier Criativo &amp; Mídias</h1>
          <span className={styles.partnerOwnerBadge}>Titular: Tripoint</span>
        </div>

        {feedback && (
          <div className={`${styles.alertBanner} ${styles.alertBannerSuccess}`}>
            {feedback}
          </div>
        )}

        {/* =================================================================== */}
        {/* CARD 1 · GALERIA / GRADE ARTÍSTICA DA COLEÇÃO                       */}
        {/* =================================================================== */}
        <section className={styles.moduleCard}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenGradeArtistica(!openGradeArtistica)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>
                GALERIA / GRADE ARTÍSTICA — Mockup Vitrine &amp; Lookbook 9:16
              </h2>
            </div>

            <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
              <Link
                href="/admin/marketing"
                className={styles.btnSecondary}
                style={{ textDecoration: 'none', padding: '4px 10px', fontSize: '11px' }}
              >
                + Nova Arte / Cor (Depto 07)
              </Link>
              <button
                type="button"
                onClick={() => setOpenGradeArtistica(!openGradeArtistica)}
                className={`${styles.accordionToggleBtn} ${
                  openGradeArtistica ? styles.accordionToggleBtnOpen : ''
                }`}
                aria-label={openGradeArtistica ? 'Recolher' : 'Expandir'}
                title={openGradeArtistica ? 'Recolher' : 'Expandir'}
              >
                {openGradeArtistica ? '▴' : '▾'}
              </button>
            </div>
          </div>

          {openGradeArtistica && (
            <div className={styles.accordionBody}>
              {loading ? (
                <div className={studioStyles.stepMeta}>Carregando Grade Artística...</div>
              ) : (
                <ProductGridGallery
                  mode="atelier"
                  items={gridItems}
                  onItemsChange={setGridItems}
                  onNotify={showToast}
                />
              )}
            </div>
          )}
        </section>

        {/* =================================================================== */}
        {/* CARD 2 · VITRINE OFICIAL (/) — CURADORIA & PUBLICAÇÃO               */}
        {/* =================================================================== */}
        <section className={styles.moduleCard}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenVitrineCuradoria(!openVitrineCuradoria)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>
                VITRINE OFICIAL (/) — Curadoria &amp; Publicação ({publishedColorsCount}/{colorEntries.length})
              </h2>
            </div>

            <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
              <Link
                href="/"
                target="_blank"
                className={styles.btnSecondary}
                style={{ textDecoration: 'none', padding: '4px 10px', fontSize: '11px' }}
              >
                Abrir Vitrine (/) ↗
              </Link>
              <button
                type="button"
                onClick={() => setOpenVitrineCuradoria(!openVitrineCuradoria)}
                className={`${styles.accordionToggleBtn} ${
                  openVitrineCuradoria ? styles.accordionToggleBtnOpen : ''
                }`}
                aria-label={openVitrineCuradoria ? 'Recolher' : 'Expandir'}
                title={openVitrineCuradoria ? 'Recolher' : 'Expandir'}
              >
                {openVitrineCuradoria ? '▴' : '▾'}
              </button>
            </div>
          </div>

          {openVitrineCuradoria && (
            <div className={styles.accordionBody}>
              {colorEntries.length === 0 ? (
                <div className={studioStyles.stepMeta}>
                  Nenhum produto disponível para publicação. Gere a Grade Técnica no Depto 07 primeiro.
                </div>
              ) : (
                <div className={studioStyles.galleryGrid}>
                  {colorEntries.map((entry) => {
                    const coverMode = entry.sample.storefrontCoverMode || 'lookbook';
                    const coverUrl =
                      coverMode === 'vitrine'
                        ? entry.sample.vitrineMockupUrl || entry.sample.mockupFrontUrl
                        : coverMode === 'lookbook'
                        ? entry.sample.lookbookUrl || entry.sample.vitrineMockupUrl || entry.sample.mockupFrontUrl
                        : entry.sample.mockupFrontUrl;
                    const isPublished = Boolean(entry.sample.publishedInStorefront);

                    return (
                      <div key={entry.groupKey} className={studioStyles.galleryCard}>
                        <div className={studioStyles.galleryCardTop}>
                          <div className={studioStyles.galleryCardProductInfo}>
                            <span
                              className={studioStyles.colorDot}
                              style={{ backgroundColor: entry.colorHex }}
                              title={entry.colorName}
                            />
                            <span className={studioStyles.galleryCardProductName}>
                              {entry.artworkTitle} · {entry.colorName}
                            </span>
                          </div>
                          <span className={studioStyles.galleryCardSizeBadge}>
                            {entry.sizesCount} tam.
                          </span>
                        </div>

                        <div className={studioStyles.galleryCardMedia}>
                          {coverUrl ? (
                            <img
                              src={coverUrl}
                              alt={`${entry.artworkTitle} ${entry.colorName}`}
                              className={studioStyles.galleryCardImg}
                            />
                          ) : (
                            <span className={studioStyles.stepMeta}>Sem capa</span>
                          )}
                        </div>

                        <div className={studioStyles.galleryViewTabs}>
                          {(['vitrine', 'lookbook', 'mockup'] as const).map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => handleToggleStorefrontPublish(entry, isPublished, m)}
                              className={`${studioStyles.galleryViewTab} ${
                                coverMode === m ? studioStyles.galleryViewTabActive : ''
                              }`}
                            >
                              {m === 'vitrine' ? 'Vitrine' : m === 'lookbook' ? 'Lookbook' : 'Fábrica'}
                            </button>
                          ))}
                        </div>

                        <div className={studioStyles.galleryCardActions}>
                          <button
                            type="button"
                            disabled={savingPublishKey === entry.groupKey}
                            onClick={() =>
                              handleToggleStorefrontPublish(entry, !isPublished, coverMode)
                            }
                            className={`${studioStyles.miniActionBtn} ${
                              isPublished ? studioStyles.miniActionBtnActive : ''
                            }`}
                          >
                            {savingPublishKey === entry.groupKey
                              ? 'Salvando...'
                              : isPublished
                              ? 'Publicado na Vitrine ✓'
                              : 'Publicar na Vitrine (/)'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
