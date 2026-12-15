'use client';

import React, { useState, useEffect, useCallback } from 'react';
import AdminHeader from '../AdminHeader';
import styles from '../admin-cockpit.module.css';
import {
  createZeroDimonaCounts,
} from '@/lib/workflowState';
import ProductBuilderCard from './ProductBuilderCard';

export default function MarketingPage() {
  const [feedback, setFeedback] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Controle de Accordion do Card 1 (nasce recolhido)
  const [openFase0, setOpenFase0] = useState(false);

  // Fase 0 — Concepção da Coleção
  const [colName, setColName] = useState('Coleção Nova Era — Peça Única');
  const [colSeason, setColSeason] = useState('Verão');
  const [colYear, setColYear] = useState('2027');
  const [colTheme, setColTheme] = useState('Reload OP ART - anos 60');
  const [colMessage, setColMessage] = useState(
    'O Futuro contém o Passado! Releitura contemporânea da ilusão óptica dos anos 60 em contraste absoluto P&B.'
  );

  // 4º Pilar: Dimensionamento do Mix da Coleção (Todos os 35 Tipos Oficiais do Catálogo Dimona com 0 por default!)
  const [dimonaCounts, setDimonaCounts] = useState<Record<string, number>>(() =>
    createZeroDimonaCounts()
  );

  const totalMixPieces = Object.values(dimonaCounts).reduce(
    (sum, val) => sum + (Number(val) || 0),
    0
  );

  const fetchWorkflow = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/workflow', { cache: 'no-store' });
      const data = await res.json();
      if (data.success && data.state?.activeCharter) {
        const ch = data.state.activeCharter;
        setColName(ch.name);
        setColSeason(ch.season);
        setColYear(String(ch.year));
        setColTheme(ch.themeTrend);
        setColMessage(ch.brandMessage);
        if (ch.productMix?.dimonaCounts) {
          setDimonaCounts({
            ...createZeroDimonaCounts(),
            ...ch.productMix.dimonaCounts,
          });
        }
      }
    } catch (err) {
      console.error('Erro ao buscar workflow:', err);
    }
  }, []);

  useEffect(() => {
    fetchWorkflow();
  }, [fetchWorkflow]);

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 7500);
  };

  const handleSaveCharterDraft = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSubmitting(true);
    try {
      const productMix = {
        dimonaCounts,
        totalPieces: totalMixPieces,
      };
      const res = await fetch('/api/admin/workflow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'SAVE_COLLECTION_CHARTER_DRAFT',
          name: colName,
          season: colSeason,
          year: Number(colYear),
          themeTrend: colTheme,
          aesthetic: colMessage,
          brandMessage: colMessage,
          productMix,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message || 'Coleção salva com sucesso.');
      } else {
        showToast(data.error || 'Erro ao salvar a coleção.');
      }
    } catch {
      showToast('Erro de conexão ao salvar a coleção.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.adminLayout}>
      <AdminHeader />

      <main className={styles.mainContainer}>
        <div className={styles.deptModuleHeader}>
          <h1 className={styles.moduleTitle}>Depto 07 · Marketing de Produto</h1>
          <span className={styles.partnerOwnerBadge}>Titular: Tripoint</span>
        </div>

        {feedback && (
          <div className={`${styles.alertBanner} ${styles.alertBannerSuccess}`}>
            {feedback}
          </div>
        )}

        {/* =================================================================== */}
        {/* CARD 1 · COLEÇÃO - CONCEPÇÃO                                        */}
        {/* =================================================================== */}
        <section className={styles.moduleCard}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenFase0(!openFase0)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>
                COLEÇÃO - Concepção
              </h2>
            </div>

            <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setOpenFase0(!openFase0)}
                className={`${styles.accordionToggleBtn} ${
                  openFase0 ? styles.accordionToggleBtnOpen : ''
                }`}
                aria-label={openFase0 ? 'Recolher' : 'Expandir'}
                title={openFase0 ? 'Recolher' : 'Expandir'}
              >
                {openFase0 ? '▴' : '▾'}
              </button>
            </div>
          </div>

          {openFase0 && (
            <div className={styles.accordionBody}>
              <form onSubmit={handleSaveCharterDraft} className={styles.flexColStack}>
                {/* 1 - NOME | ESTAÇÃO | ANO */}
                <div className={styles.autoGridSmall}>
                  <div>
                    <label className={styles.formLabel}>Nome da Coleção</label>
                    <input
                      type="text"
                      required
                      value={colName}
                      onChange={(e) => setColName(e.target.value)}
                      className={styles.formInput}
                    />
                  </div>

                  <div>
                    <label className={styles.formLabel}>Estação</label>
                    <select
                      value={colSeason}
                      onChange={(e) => setColSeason(e.target.value)}
                      className={styles.formSelect}
                    >
                      <option value="Outono">Outono</option>
                      <option value="Inverno">Inverno</option>
                      <option value="Primavera">Primavera</option>
                      <option value="Verão">Verão</option>
                    </select>
                  </div>

                  <div>
                    <label className={styles.formLabel}>Ano</label>
                    <input
                      type="number"
                      value={colYear}
                      onChange={(e) => setColYear(e.target.value)}
                      className={styles.formInput}
                    />
                  </div>
                </div>

                {/* 2 - TEMA */}
                <div>
                  <label className={styles.formLabel}>Tema</label>
                  <textarea
                    rows={2}
                    required
                    value={colTheme}
                    onChange={(e) => setColTheme(e.target.value)}
                    placeholder="Ex: Reload OP ART - anos 60"
                    className={styles.formTextarea}
                  />
                </div>

                {/* 3 - CONCEITO */}
                <div>
                  <label className={styles.formLabel}>Conceito</label>
                  <textarea
                    rows={2}
                    required
                    value={colMessage}
                    onChange={(e) => setColMessage(e.target.value)}
                    placeholder="Conceito da coleção..."
                    className={styles.formTextarea}
                  />
                </div>

                <div className={styles.flexRowStart}>
                  <button
                    type="submit"
                    disabled={submitting}
                    className={styles.btnPrimary}
                  >
                    {submitting ? 'Salvando...' : 'Salvar Concepção'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </section>

        {/* =================================================================== */}
        {/* CARD 2 · PRODUTO - CRIAÇÃO, PALCO & GRADE (FLUXO ÚNICO)             */}
        {/* =================================================================== */}
        <ProductBuilderCard
          collectionName={colName}
          collectionSeason={colSeason}
          collectionYear={colYear}
          collectionTheme={colTheme}
          collectionConcept={colMessage}
          activeMixModelIds={Object.entries(dimonaCounts)
            .filter(([, qty]) => Number(qty) > 0)
            .map(([id]) => id)}
          totalMixPieces={totalMixPieces}
          onNotify={showToast}
        />
      </main>
    </div>
  );
}
