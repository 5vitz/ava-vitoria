'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import AdminHeader from '../AdminHeader';
import SiteLockControl from '../SiteLockControl';
import styles from '../admin-cockpit.module.css';

interface ArquiteturaClientProps {
  initialIsLocked: boolean;
  initialPassword: string;
}

interface BlingStatusData {
  envConfigured: boolean;
  connected: boolean;
  redirectUri: string;
  companyName: string | null;
  companyCnpj: string | null;
  connectedAt: string | null;
  expiresAt: string | null;
  tokenExpired: boolean;
}

const SALES_CHANNELS = [
  { name: '01. Vitrine Oficial AVA (E-commerce Próprio)', category: 'Canal Soberano D2C', commission: '0% (Gateway ~3,5%)', status: 'Ativo · Balenciaga 9:16' },
  { name: '02. Instagram Shopping & Vitrine Meta', category: 'Social Commerce', commission: '0% (Checkout Site)', status: 'Feed XML Homologado' },
  { name: '03. WhatsApp Venda Assistida', category: 'Conversacional', commission: '0% (PIX Direto)', status: 'Ativo · Sócio Gustavo' },
  { name: '04. TikTok Shop Brasil', category: 'Social Video Commerce', commission: '6% + Taxa Fixa', status: 'Em Preparação' },
  { name: '05. Mercado Livre (Moda & Streetwear)', category: 'Marketplace Nacional', commission: '12% a 16%', status: 'Via Bling ERP' },
  { name: '06. Shopee Oficial Brasil', category: 'Marketplace Nacional', commission: '14% a 20%', status: 'Sob Demanda (Bling)' },
  { name: '07. Google Shopping (Merchant Center)', category: 'Busca Intenção Compradora', commission: 'CPC', status: 'Feed XML Ativo' },
  { name: '08. Pinterest Shopping (Lookbook 9:16)', category: 'Descoberta Visual', commission: '0% Orgânico', status: '9:16 Nativo' },
  { name: '09. Amazon Brasil (Vestuário)', category: 'Marketplace Global', commission: '12% a 15%', status: 'Fase LTDA' },
  { name: '10. B2B Corporativo', category: 'Atacado Corporativo', commission: 'Margem 40%+', status: 'Pronto no Admin' },
];

export default function ArquiteturaClient({
  initialIsLocked,
  initialPassword,
}: ArquiteturaClientProps) {
  // Todos os cards nascem recolhidos por padrão
  const [openPortaria, setOpenPortaria] = useState(false);
  const [openInfra, setOpenInfra] = useState(false);
  const [openCanais, setOpenCanais] = useState(false);

  const [blingStatus, setBlingStatus] = useState<BlingStatusData | null>(null);
  const [blingBusy, setBlingBusy] = useState(false);
  const [blingNotice, setBlingNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [mpStatus, setMpStatus] = useState<{
    configured: boolean;
    isSandbox: boolean;
    modeLabel: string;
    webhookUrl: string;
  } | null>(null);
  const [mpBusy, setMpBusy] = useState(false);
  const [mpInlineNotice, setMpInlineNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchBlingStatus = useCallback(async () => {
    try {
      const [blingRes, mpRes] = await Promise.all([
        fetch('/api/bling/auth?action=status', { cache: 'no-store' }),
        fetch('/api/mercadopago/status?action=status', { cache: 'no-store' }),
      ]);
      const data = await blingRes.json();
      if (data.success && data.status) {
        setBlingStatus(data.status);
      }
      const mpData = await mpRes.json();
      if (mpData.success && mpData.status) {
        setMpStatus(mpData.status);
      }
    } catch {
      // Silencioso
    }
  }, []);

  const handleTestMercadoPago = async () => {
    setMpBusy(true);
    setBlingNotice(null);
    setMpInlineNotice(null);
    try {
      const res = await fetch('/api/mercadopago/status?action=test', { cache: 'no-store' });
      const data = await res.json();
      if (data.status) setMpStatus(data.status);
      if (data.success) {
        const msg = `Mercado Pago respondeu OK · Conta: ${data.account?.nickname || data.account?.email || data.account?.id}`;
        setBlingNotice({ type: 'success', text: msg });
        setMpInlineNotice({ type: 'success', text: msg });
      } else {
        const msg = data.error || 'Token Mercado Pago não validado.';
        setBlingNotice({ type: 'error', text: msg });
        setMpInlineNotice({ type: 'error', text: msg });
      }
    } catch {
      const msg = 'Erro ao testar token do Mercado Pago.';
      setBlingNotice({ type: 'error', text: msg });
      setMpInlineNotice({ type: 'error', text: msg });
    } finally {
      setMpBusy(false);
    }
  };

  useEffect(() => {
    fetchBlingStatus();
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const blingParam = params.get('bling');
      const msgParam = params.get('msg');
      if (blingParam === 'connected') {
        setOpenInfra(true);
        setBlingNotice({
          type: 'success',
          text: 'Bling ERP v3 conectado com sucesso via OAuth 2.0! Operação fiscal liberada no Depto 02 · Financeiro.',
        });
        window.history.replaceState({}, '', '/admin/arquitetura');
      } else if (blingParam === 'error') {
        setOpenInfra(true);
        setBlingNotice({
          type: 'error',
          text: msgParam || 'Falha na autenticação OAuth 2.0 com o Bling.',
        });
        window.history.replaceState({}, '', '/admin/arquitetura');
      }
    }
  }, [fetchBlingStatus]);

  const handleTestBling = async () => {
    setBlingBusy(true);
    setBlingNotice(null);
    try {
      const res = await fetch('/api/bling/auth?action=test', { cache: 'no-store' });
      const data = await res.json();
      if (data.status) setBlingStatus(data.status);
      if (data.success) {
        setBlingNotice({
          type: 'success',
          text: `API v3 Bling respondeu OK · Empresa: ${data.companyName || 'AVA Sem Limites'}${data.companyCnpj ? ` (${data.companyCnpj})` : ''}`,
        });
      } else {
        setBlingNotice({ type: 'error', text: data.error || 'Falha ao testar API Bling.' });
      }
    } catch {
      setBlingNotice({ type: 'error', text: 'Erro de rede ao testar conexão com o Bling.' });
    } finally {
      setBlingBusy(false);
    }
  };

  const handleDisconnectBling = async () => {
    if (!window.confirm('Desconectar a integração OAuth 2.0 do Bling?')) return;
    setBlingBusy(true);
    setBlingNotice(null);
    try {
      const res = await fetch('/api/bling/auth?action=disconnect', { cache: 'no-store' });
      const data = await res.json();
      if (data.status) setBlingStatus(data.status);
      setBlingNotice({ type: 'success', text: data.message || 'Bling desconectado.' });
    } catch {
      setBlingNotice({ type: 'error', text: 'Erro ao desconectar Bling.' });
    } finally {
      setBlingBusy(false);
    }
  };

  return (
    <div className={styles.adminLayout}>
      <AdminHeader />

      <main className={styles.mainContainer}>
        <div className={styles.deptModuleHeader}>
          <h1 className={styles.moduleTitle}>Depto 03 · Arquitetura &amp; TI</h1>
          <span className={styles.partnerOwnerBadge}>Titular: Armando</span>
        </div>

        {blingNotice && (
          <div
            className={`${styles.alertBanner} ${
              blingNotice.type === 'success' ? styles.alertBannerSuccess : styles.alertBannerError
            }`}
          >
            {blingNotice.text}
          </div>
        )}

        {/* =================================================================== */}
        {/* CARD 1 · PORTARIA DA LOJA (ABRIR / FECHAR SITE COM SENHA)           */}
        {/* =================================================================== */}
        <section className={styles.moduleCard}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenPortaria(!openPortaria)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>
                Portaria da Loja — Abrir / Fechar Site com Senha
              </h2>
            </div>

            <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
              <span
                className={`${styles.statusPill} ${
                  initialIsLocked ? '' : styles.statusPillSuccess
                }`}
              >
                {initialIsLocked ? 'Fechada (Com Senha)' : 'Aberta ao Público'}
              </span>
              <button
                type="button"
                onClick={() => setOpenPortaria(!openPortaria)}
                className={`${styles.accordionToggleBtn} ${
                  openPortaria ? styles.accordionToggleBtnOpen : ''
                }`}
                aria-label={openPortaria ? 'Recolher' : 'Expandir'}
              >
                {openPortaria ? '▴' : '▾'}
              </button>
            </div>
          </div>

          {openPortaria && (
            <div className={styles.accordionBody}>
              <SiteLockControl
                initialIsLocked={initialIsLocked}
                initialPassword={initialPassword}
              />
            </div>
          )}
        </section>

        {/* =================================================================== */}
        {/* CARD 2 · INFRAESTRUTURA, VPS CONTABO & BANCO DE DADOS               */}
        {/* =================================================================== */}
        <section className={styles.moduleCard}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenInfra(!openInfra)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>
                Infraestrutura, VPS Contabo &amp; Banco de Dados
              </h2>
            </div>

            <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
              <span className={`${styles.statusPill} ${styles.statusPillSuccess}`}>
                avasemlimites.com.br · HTTPS
              </span>
              <button
                type="button"
                onClick={() => setOpenInfra(!openInfra)}
                className={`${styles.accordionToggleBtn} ${
                  openInfra ? styles.accordionToggleBtnOpen : ''
                }`}
                aria-label={openInfra ? 'Recolher' : 'Expandir'}
              >
                {openInfra ? '▴' : '▾'}
              </button>
            </div>
          </div>

          {openInfra && (
            <div className={styles.accordionBody}>
              <div className={styles.moduleGrid2Cols}>
                <div className={styles.innerCard}>
                  <div className={styles.decisionTitle} style={{ marginBottom: '10px' }}>
                    Servidor de Produção (VPS Contabo)
                  </div>
                  <div className={styles.flexColStack}>
                    <div className={styles.innerRowItem}>
                      <span className={styles.textMutedSmall}>Servidor / IP</span>
                      <span className={styles.textPrimaryBold}>Contabo Cloud VPS (31.220.102.2)</span>
                    </div>
                    <div className={styles.innerRowItem}>
                      <span className={styles.textMutedSmall}>Domínio / SSL</span>
                      <span className={`${styles.textPrimaryBold} ${styles.textSuccess}`}>
                        https://avasemlimites.com.br (Let&apos;s Encrypt)
                      </span>
                    </div>
                    <div className={styles.innerRowItem}>
                      <span className={styles.textMutedSmall}>Processo Node.js</span>
                      <span className={`${styles.textPrimaryBold} ${styles.textSuccess}`}>
                        PM2: ava-vitoria (Porta 3000)
                      </span>
                    </div>
                    <div className={styles.innerRowItem}>
                      <span className={styles.textMutedSmall}>Deploy Automatizado</span>
                      <span className={styles.textPrimaryBold}>
                        scripts/deploy.sh (Inteligente · Soberania Genera)
                      </span>
                    </div>
                  </div>
                </div>

                <div className={styles.innerCard}>
                  <div className={styles.decisionTitle} style={{ marginBottom: '10px' }}>
                    Banco Relacional &amp; Arquitetura IA
                  </div>
                  <div className={styles.flexColStack}>
                    <div className={styles.innerRowItem}>
                      <span className={styles.textMutedSmall}>Banco de Dados</span>
                      <span className={styles.textPrimaryBold}>PostgreSQL Nativo (ACID Compliant)</span>
                    </div>
                    <div className={styles.innerRowItem}>
                      <span className={styles.textMutedSmall}>Camada ORM</span>
                      <span className={`${styles.textPrimaryBold} ${styles.textSuccess}`}>
                        Prisma Client (@prisma/adapter-pg)
                      </span>
                    </div>
                    <div className={styles.innerRowItem}>
                      <span className={styles.textMutedSmall}>Motor IA Unificado</span>
                      <span className={styles.textPrimaryBold}>Google Gemini 3.5 Flash-Lite</span>
                    </div>
                    <div className={styles.innerRowItem}>
                      <span className={styles.textMutedSmall}>Indexação GEO / Agentes</span>
                      <a
                        href="/llms.txt"
                        target="_blank"
                        rel="noreferrer"
                        className={`${styles.textPrimaryBold} ${styles.textSuccess}`}
                      >
                        /llms.txt (Ativo) ↗
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              {/* Sub-card · Conexão Técnica Bling ERP API v3 (OAuth 2.0) */}
              <div className={`${styles.innerCard} ${styles.flexColStack}`} style={{ marginTop: '14px' }}>
                <div className={styles.flexRowBetween} style={{ flexWrap: 'wrap', gap: '8px' }}>
                  <div>
                    <div className={styles.decisionTitle}>
                      Integração Bling ERP v3 — Conexão Técnica OAuth 2.0
                    </div>
                    <div className={styles.textMutedSmall} style={{ marginTop: '2px' }}>
                      Arquitetura &amp; autenticação mantidas pelo Depto 03 · Arquitetura &amp; TI · Operação diária de NF-e no{' '}
                      <Link href="/admin/financeiro" className={styles.textPrimaryBold}>
                        Depto 02 · Financeiro (Flávio) ↗
                      </Link>
                    </div>
                  </div>
                  <span
                    className={`${styles.statusPill} ${
                      blingStatus?.connected ? styles.statusPillSuccess : ''
                    }`}
                  >
                    {blingStatus?.connected
                      ? `Conectado${blingStatus.companyName ? ` · ${blingStatus.companyName}` : ''}`
                      : blingStatus?.envConfigured
                      ? 'Credenciais no .env · Aguardando Autorização'
                      : 'Desconectado (Configure .env)'}
                  </span>
                </div>

                <div className={styles.moduleGrid2Cols}>
                  <div className={styles.innerRowItem}>
                    <span className={styles.textMutedSmall}>Redirect URI ativo</span>
                    <span className={styles.textPrimaryBold} style={{ fontSize: '11.5px' }}>
                      {blingStatus?.redirectUri || 'http://localhost:3000/api/bling/callback'}
                    </span>
                  </div>
                  <div className={styles.innerRowItem}>
                    <span className={styles.textMutedSmall}>Empresa / CNPJ</span>
                    <span className={styles.textPrimaryBold}>
                      {blingStatus?.companyName
                        ? `${blingStatus.companyName}${blingStatus.companyCnpj ? ` · ${blingStatus.companyCnpj}` : ''}`
                        : 'Autorize o OAuth para sincronizar'}
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <a
                    href="/api/bling/auth?action=connect"
                    className={styles.btnPrimary}
                    style={{ textDecoration: 'none' }}
                  >
                    {blingStatus?.connected ? 'Reconectar Bling (OAuth 2.0)' : 'Conectar Bling (OAuth 2.0)'}
                  </a>

                  {blingStatus?.connected && (
                    <>
                      <button
                        type="button"
                        disabled={blingBusy}
                        onClick={handleTestBling}
                        className={styles.btnOutline}
                      >
                        {blingBusy ? 'Testando...' : 'Testar Conexão API v3'}
                      </button>
                      <button
                        type="button"
                        disabled={blingBusy}
                        onClick={handleDisconnectBling}
                        className={styles.btnOutline}
                      >
                        Desconectar
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Sub-card · Conexão Técnica Mercado Pago (Checkout Pro · PIX & Cartão) */}
              <div className={`${styles.innerCard} ${styles.flexColStack}`} style={{ marginTop: '14px' }}>
                <div className={styles.flexRowBetween} style={{ flexWrap: 'wrap', gap: '8px' }}>
                  <div>
                    <div className={styles.decisionTitle}>
                      Gateway de Pagamento — Mercado Pago (Checkout Pro · PIX &amp; Cartão)
                    </div>
                    <div className={styles.textMutedSmall} style={{ marginTop: '2px' }}>
                      Recebimento instantâneo · Webhook automático injeta vendas pagas na esteira fiscal do{' '}
                      <Link href="/admin/financeiro" className={styles.textPrimaryBold}>
                        Depto 02 · Financeiro ↗
                      </Link>
                    </div>
                  </div>
                  <span
                    className={`${styles.statusPill} ${
                      mpStatus?.configured ? styles.statusPillSuccess : ''
                    }`}
                  >
                    {mpStatus?.modeLabel || 'Verificando token...'}
                  </span>
                </div>

                <div className={styles.moduleGrid2Cols}>
                  <div className={styles.innerRowItem}>
                    <span className={styles.textMutedSmall}>Webhook Oficial</span>
                    <span className={styles.textPrimaryBold} style={{ fontSize: '11.5px' }}>
                      {mpStatus?.webhookUrl || 'https://avasemlimites.com.br/api/webhooks/mercadopago'}
                    </span>
                  </div>
                  <div className={styles.innerRowItem}>
                    <span className={styles.textMutedSmall}>Chave no .env</span>
                    <span className={styles.textPrimaryBold}>
                      {mpStatus?.configured
                        ? 'MERCADOPAGO_ACCESS_TOKEN (Ativo)'
                        : 'Aguardando MERCADOPAGO_ACCESS_TOKEN'}
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <button
                    type="button"
                    disabled={mpBusy}
                    onClick={handleTestMercadoPago}
                    className={mpStatus?.configured ? styles.btnPrimary : styles.btnOutline}
                  >
                    {mpBusy ? 'Testando...' : 'Testar Token Mercado Pago'}
                  </button>

                  {mpInlineNotice && (
                    <span
                      className={`${styles.statusPill} ${
                        mpInlineNotice.type === 'success' ? styles.statusPillSuccess : ''
                      }`}
                      style={
                        mpInlineNotice.type === 'error'
                          ? {
                              background: 'rgba(220, 38, 38, 0.12)',
                              borderColor: 'rgba(220, 38, 38, 0.55)',
                              color: '#991B1B',
                            }
                          : undefined
                      }
                    >
                      {mpInlineNotice.text}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* =================================================================== */}
        {/* CARD 3 · ARQUITETURA DOS 10 CANAIS DE VENDAS NACIONAIS              */}
        {/* =================================================================== */}
        <section className={styles.moduleCard}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenCanais(!openCanais)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>
                Arquitetura dos 10 Canais de Vendas Nacionais
              </h2>
            </div>

            <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
              <span className={styles.statusPill}>10 Canais</span>
              <button
                type="button"
                onClick={() => setOpenCanais(!openCanais)}
                className={`${styles.accordionToggleBtn} ${
                  openCanais ? styles.accordionToggleBtnOpen : ''
                }`}
                aria-label={openCanais ? 'Recolher' : 'Expandir'}
              >
                {openCanais ? '▴' : '▾'}
              </button>
            </div>
          </div>

          {openCanais && (
            <div className={styles.accordionBody}>
              <div className={styles.tableWrapper}>
                <table className={styles.dataTable}>
                  <thead>
                    <tr>
                      <th>Canal de Venda</th>
                      <th>Categoria</th>
                      <th>Comissão / Taxa</th>
                      <th>Status de Integração</th>
                    </tr>
                  </thead>
                  <tbody>
                    {SALES_CHANNELS.map((ch) => (
                      <tr key={ch.name}>
                        <td>
                          <strong>{ch.name}</strong>
                        </td>
                        <td>{ch.category}</td>
                        <td>{ch.commission}</td>
                        <td>
                          <span className={styles.statusPill}>{ch.status}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
