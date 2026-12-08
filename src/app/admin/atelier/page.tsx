'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import AdminHeader from '../AdminHeader';
import styles from '../admin-cockpit.module.css';
import InstagramPublisherCard from './InstagramPublisherCard';
import DesignSystemForm from '../design-system/DesignSystemForm';

interface CollectionItem {
  id: string;
  name: string;
  slug: string;
  year: number;
  season: string;
  productsCount: number;
  isActiveStorefront: boolean;
}

export default function AtelierPage() {
  const [collections, setCollections] = useState<CollectionItem[]>([]);
  const [activeCollectionId, setActiveCollectionId] = useState<string | null>(null);
  const [loadingCols, setLoadingCols] = useState(false);
  const [showCreateCol, setShowCreateCol] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [newColYear, setNewColYear] = useState(new Date().getFullYear().toString());
  const [newColSeason, setNewColSeason] = useState('Outono');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Accordions no padrão exato dos Deptos 01, 02 e 07 (todos recolhidos por padrão)
  const [openCollections, setOpenCollections] = useState(false);
  const [openMedia, setOpenMedia] = useState(false);
  const [openDesignSystem, setOpenDesignSystem] = useState(false);
  const [designSystemPayload, setDesignSystemPayload] = useState<{
    data: any;
    activeCollectionTitle: string;
  } | null>(null);

  const triggerFeedback = (msg: string) => {
    setFeedbackMsg(msg);
    setTimeout(() => setFeedbackMsg(null), 6000);
  };

  const fetchCollections = useCallback(async () => {
    setLoadingCols(true);
    try {
      const res = await fetch('/api/collections', { cache: 'no-store' });
      const data = await res.json();
      if (data.success) {
        setCollections(data.collections || []);
        setActiveCollectionId(data.activeCollectionId || null);
      }
    } catch (err) {
      console.error('Erro ao buscar coleções:', err);
    } finally {
      setLoadingCols(false);
    }
  }, []);

  const fetchDesignSystem = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/design-system', { cache: 'no-store' });
      const json = await res.json();
      if (json.success && json.data) {
        setDesignSystemPayload({
          data: json.data,
          activeCollectionTitle: json.activeCollectionTitle || 'Coleção Nova Era 2026',
        });
      }
    } catch {
      // Silencioso
    }
  }, []);

  useEffect(() => {
    fetchCollections();
    fetchDesignSystem();
  }, [fetchCollections, fetchDesignSystem]);

  const handleSetActiveStorefront = async (collectionId: string) => {
    try {
      const res = await fetch('/api/collections', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ collectionId }),
      });
      const data = await res.json();
      if (data.success) {
        setActiveCollectionId(collectionId);
        setCollections((prev) =>
          prev.map((c) => ({
            ...c,
            isActiveStorefront: c.id === collectionId,
          }))
        );
        triggerFeedback('Vitrine ativa da loja atualizada com sucesso.');
      }
    } catch {
      triggerFeedback('Erro ao ativar coleção na vitrine.');
    }
  };

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColName.trim()) return;

    try {
      const res = await fetch('/api/collections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newColName,
          year: newColYear,
          season: newColSeason,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setNewColName('');
        setShowCreateCol(false);
        triggerFeedback('Nova coleção cadastrada com sucesso.');
        fetchCollections();
      }
    } catch {
      triggerFeedback('Erro ao criar coleção.');
    }
  };

  const activeOrFirstColId = activeCollectionId || collections[0]?.id || '';

  return (
    <div className={styles.adminLayout}>
      <AdminHeader />

      <main className={styles.mainContainer}>
        {/* Cabeçalho padronizado exatamente igual ao Depto 07 */}
        <div className={styles.deptModuleHeader}>
          <h1 className={styles.moduleTitle}>Depto 08 · Atelier Criativo &amp; Mídias</h1>
          <span className={styles.partnerOwnerBadge}>Titular: Tripoint</span>
        </div>

        {feedbackMsg && (
          <div className={`${styles.alertBanner} ${styles.alertBannerSuccess}`}>
            {feedbackMsg}
          </div>
        )}

        {/* =================================================================== */}
        {/* CARD 1 · PROJETOS E COLEÇÕES (VITRINE OFICIAL & GRID MANAGER)       */}
        {/* =================================================================== */}
        <section className={styles.moduleCard}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenCollections(!openCollections)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>Projetos e Coleções</h2>
            </div>

            <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setOpenCollections(!openCollections)}
                className={`${styles.accordionToggleBtn} ${
                  openCollections ? styles.accordionToggleBtnOpen : ''
                }`}
                aria-label={openCollections ? 'Recolher' : 'Expandir'}
                title={openCollections ? 'Recolher' : 'Expandir'}
              >
                {openCollections ? '▴' : '▾'}
              </button>
            </div>
          </div>

          {openCollections && (
            <div className={styles.accordionBody}>
              <div className={styles.flexRowBetween}>
                <p className={styles.moduleSubtitle}>
                  Acesse o painel completo de ordenação do grid de 3 colunas, slots vazios e publicação da coleção ativa na Home.
                </p>
                <div className={styles.flexRowStart}>
                  <button
                    type="button"
                    onClick={() => setShowCreateCol(!showCreateCol)}
                    className={styles.btnSecondary}
                  >
                    {showCreateCol ? 'Fechar Formulário' : '+ Nova Coleção'}
                  </button>
                  <Link
                    href={
                      activeOrFirstColId
                        ? `/admin/grid-manager?collection=${activeOrFirstColId}`
                        : '/admin/grid-manager'
                    }
                    className={styles.btnPrimary}
                  >
                    Abrir Grid Manager da Vitrine ↗
                  </Link>
                  <Link href="/" target="_blank" className={styles.btnSecondary}>
                    Ver Loja Pública ↗
                  </Link>
                </div>
              </div>

              {showCreateCol && (
                <form
                  onSubmit={handleCreateCollection}
                  className={`${styles.innerCard} ${styles.flexColStack}`}
                >
                  <h3 className={styles.decisionTitle}>Cadastrar Nova Coleção</h3>
                  <div className={styles.autoGridSmall}>
                    <div>
                      <label className={styles.formLabel}>Nome da Coleção</label>
                      <input
                        type="text"
                        placeholder="Ex: Coleção Inverno 2026"
                        value={newColName}
                        onChange={(e) => setNewColName(e.target.value)}
                        required
                        className={styles.formInput}
                      />
                    </div>
                    <div>
                      <label className={styles.formLabel}>Ano</label>
                      <input
                        type="number"
                        value={newColYear}
                        onChange={(e) => setNewColYear(e.target.value)}
                        required
                        className={styles.formInput}
                      />
                    </div>
                    <div>
                      <label className={styles.formLabel}>Estação</label>
                      <select
                        value={newColSeason}
                        onChange={(e) => setNewColSeason(e.target.value)}
                        className={styles.formSelect}
                      >
                        <option value="Outono">Outono</option>
                        <option value="Inverno">Inverno</option>
                        <option value="Primavera">Primavera</option>
                        <option value="Verão">Verão</option>
                        <option value="Especial">Especial (Colab/Cápsula)</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <button type="submit" className={styles.btnPrimary}>
                      Gravar e Iniciar Coleção
                    </button>
                  </div>
                </form>
              )}

              {loadingCols ? (
                <div className={styles.textMutedSmall}>Carregando coleções do catálogo...</div>
              ) : collections.length === 0 ? (
                <div className={styles.textMutedSmall}>
                  Nenhuma coleção cadastrada. Clique em &quot;+ Nova Coleção&quot; para começar.
                </div>
              ) : (
                <div className={styles.autoGridCards}>
                  {collections.map((col) => {
                    const isStoreActive =
                      col.isActiveStorefront || col.id === activeCollectionId;

                    return (
                      <div
                        key={col.id}
                        className={`${styles.innerCard} ${styles.flexColStack} ${
                          isStoreActive ? styles.innerCardSelected : ''
                        }`}
                      >
                        <div>
                          <div className={styles.flexRowBetween}>
                            <span className={styles.decisionTitle}>{col.name}</span>
                            {isStoreActive ? (
                              <span
                                className={`${styles.statusPill} ${styles.statusPillSuccess}`}
                              >
                                Vitrine Ativa da Loja
                              </span>
                            ) : (
                              <span className={styles.statusPill}>
                                {col.season} · {col.year}
                              </span>
                            )}
                          </div>
                          <p className={styles.textBodySmall}>
                            {col.productsCount}{' '}
                            {col.productsCount === 1
                              ? 'produto cadastrado'
                              : 'produtos cadastrados'}{' '}
                            nesta coleção.
                          </p>
                        </div>

                        <div className={styles.flexColTight}>
                          <Link
                            href={`/admin/grid-manager?collection=${col.id}`}
                            className={styles.btnSecondary}
                          >
                            Editar Grid &amp; Produtos ↗
                          </Link>
                          {!isStoreActive && (
                            <button
                              type="button"
                              onClick={() => handleSetActiveStorefront(col.id)}
                              className={styles.btnPrimary}
                            >
                              Definir como Vitrine Ativa
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>

        {/* =================================================================== */}
        {/* CARD 2 · BIBLIOTECA GERAL DE MÍDIAS (9 COLUNAS)                     */}
        {/* =================================================================== */}
        <section className={styles.moduleCard}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenMedia(!openMedia)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>Biblioteca Geral de Mídias</h2>
            </div>

            <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setOpenMedia(!openMedia)}
                className={`${styles.accordionToggleBtn} ${
                  openMedia ? styles.accordionToggleBtnOpen : ''
                }`}
                aria-label={openMedia ? 'Recolher' : 'Expandir'}
                title={openMedia ? 'Recolher' : 'Expandir'}
              >
                {openMedia ? '▴' : '▾'}
              </button>
            </div>
          </div>

          {openMedia && (
            <div className={styles.accordionBody}>
              <div className={styles.flexRowBetween}>
                <p className={styles.moduleSubtitle}>
                  Visualizador de imagens de alta resolução (Grid Uniforme de 9 Colunas) com Lightbox, ordenação e uploads vinculados à coleção ativa.
                </p>
                <Link href="/admin/media" className={styles.btnPrimary}>
                  Abrir Biblioteca em Tela Cheia ↗
                </Link>
              </div>

              <div className={`${styles.innerCard} ${styles.flexColStack}`}>
                <div className={styles.decisionTitle}>Biblioteca Integrada Ativa</div>
                <p className={styles.textBodySmall}>
                  Para fazer novos uploads, inspecionar fotos em tamanho original com a lupa ou organizar mídias por coleção, abra o visualizador dedicado.
                </p>
                <div>
                  <Link href="/admin/media" className={styles.btnPrimary}>
                    Gerenciar Mídias da Coleção ↗
                  </Link>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* =================================================================== */}
        {/* CARD 3 · INSTAGRAM — PREVIEW 3×3 & AGENTE PUBLICADOR (META API)     */}
        {/* =================================================================== */}
        <InstagramPublisherCard onNotify={triggerFeedback} />

        {/* =================================================================== */}
        {/* CARD 4 · DESIGN SYSTEM & IDENTIDADE VISUAL (RECOLHIDO POR PADRÃO)   */}
        {/* =================================================================== */}
        <section className={styles.moduleCard}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenDesignSystem(!openDesignSystem)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>
                Design System &amp; Identidade Visual
              </h2>
            </div>

            <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
              <Link
                href="/admin/design-system"
                className={styles.btnSecondary}
                style={{ padding: '4px 10px', fontSize: '11px' }}
              >
                Abrir em Tela Cheia ↗
              </Link>
              <button
                type="button"
                onClick={() => setOpenDesignSystem(!openDesignSystem)}
                className={`${styles.accordionToggleBtn} ${
                  openDesignSystem ? styles.accordionToggleBtnOpen : ''
                }`}
                aria-label={openDesignSystem ? 'Recolher' : 'Expandir'}
                title={openDesignSystem ? 'Recolher' : 'Expandir'}
              >
                {openDesignSystem ? '▴' : '▾'}
              </button>
            </div>
          </div>

          {openDesignSystem && (
            <div className={styles.accordionBody}>
              {designSystemPayload ? (
                <DesignSystemForm
                  initialData={designSystemPayload.data}
                  activeCollectionTitle={designSystemPayload.activeCollectionTitle}
                />
              ) : (
                <div className={styles.textMutedSmall}>
                  Carregando configurações do Design System...
                </div>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
