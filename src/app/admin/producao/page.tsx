'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import AdminHeader from '../AdminHeader';
import styles from '../admin-cockpit.module.css';
import { WorkflowPersistentState, LivePipelineOrder } from '@/lib/workflowState';
import { ProductGridItem, buildDimonaOrderPayload } from '@/lib/productGrid';
import { setRuntimeDimonaSkuTable } from '@/lib/dimonaSkuCatalog';

interface DimonaSkuStatusState {
  source: 'planilha_atualizada' | 'base_padrao';
  updatedAt: string | null;
  fileName: string;
  totalSkus: number;
  modelsCount: number;
  hasBackup: boolean;
  backupDate: string | null;
}

interface DimonaSkuAuditState {
  compatible: boolean;
  blockReason?: string;
  warnings: string[];
  fileName: string;
  headerRowNumber: number;
  detectedColumns: {
    sku?: string;
    nome?: string;
    estilo?: string;
    cor?: string;
    tamanho?: string;
  };
  currentTotalSkus: number;
  parsedTotalSkus: number;
  parsedModelsCount: number;
  addedCount: number;
  changedCount: number;
  removedCount: number;
  addedSample: Array<{ model: string; color: string; size: string; sku: string }>;
  changedSample: Array<{ model: string; color: string; size: string; sku: string; oldSku?: string }>;
  removedSample: Array<{ model: string; color: string; size: string; sku: string }>;
  impactedGridProducts: Array<{
    productCode: string;
    title: string;
    affectedSku: string;
    reason: 'REMOVIDO' | 'ALTERADO';
  }>;
}

const PRODUCTION_PHASES: Array<{
  key: LivePipelineOrder['productionStep'];
  label: string;
  next?: LivePipelineOrder['productionStep'];
  nextLabel?: string;
}> = [
  {
    key: '1_AGUARDANDO_NFE',
    label: '1 · Aguardando NF-e (Bling)',
    next: '2_SILK_HD_PRODUCAO',
    nextLabel: 'Enviar p/ Dimona',
  },
  {
    key: '2_SILK_HD_PRODUCAO',
    label: '2 · Em Estamparia (Dimona)',
    next: '3_CONTROLE_QUALIDADE',
    nextLabel: 'Controle de Qualidade',
  },
  {
    key: '3_CONTROLE_QUALIDADE',
    label: '3 · Controle de Qualidade',
    next: '4_PRONTO_NA_DOCA',
    nextLabel: 'Pronto na Doca',
  },
  {
    key: '4_PRONTO_NA_DOCA',
    label: '4 · Aguardando Coleta',
    next: '5_COLETADO_SAC',
    nextLabel: 'Coletado ➔ SAC',
  },
];

export default function ProducaoPage() {
  // Todos os cards nascem recolhidos por padrão (padrão oficial dos 8 departamentos)
  const [openEsteira, setOpenEsteira] = useState(false);
  const [openGrade, setOpenGrade] = useState(false);
  const [openIntegracoes, setOpenIntegracoes] = useState(false);

  const [wfState, setWfState] = useState<WorkflowPersistentState | null>(null);
  const [gridItems, setGridItems] = useState<ProductGridItem[]>([]);
  const [inspectJsonItem, setInspectJsonItem] = useState<ProductGridItem | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Consulta rápida de pedido na API v2 da Dimona
  const [dimonaOrderQuery, setDimonaOrderQuery] = useState('');
  const [dimonaQueryLoading, setDimonaQueryLoading] = useState(false);
  const [dimonaQueryResult, setDimonaQueryResult] = useState<any>(null);

  // Importador & Auditor de Planilha de SKUs Dimona (.xlsx / .csv)
  const [skuStatus, setSkuStatus] = useState<DimonaSkuStatusState | null>(null);
  const [selectedSkuFile, setSelectedSkuFile] = useState<File | null>(null);
  const [skuAuditReport, setSkuAuditReport] = useState<DimonaSkuAuditState | null>(null);
  const [skuBusy, setSkuBusy] = useState(false);
  const [skuError, setSkuError] = useState<string | null>(null);

  // Status ao vivo da integração Bling (conexão gerida no Depto 03 · TI · operação fiscal no Depto 02 · Financeiro)
  const [blingStatus, setBlingStatus] = useState<{
    connected: boolean;
    companyName?: string | null;
  } | null>(null);

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 6500);
  };

  const fetchData = useCallback(async () => {
    try {
      const [wfRes, gridRes, skuRes, blingRes] = await Promise.all([
        fetch('/api/admin/workflow', { cache: 'no-store' }),
        fetch('/api/admin/product-grid', { cache: 'no-store' }),
        fetch('/api/admin/dimona-skus', { cache: 'no-store' }),
        fetch('/api/bling/auth?action=status', { cache: 'no-store' }),
      ]);
      const wfData = await wfRes.json();
      if (wfData.success && wfData.state) {
        setWfState(wfData.state);
      }
      const gridData = await gridRes.json();
      if (gridData.success && Array.isArray(gridData.items)) {
        setGridItems(gridData.items);
      }
      const skuData = await skuRes.json();
      if (skuData.success) {
        if (skuData.status) setSkuStatus(skuData.status);
        if (skuData.table) setRuntimeDimonaSkuTable(skuData.table);
      }
      const blingData = await blingRes.json();
      if (blingData.success && blingData.status) {
        setBlingStatus({
          connected: Boolean(blingData.status.connected),
          companyName: blingData.status.companyName || null,
        });
      }
    } catch {
      // Silencioso
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleAuditSpreadsheet = async (file: File) => {
    setSelectedSkuFile(file);
    setSkuError(null);
    setSkuAuditReport(null);
    setSkuBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('mode', 'audit');
      const res = await fetch('/api/admin/dimona-skus', { method: 'POST', body: fd });
      const data = await res.json();
      if (data.report) {
        setSkuAuditReport(data.report);
      } else {
        setSkuError(data.error || 'Falha ao auditar planilha.');
      }
    } catch {
      setSkuError('Erro de conexão ao auditar planilha.');
    } finally {
      setSkuBusy(false);
    }
  };

  const handleApplySpreadsheet = async () => {
    if (!selectedSkuFile || !skuAuditReport?.compatible) return;
    setSkuBusy(true);
    setSkuError(null);
    try {
      const fd = new FormData();
      fd.append('file', selectedSkuFile);
      fd.append('mode', 'apply');
      const res = await fetch('/api/admin/dimona-skus', { method: 'POST', body: fd });
      const data = await res.json();
      if (!data.success) {
        setSkuError(data.error || 'Atualização bloqueada.');
        return;
      }
      if (data.status) setSkuStatus(data.status);
      setSkuAuditReport(null);
      setSelectedSkuFile(null);
      await fetchData();
      showToast(data.message || 'Catálogo de SKUs Dimona atualizado com sucesso.');
    } catch {
      setSkuError('Erro de conexão ao aplicar atualização.');
    } finally {
      setSkuBusy(false);
    }
  };

  const handleRollbackSkus = async () => {
    if (!window.confirm('Restaurar a versão anterior da tabela de SKUs Dimona?')) return;
    setSkuBusy(true);
    setSkuError(null);
    try {
      const res = await fetch('/api/admin/dimona-skus', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'ROLLBACK' }),
      });
      const data = await res.json();
      if (!data.success) {
        setSkuError(data.error || 'Falha ao restaurar backup.');
        return;
      }
      if (data.status) setSkuStatus(data.status);
      await fetchData();
      showToast(data.message || 'Backup anterior restaurado com sucesso.');
    } catch {
      setSkuError('Erro ao restaurar backup.');
    } finally {
      setSkuBusy(false);
    }
  };

  const handleAdvanceStep = async (
    orderId: string,
    nextStep: LivePipelineOrder['productionStep']
  ) => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/workflow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ADVANCE_PRODUCTION_STEP',
          orderId,
          nextStep,
        }),
      });
      const data = await res.json();
      if (data.success && data.state) {
        setWfState(data.state);
        showToast(data.message || 'Status do pedido atualizado.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleQueryDimonaOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = dimonaOrderQuery.trim();
    if (!id) return;
    setDimonaQueryLoading(true);
    setDimonaQueryResult(null);
    try {
      const res = await fetch(
        `/api/logistics/tracking?orderId=${encodeURIComponent(id)}`,
        { cache: 'no-store' }
      );
      const data = await res.json();
      setDimonaQueryResult(data);
    } catch {
      setDimonaQueryResult({ success: false, error: 'Falha ao consultar API Dimona.' });
    } finally {
      setDimonaQueryLoading(false);
    }
  };

  const liveOrders = wfState?.liveOrders || [];
  const activeProductionOrders = liveOrders.filter(
    (o) =>
      o.productionStep !== '5_COLETADO_SAC' &&
      o.productionStep !== '6_ENTREGUE_ARQUIVADO'
  );

  return (
    <div className={styles.adminLayout}>
      <AdminHeader />

      <main className={styles.mainContainer}>
        {/* Cabeçalho padronizado exatamente igual aos outros 7 departamentos */}
        <div className={styles.deptModuleHeader}>
          <h1 className={styles.moduleTitle}>Depto 04 · Produção &amp; Fornecedores</h1>
          <span className={styles.partnerOwnerBadge}>Titular: Armando</span>
        </div>

        {feedback && (
          <div className={`${styles.alertBanner} ${styles.alertBannerSuccess}`}>
            {feedback}
          </div>
        )}

        {/* =================================================================== */}
        {/* CARD 1 · ESTEIRA DE PRODUÇÃO — PEDIDOS NA FÁBRICA (DIMONA)          */}
        {/* =================================================================== */}
        <section className={styles.moduleCard}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenEsteira(!openEsteira)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>
                Esteira de Produção — Pedidos na Fábrica ({activeProductionOrders.length})
              </h2>
            </div>

            <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
              <span className={styles.statusPill}>
                {activeProductionOrders.length === 0
                  ? 'Sem pedidos ativos'
                  : `${activeProductionOrders.length} em andamento`}
              </span>
              <button
                type="button"
                onClick={() => setOpenEsteira(!openEsteira)}
                className={`${styles.accordionToggleBtn} ${
                  openEsteira ? styles.accordionToggleBtnOpen : ''
                }`}
                aria-label={openEsteira ? 'Recolher' : 'Expandir'}
              >
                {openEsteira ? '▴' : '▾'}
              </button>
            </div>
          </div>

          {openEsteira && (
            <div className={styles.accordionBody}>
              {activeProductionOrders.length === 0 ? (
                <div className={styles.innerCard}>
                  <p className={styles.textBodySmall} style={{ margin: 0 }}>
                    Nenhum pedido em produção no momento. O gatilho é disparado automaticamente quando uma venda é aprovada na loja: <strong>Venda Site ➔ NF-e Bling ➔ Envio Dimona (POST /api/v2/order) ➔ Acompanhamento por Fases</strong>.
                  </p>
                </div>
              ) : (
                <div className={styles.autoGridCards}>
                  {PRODUCTION_PHASES.map((phase) => {
                    const phaseOrders = activeProductionOrders.filter(
                      (o) => o.productionStep === phase.key
                    );
                    return (
                      <div key={phase.key} className={`${styles.innerCard} ${styles.flexColStack}`}>
                        <div className={styles.flexRowBetween}>
                          <span className={styles.decisionTitle}>{phase.label}</span>
                          <span className={styles.statusPill}>{phaseOrders.length}</span>
                        </div>

                        {phaseOrders.length === 0 ? (
                          <span className={styles.textMutedSmall}>Vazio nesta fase.</span>
                        ) : (
                          phaseOrders.map((ord) => (
                            <div
                              key={ord.id}
                              style={{
                                padding: '10px',
                                background: '#FFFFFF',
                                border: '1px solid rgba(0,0,0,0.12)',
                                borderRadius: '3px',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '6px',
                              }}
                            >
                              <div className={styles.flexRowBetween}>
                                <strong style={{ fontSize: '12px' }}>{ord.orderCode}</strong>
                                <span style={{ fontSize: '11px', color: '#424245' }}>
                                  {ord.qty} un.
                                </span>
                              </div>
                              <div style={{ fontSize: '11.5px', color: '#1D1D1F' }}>
                                {ord.productTitle} — {ord.garmentModel} ({ord.color} · {ord.size})
                              </div>
                              <div style={{ fontSize: '11px', color: '#6E6E73' }}>
                                Cliente: {ord.customerName}
                              </div>
                              {phase.key === '1_AGUARDANDO_NFE' && (
                                <div style={{ fontSize: '11px' }}>
                                  {(ord as any).nfeNumber ? (
                                    <span className={styles.textSuccess}>
                                      NF-e #{(ord as any).nfeNumber} ({(ord as any).nfeStatus || 'Emitida no Bling'})
                                    </span>
                                  ) : (
                                    <Link href="/admin/financeiro" className={styles.textMutedSmall}>
                                      Aguardando emissão fiscal no Depto 02 · Financeiro ↗
                                    </Link>
                                  )}
                                </div>
                              )}
                              {phase.next && (
                                <button
                                  type="button"
                                  disabled={loading}
                                  onClick={() => handleAdvanceStep(ord.id, phase.next!)}
                                  className={styles.btnPrimary}
                                  style={{ padding: '4px 10px', fontSize: '11px' }}
                                >
                                  {phase.nextLabel} ➔
                                </button>
                              )}
                            </div>
                          ))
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
        {/* CARD 2 · GRADE TÉCNICA PRONTA P/ FÁBRICA (FONTE: DEPTO 07)          */}
        {/* =================================================================== */}
        <section className={styles.moduleCard}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenGrade(!openGrade)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>
                Grade Técnica Pronta p/ Fábrica — Fonte: Depto 07 ({gridItems.length} SKUs)
              </h2>
            </div>

            <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
              <Link
                href="/admin/marketing"
                className={styles.btnSecondary}
                style={{ padding: '4px 10px', fontSize: '11px' }}
              >
                Abrir Depto 07 ↗
              </Link>
              {gridItems.length > 0 && (
                <button
                  type="button"
                  onClick={async (e) => {
                    e.stopPropagation();
                    if (
                      !window.confirm(
                        `Excluir todos os ${gridItems.length} SKUs da Grade Técnica (e limpar arquivos vinculados no Cloudflare R2)?`
                      )
                    ) {
                      return;
                    }
                    try {
                      const res = await fetch('/api/admin/product-grid', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ action: 'CLEAR_GRID_ITEMS' }),
                      });
                      const data = await res.json();
                      if (res.ok && data.success) {
                        setGridItems([]);
                        setInspectJsonItem(null);
                      }
                    } catch {
                      // Silencioso
                    }
                  }}
                  className={styles.executiveHeaderBtn}
                  style={{
                    color: '#991B1B',
                    borderColor: 'rgba(185, 28, 28, 0.35)',
                    background: '#FEF2F2',
                  }}
                  title="Apaga todos os SKUs da Grade Técnica para refazer o teste do zero"
                >
                  Limpar Grade ×
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpenGrade(!openGrade)}
                className={`${styles.accordionToggleBtn} ${
                  openGrade ? styles.accordionToggleBtnOpen : ''
                }`}
                aria-label={openGrade ? 'Recolher' : 'Expandir'}
              >
                {openGrade ? '▴' : '▾'}
              </button>
            </div>
          </div>

          {openGrade && (
            <div className={styles.accordionBody}>
              {gridItems.length === 0 ? (
                <div className={styles.innerCard}>
                  <p className={styles.textBodySmall} style={{ margin: 0 }}>
                    Nenhuma grade técnica recebida do Depto 07 ainda. Assim que o Tripoint gerar a Grade no Studio do Depto 07, os SKUs oficiais Dimona (12 dígitos) + Arte 300 DPI + Mockup Guia de Fábrica aparecem aqui prontos para disparo automático.
                  </p>
                </div>
              ) : (
                <div className={styles.tableWrapper}>
                  <table className={styles.dataTable}>
                    <thead>
                      <tr>
                        <th>Arte / Modelo</th>
                        <th>Cor · Tam</th>
                        <th>SKU Dimona (Oficial)</th>
                        <th>Cód. AVA</th>
                        <th>Arquivos &amp; JSON</th>
                      </tr>
                    </thead>
                    <tbody>
                      {gridItems.map((it) => (
                        <tr key={it.id}>
                          <td>
                            <strong>{it.artworkTitle}</strong> ({it.artworkCode})
                            <div style={{ fontSize: '11px', color: '#6E6E73' }}>
                              {it.productName}
                            </div>
                          </td>
                          <td>
                            {it.colorName} · <strong>{it.size}</strong>
                          </td>
                          <td>
                            <code style={{ fontSize: '11.5px' }}>{it.dimonaSkuId}</code>
                          </td>
                          <td>
                            <code style={{ fontSize: '11px' }}>{it.avaCode}</code>
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                              <a
                                href={it.designFrontUrl}
                                target="_blank"
                                rel="noreferrer"
                                className={styles.executiveHeaderBtn}
                                style={{ textDecoration: 'none' }}
                              >
                                {it.designBackUrl ? 'Arte Frente' : 'Arte 300 DPI'}
                              </a>
                              {it.designBackUrl && (
                                <a
                                  href={it.designBackUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className={styles.executiveHeaderBtn}
                                  style={{ textDecoration: 'none' }}
                                >
                                  Arte Costas
                                </a>
                              )}
                              <a
                                href={it.mockupFrontUrl}
                                target="_blank"
                                rel="noreferrer"
                                className={styles.executiveHeaderBtn}
                                style={{ textDecoration: 'none' }}
                              >
                                {it.mockupBackUrl ? 'Guia Frente' : 'Guia Fábrica'}
                              </a>
                              {it.mockupBackUrl && (
                                <a
                                  href={it.mockupBackUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className={styles.executiveHeaderBtn}
                                  style={{ textDecoration: 'none' }}
                                >
                                  Guia Costas
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setInspectJsonItem(it);
                                  const payload = buildDimonaOrderPayload({
                                    orderId: 'AVA-PEDIDO-EXEMPLO',
                                    customerName: 'Cliente AVA Sem Limites',
                                    customerDocument: '00000000000',
                                    customerEmail: 'cliente@exemplo.com.br',
                                    address: {
                                      name: 'Cliente AVA',
                                      street: 'Rua Sete de Setembro',
                                      number: '474',
                                      neighborhood: 'Centro',
                                      city: 'Vitória',
                                      state: 'ES',
                                      zipcode: '29015000',
                                      phone: '27999725757',
                                    },
                                    items: [{ gridItem: it, qty: 1 }],
                                  });
                                  const blob = new Blob([JSON.stringify(payload, null, 2)], {
                                    type: 'application/json;charset=utf-8',
                                  });
                                  const blobUrl = URL.createObjectURL(blob);
                                  window.open(blobUrl, '_blank', 'noopener,noreferrer');
                                  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
                                }}
                                className={styles.executiveHeaderBtn}
                                title="Abre o JSON oficial da Dimona formatado em uma nova guia"
                              >
                                JSON Dimona
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {inspectJsonItem && (
                <div className={styles.innerCard} style={{ marginTop: '12px' }}>
                  <div className={styles.flexRowBetween} style={{ marginBottom: '8px' }}>
                    <strong>
                      Payload Oficial POST /api/v2/order — {inspectJsonItem.avaCode}
                    </strong>
                    <button
                      type="button"
                      onClick={() => setInspectJsonItem(null)}
                      className={styles.btnSecondary}
                      style={{ padding: '2px 8px', fontSize: '11px' }}
                    >
                      Fechar ×
                    </button>
                  </div>
                  <pre className={styles.jsonInspectorDrawer} style={{ margin: 0 }}>
                    {JSON.stringify(
                      buildDimonaOrderPayload({
                        orderId: 'AVA-PEDIDO-EXEMPLO',
                        customerName: 'Cliente AVA Sem Limites',
                        customerDocument: '00000000000',
                        customerEmail: 'cliente@exemplo.com.br',
                        address: {
                          name: 'Cliente AVA',
                          street: 'Rua Sete de Setembro',
                          number: '474',
                          neighborhood: 'Centro',
                          city: 'Vitória',
                          state: 'ES',
                          zipcode: '29015000',
                          phone: '27999725757',
                        },
                        items: [{ gridItem: inspectJsonItem, qty: 1 }],
                      }),
                      null,
                      2
                    )}
                  </pre>
                </div>
              )}
            </div>
          )}
        </section>

        {/* =================================================================== */}
        {/* CARD 3 · FORNECEDORES & INTEGRAÇÕES (DIMONA · BLING)                */}
        {/* =================================================================== */}
        <section className={styles.moduleCard}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenIntegracoes(!openIntegracoes)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>
                Fornecedores &amp; Integrações (Dimona · Bling ERP)
              </h2>
            </div>

            <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
              <span className={`${styles.statusPill} ${styles.statusPillSuccess}`}>
                Dimona API v2 Ativa
              </span>
              <button
                type="button"
                onClick={() => setOpenIntegracoes(!openIntegracoes)}
                className={`${styles.accordionToggleBtn} ${
                  openIntegracoes ? styles.accordionToggleBtnOpen : ''
                }`}
                aria-label={openIntegracoes ? 'Recolher' : 'Expandir'}
              >
                {openIntegracoes ? '▴' : '▾'}
              </button>
            </div>
          </div>

          {openIntegracoes && (
            <div className={styles.accordionBody}>
              <div className={styles.moduleGrid2Cols}>
                <div className={`${styles.innerCard} ${styles.flexColStack}`}>
                  <div className={styles.decisionTitle}>Dimona Dropsimples (Fábrica PoD)</div>
                  <div className={styles.innerRowItem}>
                    <span className={styles.textMutedSmall}>API REST v2</span>
                    <span className={`${styles.textPrimaryBold} ${styles.textSuccess}`}>
                      Conectada (admin.camisadimona.com.br/api/v2)
                    </span>
                  </div>
                  <div className={styles.innerRowItem}>
                    <span className={styles.textMutedSmall}>Webhook de Status</span>
                    <code style={{ fontSize: '11px' }}>
                      https://avasemlimites.com.br/api/webhooks/dimona
                    </code>
                  </div>
                  <div className={styles.innerRowItem}>
                    <span className={styles.textMutedSmall}>Catálogo Oficial SKUs</span>
                    <span className={styles.textPrimaryBold}>
                      Planilha Oficial Dimona Integrada (12 dígitos)
                    </span>
                  </div>

                  <form
                    onSubmit={handleQueryDimonaOrder}
                    style={{ display: 'flex', gap: '8px', marginTop: '6px' }}
                  >
                    <input
                      type="text"
                      value={dimonaOrderQuery}
                      onChange={(e) => setDimonaOrderQuery(e.target.value)}
                      placeholder="Consultar pedido Dimona (ex: 755460927)"
                      className={styles.formInput}
                    />
                    <button
                      type="submit"
                      disabled={dimonaQueryLoading}
                      className={styles.btnPrimary}
                      style={{ whiteSpace: 'nowrap' }}
                    >
                      {dimonaQueryLoading ? 'Consultando...' : 'Consultar'}
                    </button>
                  </form>

                  {dimonaQueryResult && (
                    <pre
                      className={styles.jsonInspectorDrawer}
                      style={{ margin: 0, maxHeight: '180px' }}
                    >
                      {JSON.stringify(dimonaQueryResult, null, 2)}
                    </pre>
                  )}
                </div>

                <div className={`${styles.innerCard} ${styles.flexColStack}`}>
                  <div className={styles.decisionTitle}>Bling ERP v3 (Fiscal &amp; NF-e)</div>
                  <div className={styles.innerRowItem}>
                    <span className={styles.textMutedSmall}>Papel no Fluxo</span>
                    <span className={styles.textPrimaryBold}>
                      Emissão automática de NF-e (Modelo 55) + Contabilidade
                    </span>
                  </div>
                  <div className={styles.innerRowItem}>
                    <span className={styles.textMutedSmall}>Status da Integração</span>
                    <span
                      className={`${styles.statusPill} ${
                        blingStatus?.connected ? styles.statusPillSuccess : ''
                      }`}
                    >
                      {blingStatus?.connected
                        ? `Conectado${blingStatus.companyName ? ` · ${blingStatus.companyName}` : ''}`
                        : 'Desconectado (Conectar no Depto 03 · TI)'}
                    </span>
                  </div>
                  <div className={styles.innerRowItem}>
                    <span className={styles.textMutedSmall}>Operação Fiscal Diária</span>
                    <Link href="/admin/financeiro" className={styles.textPrimaryBold}>
                      Depto 02 · Financeiro (Flávio) ↗
                    </Link>
                  </div>
                  <div className={styles.innerRowItem}>
                    <span className={styles.textMutedSmall}>Conexão Técnica OAuth</span>
                    <Link href="/admin/arquitetura" className={styles.textPrimaryBold}>
                      Depto 03 · Arquitetura &amp; TI ↗
                    </Link>
                  </div>
                  <div className={styles.innerRowItem}>
                    <span className={styles.textMutedSmall}>Amostras Homologadas</span>
                    <Link href="/admin/diretoria" className={styles.textPrimaryBold}>
                      Lote #755-460-927 na Central de Arquivos ↗
                    </Link>
                  </div>
                </div>
              </div>

              {/* Sub-card · Importador & Auditor Seguro da Planilha Oficial de SKUs Dimona */}
              <div className={`${styles.innerCard} ${styles.flexColStack}`} style={{ marginTop: '14px' }}>
                <div className={styles.flexRowBetween} style={{ flexWrap: 'wrap', gap: '8px' }}>
                  <div>
                    <div className={styles.decisionTitle}>
                      Catálogo de SKUs Dimona — Atualização Segura por Planilha (.xlsx / .csv)
                    </div>
                    <div className={styles.textMutedSmall} style={{ marginTop: '2px' }}>
                      {skuStatus
                        ? `${skuStatus.totalSkus} SKUs ativos em ${skuStatus.modelsCount} modelos · Fonte: ${skuStatus.fileName}${
                            skuStatus.updatedAt
                              ? ` (atualizado em ${new Date(skuStatus.updatedAt).toLocaleString('pt-BR')})`
                              : ''
                          }`
                        : 'Carregando status do catálogo...'}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <label
                      className={styles.btnPrimary}
                      style={{
                        cursor: skuBusy ? 'wait' : 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      {skuBusy ? 'Auditando...' : 'Subir Nova Planilha (.xlsx / .csv)'}
                      <input
                        type="file"
                        accept=".xlsx,.csv"
                        disabled={skuBusy}
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleAuditSpreadsheet(f);
                          e.currentTarget.value = '';
                        }}
                      />
                    </label>

                    {skuStatus?.hasBackup && (
                      <button
                        type="button"
                        disabled={skuBusy}
                        onClick={handleRollbackSkus}
                        className={styles.btnOutline}
                      >
                        Restaurar Backup Anterior
                      </button>
                    )}
                  </div>
                </div>

                {skuError && (
                  <div className={`${styles.alertBanner} ${styles.alertBannerError}`} style={{ margin: 0 }}>
                    {skuError}
                  </div>
                )}

                {skuAuditReport && (
                  <div
                    style={{
                      padding: '12px',
                      background: '#FFFFFF',
                      border: skuAuditReport.compatible
                        ? '1px solid rgba(0, 0, 0, 0.14)'
                        : '1px solid rgba(220, 38, 38, 0.55)',
                      borderRadius: '4px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                    }}
                  >
                    <div className={styles.flexRowBetween} style={{ flexWrap: 'wrap', gap: '8px' }}>
                      <strong style={{ fontSize: '12px' }}>
                        Pré-Auditoria (Dry-Run): {skuAuditReport.fileName}
                      </strong>
                      <span
                        className={`${styles.statusPill} ${
                          skuAuditReport.compatible ? styles.statusPillSuccess : ''
                        }`}
                        style={
                          !skuAuditReport.compatible
                            ? {
                                background: 'rgba(220, 38, 38, 0.12)',
                                borderColor: 'rgba(220, 38, 38, 0.55)',
                                color: '#991B1B',
                              }
                            : undefined
                        }
                      >
                        {skuAuditReport.compatible
                          ? 'Layout Compatível · Pronto p/ Aplicar'
                          : 'Incompatível · Aplicação Bloqueada'}
                      </span>
                    </div>

                    {skuAuditReport.blockReason && (
                      <div
                        style={{
                          padding: '8px 10px',
                          background: 'rgba(220, 38, 38, 0.08)',
                          border: '1px solid rgba(220, 38, 38, 0.35)',
                          borderRadius: '3px',
                          fontSize: '12px',
                          color: '#991B1B',
                        }}
                      >
                        {skuAuditReport.blockReason}
                      </div>
                    )}

                    {skuAuditReport.headerRowNumber > 0 && (
                      <div style={{ fontSize: '11.5px', color: '#424245' }}>
                        <strong>Cabeçalho detectado na linha {skuAuditReport.headerRowNumber}:</strong>{' '}
                        SKU ➔ <code>{skuAuditReport.detectedColumns.sku}</code> · Nome ➔{' '}
                        <code>{skuAuditReport.detectedColumns.nome}</code>
                        {skuAuditReport.detectedColumns.estilo ? (
                          <>
                            {' '}
                            · Estilo ➔ <code>{skuAuditReport.detectedColumns.estilo}</code>
                          </>
                        ) : null}{' '}
                        · Cor ➔ <code>{skuAuditReport.detectedColumns.cor}</code> · Tamanho ➔{' '}
                        <code>{skuAuditReport.detectedColumns.tamanho}</code>
                      </div>
                    )}

                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', fontSize: '11.5px' }}>
                      <span className={styles.statusPill}>
                        Lidos: {skuAuditReport.parsedTotalSkus} SKUs ({skuAuditReport.parsedModelsCount} modelos)
                      </span>
                      <span className={`${styles.statusPill} ${styles.statusPillSuccess}`}>
                        + {skuAuditReport.addedCount} Novos
                      </span>
                      <span className={styles.statusPill}>
                        ✏️ {skuAuditReport.changedCount} Alterados
                      </span>
                      <span className={styles.statusPill}>
                        − {skuAuditReport.removedCount} Removidos
                      </span>
                    </div>

                    {skuAuditReport.warnings.map((w, idx) => (
                      <div key={idx} style={{ fontSize: '11.5px', color: '#92400E' }}>
                        • {w}
                      </div>
                    ))}

                    {skuAuditReport.impactedGridProducts.length > 0 && (
                      <div
                        style={{
                          padding: '8px 10px',
                          background: '#FEF3C7',
                          border: '1px solid #F59E0B',
                          borderRadius: '3px',
                          fontSize: '11.5px',
                          color: '#78350F',
                        }}
                      >
                        <strong>Peças da sua Grade (Depto 07) impactadas:</strong>{' '}
                        {skuAuditReport.impactedGridProducts
                          .slice(0, 6)
                          .map((p) => `${p.productCode} (${p.affectedSku} — ${p.reason})`)
                          .join(' | ')}
                      </div>
                    )}

                    {(skuAuditReport.changedSample.length > 0 ||
                      skuAuditReport.addedSample.length > 0 ||
                      skuAuditReport.removedSample.length > 0) && (
                      <div style={{ fontSize: '11px', color: '#424245', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                        {skuAuditReport.changedSample.slice(0, 4).map((c, i) => (
                          <div key={`ch-${i}`}>
                            ✏️ <strong>{c.model}</strong> ({c.color} · {c.size}): <code>{c.oldSku}</code> ➔ <code>{c.sku}</code>
                          </div>
                        ))}
                        {skuAuditReport.addedSample.slice(0, 4).map((a, i) => (
                          <div key={`ad-${i}`}>
                            + <strong>{a.model}</strong> ({a.color} · {a.size}): <code>{a.sku}</code>
                          </div>
                        ))}
                        {skuAuditReport.removedSample.slice(0, 4).map((r, i) => (
                          <div key={`rm-${i}`}>
                            − <strong>{r.model}</strong> ({r.color} · {r.size}): <code>{r.sku}</code>
                          </div>
                        ))}
                      </div>
                    )}

                    <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        onClick={() => {
                          setSkuAuditReport(null);
                          setSelectedSkuFile(null);
                        }}
                        className={styles.btnOutline}
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={!skuAuditReport.compatible || skuBusy}
                        onClick={handleApplySpreadsheet}
                        className={styles.btnPrimary}
                      >
                        {skuBusy ? 'Aplicando...' : 'Aplicar Atualização (com Backup Automático)'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
