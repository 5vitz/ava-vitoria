'use client';

import React, { useState, useEffect, useCallback } from 'react';
import AdminHeader from '../AdminHeader';
import styles from '../admin-cockpit.module.css';
import { WorkflowPersistentState } from '@/lib/workflowState';
import type {
  SacClassification,
  SacRoutingTarget,
  SacTicketRecord,
} from '@/app/api/sac/eva/route';

interface EvaChatMessage {
  role: 'user' | 'assistant';
  content: string;
  classification?: SacClassification;
  routingTarget?: SacRoutingTarget;
  marketingReasonTag?: string;
  photoPreview?: string | null;
}

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

const CLASSIFICATION_LABEL: Record<SacClassification, string> = {
  INFO: 'Informação · Eva Resolve',
  TROCA_DEFEITO: 'Troca (Defeito) ➔ Fornecedor',
  TROCA_INSATISFACAO: 'Troca (Tamanho/Cor) ➔ SAC Gustavo',
  DEVOLUCAO: 'Devolução ➔ Financeiro (Estorno)',
};

const STATUS_LABEL: Record<SacTicketRecord['status'], string> = {
  ABERTO: 'Aberto',
  ENVIADO_FORNECEDOR: 'Enviado ao Fornecedor',
  VALE_TROCA_EMITIDO: 'Vale-Troca / Reenvio Aprovado',
  ENCAMINHADO_FINANCEIRO: 'Estorno Encaminhado ao Financeiro',
  RESOLVIDO: 'Resolvido',
};

export default function AtendimentoAdminPage() {
  const [feedback, setFeedback] = useState<string | null>(null);

  // Accordions no padrão exato dos Deptos 01, 02, 07 e 08 (todos recolhidos por padrão)
  const [openAtendimento, setOpenAtendimento] = useState(false);
  const [openKnowledgeBase, setOpenKnowledgeBase] = useState(false);
  const [openTickets, setOpenTickets] = useState(false);
  const [openEntregas, setOpenEntregas] = useState(false);

  // Card 1 · Atendimento ao Cliente (Eva + Base de Conhecimento) — Ativa e pronta p/ atendimento (só consome API ao enviar mensagem)
  const [evaConnected, setEvaConnected] = useState(true);
  const [knowledgeBase, setKnowledgeBase] = useState('');
  const [savingKb, setSavingKb] = useState(false);
  const [chatMessages, setChatMessages] = useState<EvaChatMessage[]>(() => [
    {
      role: 'assistant',
      content: `${getTimeGreeting()}, eu sou a Eva do Atendimento, em que posso ajudá-lo?`,
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatClientName, setChatClientName] = useState('');
  const [chatOrderNumber, setChatOrderNumber] = useState('');
  const [attachedPhoto, setAttachedPhoto] = useState<string | null>(null);
  const [sendingChat, setSendingChat] = useState(false);

  // Card 2 · Fila de Ocorrências (Trocas & Devoluções)
  const [tickets, setTickets] = useState<SacTicketRecord[]>([]);
  const [ticketFilter, setTicketFilter] = useState<'ALL' | SacClassification>('ALL');

  // Card 3 · Acompanhamento de Entregas (Pós-Coleta)
  const [wfState, setWfState] = useState<WorkflowPersistentState | null>(null);
  const [loadingWorkflow, setLoadingWorkflow] = useState(false);
  const [orderInput, setOrderInput] = useState('755460927');
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingData, setTrackingData] = useState<any>(null);

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 6500);
  };

  const fetchEvaData = useCallback(async () => {
    try {
      const res = await fetch('/api/sac/eva', { cache: 'no-store' });
      const data = await res.json();
      if (data.success) {
        if (typeof data.knowledgeBase === 'string') setKnowledgeBase(data.knowledgeBase);
        if (Array.isArray(data.tickets)) setTickets(data.tickets);
      }
    } catch {
      // ignore
    }
  }, []);

  const fetchWorkflow = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/workflow', { cache: 'no-store' });
      const data = await res.json();
      if (data.success && data.state) {
        setWfState(data.state);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchEvaData();
    fetchWorkflow();
  }, [fetchEvaData, fetchWorkflow]);

  const handleToggleEvaConnection = () => {
    if (evaConnected) {
      setEvaConnected(false);
      return;
    }
    setEvaConnected(true);
    if (chatMessages.length === 0) {
      setChatMessages([
        {
          role: 'assistant',
          content: `${getTimeGreeting()}, eu sou a Eva do Atendimento, em que posso ajudá-lo?`,
        },
      ]);
    }
  };

  const handleSaveKnowledgeBase = async () => {
    setSavingKb(true);
    try {
      const res = await fetch('/api/sac/eva', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'SAVE_KNOWLEDGE_BASE',
          text: knowledgeBase,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message || 'Base de Conhecimento da Eva salva.');
      } else {
        showToast(data.error || 'Erro ao salvar Base de Conhecimento.');
      }
    } catch {
      showToast('Erro de conexão ao salvar Base de Conhecimento.');
    } finally {
      setSavingKb(false);
    }
  };

  const handlePhotoAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setAttachedPhoto(String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  };

  const handleSendToEva = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evaConnected || (!chatInput.trim() && !attachedPhoto)) return;

    const userText = chatInput.trim() || 'Segue a foto do produto para análise.';
    const currentPhoto = attachedPhoto;
    const nextHistory: EvaChatMessage[] = [
      ...chatMessages,
      { role: 'user', content: userText, photoPreview: currentPhoto },
    ];
    setChatMessages(nextHistory);
    setChatInput('');
    setAttachedPhoto(null);
    setSendingChat(true);

    try {
      const res = await fetch('/api/sac/eva', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'CHAT_EVA',
          messages: nextHistory.map((m) => ({ role: m.role, content: m.content })),
          orderNumber: chatOrderNumber,
          clientName: chatClientName || 'Cliente',
          photoDataUrl: currentPhoto,
        }),
      });
      const data = await res.json();
      if (!data.success) {
        throw new Error(data.error || 'Erro ao consultar Eva.');
      }

      setChatMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: data.reply,
          classification: data.classification,
          routingTarget: data.routingTarget,
          marketingReasonTag: data.marketingReasonTag,
        },
      ]);

      if (Array.isArray(data.tickets)) {
        setTickets(data.tickets);
      }
      if (data.createdTicket) {
        showToast(
          `Ocorrência ${data.createdTicket.id} aberta automaticamente pela Eva (${CLASSIFICATION_LABEL[data.createdTicket.classification as SacClassification]}).`
        );
      }
    } catch (err: any) {
      showToast(err?.message || 'Erro de conexão com a Eva.');
    } finally {
      setSendingChat(false);
    }
  };

  const handleUpdateTicketStatus = async (
    id: string,
    status: SacTicketRecord['status'],
    customToast?: string
  ) => {
    try {
      const res = await fetch('/api/sac/eva', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'UPDATE_TICKET_STATUS', id, status }),
      });
      const data = await res.json();
      if (data.success) {
        setTickets(data.tickets || []);
        showToast(customToast || data.message || 'Status atualizado.');
      }
    } catch {
      showToast('Erro ao atualizar status da ocorrência.');
    }
  };

  const handleDeleteTicket = async (id: string) => {
    try {
      const res = await fetch('/api/sac/eva', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'DELETE_TICKET', id }),
      });
      const data = await res.json();
      if (data.success) setTickets(data.tickets || []);
    } catch {
      showToast('Erro ao remover ocorrência.');
    }
  };

  const handleCopyDimonaProtocol = (t: SacTicketRecord) => {
    const text = `Para: atendimento@camisadimona.com.br\nAssunto: Garantia / Defeito de Fábrica — Pedido ${t.orderNumber} (${t.id})\n\nOlá equipe Dimona,\nSolicitamos análise de garantia para o pedido ${t.orderNumber} (Cliente: ${t.clientName}).\nRelato do problema: ${t.reasonSummary}\nCategoria: ${t.marketingReasonTag}\nFoto do defeito anexada no protocolo ${t.id}.\n\nAguardamos retorno com código de logística reversa ou reposição direta.\nAtenciosamente,\nSAC — AVA Sem Limites`;
    navigator.clipboard.writeText(text);
    showToast(`Protocolo para Dimona (${t.orderNumber}) copiado para a área de transferência.`);
  };

  const handleAdvanceSacAndArchive = async (
    orderId: string,
    sacStatus: 'EM_TRANSITO_FILIAL' | 'ENTREGUE_AO_CLIENTE'
  ) => {
    setLoadingWorkflow(true);
    try {
      const res = await fetch('/api/admin/workflow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ADVANCE_SAC_AND_ARCHIVE_TO_DIRETORIA',
          orderId,
          sacStatus,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setWfState(data.state);
        showToast(data.message);
      }
    } finally {
      setLoadingWorkflow(false);
    }
  };

  const fetchLogisticsTracking = async () => {
    setTrackingLoading(true);
    try {
      const res = await fetch(
        `/api/sac/tracking?orderNumber=${encodeURIComponent(orderInput || '755460927')}`,
        { cache: 'no-store' }
      );
      const data = await res.json();
      if (data.success) {
        setTrackingData(data);
      }
    } finally {
      setTrackingLoading(false);
    }
  };

  const filteredTickets =
    ticketFilter === 'ALL'
      ? tickets
      : tickets.filter((t) => t.classification === ticketFilter);

  const liveOrders = wfState?.liveOrders || [];
  const sacOrders = liveOrders.filter((o) => o.productionStep === '5_COLETADO_SAC');

  return (
    <div className={styles.adminLayout}>
      <AdminHeader />

      <main className={styles.mainContainer}>
        {/* Cabeçalho padronizado exatamente igual aos Deptos 01, 02, 07 e 08 */}
        <div className={styles.deptModuleHeader}>
          <h1 className={styles.moduleTitle}>Depto 05 · SAC</h1>
          <span className={styles.partnerOwnerBadge}>Titular: Gustavo</span>
        </div>

        {feedback && (
          <div className={`${styles.alertBanner} ${styles.alertBannerSuccess}`}>
            {feedback}
          </div>
        )}

        {/* =================================================================== */}
        {/* CARD 1 · ATENDIMENTO AO CLIENTE (EVA — ATENDENTE IA + BASE)         */}
        {/* =================================================================== */}
        <section className={styles.moduleCard}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenAtendimento(!openAtendimento)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>Atendimento ao Cliente</h2>
            </div>

            <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={handleToggleEvaConnection}
                className={evaConnected ? styles.btnPrimary : styles.btnSecondary}
                style={{ padding: '4px 10px', fontSize: '11px' }}
              >
                {evaConnected ? 'Desconectar Eva' : 'Conectar Eva (Atendente IA)'}
              </button>
              <button
                type="button"
                onClick={() => setOpenAtendimento(!openAtendimento)}
                className={`${styles.accordionToggleBtn} ${
                  openAtendimento ? styles.accordionToggleBtnOpen : ''
                }`}
                aria-label={openAtendimento ? 'Recolher' : 'Expandir'}
              >
                {openAtendimento ? '▴' : '▾'}
              </button>
            </div>
          </div>

          {openAtendimento && (
            <div className={styles.accordionBody}>
              {/* Dados opcionais de contexto do atendimento */}
              <div className={styles.autoGridSmall}>
                <div>
                  <label className={styles.formLabel}>Nome do Cliente (Opcional)</label>
                  <input
                    type="text"
                    value={chatClientName}
                    onChange={(e) => setChatClientName(e.target.value)}
                    placeholder="Ex: Maria Clara"
                    className={styles.formInput}
                  />
                </div>
                <div>
                  <label className={styles.formLabel}>Nº do Pedido (Opcional)</label>
                  <input
                    type="text"
                    value={chatOrderNumber}
                    onChange={(e) => setChatOrderNumber(e.target.value)}
                    placeholder="Ex: AVA-1042"
                    className={styles.formInput}
                  />
                </div>
              </div>

              {/* Janela de Conversa com a Eva */}
              <div
                className={styles.innerCard}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  minHeight: '200px',
                  maxHeight: '360px',
                  overflowY: 'auto',
                }}
              >
                {!evaConnected && chatMessages.length === 0 ? (
                  <div className={styles.textMutedSmall}>
                    Eva desconectada (zero consumo ocioso). Clique em &ldquo;Conectar Eva (Atendente IA)&rdquo; para iniciar o atendimento e testar a triagem automática (Dúvidas, Troca por Defeito, Troca por Insatisfação e Devolução).
                  </div>
                ) : (
                  chatMessages.map((msg, idx) => (
                    <div
                      key={idx}
                      style={{
                        alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
                        maxWidth: '82%',
                        padding: '8px 12px',
                        borderRadius: '3px',
                        background:
                          msg.role === 'user' ? 'rgba(220, 38, 38, 0.10)' : '#FFFFFF',
                        border:
                          msg.role === 'user'
                            ? '1px solid rgba(220, 38, 38, 0.35)'
                            : '1px solid rgba(0, 0, 0, 0.14)',
                        fontSize: '12.5px',
                        lineHeight: 1.5,
                      }}
                    >
                      <div style={{ fontWeight: 600, fontSize: '11px', marginBottom: '3px' }}>
                        {msg.role === 'user' ? chatClientName || 'Cliente' : 'Eva · Atendimento AVA'}
                      </div>
                      <div style={{ whiteSpace: 'pre-wrap' }}>{msg.content}</div>
                      {msg.photoPreview && (
                        <img
                          src={msg.photoPreview}
                          alt="Foto anexada"
                          style={{
                            marginTop: '6px',
                            maxWidth: '140px',
                            maxHeight: '140px',
                            borderRadius: '2px',
                            border: '1px solid rgba(0,0,0,0.18)',
                          }}
                        />
                      )}
                      {msg.classification && (
                        <div
                          className={styles.flexRowStart}
                          style={{ marginTop: '6px', gap: '6px', flexWrap: 'wrap' }}
                        >
                          <span className={styles.statusPill}>
                            {CLASSIFICATION_LABEL[msg.classification]}
                          </span>
                          {msg.marketingReasonTag && (
                            <span className={styles.statusPill}>
                              Motivo (Mkt Vendas): {msg.marketingReasonTag}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              {/* Composer da Eva */}
              <form onSubmit={handleSendToEva} className={styles.flexRowStart} style={{ gap: '8px' }}>
                <input
                  type="text"
                  disabled={!evaConnected || sendingChat}
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder={
                    evaConnected
                      ? 'Digite a mensagem do cliente para a Eva...'
                      : 'Conecte a Eva acima para enviar mensagens'
                  }
                  className={styles.formInput}
                  style={{ flex: 1 }}
                />
                <label
                  className={styles.btnSecondary}
                  style={{ cursor: evaConnected ? 'pointer' : 'not-allowed', opacity: evaConnected ? 1 : 0.5 }}
                  title="Anexar foto do produto/defeito"
                >
                  {attachedPhoto ? 'Foto ✓' : 'Anexar Foto'}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={!evaConnected}
                    style={{ display: 'none' }}
                    onChange={handlePhotoAttach}
                  />
                </label>
                <button
                  type="submit"
                  disabled={!evaConnected || sendingChat}
                  className={styles.btnPrimary}
                >
                  {sendingChat ? 'Analisando...' : 'Enviar'}
                </button>
              </form>

              {/* Sub-bloco retrátil interno: Base de Conhecimento da Eva */}
              <div className={styles.subAccordionBox}>
                <div
                  className={styles.subAccordionHeader}
                  onClick={() => setOpenKnowledgeBase(!openKnowledgeBase)}
                >
                  <span>Base de Conhecimento da Eva (Tamanhos, Cores, Trocas &amp; Devoluções)</span>
                  <span>{openKnowledgeBase ? '▴' : '▾'}</span>
                </div>
                {openKnowledgeBase && (
                  <div className={styles.subAccordionContent}>
                    <textarea
                      rows={10}
                      value={knowledgeBase}
                      onChange={(e) => setKnowledgeBase(e.target.value)}
                      className={styles.formTextarea}
                    />
                    <div style={{ marginTop: '8px' }}>
                      <button
                        type="button"
                        disabled={savingKb}
                        onClick={handleSaveKnowledgeBase}
                        className={styles.btnPrimary}
                      >
                        {savingKb ? 'Salvando...' : 'Salvar Base de Conhecimento'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* =================================================================== */}
        {/* CARD 2 · FILA DE OCORRÊNCIAS — TROCAS & DEVOLUÇÕES                  */}
        {/* =================================================================== */}
        <section className={styles.moduleCard}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenTickets(!openTickets)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>
                Fila de Ocorrências — Trocas &amp; Devoluções ({tickets.length})
              </h2>
            </div>

            <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setOpenTickets(!openTickets)}
                className={`${styles.accordionToggleBtn} ${
                  openTickets ? styles.accordionToggleBtnOpen : ''
                }`}
                aria-label={openTickets ? 'Recolher' : 'Expandir'}
              >
                {openTickets ? '▴' : '▾'}
              </button>
            </div>
          </div>

          {openTickets && (
            <div className={styles.accordionBody}>
              <div className={styles.flexRowStart} style={{ flexWrap: 'wrap', gap: '6px' }}>
                {(
                  [
                    ['ALL', `Todas (${tickets.length})`],
                    ['TROCA_DEFEITO', 'Defeito ➔ Fornecedor'],
                    ['TROCA_INSATISFACAO', 'Insatisfação ➔ SAC Gustavo'],
                    ['DEVOLUCAO', 'Devolução ➔ Financeiro'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTicketFilter(key)}
                    className={ticketFilter === key ? styles.btnPrimary : styles.btnSecondary}
                    style={{ padding: '4px 10px', fontSize: '11px' }}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {filteredTickets.length === 0 ? (
                <div className={styles.textMutedSmall}>
                  Nenhuma ocorrência registrada nesta categoria. As ocorrências abertas pela Eva aparecem automaticamente aqui.
                </div>
              ) : (
                <div className={styles.flexColStack}>
                  {filteredTickets.map((t) => (
                    <div key={t.id} className={styles.innerCard}>
                      <div className={styles.flexRowBetween}>
                        <div className={styles.flexRowStart} style={{ gap: '8px', flexWrap: 'wrap' }}>
                          <strong>{t.id}</strong>
                          <span>Pedido: {t.orderNumber}</span>
                          <span>Cliente: {t.clientName}</span>
                          <span className={styles.statusPill}>
                            {CLASSIFICATION_LABEL[t.classification]}
                          </span>
                          <span className={styles.statusPill}>
                            Motivo (Depto 06): {t.marketingReasonTag}
                          </span>
                        </div>
                        <span className={styles.statusPill}>{STATUS_LABEL[t.status]}</span>
                      </div>

                      <p className={styles.textBodySmall} style={{ margin: '8px 0' }}>
                        {t.reasonSummary}
                      </p>

                      {t.photoDataUrl && (
                        <div style={{ marginBottom: '8px' }}>
                          <img
                            src={t.photoDataUrl}
                            alt={`Evidência ${t.id}`}
                            style={{
                              maxWidth: '160px',
                              maxHeight: '160px',
                              borderRadius: '2px',
                              border: '1px solid rgba(0,0,0,0.18)',
                            }}
                          />
                        </div>
                      )}

                      <div className={styles.flexRowStart} style={{ gap: '6px', flexWrap: 'wrap' }}>
                        {t.classification === 'TROCA_DEFEITO' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleCopyDimonaProtocol(t)}
                              className={styles.btnSecondary}
                            >
                              Copiar Protocolo p/ Fornecedor (Dimona)
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateTicketStatus(
                                  t.id,
                                  'ENVIADO_FORNECEDOR',
                                  `Protocolo ${t.id} marcado como enviado à Dimona.`
                                )
                              }
                              className={styles.btnPrimary}
                            >
                              Marcar Enviado ao Fornecedor
                            </button>
                          </>
                        )}

                        {t.classification === 'TROCA_INSATISFACAO' && (
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateTicketStatus(
                                t.id,
                                'VALE_TROCA_EMITIDO',
                                `Vale-Troca / Reenvio aprovado pelo SAC para ${t.id}.`
                              )
                            }
                            className={styles.btnPrimary}
                          >
                            Aprovar Vale-Troca / Reenvio
                          </button>
                        )}

                        {t.classification === 'DEVOLUCAO' && (
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateTicketStatus(
                                t.id,
                                'ENCAMINHADO_FINANCEIRO',
                                `Devolução ${t.id} confirmada — Ordem de Estorno encaminhada ao Financeiro (Depto 02 · Flávio).`
                              )
                            }
                            className={styles.btnPrimary}
                          >
                            Confirmar Retorno &amp; Encaminhar Estorno ao Financeiro (Depto 02)
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateTicketStatus(t.id, 'RESOLVIDO', `Ocorrência ${t.id} encerrada.`)
                          }
                          className={styles.btnSecondary}
                        >
                          Encerrar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTicket(t.id)}
                          className={styles.btnSecondary}
                        >
                          Excluir
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* =================================================================== */}
        {/* CARD 3 · ACOMPANHAMENTO DE ENTREGAS (PÓS-COLETA)                    */}
        {/* =================================================================== */}
        <section className={styles.moduleCard}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenEntregas(!openEntregas)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>
                Acompanhamento de Entregas — Pós-Coleta ({sacOrders.length})
              </h2>
            </div>

            <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setOpenEntregas(!openEntregas)}
                className={`${styles.accordionToggleBtn} ${
                  openEntregas ? styles.accordionToggleBtnOpen : ''
                }`}
                aria-label={openEntregas ? 'Recolher' : 'Expandir'}
              >
                {openEntregas ? '▴' : '▾'}
              </button>
            </div>
          </div>

          {openEntregas && (
            <div className={styles.accordionBody}>
              {sacOrders.length === 0 ? (
                <div className={styles.textMutedSmall}>
                  Nenhum pedido em trânsito pós-coleta no momento.
                </div>
              ) : (
                <div className={styles.flexColStack}>
                  {sacOrders.map((ord) => (
                    <div key={ord.id} className={styles.innerCard}>
                      <div className={styles.flexRowBetween}>
                        <div>
                          <strong>
                            {ord.id} — {ord.customerName}
                          </strong>
                          <div className={styles.textMutedSmall}>
                            {ord.productTitle} · Rastreio: {ord.trackingCode || 'Em emissão'}
                          </div>
                        </div>
                        <div className={styles.flexRowStart} style={{ gap: '6px' }}>
                          <button
                            type="button"
                            disabled={loadingWorkflow}
                            onClick={() =>
                              handleAdvanceSacAndArchive(ord.id, 'EM_TRANSITO_FILIAL')
                            }
                            className={styles.btnSecondary}
                          >
                            Em Trânsito
                          </button>
                          <button
                            type="button"
                            disabled={loadingWorkflow}
                            onClick={() =>
                              handleAdvanceSacAndArchive(ord.id, 'ENTREGUE_AO_CLIENTE')
                            }
                            className={styles.btnPrimary}
                          >
                            Confirmar Entrega Final
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Consulta rápida de rastreio (Intelipost / J&T) */}
              <div className={styles.innerCard}>
                <label className={styles.formLabel}>
                  Consulta Rápida de Rastreio (Intelipost / J&amp;T Express)
                </label>
                <div className={styles.flexRowStart} style={{ gap: '8px' }}>
                  <input
                    type="text"
                    value={orderInput}
                    onChange={(e) => setOrderInput(e.target.value)}
                    placeholder="Nº do pedido"
                    className={styles.formInput}
                    style={{ maxWidth: '240px' }}
                  />
                  <button
                    type="button"
                    disabled={trackingLoading}
                    onClick={fetchLogisticsTracking}
                    className={styles.btnSecondary}
                  >
                    {trackingLoading ? 'Consultando...' : 'Consultar Rastreio'}
                  </button>
                </div>
                {trackingData && (
                  <pre
                    className={styles.jsonInspectorDrawer}
                    style={{ marginTop: '8px', maxHeight: '220px', overflow: 'auto' }}
                  >
                    {JSON.stringify(trackingData, null, 2)}
                  </pre>
                )}
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
