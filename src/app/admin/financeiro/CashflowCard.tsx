'use client';

import React, { useState, useEffect, useCallback } from 'react';
import styles from '../admin-cockpit.module.css';
import type { CashflowSnapshot, ManualEntryType } from '@/lib/cashflowEngine';

const MANUAL_CATEGORIES = [
  'Aporte de Sócio',
  'Amostras / P&D Dimona',
  'Guia DAS MEI',
  'Venda Assistida (PIX Direto)',
  'Estorno / Devolução (CDC)',
  'Tráfego Pago / Marketing',
  'Despesa Operacional',
];

function formatBrl(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export default function CashflowCard({ onNotify }: { onNotify?: (msg: string) => void }) {
  const [open, setOpen] = useState(false);

  const now = new Date();
  const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const defaultDate = now.toISOString().slice(0, 10);

  const [monthKey, setMonthKey] = useState(defaultMonth);
  const [snapshot, setSnapshot] = useState<CashflowSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Formulário de Lançamento Avulso
  const [showAddForm, setShowAddForm] = useState(false);
  const [entryType, setEntryType] = useState<ManualEntryType>('SAIDA');
  const [entryDate, setEntryDate] = useState(defaultDate);
  const [entryCategory, setEntryCategory] = useState(MANUAL_CATEGORIES[1]);
  const [entryDescription, setEntryDescription] = useState('');
  const [entryAmount, setEntryAmount] = useState('');
  const [countsMei, setCountsMei] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchSnapshot = useCallback(async (targetMonth: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/financeiro/fluxo-caixa?month=${encodeURIComponent(targetMonth)}`, {
        cache: 'no-store',
      });
      const data = await res.json();
      if (data.success && data.snapshot) {
        setSnapshot(data.snapshot);
      } else {
        setError(data.error || 'Erro ao carregar Fluxo de Caixa.');
      }
    } catch {
      setError('Erro de conexão ao consultar Fluxo de Caixa.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSnapshot(monthKey);
  }, [monthKey, fetchSnapshot]);

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryDescription.trim() || !entryAmount) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/financeiro/fluxo-caixa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ADD_ENTRY',
          month: monthKey,
          type: entryType,
          date: entryDate,
          category: entryCategory,
          description: entryDescription.trim(),
          amountBrl: Number(entryAmount.replace(',', '.')),
          countsTowardMeiRevenue: entryType === 'ENTRADA' ? countsMei : false,
        }),
      });
      const data = await res.json();
      if (data.success && data.snapshot) {
        setSnapshot(data.snapshot);
        setEntryDescription('');
        setEntryAmount('');
        setShowAddForm(false);
        onNotify?.(data.message || 'Lançamento salvo no Fluxo de Caixa.');
      } else {
        setError(data.error || 'Falha ao salvar lançamento.');
      }
    } catch {
      setError('Erro de conexão ao salvar lançamento.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEntry = async (id: string) => {
    if (!window.confirm('Remover este lançamento manual do Fluxo de Caixa?')) return;
    try {
      const res = await fetch('/api/financeiro/fluxo-caixa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'DELETE_ENTRY', month: monthKey, id }),
      });
      const data = await res.json();
      if (data.success && data.snapshot) {
        setSnapshot(data.snapshot);
        onNotify?.(data.message || 'Lançamento removido.');
      }
    } catch {
      setError('Erro ao remover lançamento.');
    }
  };

  const summary = snapshot?.summary;
  const mei = snapshot?.meiThermometer;

  const meiBarColor =
    mei?.status === 'EXCEDIDO' || mei?.status === 'TRANSICAO_LTDA'
      ? '#DC2626'
      : mei?.status === 'ATENCAO'
      ? '#D97706'
      : '#16A34A';

  return (
    <section className={styles.moduleCard}>
      <div className={styles.accordionHeaderBar} onClick={() => setOpen(!open)}>
        <div className={styles.accordionTitleGroup}>
          <h2 className={styles.cardHeadingNoBorder}>
            Fluxo de Caixa Real &amp; Termômetro Teto MEI
          </h2>
        </div>

        <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
          <span
            className={`${styles.statusPill} ${
              summary && summary.netBalanceBrl >= 0 ? styles.statusPillSuccess : ''
            }`}
          >
            {summary
              ? `Saldo ${monthKey}: ${formatBrl(summary.netBalanceBrl)} · MEI ${mei?.usedPercent.toFixed(1)}%`
              : 'Calculando...'}
          </span>
          <button
            type="button"
            onClick={() => setOpen(!open)}
            className={`${styles.accordionToggleBtn} ${open ? styles.accordionToggleBtnOpen : ''}`}
            aria-label={open ? 'Recolher' : 'Expandir'}
          >
            {open ? '▴' : '▾'}
          </button>
        </div>
      </div>

      {open && (
        <div className={styles.accordionBody}>
          <div className={styles.flexColStack} style={{ gap: '14px' }}>
            {/* Barra de Controle: Mês + Atualizar + Novo Lançamento */}
            <div className={`${styles.innerCard} ${styles.flexRowBetween}`} style={{ flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <label style={{ fontSize: '12px', fontWeight: 600 }}>
                  Competência:
                  <input
                    type="month"
                    value={monthKey}
                    onChange={(e) => setMonthKey(e.target.value || defaultMonth)}
                    className={styles.inputField}
                    style={{ marginLeft: '8px', width: 'auto', display: 'inline-block', padding: '5px 8px' }}
                  />
                </label>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => fetchSnapshot(monthKey)}
                  className={styles.btnOutline}
                >
                  {loading ? 'Atualizando...' : 'Atualizar Caixa'}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowAddForm(!showAddForm)}
                className={showAddForm ? styles.btnOutline : styles.btnPrimary}
              >
                {showAddForm ? 'Fechar Formulário' : '+ Lançamento Avulso'}
              </button>
            </div>

            {error && (
              <div className={`${styles.alertBanner} ${styles.alertBannerError}`} style={{ margin: 0 }}>
                {error}
              </div>
            )}

            {/* Formulário de Lançamento Avulso */}
            {showAddForm && (
              <form
                onSubmit={handleAddEntry}
                className={styles.innerCard}
                style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}
              >
                <div className={styles.decisionTitle}>Registrar Lançamento Avulso no Caixa Real</div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                    gap: '8px',
                  }}
                >
                  <select
                    value={entryType}
                    onChange={(e) => setEntryType(e.target.value as ManualEntryType)}
                    className={styles.inputField}
                  >
                    <option value="SAIDA">Saída (Despesa / Pagamento)</option>
                    <option value="ENTRADA">Entrada (Receita / Aporte)</option>
                  </select>
                  <input
                    type="date"
                    value={entryDate}
                    onChange={(e) => setEntryDate(e.target.value)}
                    className={styles.inputField}
                  />
                  <select
                    value={entryCategory}
                    onChange={(e) => setEntryCategory(e.target.value)}
                    className={styles.inputField}
                  >
                    {MANUAL_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="Valor (R$)"
                    value={entryAmount}
                    onChange={(e) => setEntryAmount(e.target.value)}
                    className={styles.inputField}
                    required
                  />
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <input
                    type="text"
                    placeholder="Descrição (ex.: Lote Amostras Dimona #755-460-927, Guia DAS dez/2026)"
                    value={entryDescription}
                    onChange={(e) => setEntryDescription(e.target.value)}
                    className={styles.inputField}
                    style={{ flex: 1, minWidth: '240px' }}
                    required
                  />
                  {entryType === 'ENTRADA' && (
                    <label style={{ fontSize: '11.5px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <input
                        type="checkbox"
                        checked={countsMei}
                        onChange={(e) => setCountsMei(e.target.checked)}
                      />
                      Contabilizar no Teto MEI
                    </label>
                  )}
                  <button type="submit" disabled={saving} className={styles.btnPrimary}>
                    {saving ? 'Salvando...' : 'Salvar Lançamento'}
                  </button>
                </div>
              </form>
            )}

            {/* Termômetro do Teto MEI (R$ 81.000/ano) */}
            {mei && (
              <div className={styles.innerCard} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div className={styles.flexRowBetween} style={{ flexWrap: 'wrap', gap: '6px' }}>
                  <div>
                    <div className={styles.decisionTitle}>
                      Termômetro Teto MEI ({mei.year}) — Limite R$ 81.000,00 / ano
                    </div>
                    <div className={styles.textMutedSmall} style={{ marginTop: '2px' }}>
                      {mei.statusLabel} · Tolerância +20% (desenquadramento): {formatBrl(mei.toleranceLimitBrl)}
                    </div>
                  </div>
                  <span className={styles.statusPill}>
                    {formatBrl(mei.grossRevenueYtdBrl)} / {formatBrl(mei.annualLimitBrl)} ({mei.usedPercent.toFixed(1)}%)
                  </span>
                </div>

                <div
                  style={{
                    width: '100%',
                    height: '10px',
                    background: 'rgba(0,0,0,0.08)',
                    borderRadius: '2px',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${Math.min(100, Math.max(0, mei.usedPercent))}%`,
                      height: '100%',
                      background: meiBarColor,
                      transition: 'width 0.3s ease',
                    }}
                  />
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                    gap: '8px',
                    fontSize: '11.5px',
                  }}
                >
                  <div>
                    <span className={styles.textMutedSmall}>Saldo Livre no Teto:</span>{' '}
                    <strong>{formatBrl(mei.remainingBrl)}</strong>
                  </div>
                  <div>
                    <span className={styles.textMutedSmall}>Média Mensal Real:</span>{' '}
                    <strong>{formatBrl(mei.monthlyAverageBrl)}</strong>
                  </div>
                  <div>
                    <span className={styles.textMutedSmall}>Projeção Anual:</span>{' '}
                    <strong>{formatBrl(mei.projectedAnnualBrl)}</strong>
                  </div>
                </div>
              </div>
            )}

            {/* 4 KPIs do Mês */}
            {summary && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
                  gap: '10px',
                }}
              >
                <div className={styles.innerCardCompact}>
                  <div className={styles.kpiLabel}>Entradas Reais ({monthKey})</div>
                  <div className={`${styles.kpiValue} ${styles.textSuccess}`}>
                    {formatBrl(summary.totalInflowsBrl)}
                  </div>
                  <div className={styles.textMutedSmall} style={{ marginTop: '3px' }}>
                    {summary.paidOrdersCount} venda(s) MP ({formatBrl(summary.grossSalesBrl)}) + avulsas ({formatBrl(summary.manualInflowsBrl)})
                  </div>
                </div>

                <div className={styles.innerCardCompact}>
                  <div className={styles.kpiLabel}>Saídas Reais (PoD + Taxas + Fixos)</div>
                  <div className={styles.kpiValue}>{formatBrl(summary.totalOutflowsBrl)}</div>
                  <div className={styles.textMutedSmall} style={{ marginTop: '3px' }}>
                    Dimona {formatBrl(summary.dimonaPodCostBrl)} · Taxas MP {formatBrl(summary.mpFeesBrl)} · Fixos pagos {formatBrl(summary.fixedCostsPaidBrl)}
                  </div>
                </div>

                <div className={styles.innerCardCompact}>
                  <div className={styles.kpiLabel}>Saldo Líquido do Mês</div>
                  <div
                    className={`${styles.kpiValue} ${
                      summary.netBalanceBrl >= 0 ? styles.textSuccess : ''
                    }`}
                    style={summary.netBalanceBrl < 0 ? { color: '#991B1B' } : undefined}
                  >
                    {formatBrl(summary.netBalanceBrl)}
                  </div>
                  <div className={styles.textMutedSmall} style={{ marginTop: '3px' }}>
                    Margem de Contribuição vendas: {formatBrl(summary.contributionMarginBrl)}
                  </div>
                </div>

                <div className={styles.innerCardCompact}>
                  <div className={styles.kpiLabel}>Custos Fixos Previstos / Mês</div>
                  <div className={styles.kpiValue}>{formatBrl(summary.fixedCostsPlannedBrl)}</div>
                  <div className={styles.textMutedSmall} style={{ marginTop: '3px' }}>
                    Fonte: Matriz de Custo Operacional (Card 1)
                  </div>
                </div>
              </div>
            )}

            {/* Extrato Unificado */}
            <div className={styles.innerCard}>
              <div className={styles.decisionTitle} style={{ marginBottom: '10px' }}>
                Extrato Consolidado — {monthKey} ({snapshot?.entries.length || 0} movimentações)
              </div>

              {!snapshot || snapshot.entries.length === 0 ? (
                <div className={styles.textMutedSmall}>
                  Nenhuma movimentação registrada em {monthKey} ainda. Assim que um pedido for pago no Mercado Pago, um custo fixo for marcado como pago na Matriz ou um lançamento avulso for incluído, ele aparece aqui automaticamente.
                </div>
              ) : (
                <div className={styles.tableWrapper}>
                  <table className={styles.dataTable}>
                    <thead>
                      <tr>
                        <th>Data</th>
                        <th>Tipo</th>
                        <th>Categoria</th>
                        <th>Descrição</th>
                        <th>Valor</th>
                        <th>Ação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {snapshot.entries.map((row) => (
                        <tr key={row.id}>
                          <td>{row.date}</td>
                          <td>
                            <span
                              className={`${styles.statusPill} ${
                                row.type === 'ENTRADA' ? styles.statusPillSuccess : ''
                              }`}
                            >
                              {row.type === 'ENTRADA' ? '+ Entrada' : '− Saída'}
                            </span>
                          </td>
                          <td>{row.category}</td>
                          <td>{row.description}</td>
                          <td
                            style={{
                              fontWeight: 600,
                              color: row.type === 'ENTRADA' ? '#166534' : '#991B1B',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {row.type === 'ENTRADA' ? '+' : '−'} {formatBrl(row.amountBrl)}
                          </td>
                          <td>
                            {row.deletable ? (
                              <button
                                type="button"
                                onClick={() => handleDeleteEntry(row.id)}
                                className={styles.btnOutline}
                                style={{ fontSize: '11px', padding: '3px 8px', color: '#991B1B' }}
                              >
                                Excluir
                              </button>
                            ) : (
                              <span className={styles.textMutedSmall}>Auto</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
