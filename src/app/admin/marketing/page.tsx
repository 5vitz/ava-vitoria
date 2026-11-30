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
import { AGENTS_DOSSIER, AgentDossier } from '../agentDossierData';
import AgentDossierModal from '../AgentDossierModal';

export default function MarketingPage() {
  const [wfState, setWfState] = useState<WorkflowPersistentState | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [selectedAgentModal, setSelectedAgentModal] = useState<AgentDossier | null>(null);

  // Controle de Accordions para enxugar altura vertical e dar uniformidade aos 3 Passos
  const [openFase0, setOpenFase0] = useState(true);
  // Retrátil dentro de Retrátil: O 4º Pilar (Tabela de Dimensionamento da Coleção) nasce recolhido dentro da Fase 0!
  const [openPilar4Dimensionamento, setOpenPilar4Dimensionamento] = useState(false);
  const [openFase2Vitrine, setOpenFase2Vitrine] = useState(false);
  const [openTriosAndCoupon, setOpenTriosAndCoupon] = useState(false);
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

  // Fase 2 (Etapa 5) — Quantidade de cards na Vitrine 3x3
  const [cardsCount, setCardsCount] = useState(9);

  // Campanha "EU TENHO CUPOM!"
  const [couponCode, setCouponCode] = useState('3AMIGOSAVA');
  const [discountSimulated, setDiscountSimulated] = useState<number | null>(null);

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
            const tot = data.state.activeCharter.productMix.totalPieces || 0;
            if (tot > 0) setCardsCount(tot);
          }
        }
      }
    } catch (err) {
      console.error('Erro ao buscar workflow:', err);
    }
  }, []);

  useEffect(() => {
    fetchWorkflow();
    // Se vier do link de retorno do Depto 08 (?open=fase2), expande automaticamente o Passo 2 (Fase 2 - Publicação na Vitrine)
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('open') === 'fase2') {
        setOpenFase2Vitrine(true);
        setOpenFase0(false);
      }
    }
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
      if (totalMixPieces > 0) setCardsCount(totalMixPieces);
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
      if (totalMixPieces > 0) setCardsCount(totalMixPieces);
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

  const handlePublishSinglePieceStorefront = async () => {
    const isCharterVoted = wfState?.activeCharter?.status === 'HOMOLOGADA_4_4';
    const governanceNotice = !isCharterVoted
      ? ' (⚠️ Aviso: Os 4 Pilares da Coleção ainda não foram submetidos à votação 4/4 — publicação realizada em modo de autonomia criativa).'
      : '';
    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/workflow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'PUBLISH_SINGLE_PIECE_STOREFRONT',
          cardsCount,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setWfState(data.state);
        showToast(`${data.message}${governanceNotice}`);
      } else {
        showToast(data.error || 'Erro ao publicar na vitrine.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const testCoupon = () => {
    const firstChar = couponCode.trim().charAt(0);
    const num = parseInt(firstChar, 10);
    if (!isNaN(num) && num >= 1 && num <= 5) {
      setDiscountSimulated(num * 10);
    } else {
      setDiscountSimulated(null);
    }
  };

  const charter = wfState?.activeCharter;
  const pilot = wfState?.pilotPiece;

  const marketingAgents = [
    AGENTS_DOSSIER.content_creator,
    AGENTS_DOSSIER.trios_balenciaga,
    AGENTS_DOSSIER.vault_coupon,
  ].filter(Boolean);

  // Agrupa os 35 itens oficiais do catálogo Dimona nas 6 famílias de produtos
  const dimonaGroups = Array.from(new Set(DIMONA_CATALOG_ITEMS.map((i) => i.group)));

  return (
    <div className={styles.adminLayout}>
      <AdminHeader />

      <main className={styles.mainContainer}>
        <div className={styles.deptModuleHeader}>
          <div>
            <h1 className={styles.moduleTitle}>Depto 07 · Marketing de Produto</h1>
            <p className={styles.moduleSubtitle}>
              Sócio Titular: <strong>Tripoint</strong> · Concepção Estratégica dos 4 Pilares da Coleção (4x ao Ano), Dimensionamento do Catálogo Dimona, Visual Merchandising da Vitrine Canônica e Trios 3x3 Instagram
            </p>
          </div>
          <div className={styles.flexRowStart}>
            <Link href="/admin/atelier" className={styles.btnPrimary}>
              🎨 Ir para Depto 08 · Atelier Criativo ➔
            </Link>
            <span className={styles.partnerOwnerBadge}>
              👤 Titular: Tripoint
            </span>
          </div>
        </div>

        {/* Faixa de Serviço dos 3 Agentes do Depto 07 · Marketing de Produto */}
        <div className={styles.moduleCard}>
          <div className={styles.flexRowBetween}>
            <span className={styles.sectionHeading}>
              🤖 Equipe Agêntica do Depto 07 · Marketing de Produto (Alimentada por OpenRouter API)
            </span>
            <span className={styles.textMutedSmall}>
              Clique em qualquer agente para ver seu serviço técnico no Marketing de Produto
            </span>
          </div>
          <div className={styles.agentsGrid}>
            {marketingAgents.map((ag) => (
              <div
                key={ag.id}
                onClick={() => setSelectedAgentModal(ag)}
                className={styles.agentBadge}
              >
                <span className={styles.agentStatusDotActive} />
                <div className={styles.agentInfo}>
                  <span className={styles.agentName}>{ag.name}</span>
                  <span className={styles.agentRole}>{ag.role}</span>
                </div>
              </div>
            ))}
          </div>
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

        {/* =================================================================== */}
        {/* ACCORDION 2 · FASE 2 (ETAPA 5): PUBLICAR ARTE NA VITRINE (COM LINK!) */}
        {/* =================================================================== */}
        <section className={`${styles.moduleCard} ${styles.moduleCardSpaced}`}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenFase2Vitrine(!openFase2Vitrine)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>
                ★ 2. FASE 2 (Etapa 5): Publicação da Arte na Vitrine Canônica (Grid 3x3 Balenciaga)
              </h2>
              <p className={styles.textBodySmall}>
                <em>&ldquo;O processo que funcionar para uma camisa, deve funcionar para todas.&rdquo;</em> — Depende da Arte gerada no <strong>Depto 08 · Atelier Criativo</strong> (registrada em Blockchain no 01 e precificada no 02) para publicar na Vitrine Oficial (`/`).
              </p>
            </div>

            <div className={styles.accordionRightGroup}>
              {pilot?.status === 'PUBLISHED_IN_STOREFRONT' ? (
                <span className={`${styles.statusPill} ${styles.statusPillSuccess}`}>
                  ★ VITRINE PUBLICADA &amp; ATIVA (/)
                </span>
              ) : (
                <span className={styles.statusPill}>
                  Status: {pilot?.status || 'Aguardando Arte do Depto 08 (Atelier)'}
                </span>
              )}

              <button
                type="button"
                className={`${styles.accordionToggleBtn} ${
                  openFase2Vitrine ? styles.accordionToggleBtnOpen : ''
                }`}
              >
                {openFase2Vitrine ? '▲ Recolher' : '▼ Expandir Vitrine'}
              </button>
            </div>
          </div>

          {openFase2Vitrine && (
            <div className={styles.accordionBody}>
              {/* FAIXA DE PONTE BIDIRECIONAL DIRETA COM O DEPTO 08 (ATELIER CRIATIVO) — ITEM 8 */}
              <div
                className={`${styles.innerCardCompact} ${styles.flexRowBetween}`}
                style={{ marginBottom: '12px' }}
              >
                <div>
                  <strong className={styles.textPrimaryBold}>
                    🔗 Conexão Direta com o Gerador de Artes (Depto 08 · Atelier Criativo):
                  </strong>
                  <div className={styles.textBodySmall}>
                    A publicação na Vitrine depende da arte matriz gerada no Depto 08. Clique ao lado para ir ao Atelier criar/aprovar a arte; ao encerrar lá, você terá um botão direto para retornar aqui à Fase 2 e continuar a jornada.
                  </div>
                </div>
                <Link
                  href="/admin/atelier?from=fase2_vitrine"
                  className={styles.btnPrimary}
                >
                  🎨 Ir ao Depto 08 · Atelier Criativo Gerar / Selecionar Arte ➔
                </Link>
              </div>

              {!pilot ? (
                <div className={`${styles.innerCard} ${styles.flexRowBetween}`}>
                  <div>
                    <div className={styles.decisionTitle}>
                      ⏳ Aguardando Criação e Aprovação da Arte no Depto 08 · Atelier Criativo
                    </div>
                    <p className={styles.textBodySmall}>
                      Nenhuma arte foi aprovada para a vitrine ainda. Acesse o <strong>Depto 08 · Atelier Criativo</strong> no botão ao lado, gere a obra e clique em retornar para a Fase 2.
                    </p>
                  </div>
                  <Link
                    href="/admin/atelier?from=fase2_vitrine"
                    className={styles.btnSuccess}
                  >
                    🎨 Criar Arte no Depto 08 · Atelier Agora ➔
                  </Link>
                </div>
              ) : (
                <div className={`${styles.innerCard} ${styles.flexColStack}`}>
                  <div className={styles.flexRowBetween}>
                    <div>
                      <div className={styles.decisionTitle}>
                        Arte Pronta para Vitrine: {pilot.title} ({pilot.code})
                      </div>
                      <div className={styles.textBodySmall}>
                        Coleção: <strong>{pilot.collectionName}</strong> · Modelagem:{' '}
                        <strong>
                          {pilot.garmentModel} ({pilot.garmentColor} · Tam {pilot.garmentSize})
                        </strong>{' '}
                        · Preço Homologado:{' '}
                        <strong className={styles.textSuccess}>
                          R$ {(pilot.approvedSalePrice || 169.75).toFixed(2)}
                        </strong>{' '}
                        · Blockchain:{' '}
                        <strong>{pilot.blockchainTxId || 'Pendente Registro no 01'}</strong>
                      </div>
                    </div>

                    <div className={styles.flexRowStart}>
                      <label className={styles.formLabel}>Cards no Grid 3x3:</label>
                      <select
                        value={cardsCount}
                        onChange={(e) => setCardsCount(Number(e.target.value))}
                        className={styles.formSelect}
                      >
                        <option value={3}>3 Cards (1 Linha 3x3)</option>
                        <option value={6}>6 Cards (2 Linhas 3x3)</option>
                        <option value={9}>9 Cards (Bloco 3x3 Completo)</option>
                      </select>
                    </div>
                  </div>

                  <div className={styles.flexRowStart}>
                    <button
                      type="button"
                      onClick={handlePublishSinglePieceStorefront}
                      disabled={submitting}
                      className={styles.btnPrimary}
                    >
                      ⚡ Publicar Arte em Todos os {cardsCount} Cards da Vitrine Oficial (/)
                    </button>

                    <Link
                      href="/admin/atelier?from=fase2_vitrine"
                      className={styles.btnSecondary}
                    >
                      🎨 Voltar ao Depto 08 (Criar / Trocar Arte)
                    </Link>

                    <Link href="/" target="_blank" className={styles.btnSecondary}>
                      ↗ Abrir Vitrine Pública da Loja (/)
                    </Link>

                    {pilot.status === 'PUBLISHED_IN_STOREFRONT' && (
                      <Link href="/admin/vendas" className={styles.btnSuccess}>
                        🛒 Avançar para FASE 3: Simular Compra do Cliente (Depto 06) ➔
                      </Link>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* =================================================================== */}
        {/* ACCORDION 3 · TRIOS 3x3 INSTAGRAM & CAMPANHA "EU TENHO CUPOM!"       */}
        {/* =================================================================== */}
        <section className={`${styles.moduleCard} ${styles.moduleCardSpaced}`}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenTriosAndCoupon(!openTriosAndCoupon)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>
                📱 3. Visual Merchandising no Instagram (Trios 3x3 Balenciaga) &amp; Motor &ldquo;EU TENHO CUPOM!&rdquo;
              </h2>
              <p className={styles.textBodySmall}>
                Espelhamento da Vitrine 9:16 no Feed do Instagram (Post 1 Lookbook · Post 2 Close Silk HD · Post 3 Conceito), Feed XML Meta Commerce e simulador de senhas prefixadas (10% a 50% OFF).
              </p>
            </div>

            <div className={styles.accordionRightGroup}>
              <span className={`${styles.statusPill} ${styles.statusPillInfo}`}>
                Feed Meta XML Ativo
              </span>
              <button
                type="button"
                className={`${styles.accordionToggleBtn} ${
                  openTriosAndCoupon ? styles.accordionToggleBtnOpen : ''
                }`}
              >
                {openTriosAndCoupon ? '▲ Recolher' : '▼ Expandir Instagram & Cupom'}
              </button>
            </div>
          </div>

          {openTriosAndCoupon && (
            <div className={styles.accordionBody}>
              <div className={styles.moduleGrid2Cols}>
                {/* Postagens em Trios 3x3 no Instagram */}
                <div className={`${styles.innerCard} ${styles.flexColStack}`}>
                  <h3 className={styles.decisionTitle}>Estratégia de Feed Instagram (Trios 3x3 Balenciaga)</h3>
                  <p className={styles.textBodySmall}>
                    Para reproduzir o impacto visual da vitrine da AVA no Instagram, todas as publicações no feed devem ser lançadas em <strong>blocos de 3 postagens simultâneas (Trios 3x3)</strong>:
                  </p>

                  <div className={styles.autoGridSmall}>
                    <div className={styles.innerCardCompact}>
                      <div className={styles.decisionTitle}>Post 1</div>
                      <div className={styles.textMutedSmall}>Modelo Lookbook 9:16</div>
                    </div>
                    <div className={styles.innerCardCompact}>
                      <div className={styles.decisionTitle}>Post 2</div>
                      <div className={styles.textMutedSmall}>Close da Arte Silk HD</div>
                    </div>
                    <div className={styles.innerCardCompact}>
                      <div className={styles.decisionTitle}>Post 3</div>
                      <div className={styles.textMutedSmall}>Conceito / Detalhes</div>
                    </div>
                  </div>
                </div>

                {/* Sacolinha Instagram & Meta Commerce */}
                <div className={`${styles.innerCard} ${styles.flexColStack}`}>
                  <h3 className={styles.decisionTitle}>Sacolinha do Instagram &amp; Campanha &quot;EU TENHO CUPOM!&quot;</h3>
                  <div className={styles.flexColStack}>
                    <div className={styles.innerRowItem}>
                      <span className={styles.textPrimaryBold}>Feed XML Meta: /api/catalog/meta</span>
                      <a href="/api/catalog/meta" target="_blank" className={styles.btnSecondary}>
                        Ver XML ↗
                      </a>
                    </div>

                    <div className={styles.flexRowStart}>
                      <input
                        type="text"
                        placeholder="Senha cupom (Ex: 3AMIGOSAVA)"
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                        className={styles.formInput}
                      />
                      <button type="button" onClick={testCoupon} className={styles.btnSecondary}>
                        Testar Cupom
                      </button>
                    </div>
                    {discountSimulated !== null && (
                      <span className={`${styles.statusPill} ${styles.statusPillSuccess}`}>
                        ✓ {discountSimulated}% OFF na Vitrine Secreta
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </main>

      {selectedAgentModal && (
        <AgentDossierModal
          agent={selectedAgentModal}
          onClose={() => setSelectedAgentModal(null)}
        />
      )}
    </div>
  );
}
