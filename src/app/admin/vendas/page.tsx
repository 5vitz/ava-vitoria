'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import AdminHeader from '../AdminHeader';
import styles from '../admin-cockpit.module.css';
import { WorkflowPersistentState } from '@/lib/workflowState';
import type { SacTicketRecord } from '@/app/api/sac/eva/route';
import type { SalesCampaignRecord } from '@/app/api/vendas/campanhas/route';

function formatBrl(val: number): string {
  return (Number(val) || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export default function VendasPage() {
  const [feedback, setFeedback] = useState<string | null>(null);

  // Accordions no padrão exato dos Deptos 01, 02, 05, 07 e 08
  const [openRelatorioNfe, setOpenRelatorioNfe] = useState(false);
  const [openAnaliseSac, setOpenAnaliseSac] = useState(false);
  const [openCampanhas, setOpenCampanhas] = useState(false);

  // Fonte 1: Relatório Fiscal Real (Depto 02 · Financeiro / NF-es)
  const [wfState, setWfState] = useState<WorkflowPersistentState | null>(null);
  const [reports, setReports] = useState<any>(null);

  // Fonte 2: Motivos de Trocas & Devoluções (Depto 05 · SAC · Eva)
  const [sacTickets, setSacTickets] = useState<SacTicketRecord[]>([]);

  // Card 3: Gestão de Campanhas, Tráfego Pago & Cupons
  const [campaigns, setCampaigns] = useState<SalesCampaignRecord[]>([]);
  const [campName, setCampName] = useState('');
  const [campChannel, setCampChannel] = useState('Meta Ads (Instagram/Facebook)');
  const [campCoupon, setCampCoupon] = useState('');
  const [campBudget, setCampBudget] = useState('');
  const [campNotes, setCampNotes] = useState('');
  const [savingCamp, setSavingCamp] = useState(false);

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 6000);
  };

  const fetchAll = useCallback(async () => {
    try {
      const [wfRes, sacRes, cmpRes] = await Promise.all([
        fetch('/api/admin/workflow', { cache: 'no-store' }),
        fetch('/api/sac/eva', { cache: 'no-store' }),
        fetch('/api/vendas/campanhas', { cache: 'no-store' }),
      ]);
      const [wfData, sacData, cmpData] = await Promise.all([
        wfRes.json(),
        sacRes.json(),
        cmpRes.json(),
      ]);
      if (wfData.success) {
        setWfState(wfData.state);
        setReports(wfData.reports);
      }
      if (sacData.success && Array.isArray(sacData.tickets)) {
        setSacTickets(sacData.tickets);
      }
      if (cmpData.success && Array.isArray(cmpData.campaigns)) {
        setCampaigns(cmpData.campaigns);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campName.trim()) return;
    setSavingCamp(true);
    try {
      const res = await fetch('/api/vendas/campanhas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'CREATE_CAMPAIGN',
          name: campName,
          channel: campChannel,
          couponCode: campCoupon,
          budgetBrl: Number(campBudget) || 0,
          notes: campNotes,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setCampaigns(data.campaigns || []);
        setCampName('');
        setCampCoupon('');
        setCampBudget('');
        setCampNotes('');
        showToast(data.message || 'Campanha registrada.');
      }
    } finally {
      setSavingCamp(false);
    }
  };

  const handleUpdateCampaignStatus = async (
    id: string,
    status: SalesCampaignRecord['status']
  ) => {
    const res = await fetch('/api/vendas/campanhas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'UPDATE_STATUS', id, status }),
    });
    const data = await res.json();
    if (data.success) setCampaigns(data.campaigns || []);
  };

  const handleDeleteCampaign = async (id: string) => {
    const res = await fetch('/api/vendas/campanhas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'DELETE_CAMPAIGN', id }),
    });
    const data = await res.json();
    if (data.success) setCampaigns(data.campaigns || []);
  };

  // Agrupamento de motivos de troca/devolução vindos da Eva (Depto 05 · SAC)
  const reasonStats = useMemo(() => {
    const counts = new Map<string, { total: number; devolucoes: number; trocas: number }>();
    for (const t of sacTickets) {
      const tag = t.marketingReasonTag || 'Outros';
      const cur = counts.get(tag) || { total: 0, devolucoes: 0, trocas: 0 };
      cur.total += 1;
      if (t.classification === 'DEVOLUCAO') cur.devolucoes += 1;
      else cur.trocas += 1;
      counts.set(tag, cur);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1].total - a[1].total);
  }, [sacTickets]);

  const gustavoReport = reports?.gustavoReport;
  const flavioReport = reports?.flavioReport;
  const archivedClients = wfState?.archivedClientOrders || [];

  const totalRevenueNfe = Number(flavioReport?.clientGrossRevenueBrl || 0);
  const totalBudgetInvested = campaigns.reduce((sum, c) => sum + (Number(c.budgetBrl) || 0), 0);
  const realRoas = totalBudgetInvested > 0 ? totalRevenueNfe / totalBudgetInvested : 0;

  return (
    <div className={styles.adminLayout}>
      <AdminHeader />

      <main className={styles.mainContainer}>
        {/* Cabeçalho padronizado exatamente igual aos Deptos 01, 02, 05, 07 e 08 */}
        <div className={styles.deptModuleHeader}>
          <h1 className={styles.moduleTitle}>Depto 06 · Marketing de Vendas</h1>
          <span className={styles.partnerOwnerBadge}>Titular: Gustavo</span>
        </div>

        {feedback && (
          <div className={`${styles.alertBanner} ${styles.alertBannerSuccess}`}>
            {feedback}
          </div>
        )}

        {/* =================================================================== */}
        {/* CARD 1 · ANÁLISE DE TROCAS & DEVOLUÇÕES (FONTE: SAC · EVA)          */}
        {/* =================================================================== */}
        <section className={styles.moduleCard}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenAnaliseSac(!openAnaliseSac)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>
                Análise de Trocas &amp; Devoluções — Fonte: SAC (Eva) ({sacTickets.length})
              </h2>
            </div>

            <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setOpenAnaliseSac(!openAnaliseSac)}
                className={`${styles.accordionToggleBtn} ${
                  openAnaliseSac ? styles.accordionToggleBtnOpen : ''
                }`}
                aria-label={openAnaliseSac ? 'Recolher' : 'Expandir'}
              >
                {openAnaliseSac ? '▴' : '▾'}
              </button>
            </div>
          </div>

          {openAnaliseSac && (
            <div className={styles.accordionBody}>
              {reasonStats.length === 0 ? (
                <div className={styles.textMutedSmall}>
                  Nenhuma troca ou devolução registrada pela Eva até o momento. Os motivos coletados no Depto 05 (SAC) aparecerão automaticamente aqui.
                </div>
              ) : (
                <>
                  <div className={styles.autoGridSmall}>
                    {reasonStats.map(([reason, st]) => (
                      <div key={reason} className={styles.innerCard}>
                        <span className={styles.formLabel}>Motivo: {reason}</span>
                        <div className={styles.decisionTitle}>{st.total} ocorrência(s)</div>
                        <div className={styles.textMutedSmall}>
                          {st.devolucoes} devolução(ões) · {st.trocas} troca(s)
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className={styles.tableWrapper}>
                    <table className={styles.dataTable}>
                      <thead>
                        <tr>
                          <th>Protocolo</th>
                          <th>Pedido</th>
                          <th>Tipo</th>
                          <th>Motivo (Por que devolveu/trocou?)</th>
                          <th>Resumo</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sacTickets.map((t) => (
                          <tr key={t.id}>
                            <td>{t.id}</td>
                            <td>{t.orderNumber}</td>
                            <td>
                              {t.classification === 'DEVOLUCAO'
                                ? 'Devolução (Estorno)'
                                : t.classification === 'TROCA_DEFEITO'
                                ? 'Troca (Defeito)'
                                : 'Troca (Tamanho/Cor)'}
                            </td>
                            <td>
                              <strong>{t.marketingReasonTag}</strong>
                            </td>
                            <td>{t.reasonSummary}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}
        </section>

        {/* =================================================================== */}
        {/* CARD 2 · RELATÓRIO DE VENDAS REAIS (FONTE: FINANCEIRO / NF-es)      */}
        {/* =================================================================== */}
        <section className={styles.moduleCard}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenRelatorioNfe(!openRelatorioNfe)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>
                Relatório de Vendas Reais — Fonte: Financeiro / NF-es
              </h2>
            </div>

            <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setOpenRelatorioNfe(!openRelatorioNfe)}
                className={`${styles.accordionToggleBtn} ${
                  openRelatorioNfe ? styles.accordionToggleBtnOpen : ''
                }`}
                aria-label={openRelatorioNfe ? 'Recolher' : 'Expandir'}
              >
                {openRelatorioNfe ? '▴' : '▾'}
              </button>
            </div>
          </div>

          {openRelatorioNfe && (
            <div className={styles.accordionBody}>
              <div className={styles.autoGridSmall}>
                <div className={styles.innerCard}>
                  <span className={styles.formLabel}>Faturamento Real (NF-es)</span>
                  <div className={styles.decisionTitle}>{formatBrl(totalRevenueNfe)}</div>
                  <div className={styles.textMutedSmall}>
                    {archivedClients.length} pedido(s) faturado(s) e entregue(s)
                  </div>
                </div>

                <div className={styles.innerCard}>
                  <span className={styles.formLabel}>Produto Mais Vendido</span>
                  <div className={styles.decisionTitle}>
                    {gustavoReport?.bestSeller || 'Aguardando NF-es'}
                  </div>
                  <div className={styles.textMutedSmall}>
                    Cor/Modelo líder: {gustavoReport?.topColorModel || '—'}
                  </div>
                </div>

                <div className={styles.innerCard}>
                  <span className={styles.formLabel}>Produto Menos Vendido</span>
                  <div className={styles.decisionTitle}>
                    {gustavoReport?.leastSeller || 'Aguardando NF-es'}
                  </div>
                  <div className={styles.textMutedSmall}>
                    ROAS Real (NF-e ÷ Verba): {realRoas > 0 ? `${realRoas.toFixed(2)}×` : '—'}
                  </div>
                </div>
              </div>

              {gustavoReport?.budgetDirective && (
                <div className={styles.innerCard}>
                  <span className={styles.formLabel}>Direcionamento de Verba (Base Fiscal)</span>
                  <p className={styles.textBodySmall} style={{ margin: '4px 0 0' }}>
                    {gustavoReport.budgetDirective}
                  </p>
                </div>
              )}

              {archivedClients.length > 0 && (
                <div className={styles.tableWrapper}>
                  <table className={styles.dataTable}>
                    <thead>
                      <tr>
                        <th>Pedido</th>
                        <th>NF-e</th>
                        <th>Produto / Modelo</th>
                        <th>Cor · Tam</th>
                        <th>Canal</th>
                        <th>Valor NF-e</th>
                      </tr>
                    </thead>
                    <tbody>
                      {archivedClients.map((ord) => (
                        <tr key={ord.id}>
                          <td>{ord.orderCode || ord.id}</td>
                          <td>{ord.nfeNumber || ord.nfeDocumentName || 'Emitida'}</td>
                          <td>{ord.title}</td>
                          <td>
                            {ord.color} · {ord.size}
                          </td>
                          <td>{ord.salesChannel}</td>
                          <td>{formatBrl(ord.grossRevenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </section>

        {/* =================================================================== */}
        {/* CARD 3 · GESTÃO DE CAMPANHAS, TRÁFEGO PAGO & CUPONS                 */}
        {/* =================================================================== */}
        <section className={styles.moduleCard}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenCampanhas(!openCampanhas)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>
                Gestão de Campanhas, Tráfego Pago &amp; Cupons ({campaigns.length})
              </h2>
            </div>

            <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setOpenCampanhas(!openCampanhas)}
                className={`${styles.accordionToggleBtn} ${
                  openCampanhas ? styles.accordionToggleBtnOpen : ''
                }`}
                aria-label={openCampanhas ? 'Recolher' : 'Expandir'}
              >
                {openCampanhas ? '▴' : '▾'}
              </button>
            </div>
          </div>

          {openCampanhas && (
            <div className={styles.accordionBody}>
              <form onSubmit={handleCreateCampaign} className={`${styles.innerCard} ${styles.flexColStack}`}>
                <div className={styles.autoGridSmall}>
                  <div>
                    <label className={styles.formLabel}>Nome da Campanha</label>
                    <input
                      type="text"
                      required
                      value={campName}
                      onChange={(e) => setCampName(e.target.value)}
                      placeholder="Ex: Lançamento Coleção Nova Era"
                      className={styles.formInput}
                    />
                  </div>
                  <div>
                    <label className={styles.formLabel}>Canal de Mídia</label>
                    <select
                      value={campChannel}
                      onChange={(e) => setCampChannel(e.target.value)}
                      className={styles.formSelect}
                    >
                      <option value="Meta Ads (Instagram/Facebook)">Meta Ads (Instagram/Facebook)</option>
                      <option value="Google Ads / Shopping">Google Ads / Shopping</option>
                      <option value="TikTok Ads">TikTok Ads</option>
                      <option value="Influenciadores / Cupom">Influenciadores / Cupom</option>
                      <option value="WhatsApp / Base Própria">WhatsApp / Base Própria</option>
                    </select>
                  </div>
                  <div>
                    <label className={styles.formLabel}>Cupom (Opcional)</label>
                    <input
                      type="text"
                      value={campCoupon}
                      onChange={(e) => setCampCoupon(e.target.value.toUpperCase())}
                      placeholder="Ex: EUTENHOCUPOM"
                      className={styles.formInput}
                    />
                  </div>
                  <div>
                    <label className={styles.formLabel}>Verba Investida (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={campBudget}
                      onChange={(e) => setCampBudget(e.target.value)}
                      placeholder="0,00"
                      className={styles.formInput}
                    />
                  </div>
                </div>
                <div className={styles.flexRowStart} style={{ gap: '8px' }}>
                  <input
                    type="text"
                    value={campNotes}
                    onChange={(e) => setCampNotes(e.target.value)}
                    placeholder="Observação / Público-alvo / Criativo (opcional)"
                    className={styles.formInput}
                    style={{ flex: 1 }}
                  />
                  <button type="submit" disabled={savingCamp} className={styles.btnPrimary}>
                    {savingCamp ? 'Salvando...' : 'Salvar Campanha'}
                  </button>
                </div>
              </form>

              {campaigns.length === 0 ? (
                <div className={styles.textMutedSmall}>
                  Nenhuma campanha registrada ainda.
                </div>
              ) : (
                <div className={styles.tableWrapper}>
                  <table className={styles.dataTable}>
                    <thead>
                      <tr>
                        <th>Campanha</th>
                        <th>Canal</th>
                        <th>Cupom</th>
                        <th>Verba</th>
                        <th>Status</th>
                        <th>Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {campaigns.map((c) => (
                        <tr key={c.id}>
                          <td>
                            <strong>{c.name}</strong>
                            {c.notes && <div className={styles.textMutedSmall}>{c.notes}</div>}
                          </td>
                          <td>{c.channel}</td>
                          <td>{c.couponCode || '—'}</td>
                          <td>{formatBrl(c.budgetBrl)}</td>
                          <td>
                            <span className={styles.statusPill}>{c.status}</span>
                          </td>
                          <td>
                            <div className={styles.flexRowStart} style={{ gap: '4px' }}>
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateCampaignStatus(
                                    c.id,
                                    c.status === 'ATIVA' ? 'PAUSADA' : 'ATIVA'
                                  )
                                }
                                className={styles.btnSecondary}
                                style={{ padding: '2px 8px', fontSize: '11px' }}
                              >
                                {c.status === 'ATIVA' ? 'Pausar' : 'Ativar'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCampaign(c.id)}
                                className={styles.btnSecondary}
                                style={{ padding: '2px 8px', fontSize: '11px' }}
                              >
                                Excluir
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
