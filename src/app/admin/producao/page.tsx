'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import AdminHeader from '../AdminHeader';
import styles from '../admin-cockpit.module.css';
import { WorkflowPersistentState, LivePipelineOrder } from '@/lib/workflowState';
import { ProductGridItem, buildDimonaOrderPayload } from '@/lib/productGrid';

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

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 6500);
  };

  const fetchData = useCallback(async () => {
    try {
      const [wfRes, gridRes] = await Promise.all([
        fetch('/api/admin/workflow', { cache: 'no-store' }),
        fetch('/api/admin/product-grid', { cache: 'no-store' }),
      ]);
      const wfData = await wfRes.json();
      if (wfData.success && wfData.state) {
        setWfState(wfData.state);
      }
      const gridData = await gridRes.json();
      if (gridData.success && Array.isArray(gridData.items)) {
        setGridItems(gridData.items);
      }
    } catch {
      // Silencioso
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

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
                        <th>Obra / Modelo</th>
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
                            <div style={{ display: 'flex', gap: '6px' }}>
                              <a
                                href={it.designFrontUrl}
                                target="_blank"
                                rel="noreferrer"
                                className={styles.executiveHeaderBtn}
                                style={{ textDecoration: 'none' }}
                              >
                                Arte 300 DPI
                              </a>
                              <a
                                href={it.mockupFrontUrl}
                                target="_blank"
                                rel="noreferrer"
                                className={styles.executiveHeaderBtn}
                                style={{ textDecoration: 'none' }}
                              >
                                Guia Fábrica
                              </a>
                              <button
                                type="button"
                                onClick={() => setInspectJsonItem(it)}
                                className={styles.executiveHeaderBtn}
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
                    <span className={styles.statusPill}>
                      Aguardando assinatura Bling + e-CNPJ A1
                    </span>
                  </div>
                  <div className={styles.innerRowItem}>
                    <span className={styles.textMutedSmall}>Amostras Homologadas</span>
                    <Link href="/admin/diretoria" className={styles.textPrimaryBold}>
                      Lote #755-460-927 em Arquivados ↗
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
