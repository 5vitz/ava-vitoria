'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import AdminHeader from '../AdminHeader';
import styles from '../admin-cockpit.module.css';
import {
  WorkflowPersistentState,
  DIMONA_CATALOG_ITEMS,
  createZeroDimonaCounts,
} from '@/lib/workflowState';

export default function MarketingPage() {
  const [wfState, setWfState] = useState<WorkflowPersistentState | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Controle de Accordions da Fase 0
  const [openFase0, setOpenFase0] = useState(true);
  // Retrátil dentro de Retrátil: O 4º Pilar (Tabela de Dimensionamento da Coleção) nasce recolhido dentro da Fase 0!
  const [openPilar4Dimensionamento, setOpenPilar4Dimensionamento] = useState(false);
  // As 6 Categorias do Catálogo Dimona nascem recolhidas por padrão!
  const [openDimonaGroups, setOpenDimonaGroups] = useState<Record<string, boolean>>({});

  const toggleDimonaGroup = (groupName: string) => {
    setOpenDimonaGroups((prev) => ({
      ...prev,
      [groupName]: !prev[groupName],
    }));
  };

  // Fase 0 — Os 4 Pilares Fundadores da Coleção (Linguagem Visual/Traço/Contraste agora são extraídos diretamente da Imagem de Referência no Depto 08!)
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

  const activeSelectedItemsCount = Object.values(dimonaCounts).filter(
    (v) => (Number(v) || 0) > 0
  ).length;

  const totalMixCostBase = DIMONA_CATALOG_ITEMS.reduce(
    (acc, it) => acc + (Number(dimonaCounts[it.id]) || 0) * it.priceSinglePrint,
    0
  );

  const fetchWorkflow = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/workflow', { cache: 'no-store' });
      const data = await res.json();
      if (data.success && data.state) {
        setWfState(data.state);
        if (data.state.activeCharter) {
          setColName(data.state.activeCharter.name);
          setColSeason(data.state.activeCharter.season);
          setColYear(String(data.state.activeCharter.year));
          setColTheme(data.state.activeCharter.themeTrend);
          setColMessage(data.state.activeCharter.brandMessage);
          if (data.state.activeCharter.productMix?.dimonaCounts) {
            setDimonaCounts({
              ...createZeroDimonaCounts(),
              ...data.state.activeCharter.productMix.dimonaCounts,
            });
          }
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

  const handleDimonaCountChange = (id: string, value: number) => {
    const cleanVal = Math.max(0, Number(value) || 0);
    setDimonaCounts((prev) => ({
      ...prev,
      [id]: cleanVal,
    }));
  };

  // Salva os 4 Pilares no Banco de Dados SEM submeter para a Urna de Votação 4/4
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
        setWfState(data.state);
        showToast(data.message);
      } else {
        showToast(data.error || 'Erro ao salvar os 4 Pilares no Banco de Dados.');
      }
    } catch {
      showToast('Erro de conexão ao salvar os 4 Pilares.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleProposeCharter = async () => {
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
          action: 'PROPOSE_COLLECTION_CHARTER',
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
        setWfState(data.state);
        showToast(data.message);
      } else {
        showToast(data.error || 'Erro ao submeter Carta Conceitual.');
      }
    } catch {
      showToast('Erro de conexão ao submeter Carta Conceitual.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickApproveCharter44 = async () => {
    if (!wfState?.activeCharter?.decisionId) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/workflow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'APPROVE_ALL_VOTES_AND_EXECUTE',
          decisionId: wfState.activeCharter.decisionId,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setWfState(data.state);
        showToast(data.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const charter = wfState?.activeCharter;

  // Agrupa os 35 itens oficiais do catálogo Dimona nas 6 famílias de produtos
  const dimonaGroups = Array.from(new Set(DIMONA_CATALOG_ITEMS.map((i) => i.group)));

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
        {/* ACCORDION 1 · FASE 0 (PONTO DE PARTIDA): OS 4 PILARES DA COLEÇÃO     */}
        {/* =================================================================== */}
        <section className={`${styles.moduleCard} ${styles.moduleCardSpaced}`}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenFase0(!openFase0)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>
                🧭 1. FASE 0 (Ponto de Partida): Carta Conceitual da Coleção — Os 4 Pilares Fundadores
              </h2>
              <p className={styles.textBodySmall}>
                <em>&ldquo;Planejar errado é o mesmo que planejar errar!&rdquo;</em> — Salve os 4 Pilares (1. Nome · 2. Tema/Tendência · 3. Mensagem Específica da Coleção · 4. Dimensionamento do Catálogo Dimona) no Banco de Dados para realizar a criação das artes no <strong>Atelier (Depto 08)</strong>.
              </p>
            </div>

            <div className={styles.accordionRightGroup}>
              {charter ? (
                <span
                  className={`${styles.statusPill} ${
                    charter.status === 'HOMOLOGADA_4_4'
                      ? styles.statusPillSuccess
                      : charter.status === 'RASCUNHO_SALVO'
                      ? styles.statusPillInfo
                      : styles.statusPillWarning
                  }`}
                >
                  {charter.status === 'HOMOLOGADA_4_4'
                    ? '✓ Coleção Homologada 4/4'
                    : charter.status === 'RASCUNHO_SALVO'
                    ? '💾 Salvo no BD (Não Submetido à Votação)'
                    : '⏳ Aguardando Votação 4/4'}
                </span>
              ) : (
                <span className={styles.statusPill}>1º Passo do Roteiro</span>
              )}

              <button
                type="button"
                className={`${styles.accordionToggleBtn} ${
                  openFase0 ? styles.accordionToggleBtnOpen : ''
                }`}
              >
                {openFase0 ? '▲ Recolher' : '▼ Expandir Fase 0'}
              </button>
            </div>
          </div>

          {openFase0 && (
            <div className={styles.accordionBody}>
              <form onSubmit={handleSaveCharterDraft} className={styles.flexColStack}>
                {/* PILAR 1: UM NOME (+ ESTAÇÃO E ANO) */}
                <div className={styles.autoGridSmall}>
                  <div>
                    <label className={styles.formLabel}>
                      1. Um Nome (Batismo Oficial da Coleção) *
                    </label>
                    <input
                      type="text"
                      required
                      value={colName}
                      onChange={(e) => setColName(e.target.value)}
                      className={styles.formInput}
                    />
                  </div>

                  <div>
                    <label className={styles.formLabel}>Estação do Ano (4x/Ano)</label>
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

                {/* PILAR 2: UM TEMA / UMA TENDÊNCIA */}
                <div>
                  <label className={styles.formLabel}>
                    2. Um Tema / Uma Tendência (Movimento Cultural ou Conceitual — Traço, Luz e Contraste serão extraídos da Imagem de Referência no Depto 08) *
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={colTheme}
                    onChange={(e) => setColTheme(e.target.value)}
                    placeholder="Ex: Reload OP ART - anos 60"
                    className={styles.formTextarea}
                  />
                </div>

                {/* PILAR 3: UMA MENSAGEM ESPECÍFICA PARA ESTA COLEÇÃO ESPECÍFICA (ITEM 7) */}
                <div>
                  <label className={styles.formLabel}>
                    3. Uma Mensagem Clara e Específica para esta Coleção (Valores da Coleção, Abordagem Estética e Conceito — em harmonia com os valores da marca: Atitude · Valorização · Amizade) *
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={colMessage}
                    onChange={(e) => setColMessage(e.target.value)}
                    placeholder="Explique com clareza a mensagem específica desta coleção, seus valores próprios e sua abordagem estética..."
                    className={styles.formTextarea}
                  />
                </div>

                {/* PILAR 4: RETRÁTIL DENTRO DE RETRÁTIL — MESMA FORMATAÇÃO DOS PILARES 1, 2 E 3! */}
                <div>
                  <label className={styles.formLabel}>
                    4. Dimensionamento do Mix da Coleção (Catálogo &amp; Tabela de Preços Oficial Dimona API v2 — 975 SKUs) *
                  </label>

                  <div className={styles.subAccordionBox}>
                    <div
                      className={styles.subAccordionHeader}
                      onClick={() =>
                        setOpenPilar4Dimensionamento(!openPilar4Dimensionamento)
                      }
                    >
                      <div className={styles.flexRowStart}>
                        <strong>
                          📐 Tabela Retrátil de Dimensionamento da Coleção (6 Categorias Dimona · 35 Modelos)
                        </strong>
                        <span className={styles.textMutedSmall}>
                          (Clique para abrir/recolher as categorias, comparar preços PoD e definir quantidades)
                        </span>
                      </div>

                      <div className={styles.flexRowStart}>
                        <span className={`${styles.statusPill} ${styles.statusPillSuccess}`}>
                          🟢 API Dimona v2
                        </span>
                        <span
                          className={`${styles.statusPill} ${
                            totalMixPieces > 0 && totalMixPieces % 3 === 0
                              ? styles.statusPillSuccess
                              : styles.statusPillInfo
                          }`}
                        >
                          📊 {activeSelectedItemsCount} Modelo(s) · {totalMixPieces} Peças (
                          {Math.ceil(totalMixPieces / 3)} fileiras × 3) · Custo Base: R${' '}
                          {totalMixCostBase.toFixed(2)}
                        </span>
                        <span
                          className={`${styles.accordionToggleBtn} ${
                            openPilar4Dimensionamento ? styles.accordionToggleBtnOpen : ''
                          }`}
                        >
                          {openPilar4Dimensionamento
                            ? '▲ Recolher Tabela de Dimensionamento'
                            : '▼ Expandir Tabela de Dimensionamento'}
                        </span>
                      </div>
                    </div>

                    {openPilar4Dimensionamento && (
                      <div className={styles.subAccordionContent}>
                        <div
                          className={styles.flexRowBetween}
                          style={{ marginBottom: '10px' }}
                        >
                          <span className={styles.textBodySmall}>
                            Clique em qualquer uma das <strong>6 Categorias da Dimona</strong> abaixo para expandir, comparar <strong>preços de custo PoD (1 Estampa vs. Frente+Costas), gramatura do tecido, cores e tamanhos</strong> e definir as quantidades da Vitrine.
                          </span>
                          {totalMixPieces > 0 && (
                            <button
                              type="button"
                              onClick={() => setDimonaCounts(createZeroDimonaCounts())}
                              className={styles.btnSecondary}
                            >
                              ↺ Zerar Todas as Caixinhas (0)
                            </button>
                          )}
                        </div>

                        <div className={styles.flexColTight}>
                          {dimonaGroups.map((groupName) => {
                            const groupItems = DIMONA_CATALOG_ITEMS.filter(
                              (i) => i.group === groupName
                            );
                            const isOpen = Boolean(openDimonaGroups[groupName]);
                            const groupTotalPieces = groupItems.reduce(
                              (acc, it) => acc + (Number(dimonaCounts[it.id]) || 0),
                              0
                            );
                            const groupActiveTypes = groupItems.filter(
                              (it) => (Number(dimonaCounts[it.id]) || 0) > 0
                            ).length;
                            const groupTotalCostSingle = groupItems.reduce(
                              (acc, it) =>
                                acc +
                                (Number(dimonaCounts[it.id]) || 0) * it.priceSinglePrint,
                              0
                            );
                            const minPrice = Math.min(
                              ...groupItems.map((i) => i.priceSinglePrint)
                            );
                            const maxPrice = Math.max(
                              ...groupItems.map((i) => i.priceSinglePrint)
                            );

                            return (
                              <div key={groupName} className={styles.subAccordionBox}>
                                <div
                                  className={styles.subAccordionHeader}
                                  onClick={() => toggleDimonaGroup(groupName)}
                                >
                                  <div className={styles.flexRowStart}>
                                    <strong>{groupName}</strong>
                                    <span className={styles.textMutedSmall}>
                                      ({groupItems.length} modelos · R$ {minPrice.toFixed(2)}{' '}
                                      a R$ {maxPrice.toFixed(2)})
                                    </span>
                                  </div>

                                  <div className={styles.flexRowStart}>
                                    {groupTotalPieces > 0 ? (
                                      <span
                                        className={`${styles.statusPill} ${styles.statusPillSuccess}`}
                                      >
                                        ✓ {groupActiveTypes} modelo(s) · {groupTotalPieces}{' '}
                                        peça(s) · Custo R$ {groupTotalCostSingle.toFixed(2)}
                                      </span>
                                    ) : (
                                      <span className={styles.statusPill}>0 peças</span>
                                    )}
                                    <span className={styles.accordionToggleBtn}>
                                      {isOpen ? '▲ Recolher' : '▼ Expandir Categoria'}
                                    </span>
                                  </div>
                                </div>

                                {isOpen && (
                                  <div className={styles.subAccordionContent}>
                                    <div className={styles.dimonaCatalogGrid}>
                                      {groupItems.map((item) => {
                                        const val = dimonaCounts[item.id] ?? 0;
                                        const isFilled = val > 0;
                                        const subtotalSingle = val * item.priceSinglePrint;
                                        const subtotalFrontBack = val * item.priceFrontBack;
                                        const hasSecondPrintDiff =
                                          Math.abs(
                                            item.priceFrontBack - item.priceSinglePrint
                                          ) > 0.01;

                                        return (
                                          <div
                                            key={item.id}
                                            className={`${styles.dimonaInputCard} ${
                                              isFilled ? styles.keyCardModified : ''
                                            }`}
                                          >
                                            <div>
                                              <label
                                                className={styles.formLabel}
                                                style={{ margin: 0 }}
                                              >
                                                {item.label}
                                              </label>
                                              <div className={styles.textMutedSmall}>
                                                {item.fabricSpec}
                                              </div>
                                            </div>

                                            <div className={styles.dimonaCardBottomGroup}>
                                              <input
                                                type="number"
                                                min={0}
                                                value={val}
                                                onChange={(e) =>
                                                  handleDimonaCountChange(
                                                    item.id,
                                                    Number(e.target.value)
                                                  )
                                                }
                                                className={styles.formInput}
                                              />

                                              <div className={styles.dimonaPriceFooter}>
                                                <div
                                                  className={styles.dimonaPriceHighlightRow}
                                                >
                                                  <span>
                                                    💰 1 Estampa:{' '}
                                                    <strong>
                                                      R${' '}
                                                      {item.priceSinglePrint
                                                        .toFixed(2)
                                                        .replace('.', ',')}
                                                    </strong>
                                                  </span>
                                                  {hasSecondPrintDiff ? (
                                                    <span>
                                                      Frente+Costas:{' '}
                                                      <strong>
                                                        R${' '}
                                                        {item.priceFrontBack
                                                          .toFixed(2)
                                                          .replace('.', ',')}
                                                      </strong>
                                                    </span>
                                                  ) : (
                                                    <span>Estampa Única</span>
                                                  )}
                                                </div>

                                                <div className={styles.dimonaMetaBadgeRow}>
                                                  <span>
                                                    🎨 {item.colorsCount} cor(es) · 📏{' '}
                                                    {item.sizesRange}
                                                  </span>
                                                  <span>{item.skuCount} SKUs</span>
                                                </div>

                                                {isFilled && (
                                                  <div
                                                    className={
                                                      styles.dimonaPriceHighlightRow
                                                    }
                                                    style={{
                                                      borderTop:
                                                        '1px solid rgba(0,0,0,0.12)',
                                                      paddingTop: '3px',
                                                      marginTop: '2px',
                                                    }}
                                                  >
                                                    <span className={styles.textSuccess}>
                                                      ✓ Lote ({val} un.): R${' '}
                                                      {subtotalSingle
                                                        .toFixed(2)
                                                        .replace('.', ',')}
                                                    </span>
                                                    {hasSecondPrintDiff && (
                                                      <span
                                                        className={styles.textMutedSmall}
                                                      >
                                                        (F+C: R${' '}
                                                        {subtotalFrontBack
                                                          .toFixed(2)
                                                          .replace('.', ',')}
                                                        )
                                                      </span>
                                                    )}
                                                  </div>
                                                )}
                                              </div>
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className={styles.flexRowBetween}>
                  <div className={styles.flexRowStart}>
                    <button
                      type="submit"
                      disabled={submitting}
                      className={styles.btnPrimary}
                    >
                      💾 Salvar 4 Pilares ({totalMixPieces} Peças) no BD (Sem Submeter à Votação)
                    </button>

                    <button
                      type="button"
                      onClick={handleProposeCharter}
                      disabled={submitting}
                      className={styles.btnSecondary}
                    >
                      🗳️ Submeter 4 Pilares para Votação na Urna (4/4)
                    </button>

                    {charter?.status === 'EM_VOTACAO_URNA' && (
                      <button
                        type="button"
                        onClick={handleQuickApproveCharter44}
                        disabled={submitting}
                        className={styles.btnSuccess}
                      >
                        ⚡ Homologar Votação 4/4 Agora
                      </button>
                    )}

                    <Link href="/admin/atelier" className={styles.btnSuccess}>
                      🎨 Ir ao Atelier Criar Artes da Coleção (Depto 08) ➔
                    </Link>
                  </div>

                  <Link href="/admin" className={styles.btnSecondary}>
                    Ver Urna no Cockpit (/admin) ↗
                  </Link>
                </div>
              </form>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
