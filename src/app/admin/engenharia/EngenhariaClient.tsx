'use client';

import React, { useState } from 'react';
import AdminHeader from '../AdminHeader';
import SiteLockControl from '../SiteLockControl';
import styles from '../admin-cockpit.module.css';

interface EngenhariaClientProps {
  initialIsLocked: boolean;
  initialPassword: string;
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

export default function EngenhariaClient({
  initialIsLocked,
  initialPassword,
}: EngenhariaClientProps) {
  // Todos os cards nascem recolhidos por padrão
  const [openPortaria, setOpenPortaria] = useState(false);
  const [openInfra, setOpenInfra] = useState(false);
  const [openCanais, setOpenCanais] = useState(false);

  return (
    <div className={styles.adminLayout}>
      <AdminHeader />

      <main className={styles.mainContainer}>
        <div className={styles.deptModuleHeader}>
          <h1 className={styles.moduleTitle}>Depto 03 · Arquitetura &amp; TI</h1>
          <span className={styles.partnerOwnerBadge}>Titular: Armando</span>
        </div>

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
