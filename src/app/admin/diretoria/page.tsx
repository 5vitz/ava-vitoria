'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { getSession } from 'next-auth/react';
import AdminHeader from '../AdminHeader';
import styles from '../admin-cockpit.module.css';
import {
  WorkflowPersistentState,
  ArchivedOrderRecord,
  DecisionQueueItem,
  PartnerVotes,
} from '@/lib/workflowState';

type PartnerKey = keyof PartnerVotes;

const PARTNERS_KEYS: PartnerKey[] = ['Armando', 'Flavio', 'Tripoint', 'Gustavo'];
const PARTNER_LABELS: Record<PartnerKey, string> = {
  Flavio: 'Flávio',
  Armando: 'Armando',
  Gustavo: 'Gustavo',
  Tripoint: 'Tripoint',
};

const PARTNERS = [
  {
    name: 'Flávio',
    role: 'Titular: 01 · Jurídico & Compliance + 02 · Financeiro, Fiscal & ERP',
    quota: 'Diretoria Executiva · Voto Deliberativo',
    focus: 'Governança Societária (MEI ➔ LTDA), INPI, Registro Blockchain (.ots), Unit Economics (DRE) e Bling ERP v3',
  },
  {
    name: 'Armando Sinkovitz (Genera)',
    role: 'Titular: 03 · Arquitetura & TI + 04 · Produção & Fornecedores',
    quota: 'Diretoria Executiva · Voto Deliberativo',
    focus: 'Arquitetura de Sistemas, Design System, Hub Multi-Supplier PoD (Dimona/Printful/Reserva/King) e Produção até a Doca',
  },
  {
    name: 'Gustavo',
    role: 'Titular: 05 · SAC + 06 · Marketing de Vendas',
    quota: 'Diretoria Executiva · Voto Deliberativo',
    focus: 'Torre Logística Pós-Coleta (J&T), Análise de KPIs de Tráfego (ROAS), 10 Canais de Venda e SAC (IA 24/7 + Gatilho BPO 5 chamados)',
  },
  {
    name: 'Tripoint',
    role: 'Titular: 07 · Marketing de Produto + 08 · Atelier Criativo & Mídias',
    quota: 'Diretoria Executiva · Voto Deliberativo',
    focus: 'Ponto de Partida (5 Pilares da Coleção), Visual Merchandising (Vitrine Canônica & Grid 3x3 Instagram) e Matrizes 300 DPI (MDV 26)',
  },
];

export default function DiretoriaPage() {
  const [wfState, setWfState] = useState<WorkflowPersistentState | null>(null);
  const [reports, setReports] = useState<any>(null);
  const [archiveTab, setArchiveTab] = useState<'CLIENTES' | 'AMOSTRAS'>('AMOSTRAS');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [currentUserDisplay, setCurrentUserDisplay] = useState<string>('Armando');
  const [currentPartnerKey, setCurrentPartnerKey] = useState<PartnerKey | null>(null);

  // Nova Votação Assíncrona (Pauta Livre + Respostas em Texto dos 4 Sócios)
  const [showNewVoteForm, setShowNewVoteForm] = useState<boolean>(false);
  const [newVoteTitle, setNewVoteTitle] = useState<string>('');
  const [newVoteDesc, setNewVoteDesc] = useState<string>('');
  const [savingVote, setSavingVote] = useState<boolean>(false);
  const [draftVotes, setDraftVotes] = useState<Record<string, string>>({});

  // Estado dos Accordions das Seções da Diretoria + Sub-Accordion da Tabela de Amostras
  const [openSectionUrna, setOpenSectionUrna] = useState<boolean>(true);
  const [openSectionBussola, setOpenSectionBussola] = useState<boolean>(false);
  const [openSectionReports, setOpenSectionReports] = useState<boolean>(false);
  const [openSectionArchive, setOpenSectionArchive] = useState<boolean>(false);
  const [openSectionCouncil, setOpenSectionCouncil] = useState<boolean>(false);
  const [openSamplesTableId, setOpenSamplesTableId] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 5000);
  };

  const fetchWorkflowAndReports = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/workflow', { cache: 'no-store' });
      const data = await res.json();
      if (data.success) {
        setWfState(data.state);
        setReports(data.reports);
        if ((data.state?.archivedClientOrders || []).length > 0) {
          setArchiveTab('CLIENTES');
        }
      }
    } catch (err) {
      console.error('Erro ao carregar Arquivo da Diretoria:', err);
    }
  }, []);

  useEffect(() => {
    fetchWorkflowAndReports();
    getSession().then((session) => {
      if (session?.user) {
        if (session.user.name) {
          setCurrentUserDisplay(session.user.name.split(' ')[0]);
        }
        const raw = String(
          (session.user as any).username || session.user.name || ''
        )
          .toLowerCase()
          .trim();
        if (raw === 'admin' || raw.includes('armando')) setCurrentPartnerKey('Armando');
        else if (raw.includes('flavio') || raw.includes('flávio')) setCurrentPartnerKey('Flavio');
        else if (raw.includes('tripoint')) setCurrentPartnerKey('Tripoint');
        else if (raw.includes('gustavo')) setCurrentPartnerKey('Gustavo');
      }
    });

    const handleOpenNewVote = () => {
      setOpenSectionUrna(true);
      setShowNewVoteForm(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('ava:open-new-vote', handleOpenNewVote);
    return () => {
      window.removeEventListener('ava:open-new-vote', handleOpenNewVote);
    };
  }, [fetchWorkflowAndReports]);

  const handleCreateOpenVote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVoteTitle.trim()) return;
    setSavingVote(true);
    try {
      const res = await fetch('/api/admin/workflow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'CREATE_OPEN_VOTE',
          title: newVoteTitle.trim(),
          description: newVoteDesc.trim(),
          createdBy: currentUserDisplay,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setWfState(data.state);
        setNewVoteTitle('');
        setNewVoteDesc('');
        setShowNewVoteForm(false);
        showToast(data.message || 'Nova pauta publicada no topo da fila!');
      } else {
        showToast(data.error || 'Erro ao criar votação.');
      }
    } catch (err) {
      console.error('Erro ao criar votação:', err);
    } finally {
      setSavingVote(false);
    }
  };

  const handleSubmitTextVote = async (
    decisionId: string,
    partnerKey: PartnerKey,
    isSuppletive = false
  ) => {
    const draftKey = `${decisionId}_${partnerKey}`;
    const text = (draftVotes[draftKey] || '').trim();
    if (!text) {
      showToast(`Digite o parecer/voto de ${PARTNER_LABELS[partnerKey]} antes de registrar.`);
      return;
    }

    setSavingVote(true);
    try {
      const res = await fetch('/api/admin/workflow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'SUBMIT_TEXT_VOTE',
          decisionId,
          partnerKey,
          voteText: text,
          isSuppletive,
          recordedBy: isSuppletive ? `Consenso 3/4 (${currentUserDisplay})` : currentUserDisplay,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setWfState(data.state);
        setDraftVotes((prev) => ({ ...prev, [draftKey]: '' }));
        showToast(data.message || `Voto de ${PARTNER_LABELS[partnerKey]} registrado!`);
        window.dispatchEvent(new CustomEvent('ava:boardroom-doc-sent'));
      } else {
        showToast(data.error || 'Erro ao registrar voto.');
      }
    } catch (err) {
      console.error('Erro ao registrar voto em texto:', err);
    } finally {
      setSavingVote(false);
    }
  };

  const handleExecuteDecision = async (item: DecisionQueueItem) => {
    try {
      const res = await fetch('/api/admin/workflow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'EXECUTE_DECISION', decisionId: item.id }),
      });
      const data = await res.json();
      if (data.success) {
        setWfState(data.state);
        showToast(data.message || 'Decisão 4/4 homologada e executada com sucesso!');
      }
    } catch (err) {
      console.error('Erro ao homologar decisão:', err);
    }
  };

  const decisions = wfState?.decisionsQueue || [];
  const openDecisionsCount = decisions.filter((d) => d.status !== 'CLOSED').length;
  const charter = wfState?.activeCharter;
  const pilot = wfState?.pilotPiece;
  const liveOrders = wfState?.liveOrders || [];
  const archivedClients: ArchivedOrderRecord[] = wfState?.archivedClientOrders || [];
  const archivedSamples: ArchivedOrderRecord[] = wfState?.archivedSampleOrders || [];
  const flavioReport = reports?.flavioReport;
  const gustavoReport = reports?.gustavoReport;

  const handleShareReportInBoardroom = (reportTitle: string) => {
    window.dispatchEvent(
      new CustomEvent('ava:open-boardroom', {
        detail: { pautaTitle: reportTitle },
      })
    );
    showToast(`💬 Abrindo Sala de Reuniões na pauta "${reportTitle}"!`);
  };

  return (
    <div className={styles.adminLayout}>
      <AdminHeader />

      <main className={styles.mainContainer}>
        {toastMsg && (
          <div className={`${styles.alertBanner} ${styles.alertBannerSuccess}`}>
            {toastMsg}
          </div>
        )}

        {/* =================================================================== */}
        {/* ACCORDION 1: FILA DE DECISÕES - VOTAÇÃO (ASSÍNCRONA EM TEXTO 4/4)   */}
        {/* =================================================================== */}
        <section className={styles.moduleCard}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenSectionUrna(!openSectionUrna)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>
                Fila de Decisões - Votação
              </h2>
              <p className={styles.moduleSubtitle}>
                Votação assíncrona entre os 4 sócios (sem necessidade de Chat). As 5 pautas concluídas mais recentes ficam aqui; a 6ª desce para Arquivados &gt; Pautas.
              </p>
            </div>
            <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
              <span className={styles.statusPill}>
                {openDecisionsCount} em aberto · {decisions.length} na lista
              </span>
              <button
                type="button"
                onClick={() => {
                  setOpenSectionUrna(true);
                  setShowNewVoteForm((prev) => !prev);
                }}
                className={styles.btnPrimary}
              >
                + Nova Votação
              </button>
              <button
                type="button"
                onClick={() => setOpenSectionUrna(!openSectionUrna)}
                className={`${styles.accordionToggleBtn} ${
                  openSectionUrna ? styles.accordionToggleBtnOpen : ''
                }`}
              >
                {openSectionUrna ? '▴ Recolher' : '▾ Expandir'}
              </button>
            </div>
          </div>

          {openSectionUrna && (
            <div className={styles.accordionBody}>
              {openDecisionsCount >= 5 && (
                <div
                  className={`${styles.alertBanner} ${styles.alertBannerWarning}`}
                  style={{ marginBottom: '12px' }}
                >
                  <strong>⚠️ Acúmulo de {openDecisionsCount} votações abertas:</strong> A empresa não pode parar. Reúnam-se na <strong>Sala de Reuniões</strong> para destravar ou utilizem o <strong>Voto Supletivo (3/4 presentes)</strong> em caso de ausência.
                </div>
              )}

              {showNewVoteForm && (
                <form
                  onSubmit={handleCreateOpenVote}
                  className={styles.innerCard}
                  style={{ marginBottom: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}
                >
                  <div className={styles.decisionTitle}>Nova Pauta para Votação</div>
                  <input
                    type="text"
                    value={newVoteTitle}
                    onChange={(e) => setNewVoteTitle(e.target.value)}
                    placeholder="Escreva a pergunta ou proposta da pauta..."
                    className={styles.inputField}
                    required
                  />
                  <textarea
                    rows={2}
                    value={newVoteDesc}
                    onChange={(e) => setNewVoteDesc(e.target.value)}
                    placeholder="Contexto ou detalhes opcionais..."
                    className={styles.inputField}
                  />
                  <div className={styles.flexRowStart}>
                    <button
                      type="submit"
                      disabled={savingVote || !newVoteTitle.trim()}
                      className={styles.btnPrimary}
                    >
                      {savingVote ? 'Publicando...' : 'Publicar no Topo da Fila'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowNewVoteForm(false)}
                      className={styles.btnSecondary}
                    >
                      Cancelar
                    </button>
                  </div>
                </form>
              )}

              {decisions.length === 0 ? (
                <div className={`${styles.innerCard} ${styles.flexRowBetween}`}>
                  <div>
                    <div className={styles.decisionTitle}>
                      Nenhuma votação na fila no momento
                    </div>
                    <p className={styles.textBodySmall}>
                      Qualquer sócio pode clicar em <strong>Nova Votação</strong> para abrir uma pauta assíncrona.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowNewVoteForm(true)}
                    className={styles.btnPrimary}
                  >
                    + Nova Votação
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  {decisions.map((item) => {
                    const voteTexts = item.voteTexts || {};
                    const votedCount = PARTNERS_KEYS.filter((k) => Boolean(voteTexts[k]?.text?.trim())).length;
                    const isClosed = item.status === 'CLOSED' || votedCount >= 4;

                    return (
                      <div key={item.id} className={styles.decisionCard}>
                        <div className={styles.decisionCardHeader}>
                          <span className={styles.decisionCardDepto}>
                            {item.createdBy ? `Aberta por ${item.createdBy}` : item.depto}
                          </span>
                          <span
                            className={`${styles.statusPill} ${
                              isClosed ? styles.statusPillSuccess : styles.statusPillWarning
                            }`}
                          >
                            {isClosed ? 'Concluída (4/4)' : `Em Votação (${votedCount}/4)`}
                          </span>
                        </div>

                        <div className={styles.decisionTitle}>{item.title}</div>
                        {item.description ? (
                          <p className={styles.decisionText}>{item.description}</p>
                        ) : null}

                        {/* 4 CAIXAS DE TEXTO — 1 PARA CADA SÓCIO */}
                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                            gap: '10px',
                            marginTop: '6px',
                          }}
                        >
                          {PARTNERS_KEYS.map((partnerKey) => {
                            const entry = voteTexts[partnerKey];
                            const hasVoted = Boolean(entry?.text?.trim());
                            const draftKey = `${item.id}_${partnerKey}`;
                            const isMyBox = currentPartnerKey === partnerKey;
                            const canUseSuppletive = !hasVoted && !isMyBox && votedCount === 3;
                            const shortHash = entry?.signatureHash
                              ? entry.signatureHash.slice(0, 6)
                              : null;
                            const votedAtFormatted = entry?.votedAt
                              ? new Date(entry.votedAt).toLocaleString('pt-BR', {
                                  day: '2-digit',
                                  month: '2-digit',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : '';

                            return (
                              <div
                                key={partnerKey}
                                className={styles.innerCardCompact}
                                style={{
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '6px',
                                  borderColor: hasVoted
                                    ? 'rgba(5, 150, 105, 0.45)'
                                    : isMyBox
                                    ? 'rgba(220, 38, 38, 0.45)'
                                    : undefined,
                                }}
                              >
                                <div className={styles.flexRowBetween}>
                                  <strong className={styles.textPrimaryBold}>
                                    {PARTNER_LABELS[partnerKey]}
                                  </strong>
                                  <span
                                    style={{
                                      fontSize: '10.5px',
                                      fontWeight: 700,
                                      color: hasVoted ? '#059669' : '#B45309',
                                    }}
                                  >
                                    {hasVoted ? '✓ Assinado' : isMyBox ? 'Sua vez' : 'Aguardando'}
                                  </span>
                                </div>

                                {hasVoted ? (
                                  <>
                                    <div
                                      style={{
                                        fontSize: '12px',
                                        color: '#1D1D1F',
                                        background: '#FFFFFF',
                                        border: '1px solid rgba(0, 0, 0, 0.12)',
                                        borderRadius: '3px',
                                        padding: '8px',
                                        minHeight: '52px',
                                        whiteSpace: 'pre-wrap',
                                      }}
                                    >
                                      {entry?.text}
                                    </div>
                                    <div
                                      style={{
                                        fontSize: '10px',
                                        color: '#6E6E73',
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        gap: '6px',
                                      }}
                                    >
                                      <span>{votedAtFormatted}</span>
                                      {shortHash && <span>SHA #{shortHash}</span>}
                                    </div>
                                    {entry?.suppletiveBy && (
                                      <span style={{ fontSize: '10px', color: '#991B1B', fontWeight: 700 }}>
                                        {entry.suppletiveBy}
                                      </span>
                                    )}
                                  </>
                                ) : isMyBox || canUseSuppletive ? (
                                  <>
                                    <textarea
                                      rows={2}
                                      value={draftVotes[draftKey] || ''}
                                      onChange={(e) =>
                                        setDraftVotes((prev) => ({
                                          ...prev,
                                          [draftKey]: e.target.value,
                                        }))
                                      }
                                      placeholder={
                                        canUseSuppletive
                                          ? `Voto supletivo (3/4 presentes) em nome de ${PARTNER_LABELS[partnerKey]}...`
                                          : `Digite seu voto / parecer, ${PARTNER_LABELS[partnerKey]}...`
                                      }
                                      className={styles.inputField}
                                      style={{ fontSize: '11.5px', resize: 'vertical', minHeight: '52px' }}
                                    />
                                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                                      {isMyBox ? (
                                        <button
                                          type="button"
                                          disabled={savingVote || !(draftVotes[draftKey] || '').trim()}
                                          onClick={() => handleSubmitTextVote(item.id, partnerKey, false)}
                                          className={styles.btnPrimary}
                                          style={{ fontSize: '10.5px', padding: '5px 8px' }}
                                        >
                                          Registrar Voto
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          disabled={savingVote || !(draftVotes[draftKey] || '').trim()}
                                          onClick={() => handleSubmitTextVote(item.id, partnerKey, true)}
                                          className={styles.btnSecondary}
                                          style={{ fontSize: '10px', padding: '5px 8px' }}
                                          title="Cláusula de Continuidade: 3 sócios presentes votam pelo ausente"
                                        >
                                          Voto Supletivo (3/4)
                                        </button>
                                      )}
                                    </div>
                                  </>
                                ) : (
                                  <div
                                    style={{
                                      fontSize: '11.5px',
                                      color: '#6E6E73',
                                      background: 'rgba(0, 0, 0, 0.03)',
                                      border: '1px dashed rgba(0, 0, 0, 0.16)',
                                      borderRadius: '3px',
                                      padding: '10px 8px',
                                      minHeight: '52px',
                                      display: 'flex',
                                      alignItems: 'center',
                                    }}
                                  >
                                    🔒 Aguardando voto individual de {PARTNER_LABELS[partnerKey]}.
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        <div className={styles.decisionActions} style={{ marginTop: '8px' }}>
                          <button
                            type="button"
                            onClick={() =>
                              window.dispatchEvent(
                                new CustomEvent('ava:open-boardroom', {
                                  detail: { pautaTitle: item.title },
                                })
                              )
                            }
                            className={styles.executiveHeaderBtn}
                          >
                            Levar para Sala de Reuniões
                          </button>
                          {item.decisionType !== 'GENERAL' && (
                            <button
                              type="button"
                              onClick={() => handleExecuteDecision(item)}
                              className={isClosed ? styles.btnSuccess : styles.btnPrimary}
                            >
                              {isClosed
                                ? `✓ Executar: ${item.actionPrimary}`
                                : `⚡ Aprovar 4/4 & ${item.actionPrimary}`}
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
        {/* ACCORDION 2: ESTEIRA DE CRIAÇÃO & PRODUÇÃO                          */}
        {/* =================================================================== */}
        <section className={styles.moduleCard}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenSectionBussola(!openSectionBussola)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>
                Esteira de Criação &amp; Produção
              </h2>
              <p className={styles.moduleSubtitle}>
                Acompanhe as fases da coleção pelos 8 Departamentos (Dimona #755-460-927 arquivada em Amostras).
              </p>
            </div>
            <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
              <a
                href="/PDF/Vale_uma_NFe_AVA.pdf"
                target="_blank"
                rel="noopener noreferrer"
                className={styles.btnSecondary}
              >
                📄 PDF &quot;Vale uma NF-e&quot; ↗
              </a>
              <button
                type="button"
                onClick={() => setOpenSectionBussola(!openSectionBussola)}
                className={`${styles.accordionToggleBtn} ${
                  openSectionBussola ? styles.accordionToggleBtnOpen : ''
                }`}
              >
                {openSectionBussola ? '▴ Recolher' : '▾ Expandir'}
              </button>
            </div>
          </div>

          {openSectionBussola && (
            <div className={styles.accordionBody}>
              <div className={styles.autoGridSmall}>
                <div
                  className={`${styles.innerCardCompact} ${
                    charter?.status === 'HOMOLOGADA_4_4'
                      ? styles.innerCardSuccess
                      : styles.innerCardSelected
                  }`}
                >
                  <div className={styles.kpiLabel}>FASE 0 · Ponto de Partida</div>
                  <div className={styles.decisionTitle}>07 · Mkt Produto ➔ Urna 4/4</div>
                  <p className={styles.textBodySmall}>
                    5 Pilares da Coleção (Nome, Tema, Estética, Mensagem e Mix Dimona).
                  </p>
                  <div className={styles.flexRowBetween}>
                    <span className={styles.textPrimaryBold}>
                      {!charter
                        ? '⚪ Pendente'
                        : charter.status === 'HOMOLOGADA_4_4'
                        ? '🟢 Homologada 4/4'
                        : '🟡 Na Urna 4/4'}
                    </span>
                    <Link href="/admin/marketing" className={styles.btnSecondary}>
                      Ir ao 07 ↗
                    </Link>
                  </div>
                </div>

                <div
                  className={`${styles.innerCardCompact} ${
                    pilot?.blockchainTxId ? styles.innerCardSuccess : ''
                  }`}
                >
                  <div className={styles.kpiLabel}>FASE 1 · Arte &amp; Blockchain</div>
                  <div className={styles.decisionTitle}>08 · Atelier ➔ 01 · Jurídico</div>
                  <p className={styles.textBodySmall}>
                    Tripoint aprova Peça Única (SHA-256) ➔ Flávio registra na Blockchain (.ots).
                  </p>
                  <div className={styles.flexRowBetween}>
                    <span className={styles.textPrimaryBold}>
                      {!pilot
                        ? '⚪ Aguarda Atelier'
                        : pilot.status === 'APPROVED_PENDING_BLOCKCHAIN'
                        ? '🟡 Fila Jurídico (01)'
                        : '🟢 Blockchain OK'}
                    </span>
                    <Link
                      href={
                        pilot?.status === 'APPROVED_PENDING_BLOCKCHAIN'
                          ? '/admin/juridico'
                          : '/admin/atelier'
                      }
                      className={styles.btnSecondary}
                    >
                      {pilot?.status === 'APPROVED_PENDING_BLOCKCHAIN' ? 'Ir ao 01 ↗' : 'Ir ao 08 ↗'}
                    </Link>
                  </div>
                </div>

                <div
                  className={`${styles.innerCardCompact} ${
                    pilot?.status === 'PUBLISHED_IN_STOREFRONT' ? styles.innerCardSuccess : ''
                  }`}
                >
                  <div className={styles.kpiLabel}>FASE 2 · Preço &amp; Vitrine</div>
                  <div className={styles.decisionTitle}>02 · Fin ➔ Urna ➔ 07 · Vitrine</div>
                  <p className={styles.textBodySmall}>
                    Flávio precifica ➔ Urna vota 4/4 ➔ Tripoint publica na Vitrine.
                  </p>
                  <div className={styles.flexRowBetween}>
                    <span className={styles.textPrimaryBold}>
                      {pilot?.status === 'PUBLISHED_IN_STOREFRONT'
                        ? '🟢 Na Vitrine (/)'
                        : pilot?.status === 'PRICE_APPROVED'
                        ? '🟡 Publicar no 07'
                        : pilot?.status === 'PRICING_IN_URNA'
                        ? '🟡 Na Urna 4/4'
                        : '⚪ Aguarda Fase 1'}
                    </span>
                    <Link
                      href={pilot?.status === 'PRICE_APPROVED' ? '/admin/marketing' : '/admin/financeiro'}
                      className={styles.btnSecondary}
                    >
                      {pilot?.status === 'PRICE_APPROVED' ? 'Ir ao 07 ↗' : 'Ir ao 02 ↗'}
                    </Link>
                  </div>
                </div>

                <div
                  className={`${styles.innerCardCompact} ${
                    liveOrders.some((o) => o.nfeAttachedInBoardroom) || archivedClients.length > 0
                      ? styles.innerCardSuccess
                      : ''
                  }`}
                >
                  <div className={styles.kpiLabel}>FASE 3 · Compra &amp; Vale NF-e</div>
                  <div className={styles.decisionTitle}>06 · Compra ➔ 02 · Sala Chat</div>
                  <p className={styles.textBodySmall}>
                    Cliente compra ➔ Flávio anexa &quot;Vale uma NF-e&quot; na Sala de Reuniões.
                  </p>
                  <div className={styles.flexRowBetween}>
                    <span className={styles.textPrimaryBold}>
                      {liveOrders.some((o) => o.nfeAttachedInBoardroom) || archivedClients.length > 0
                        ? '🟢 Vale NF-e Anexado'
                        : liveOrders.length > 0
                        ? '🟡 Falta Vale NF-e (02)'
                        : '⚪ Simular Compra (06)'}
                    </span>
                    <Link
                      href={liveOrders.length > 0 ? '/admin/financeiro' : '/admin/vendas'}
                      className={styles.btnSecondary}
                    >
                      {liveOrders.length > 0 ? 'Ir ao 02 ↗' : 'Ir ao 06 ↗'}
                    </Link>
                  </div>
                </div>

                <div
                  className={`${styles.innerCardCompact} ${
                    archivedClients.length > 0 ? styles.innerCardSuccess : ''
                  }`}
                >
                  <div className={styles.kpiLabel}>FASE 4 · Doca, SAC &amp; Arquivo</div>
                  <div className={styles.decisionTitle}>04 · Doca ➔ 05 · SAC ➔ Diretoria</div>
                  <p className={styles.textBodySmall}>
                    Armando leva até Doca ➔ Gustavo entrega no SAC e arquiva na Diretoria.
                  </p>
                  <div className={styles.flexRowBetween}>
                    <span className={styles.textPrimaryBold}>
                      {archivedClients.length > 0
                        ? `🟢 ${archivedClients.length} Arquivado(s)`
                        : liveOrders.some((o) => o.productionStep === '5_COLETADO_SAC')
                        ? '🟡 No SAC (05)'
                        : liveOrders.length > 0
                        ? '🟡 Na Produção (04)'
                        : '⚪ Aguarda Pedido'}
                    </span>
                    <Link
                      href={
                        liveOrders.some((o) => o.productionStep === '5_COLETADO_SAC')
                          ? '/admin/atendimento'
                          : '/admin/producao'
                      }
                      className={styles.btnSecondary}
                    >
                      {liveOrders.some((o) => o.productionStep === '5_COLETADO_SAC')
                        ? 'Ir ao 05 ↗'
                        : 'Ir ao 04 ↗'}
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* =================================================================== */}
        {/* ACCORDION 1: OS 2 RELATÓRIOS AUTOMÁTICOS (FLÁVIO & GUSTAVO)         */}
        {/* =================================================================== */}
        <section className={styles.moduleCard}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenSectionReports(!openSectionReports)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>
                ⚡ 1. Motor de Inteligência da Diretoria: 2 Relatórios Automáticos (Flávio &amp; Gustavo)
              </h2>
              <p className={styles.moduleSubtitle}>
                Consolidado Financeiro/DRE (Depto 02 · Flávio) e Inteligência de Produtos Mais/Menos Vendidos (Depto 06 · Gustavo).
              </p>
            </div>

            <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
              <span className={`${styles.statusPill} ${styles.statusPillSuccess}`}>
                Receita Clientes: R$ {(flavioReport?.clientSalesSummary?.grossRevenue ?? 0).toFixed(2)}
              </span>
              <span className={styles.statusPill}>
                P&amp;D Amostras: - R$ {(flavioReport?.samplesPdSummary?.totalPdInvestment ?? 472.80).toFixed(2)}
              </span>
              <button
                type="button"
                onClick={fetchWorkflowAndReports}
                className={styles.btnSecondary}
              >
                🔄 Atualizar
              </button>
              <button
                type="button"
                onClick={() => setOpenSectionReports(!openSectionReports)}
                className={`${styles.accordionToggleBtn} ${
                  openSectionReports ? styles.accordionToggleBtnOpen : ''
                }`}
              >
                {openSectionReports ? '▴ Recolher' : '▾ Expandir Relatórios'}
              </button>
            </div>
          </div>

          {openSectionReports && (
            <div className={styles.accordionBody}>
              <div className={styles.moduleGrid2Cols}>
                {/* RELATÓRIO 1: PARA O FLÁVIO (02 · FINANCEIRO, FISCAL & DRE) */}
                <div className={`${styles.innerCard} ${styles.flexColStack}`}>
                  <div className={styles.flexRowBetween}>
                    <span className={styles.decisionTitle}>
                      💎 Relatório #1 · Financeiro, Fiscal &amp; DRE (Para: FLÁVIO)
                    </span>
                    <span className={`${styles.statusPill} ${styles.statusPillSuccess}`}>
                      Depto 01 &amp; 02
                    </span>
                  </div>

                  <div className={styles.kpiGrid}>
                    <div className={styles.kpiCard}>
                      <span className={styles.kpiLabel}>Receita Vendas (👤 Clientes)</span>
                      <div className={styles.kpiValue}>
                        R$ {(flavioReport?.clientSalesSummary?.grossRevenue ?? 0).toFixed(2)}
                      </div>
                      <span className={styles.kpiSub}>
                        {flavioReport?.clientSalesSummary?.ordersCount ?? 0} pedido(s) concluído(s)
                      </span>
                    </div>

                    <div className={`${styles.kpiCard} ${styles.innerCardSuccess}`}>
                      <span className={`${styles.kpiLabel} ${styles.textSuccess}`}>
                        Lucro Líquido Operacional
                      </span>
                      <div className={`${styles.kpiValue} ${styles.textSuccess}`}>
                        R$ {(flavioReport?.clientSalesSummary?.netOperationalProfit ?? 0).toFixed(2)}
                      </div>
                      <span className={styles.kpiSub}>
                        Após Custo PoD, Simples (6%) e Gateway (3,5%)
                      </span>
                    </div>

                    <div className={styles.kpiCard}>
                      <span className={styles.kpiLabel}>Investimento P&amp;D (🧪 Amostras)</span>
                      <div className={`${styles.kpiValue} ${styles.textDanger}`}>
                        - R$ {(flavioReport?.samplesPdSummary?.totalPdInvestment ?? 472.80).toFixed(2)}
                      </div>
                      <span className={styles.kpiSub}>
                        Lote Real Dimona #755-460-927 (6 peças)
                      </span>
                    </div>

                    <div className={styles.kpiCard}>
                      <span className={styles.kpiLabel}>NF-es &amp; Documentos Arquivados</span>
                      <div className={styles.kpiValue}>
                        {flavioReport?.fiscalDocumentsArchived?.length ?? 1} doc(s)
                      </div>
                      <span className={styles.kpiSub}>
                        NF-e #114273 + PDFs &quot;Vale uma NF-e&quot;
                      </span>
                    </div>
                  </div>

                  <div className={styles.innerCardCompact}>
                    <div className={styles.textPrimaryBold}>
                      📑 Documentos Fiscais Disponíveis para Contabilidade (Flávio + Contador Nível 2):
                    </div>
                    <div className={styles.flexColTight}>
                      {(flavioReport?.fiscalDocumentsArchived || []).map((doc: any, idx: number) => (
                        <div key={idx} className={styles.flexRowBetween}>
                          <span className={styles.textBodySmall}>
                            <strong>[{doc.category}]</strong> Pedido <strong>{doc.orderCode}</strong> · {doc.nfeNumber} (R$ {Number(doc.value).toFixed(2)})
                          </span>
                          <a
                            href={doc.docUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={styles.btnSecondary}
                          >
                            📄 Abrir NF-e ↗
                          </a>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className={styles.flexRowStart}>
                    <Link href="/admin/financeiro" className={styles.btnPrimary}>
                      Abrir Painel Financeiro (Depto 02 · Flávio) ↗
                    </Link>
                    <button
                      type="button"
                      onClick={() =>
                        handleShareReportInBoardroom('Relatório Financeiro & DRE — Diretoria (Flávio)')
                      }
                      className={styles.btnSecondary}
                    >
                      💬 Debater DRE na Sala de Reuniões
                    </button>
                  </div>
                </div>

                {/* RELATÓRIO 2: PARA O GUSTAVO (06 · MARKETING DE VENDAS — MAIS VENDIDO / MENOS VENDIDO) */}
                <div className={`${styles.innerCard} ${styles.flexColStack}`} data-boardroom-anchor="right-card">
                  <div className={styles.flexRowBetween}>
                    <span className={styles.decisionTitle}>
                      📈 Relatório #2 · Inteligência de Mkt de Vendas (Para: GUSTAVO)
                    </span>
                    <span className={`${styles.statusPill} ${styles.statusPillInfo}`}>
                      Depto 05 &amp; 06
                    </span>
                  </div>

                  <div className={styles.flexColTight}>
                    <div className={`${styles.innerCardCompact} ${styles.innerCardSuccess}`}>
                      <div className={styles.kpiLabel}>🏆 Produto Mais Vendido (Campeão de Receita)</div>
                      <div className={styles.decisionTitle}>
                        {gustavoReport?.topSellingProduct ||
                          'Aguardando 1º pedido de cliente ser concluído e arquivado'}
                      </div>
                    </div>

                    <div className={styles.innerCardCompact}>
                      <div className={styles.kpiLabel}>📦 Modelagem &amp; Cor Mais Encomendada</div>
                      <div className={styles.textPrimaryBold}>
                        {gustavoReport?.mostOrderedModel ||
                          'Nenhuma encomenda de cliente arquivada ainda (6 malhas homologadas em Amostras)'}
                      </div>
                    </div>

                    <div className={styles.innerCardCompact}>
                      <div className={styles.kpiLabel}>📉 Produto Menos Vendido (Alerta de Giro)</div>
                      <div className={styles.textBodySmall}>
                        {gustavoReport?.leastSellingProduct ||
                          'Sem dados comparativos de baixa saída no momento'}
                      </div>
                    </div>

                    <div className={`${styles.innerCardCompact} ${styles.innerCardSelected}`}>
                      <div className={styles.kpiLabel}>🎯 Direcionamento Estratégico de Investimento (ROAS)</div>
                      <p className={styles.textBodySmall}>
                        {gustavoReport?.strategicRecommendation}
                      </p>
                    </div>
                  </div>

                  <div className={styles.flexRowStart}>
                    <Link href="/admin/vendas" className={styles.btnPrimary}>
                      Abrir Marketing de Vendas (Depto 06 · Gustavo) ↗
                    </Link>
                    <button
                      type="button"
                      onClick={() =>
                        handleShareReportInBoardroom('Estratégia de Investimento Mkt de Vendas (Gustavo)')
                      }
                      className={styles.btnSecondary}
                    >
                      💬 Levar p/ Votação na Sala de Reuniões
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* =================================================================== */}
        {/* ACCORDION 2: SISTEMA CENTRAL DE ARQUIVAMENTO (CLIENTES vs AMOSTRAS) */}
        {/* =================================================================== */}
        <section className={styles.moduleCard}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenSectionArchive(!openSectionArchive)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>
                🗄️ 2. Sistema Central de Arquivamento de Pedidos (Histórico Oficial da Diretoria)
              </h2>
              <p className={styles.moduleSubtitle}>
                Separação estrita entre <strong>👤 Pedidos de Clientes</strong> e <strong>🧪 Pedidos de Amostras</strong> (Lote Dimona #755-460-927).
              </p>
            </div>

            <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => {
                  setArchiveTab('CLIENTES');
                  setOpenSectionArchive(true);
                }}
                className={`${styles.executiveHeaderBtn} ${
                  archiveTab === 'CLIENTES' && openSectionArchive
                    ? styles.executiveHeaderBtnActive
                    : ''
                }`}
              >
                👤 Pasta: Clientes ({archivedClients.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setArchiveTab('AMOSTRAS');
                  setOpenSectionArchive(true);
                }}
                className={`${styles.executiveHeaderBtn} ${
                  archiveTab === 'AMOSTRAS' && openSectionArchive
                    ? styles.executiveHeaderBtnActive
                    : ''
                }`}
              >
                🧪 Pasta: Amostras ({archivedSamples.length})
              </button>
              <button
                type="button"
                onClick={() => setOpenSectionArchive(!openSectionArchive)}
                className={`${styles.accordionToggleBtn} ${
                  openSectionArchive ? styles.accordionToggleBtnOpen : ''
                }`}
              >
                {openSectionArchive ? '▴ Recolher' : '▾ Expandir Arquivo'}
              </button>
            </div>
          </div>

          {openSectionArchive && (
            <div className={styles.accordionBody}>
              {archiveTab === 'CLIENTES' ? (
                archivedClients.length === 0 ? (
                  <div className={`${styles.innerCard} ${styles.flexRowBetween}`}>
                    <div>
                      <div className={styles.decisionTitle}>
                        📂 Pasta de Clientes Limpa (0 Pedidos de Clientes Arquivados)
                      </div>
                      <p className={styles.textBodySmall}>
                        Nenhum pedido fictício! Assim que a nossa <strong>Peça Única de Teste</strong> percorrer as 4 Fases do Espelho e tiver sua entrega confirmada lá no <strong>Depto 05 · SAC (Gustavo)</strong>, ela será arquivada aqui e atualizará instantaneamente os 2 Relatórios acima (Flávio e Gustavo).
                      </p>
                    </div>
                    <Link href="/admin/marketing" className={styles.btnPrimary}>
                      🚀 Iniciar Roteiro da Peça Única (Fase 0) ➔
                    </Link>
                  </div>
                ) : (
                  <div className={styles.flexColStack}>
                    {archivedClients.map((ord) => (
                      <div key={ord.id} className={`${styles.innerCard} ${styles.innerCardSuccess}`}>
                        <div className={styles.flexRowBetween}>
                          <div>
                            <span className={`${styles.statusPill} ${styles.statusPillSuccess}`}>
                              👤 CLIENTE · ENTREGUE &amp; ARQUIVADO
                            </span>{' '}
                            <strong className={styles.decisionTitle}>
                              Pedido {ord.orderCode} — {ord.title}
                            </strong>
                          </div>
                          <span className={styles.textMutedSmall}>
                            Arquivado em: {ord.archivedAt}
                          </span>
                        </div>

                        <div className={styles.autoGridSmall}>
                          <div className={styles.innerCardCompact}>
                            <div className={styles.kpiLabel}>Comprador &amp; Canal</div>
                            <div className={styles.textPrimaryBold}>{ord.customerOrTarget}</div>
                            <div className={styles.textMutedSmall}>{ord.salesChannel}</div>
                          </div>

                          <div className={styles.innerCardCompact}>
                            <div className={styles.kpiLabel}>Coleção &amp; Modelagem</div>
                            <div className={styles.textPrimaryBold}>{ord.collectionName}</div>
                            <div className={styles.textMutedSmall}>
                              {ord.garmentModel} · {ord.color} · Tam {ord.size} ({ord.qtyTotal} un)
                            </div>
                          </div>

                          <div className={styles.innerCardCompact}>
                            <div className={styles.kpiLabel}>Resultado Financeiro (Flávio)</div>
                            <div className={`${styles.textPrimaryBold} ${styles.textSuccess}`}>
                              Venda: R$ {ord.grossRevenue.toFixed(2)} | Lucro Líquido: R$ {ord.netResult.toFixed(2)}
                            </div>
                            <div className={styles.textMutedSmall}>
                              Custo PoD: R$ {ord.productionCost.toFixed(2)} · Simples: R$ {ord.taxSimples.toFixed(2)}
                            </div>
                          </div>

                          <div className={styles.innerCardCompact}>
                            <div className={styles.kpiLabel}>Documento Fiscal &amp; Entrega</div>
                            <div className={styles.textPrimaryBold}>{ord.nfeDocumentName}</div>
                            <a
                              href={ord.nfeDocumentUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`${styles.textPrimaryBold} ${styles.textSuccess}`}
                            >
                              📄 Abrir &quot;Vale uma NF-e&quot; ↗
                            </a>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : (
                <div className={styles.flexColStack}>
                  {archivedSamples.map((samp) => {
                    const isTableOpen = openSamplesTableId === samp.id;
                    return (
                      <div key={samp.id} className={`${styles.innerCard} ${styles.flexColStack}`}>
                        <div className={styles.flexRowBetween}>
                          <div>
                            <span className={styles.statusPill}>
                              🧪 AMOSTRA HOMOLOGADA &amp; ARQUIVADA
                            </span>{' '}
                            <strong className={styles.decisionTitle}>
                              Pedido Dimona {samp.orderCode} — {samp.title}
                            </strong>
                          </div>
                          <div className={styles.flexRowStart}>
                            <a
                              href={samp.nfeDocumentUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={styles.btnSecondary}
                            >
                              📄 Abrir DANFE Real ({samp.nfeNumber}) ↗
                            </a>
                          </div>
                        </div>

                        <p className={styles.textBodySmall}>
                          <strong>Finalidade:</strong> {samp.customerOrTarget} · <strong>Fornecedor:</strong> {samp.supplier} · <strong>Logística:</strong> {samp.carrierName} · <strong>Custo Total Real Pago via PIX:</strong>{' '}
                          <strong className={styles.textDanger}>R$ {samp.productionCost.toFixed(2)}</strong> (Contabilizado no Financeiro do Flávio como Investimento P&amp;D).
                        </p>

                        {samp.itemsDetail && (
                          <div className={styles.subAccordionBox}>
                            <div
                              className={styles.subAccordionHeader}
                              onClick={() =>
                                setOpenSamplesTableId(isTableOpen ? null : samp.id)
                              }
                            >
                              <span>
                                👕 Grade Detalhada das {samp.itemsDetail.length} Peças Homologadas (Pedido {samp.orderCode})
                              </span>
                              <span className={styles.accordionToggleBtn}>
                                {isTableOpen ? '▴ Ocultar Tabela' : '▾ Ver Tabela das 6 Peças'}
                              </span>
                            </div>

                            {isTableOpen && (
                              <div className={styles.subAccordionContent}>
                                <div className={styles.dataTableWrapper}>
                                  <table className={styles.dataTable}>
                                    <thead>
                                      <tr>
                                        <th>#</th>
                                        <th>Qtd</th>
                                        <th>Peça / Modelagem Homologada</th>
                                        <th>Cor / Tam</th>
                                        <th>Frente</th>
                                        <th>Costas</th>
                                        <th>Custo Real</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {samp.itemsDetail.map((it) => (
                                        <tr key={it.item}>
                                          <td className={styles.textPrimaryBold}>{it.item}</td>
                                          <td>{it.qty} un</td>
                                          <td className={styles.textPrimaryBold}>{it.product}</td>
                                          <td>
                                            {it.color} · <strong>{it.size}</strong>
                                          </td>
                                          <td>{it.front}</td>
                                          <td>{it.back}</td>
                                          <td className={styles.textPrimaryBold}>
                                            R$ {it.totalCost.toFixed(2)}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>

        {/* =================================================================== */}
        {/* ACCORDION 3: CONSELHO DOS 4 SÓCIOS & ESPELHO DO FLUXO GERAL (PDF)   */}
        {/* =================================================================== */}
        <section className={styles.moduleCard}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenSectionCouncil(!openSectionCouncil)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>
                🏛️ 3. Conselho Societário (4 Sócios · 2 Deptos cada) &amp; Espelho do Fluxo Geral (PDF Oficial)
              </h2>
              <p className={styles.moduleSubtitle}>
                Quadro de competências para o Contrato Social (MEI ➔ LTDA) e acesso aos PDFs oficiais de homologação.
              </p>
            </div>

            <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
              <a
                href="/PDF/Vale_uma_NFe_AVA.pdf"
                target="_blank"
                rel="noopener noreferrer"
                className={styles.btnSecondary}
              >
                📄 PDF &quot;Vale uma NF-e&quot; ↗
              </a>
              <button
                type="button"
                onClick={() => setOpenSectionCouncil(!openSectionCouncil)}
                className={`${styles.accordionToggleBtn} ${
                  openSectionCouncil ? styles.accordionToggleBtnOpen : ''
                }`}
              >
                {openSectionCouncil ? '▴ Recolher' : '▾ Expandir Conselho & PDFs'}
              </button>
            </div>
          </div>

          {openSectionCouncil && (
            <div className={styles.accordionBody}>
              <div className={styles.moduleGrid2Cols}>
                <div className={`${styles.innerCard} ${styles.flexColStack}`}>
                  <div className={styles.decisionTitle}>
                    Conselho Societário (4 Sócios da AVA · 2 Deptos cada)
                  </div>
                  <div className={styles.flexColTight}>
                    {PARTNERS.map((p, i) => (
                      <div key={i} className={styles.innerCardCompact}>
                        <div className={styles.flexRowBetween}>
                          <span className={styles.decisionTitle}>{p.name}</span>
                          <span className={`${styles.textMutedSmall} ${styles.textSuccess}`}>{p.quota}</span>
                        </div>
                        <div className={styles.textPrimaryBold}>{p.role}</div>
                        <div className={styles.textMutedSmall}>{p.focus}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className={`${styles.innerCard} ${styles.flexColStack}`}>
                  <div className={styles.decisionTitle}>
                    Espelho do Fluxo Geral de Processos (PDF Oficial)
                  </div>
                  <p className={styles.textBodySmall}>
                    O documento executivo que mapeia as responsabilidades dos 4 sócios nos 8 departamentos e fundamenta a transição de <strong>MEI para LTDA (Simples Nacional)</strong> está arquivado na pasta de Reunião.
                  </p>

                  <div className={styles.innerCardCompact}>
                    <div className={styles.decisionTitle}>
                      📄 05_ESPELHO_FLUXO_GERAL_DE_PROCESSOS.pdf
                    </div>
                    <p className={styles.textBodySmall}>
                      Inclui Fase 0 (Os 4 Pilares da Coleção: Nome, Tema/Tendência, Estética e Mensagem A·V·A com votação 4/4) + Fases 1 a 4 + Arquivo Central na Diretoria gerando os 2 Relatórios (Flávio e Gustavo).
                    </p>
                  </div>

                  <div className={styles.flexRowStart}>
                    <a
                      href="/PDF/Vale_uma_NFe_AVA.pdf"
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.btnPrimary}
                    >
                      📄 Abrir PDF &quot;Vale uma NF-e&quot; (Teste Fase 3) ↗
                    </a>
                    <Link href="/admin/marketing" className={styles.btnSecondary}>
                      🚀 Ir para Fase 0 (07 · Mkt de Produto) ↗
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

