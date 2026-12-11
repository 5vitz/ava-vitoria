'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import AdminHeader from '../AdminHeader';
import styles from '../admin-cockpit.module.css';
import { WorkflowPersistentState, LivePipelineOrder } from '@/lib/workflowState';
import type { OperationalCostItem, CostOrigin } from '@/app/api/financeiro/custo-operacional/route';
import type { BlingNfeSummary } from '@/lib/blingClient';
import CashflowCard from './CashflowCard';
import DrCounterCard from './DrCounterCard';

const ORIGIN_LABELS: Record<CostOrigin, string> = {
  ARMANDO_PESSOAL: 'Armando (Migrar p/ PJ)',
  CONTA_PJ_AVA: 'Conta PJ AVA',
  INCLUSO_VPS: 'Incluso na VPS Contabo',
  SEM_MENSALIDADE: 'Sem mensalidade',
};

const STATUS_LABELS: Record<OperationalCostItem['status'], string> = {
  ATIVO: 'Ativo',
  A_CONTRATAR: 'A contratar',
  SOB_DEMANDA: 'Sob demanda',
  STANDBY: 'Standby',
};

const DEPARTMENTS_LIST = [
  '00 · Diretoria',
  '01 · Jurídico',
  '02 · Financeiro',
  '03 · Arq & TI',
  '04 · Produção',
  '05 · SAC',
  '06 · Mkt Vendas',
  '07 · Mkt Produto',
  '08 · Atelier',
];

export default function FinanceiroPage() {
  const [openMatrix, setOpenMatrix] = useState(false);
  const [openAgenda, setOpenAgenda] = useState(false);
  const [openPricing, setOpenPricing] = useState(false);
  const [openFiscal, setOpenFiscal] = useState(false);

  const [costItems, setCostItems] = useState<OperationalCostItem[]>([]);
  const [wfState, setWfState] = useState<WorkflowPersistentState | null>(null);
  const [reports, setReports] = useState<any>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Operação Fiscal diária (Bling ERP v3 — Titular: Flávio)
  const [blingConnected, setBlingConnected] = useState(false);
  const [blingCompany, setBlingCompany] = useState<string | null>(null);
  const [blingNfes, setBlingNfes] = useState<BlingNfeSummary[]>([]);
  const [blingLoading, setBlingLoading] = useState(false);
  const [blingError, setBlingError] = useState<string | null>(null);

  // Formulário "+ Novo Custo"
  const [showAddForm, setShowAddForm] = useState(false);
  const [newDept, setNewDept] = useState('02 · Financeiro');
  const [newService, setNewService] = useState('');
  const [newProvider, setNewProvider] = useState('');
  const [newAgents, setNewAgents] = useState('');
  const [newDueDay, setNewDueDay] = useState('10');
  const [newCost, setNewCost] = useState('0');
  const [newOrigin, setNewOrigin] = useState<CostOrigin>('CONTA_PJ_AVA');

  // Simulador de Precificação
  const [sampleCost, setSampleCost] = useState(67.9);
  const [sampleMargin, setSampleMargin] = useState(60);

  const now = new Date();
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const currentDay = now.getDate();

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 5000);
  };

  const fetchBlingFiscal = useCallback(async () => {
    setBlingLoading(true);
    setBlingError(null);
    try {
      const res = await fetch('/api/bling/nfe', { cache: 'no-store' });
      const data = await res.json();
      setBlingConnected(Boolean(data.connected));
      setBlingCompany(data.status?.companyName || null);
      if (Array.isArray(data.items)) {
        setBlingNfes(data.items);
      }
      if (data.error) {
        setBlingError(data.error);
      }
    } catch {
      setBlingError('Erro ao consultar módulo fiscal do Bling.');
    } finally {
      setBlingLoading(false);
    }
  }, []);

  const fetchAll = useCallback(async () => {
    try {
      const [costRes, wfRes] = await Promise.all([
        fetch('/api/financeiro/custo-operacional', { cache: 'no-store' }),
        fetch('/api/admin/workflow', { cache: 'no-store' }),
      ]);
      if (costRes.ok) {
        const cData = await costRes.json();
        if (cData.success && Array.isArray(cData.items)) {
          setCostItems(cData.items);
        }
      }
      if (wfRes.ok) {
        const wData = await wfRes.json();
        if (wData.success) {
          setWfState(wData.state);
          setReports(wData.reports);
          if (wData.state?.pilotPiece?.baseCost) setSampleCost(Number(wData.state.pilotPiece.baseCost));
          if (wData.state?.pilotPiece?.proposedMarginPercent) {
            setSampleMargin(Number(wData.state.pilotPiece.proposedMarginPercent));
          }
        }
      }
    } catch (err) {
      console.error('Erro ao carregar Financeiro:', err);
    }
    fetchBlingFiscal();
  }, [fetchBlingFiscal]);

  const handleEmitOrderNfe = async (ord: LivePipelineOrder, transmit: boolean) => {
    if (
      transmit &&
      !window.confirm(
        `Transmitir NF-e oficial à SEFAZ-ES para o pedido ${ord.orderCode} (${ord.customerName})?`
      )
    ) {
      return;
    }
    setBlingLoading(true);
    setBlingError(null);
    try {
      const unitPrice =
        ord.qty > 0 ? Number(ord.salePrice || 149) / ord.qty : Number(ord.salePrice || 149);
      const res = await fetch('/api/bling/nfe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: ord.id,
          customerName: ord.customerName,
          items: [
            {
              code: ord.orderCode,
              description: `${ord.productTitle} — ${ord.garmentModel} (${ord.color} · ${ord.size})`,
              quantity: ord.qty || 1,
              unitPrice: Number(unitPrice.toFixed(2)),
              ncm: '6109.10.00',
            },
          ],
          transmit,
        }),
      });
      const data = await res.json();
      if (!data.success) {
        setBlingError(data.error || 'Falha ao gerar NF-e no Bling.');
      } else {
        showToast(data.message || 'NF-e processada no Bling com sucesso.');
        await fetchAll();
      }
    } catch {
      setBlingError('Erro de conexão ao comunicar com o Bling ERP.');
    } finally {
      setBlingLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleUpdateItem = async (
    id: string,
    patch: Partial<Pick<OperationalCostItem, 'monthlyCostBrl' | 'dueDay' | 'origin' | 'status'>>
  ) => {
    setCostItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
    try {
      const res = await fetch('/api/financeiro/custo-operacional', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'UPDATE_ITEM', id, ...patch }),
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.items)) setCostItems(data.items);
    } catch {
      showToast('Erro ao salvar alteração.');
    }
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newService.trim() || !newProvider.trim()) return;
    setSaving(true);
    try {
      const res = await fetch('/api/financeiro/custo-operacional', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ADD_ITEM',
          department: newDept,
          service: newService.trim(),
          providerApi: newProvider.trim(),
          agentsDemand: newAgents.trim() || '-',
          dueDay: newDueDay ? Number(newDueDay) : null,
          monthlyCostBrl: Number(newCost) || 0,
          origin: newOrigin,
        }),
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.items)) {
        setCostItems(data.items);
        setNewService('');
        setNewProvider('');
        setNewAgents('');
        setNewCost('0');
        setShowAddForm(false);
        showToast('Item adicionado à Matriz.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteItem = async (id: string) => {
    const res = await fetch('/api/financeiro/custo-operacional', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'DELETE_ITEM', id }),
    });
    const data = await res.json();
    if (data.success && Array.isArray(data.items)) {
      setCostItems(data.items);
      showToast('Item removido.');
    }
  };

  const handleTogglePaid = async (id: string) => {
    const res = await fetch('/api/financeiro/custo-operacional', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'TOGGLE_PAID_MONTH', id, monthKey: currentMonthKey }),
    });
    const data = await res.json();
    if (data.success && Array.isArray(data.items)) {
      setCostItems(data.items);
    }
  };

  const totalMonthly = costItems.reduce((acc, i) => acc + (Number(i.monthlyCostBrl) || 0), 0);

  const scheduledItems = costItems
    .filter((i) => i.dueDay !== null && (i.monthlyCostBrl > 0 || i.id === 'fin-das'))
    .sort((a, b) => (a.dueDay || 31) - (b.dueDay || 31));

  const urgentAlertsCount = scheduledItems.filter((item) => {
    const paid = (item.paidMonths || []).includes(currentMonthKey);
    if (paid || !item.dueDay) return false;
    return item.dueDay - currentDay <= 5;
  }).length;

  const salePrice = sampleCost / (1 - sampleMargin / 100);
  const taxSimples = salePrice * 0.06;
  const paymentFee = salePrice * 0.035;
  const netProfit = salePrice - sampleCost - taxSimples - paymentFee;
  const flavioReport = reports?.flavioReport;
  const pilot = wfState?.pilotPiece;

  return (
    <div className={styles.adminLayout}>
      <AdminHeader />

      <main className={styles.mainContainer}>
        <div className={styles.deptModuleHeader}>
          <h1 className={styles.moduleTitle}>Depto 02 · Financeiro</h1>
          <span className={styles.partnerOwnerBadge}>Titular: Flávio</span>
        </div>

        {toast && (
          <div className={`${styles.alertBanner} ${styles.alertBannerSuccess}`}>{toast}</div>
        )}

        {urgentAlertsCount > 0 && (
          <div
            className={`${styles.alertBanner} ${styles.alertBannerWarning}`}
            style={{ cursor: 'pointer' }}
            onClick={() => setOpenAgenda(true)}
          >
            ⚠️ {urgentAlertsCount} pagamento(s) vencendo nos próximos 5 dias ou em aberto neste mês.
          </div>
        )}

        {/* =================================================================== */}
        {/* CARD 1: MATRIZ: CUSTO OPERACIONAL                                   */}
        {/* =================================================================== */}
        <section className={styles.moduleCard}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenMatrix(!openMatrix)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>Matriz: Custo Operacional</h2>
            </div>
            <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setOpenMatrix(!openMatrix)}
                className={`${styles.accordionToggleBtn} ${
                  openMatrix ? styles.accordionToggleBtnOpen : ''
                }`}
                aria-label={openMatrix ? 'Recolher' : 'Expandir'}
                title={openMatrix ? 'Recolher' : 'Expandir'}
              >
                {openMatrix ? '▴' : '▾'}
              </button>
            </div>
          </div>

          {openMatrix && (
            <div className={styles.accordionBody} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className={styles.flexRowBetween} style={{ flexWrap: 'wrap', gap: '12px' }}>
                <div className={styles.kpiCard} style={{ minWidth: '240px' }}>
                  <span className={styles.kpiLabel}>Custo Operacional Mensal</span>
                  <div className={styles.kpiValue}>
                    R$ {totalMonthly.toFixed(2).replace('.', ',')}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAddForm((prev) => !prev)}
                  className={styles.btnPrimary}
                >
                  {showAddForm ? 'Fechar Formulário' : '+ Novo Custo'}
                </button>
              </div>

              {showAddForm && (
                <form
                  onSubmit={handleAddItem}
                  className={styles.innerCard}
                  style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '8px' }}
                >
                  <select
                    value={newDept}
                    onChange={(e) => setNewDept(e.target.value)}
                    className={styles.inputField}
                  >
                    {DEPARTMENTS_LIST.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={newService}
                    onChange={(e) => setNewService(e.target.value)}
                    placeholder="Serviço / Finalidade"
                    className={styles.inputField}
                    required
                  />
                  <input
                    type="text"
                    value={newProvider}
                    onChange={(e) => setNewProvider(e.target.value)}
                    placeholder="Fornecedor"
                    className={styles.inputField}
                    required
                  />
                  <input
                    type="text"
                    value={newAgents}
                    onChange={(e) => setNewAgents(e.target.value)}
                    placeholder="Agentes / Demanda"
                    className={styles.inputField}
                  />
                  <input
                    type="number"
                    min="1"
                    max="31"
                    value={newDueDay}
                    onChange={(e) => setNewDueDay(e.target.value)}
                    placeholder="Dia Venc."
                    className={styles.inputField}
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={newCost}
                    onChange={(e) => setNewCost(e.target.value)}
                    placeholder="R$ / mês"
                    className={styles.inputField}
                  />
                  <button type="submit" disabled={saving} className={styles.btnPrimary}>
                    Salvar
                  </button>
                </form>
              )}

              <div className={styles.tableWrapper} style={{ width: '100%' }}>
                <table className={styles.table} style={{ width: '100%' }}>
                  <thead>
                    <tr>
                      <th>Departamento</th>
                      <th>Serviço</th>
                      <th>Fornecedor</th>
                      <th>Agentes / Demanda</th>
                      <th>Dia Venc.</th>
                      <th>Mensal (R$)</th>
                      <th>Status</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {costItems.map((item) => (
                      <tr key={item.id}>
                        <td style={{ whiteSpace: 'nowrap', fontSize: '11px', fontWeight: 700 }}>
                          {item.department}
                        </td>
                        <td style={{ fontSize: '11.5px' }}>
                          <strong>{item.service}</strong>
                          {item.costNote && (
                            <div style={{ fontSize: '10px', color: '#6E6E73' }}>{item.costNote}</div>
                          )}
                        </td>
                        <td style={{ fontSize: '11.5px', fontWeight: 600 }}>{item.providerApi}</td>
                        <td style={{ fontSize: '11px', color: '#424245' }}>{item.agentsDemand}</td>
                        <td>
                          <input
                            type="number"
                            min="1"
                            max="31"
                            value={item.dueDay ?? ''}
                            placeholder="-"
                            onChange={(e) =>
                              handleUpdateItem(item.id, {
                                dueDay: e.target.value === '' ? null : Number(e.target.value),
                              })
                            }
                            style={{ width: '48px', fontSize: '11px', padding: '3px 5px' }}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={item.monthlyCostBrl}
                            onChange={(e) =>
                              handleUpdateItem(item.id, { monthlyCostBrl: Number(e.target.value) })
                            }
                            style={{ width: '74px', fontSize: '11px', padding: '3px 5px', fontWeight: 700 }}
                          />
                        </td>
                        <td>
                          <select
                            value={item.status}
                            onChange={(e) =>
                              handleUpdateItem(item.id, {
                                status: e.target.value as OperationalCostItem['status'],
                              })
                            }
                            style={{ fontSize: '11px', padding: '3px 4px' }}
                          >
                            {Object.entries(STATUS_LABELS).map(([k, v]) => (
                              <option key={k} value={k}>{v}</option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(item.id)}
                            className={styles.executiveHeaderBtn}
                            title="Remover linha"
                            style={{ padding: '3px 6px', fontSize: '10px' }}
                          >
                            ✕
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        {/* =================================================================== */}
        {/* CARD 2: AGENDA DE PAGAMENTOS & ALERTAS                              */}
        {/* =================================================================== */}
        <section className={styles.moduleCard}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenAgenda(!openAgenda)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>Agenda de Pagamentos &amp; Alertas</h2>
            </div>
            <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setOpenAgenda(!openAgenda)}
                className={`${styles.accordionToggleBtn} ${
                  openAgenda ? styles.accordionToggleBtnOpen : ''
                }`}
                aria-label={openAgenda ? 'Recolher' : 'Expandir'}
                title={openAgenda ? 'Recolher' : 'Expandir'}
              >
                {openAgenda ? '▴' : '▾'}
              </button>
            </div>
          </div>

          {openAgenda && (
            <div className={styles.accordionBody}>
              <div className={styles.tableWrapper} style={{ width: '100%' }}>
                <table className={styles.table} style={{ width: '100%' }}>
                  <thead>
                    <tr>
                      <th>Dia</th>
                      <th>Serviço</th>
                      <th>Fornecedor</th>
                      <th>Departamento</th>
                      <th>Valor (R$)</th>
                      <th>Situação ({currentMonthKey})</th>
                      <th>Ação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scheduledItems.map((item) => {
                      const isPaid = (item.paidMonths || []).includes(currentMonthKey);
                      const diff = (item.dueDay || 31) - currentDay;
                      let badgeText = `Dia ${String(item.dueDay).padStart(2, '0')}`;
                      let badgeClass = styles.statusPill;

                      if (isPaid) {
                        badgeText = '🟢 Pago';
                        badgeClass = `${styles.statusPill} ${styles.statusPillSuccess}`;
                      } else if (diff < 0) {
                        badgeText = `🔴 Atrasado (${Math.abs(diff)}d)`;
                        badgeClass = `${styles.statusPill} ${styles.statusPillDanger}`;
                      } else if (diff === 0) {
                        badgeText = '🔴 Vence hoje';
                        badgeClass = `${styles.statusPill} ${styles.statusPillDanger}`;
                      } else if (diff <= 5) {
                        badgeText = `🟡 Vence em ${diff}d`;
                        badgeClass = `${styles.statusPill} ${styles.statusPillWarning}`;
                      }

                      return (
                        <tr key={item.id}>
                          <td style={{ fontWeight: 700, fontSize: '12px', whiteSpace: 'nowrap' }}>
                            Dia {String(item.dueDay).padStart(2, '0')}
                          </td>
                          <td style={{ fontSize: '11.5px' }}>
                            <strong>{item.service}</strong>
                          </td>
                          <td style={{ fontSize: '11.5px', fontWeight: 600 }}>{item.providerApi}</td>
                          <td style={{ fontSize: '11px', whiteSpace: 'nowrap' }}>{item.department}</td>
                          <td style={{ fontWeight: 700, fontSize: '11.5px', whiteSpace: 'nowrap' }}>
                            {item.monthlyCostBrl > 0
                              ? `R$ ${item.monthlyCostBrl.toFixed(2).replace('.', ',')}`
                              : item.costNote || 'Variável'}
                          </td>
                          <td>
                            <span className={badgeClass}>{badgeText}</span>
                          </td>
                          <td>
                            <button
                              type="button"
                              onClick={() => handleTogglePaid(item.id)}
                              className={isPaid ? styles.btnSecondary : styles.btnPrimary}
                              style={{ fontSize: '10.5px', padding: '4px 10px' }}
                            >
                              {isPaid ? 'Desfazer' : '✓ Marcar Pago'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        {/* =================================================================== */}
        {/* CARD 3: PRECIFICAÇÃO & DRE REAL                                     */}
        {/* =================================================================== */}
        <section className={styles.moduleCard}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenPricing(!openPricing)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>Precificação &amp; DRE Real</h2>
            </div>
            <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setOpenPricing(!openPricing)}
                className={`${styles.accordionToggleBtn} ${
                  openPricing ? styles.accordionToggleBtnOpen : ''
                }`}
                aria-label={openPricing ? 'Recolher' : 'Expandir'}
                title={openPricing ? 'Recolher' : 'Expandir'}
              >
                {openPricing ? '▴' : '▾'}
              </button>
            </div>
          </div>

          {openPricing && (
            <div className={styles.accordionBody} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className={styles.kpiGrid}>
                <div className={styles.kpiCard}>
                  <span className={styles.kpiLabel}>Amostras Dimona (#755-460-927)</span>
                  <div className={`${styles.kpiValue} ${styles.textDanger}`}>
                    - R$ {(flavioReport?.samplesPdSummary?.totalPdInvestment ?? 472.8).toFixed(2)}
                  </div>
                </div>
                <div className={styles.kpiCard}>
                  <span className={styles.kpiLabel}>Receita Bruta (Clientes)</span>
                  <div className={styles.kpiValue}>
                    R$ {(flavioReport?.clientSalesSummary?.grossRevenue ?? 0).toFixed(2)}
                  </div>
                </div>
                <div className={styles.kpiCard}>
                  <span className={styles.kpiLabel}>Lucro Operacional (Clientes)</span>
                  <div className={`${styles.kpiValue} ${styles.textSuccess}`}>
                    R$ {(flavioReport?.clientSalesSummary?.netOperationalProfit ?? 0).toFixed(2)}
                  </div>
                </div>
                <div className={styles.kpiCard}>
                  <span className={styles.kpiLabel}>Saldo Consolidado</span>
                  <div className={styles.kpiValue}>
                    R$ {(flavioReport?.consolidatedBalance ?? -472.8).toFixed(2)}
                  </div>
                </div>
              </div>

              <div className={styles.innerCard} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div className={styles.decisionTitle}>
                  Simulador Unit Economics{pilot ? ` — ${pilot.code}` : ''}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
                  <label className={styles.innerCardCompact}>
                    <div className={styles.kpiLabel}>Custo Base PoD (R$)</div>
                    <input
                      type="number"
                      step="0.10"
                      value={sampleCost}
                      onChange={(e) => setSampleCost(Number(e.target.value) || 0)}
                      className={styles.inputField}
                      style={{ marginTop: '4px' }}
                    />
                  </label>
                  <label className={styles.innerCardCompact}>
                    <div className={styles.kpiLabel}>Margem Bruta (%)</div>
                    <input
                      type="number"
                      min="10"
                      max="90"
                      value={sampleMargin}
                      onChange={(e) => setSampleMargin(Number(e.target.value) || 10)}
                      className={styles.inputField}
                      style={{ marginTop: '4px' }}
                    />
                  </label>
                  <div className={styles.innerCardCompact}>
                    <div className={styles.kpiLabel}>Preço Vitrine</div>
                    <div className={styles.kpiValue}>R$ {salePrice.toFixed(2)}</div>
                  </div>
                  <div className={styles.innerCardCompact}>
                    <div className={styles.kpiLabel}>Lucro Líquido / Peça</div>
                    <div className={`${styles.kpiValue} ${styles.textSuccess}`}>
                      R$ {netProfit.toFixed(2)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* =================================================================== */}
        {/* CARD 4 · FISCAL & NF-E (BLING ERP — OPERAÇÃO DIÁRIA DO FINANCEIRO)  */}
        {/* =================================================================== */}
        <section className={styles.moduleCard}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenFiscal(!openFiscal)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>
                Fiscal &amp; NF-e (Bling ERP)
              </h2>
            </div>

            <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
              <span
                className={`${styles.statusPill} ${
                  blingConnected ? styles.statusPillSuccess : ''
                }`}
              >
                {blingConnected
                  ? `Bling Conectado · ${blingNfes.length} NF-e(s)`
                  : 'Bling Desconectado (TI)'}
              </span>
              <button
                type="button"
                onClick={() => setOpenFiscal(!openFiscal)}
                className={`${styles.accordionToggleBtn} ${
                  openFiscal ? styles.accordionToggleBtnOpen : ''
                }`}
                aria-label={openFiscal ? 'Recolher' : 'Expandir'}
              >
                {openFiscal ? '▴' : '▾'}
              </button>
            </div>
          </div>

          {openFiscal && (
            <div className={styles.accordionBody}>
              {!blingConnected ? (
                <div className={`${styles.innerCard} ${styles.flexRowBetween}`} style={{ flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <div className={styles.decisionTitle}>Integração Bling ERP v3 ainda não autorizada</div>
                    <div className={styles.textMutedSmall} style={{ marginTop: '3px' }}>
                      A conexão técnica OAuth 2.0 é ativada no <strong>Depto 03 · Arquitetura &amp; TI</strong> (Armando). Assim que conectada, todas as emissões e DANFEs aparecem aqui para o Financeiro.
                    </div>
                  </div>
                  <Link href="/admin/arquitetura" className={styles.btnPrimary} style={{ textDecoration: 'none' }}>
                    Abrir Depto 03 · Arquitetura &amp; TI ↗
                  </Link>
                </div>
              ) : (
                <div className={styles.flexColStack} style={{ gap: '14px' }}>
                  <div className={`${styles.innerCard} ${styles.flexRowBetween}`} style={{ flexWrap: 'wrap', gap: '8px' }}>
                    <div>
                      <div className={styles.decisionTitle}>
                        Emissor Fiscal Ativo — {blingCompany || 'AVA Sem Limites'} (MEI · CRT 4)
                      </div>
                      <div className={styles.textMutedSmall} style={{ marginTop: '2px' }}>
                        Operação diária sob responsabilidade do <strong>Depto 02 · Financeiro</strong>. Ao emitir a NF-e, o pedido libera automaticamente para estamparia no <strong>Depto 04 · Produção</strong>.
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={blingLoading}
                      onClick={fetchBlingFiscal}
                      className={styles.btnOutline}
                    >
                      {blingLoading ? 'Atualizando...' : 'Atualizar NF-es do Bling'}
                    </button>
                  </div>

                  {blingError && (
                    <div className={`${styles.alertBanner} ${styles.alertBannerError}`} style={{ margin: 0 }}>
                      {blingError}
                    </div>
                  )}

                  {/* Fila de Pedidos Aguardando NF-e */}
                  {(() => {
                    const pendingNfeOrders = (wfState?.liveOrders || []).filter(
                      (o) => o.productionStep === '1_AGUARDANDO_NFE'
                    );
                    return (
                      <div className={`${styles.innerCard} ${styles.flexColStack}`}>
                        <div className={styles.flexRowBetween}>
                          <span className={styles.decisionTitle}>
                            Fila de Pedidos Aguardando NF-e ({pendingNfeOrders.length})
                          </span>
                          <Link href="/admin/producao" className={styles.textMutedSmall}>
                            Ver Esteira no Depto 04 ↗
                          </Link>
                        </div>

                        {pendingNfeOrders.length === 0 ? (
                          <span className={styles.textMutedSmall}>
                            Nenhum pedido aguardando emissão de NF-e no momento.
                          </span>
                        ) : (
                          <div className={styles.flexColStack} style={{ gap: '8px' }}>
                            {pendingNfeOrders.map((ord) => {
                              const ordAny = ord as any;
                              return (
                                <div
                                  key={ord.id}
                                  className={styles.innerRowItem}
                                  style={{ flexWrap: 'wrap', gap: '8px', padding: '10px', background: '#FFFFFF', border: '1px solid rgba(0,0,0,0.1)' }}
                                >
                                  <div>
                                    <strong style={{ fontSize: '12px' }}>{ord.orderCode}</strong> ·{' '}
                                    <span style={{ fontSize: '12px' }}>{ord.customerName}</span>
                                    <div className={styles.textMutedSmall}>
                                      {ord.productTitle} — {ord.garmentModel} ({ord.color} · {ord.size}) × {ord.qty} un. · R$ {Number(ord.salePrice || 0).toFixed(2)}
                                    </div>
                                    {ordAny.nfeNumber && (
                                      <div className={styles.textSuccess} style={{ fontSize: '11px', marginTop: '2px' }}>
                                        NF-e #{ordAny.nfeNumber} ({ordAny.nfeStatus || 'Gerada no Bling'})
                                      </div>
                                    )}
                                  </div>

                                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                                    <button
                                      type="button"
                                      disabled={blingLoading}
                                      onClick={() => handleEmitOrderNfe(ord, false)}
                                      className={styles.btnOutline}
                                      style={{ fontSize: '11px', padding: '5px 10px' }}
                                    >
                                      Criar Rascunho NF-e
                                    </button>
                                    <button
                                      type="button"
                                      disabled={blingLoading}
                                      onClick={() => handleEmitOrderNfe(ord, true)}
                                      className={styles.btnPrimary}
                                      style={{ fontSize: '11px', padding: '5px 10px' }}
                                    >
                                      Emitir NF-e (SEFAZ)
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Tabela de NF-es no Bling */}
                  <div className={styles.innerCard}>
                    <div className={styles.decisionTitle} style={{ marginBottom: '10px' }}>
                      Últimas Notas Fiscais (NF-e Modelo 55 · Bling)
                    </div>
                    {blingNfes.length === 0 ? (
                      <div className={styles.textMutedSmall}>
                        Nenhuma NF-e encontrada no Bling ainda.
                      </div>
                    ) : (
                      <div className={styles.tableWrapper}>
                        <table className={styles.dataTable}>
                          <thead>
                            <tr>
                              <th>Número / Série</th>
                              <th>Emissão</th>
                              <th>Cliente</th>
                              <th>Valor</th>
                              <th>Situação</th>
                              <th>Documentos</th>
                            </tr>
                          </thead>
                          <tbody>
                            {blingNfes.map((nf) => (
                              <tr key={nf.id}>
                                <td>
                                  <strong>#{nf.numero}</strong> <span className={styles.textMutedSmall}>Série {nf.serie}</span>
                                </td>
                                <td>{nf.dataEmissao ? nf.dataEmissao.slice(0, 16) : '—'}</td>
                                <td>{nf.contatoNome}</td>
                                <td>R$ {nf.valorNota.toFixed(2)}</td>
                                <td>
                                  <span
                                    className={`${styles.statusPill} ${
                                      nf.situacao === 5 || nf.situacao === 6 ? styles.statusPillSuccess : ''
                                    }`}
                                  >
                                    {nf.situacaoLabel}
                                  </span>
                                </td>
                                <td>
                                  <div style={{ display: 'flex', gap: '8px' }}>
                                    {nf.linkDanfe && (
                                      <a href={nf.linkDanfe} target="_blank" rel="noreferrer" className={styles.textPrimaryBold}>
                                        DANFE ↗
                                      </a>
                                    )}
                                    {nf.linkXml && (
                                      <a href={nf.linkXml} target="_blank" rel="noreferrer" className={styles.textMutedSmall}>
                                        XML ↗
                                      </a>
                                    )}
                                    {!nf.linkDanfe && !nf.linkXml && <span className={styles.textMutedSmall}>—</span>}
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* =================================================================== */}
        {/* CARD 5 · FLUXO DE CAIXA REAL & TERMÔMETRO TETO MEI (R$ 81.000/ANO)  */}
        {/* =================================================================== */}
        <CashflowCard onNotify={showToast} />

        {/* =================================================================== */}
        {/* CARD 6 · DR. COUNTER — CONTADOR & CFO IA (SOB DEMANDA)              */}
        {/* =================================================================== */}
        <DrCounterCard />
      </main>
    </div>
  );
}
