'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import AdminHeader from './AdminHeader';
import styles from './admin-cockpit.module.css';
import { WorkflowPersistentState } from '@/lib/workflowState';

export default function AdminCockpitClient() {
  const [wfState, setWfState] = useState<WorkflowPersistentState | null>(null);

  const fetchWorkflow = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/workflow', { cache: 'no-store' });
      const data = await res.json();
      if (data.success && data.state) {
        setWfState(data.state);
      }
    } catch (err) {
      console.error('Erro ao carregar estado unificado:', err);
    }
  }, []);

  useEffect(() => {
    fetchWorkflow();
  }, [fetchWorkflow]);

  const charter = wfState?.activeCharter;
  const pilot = wfState?.pilotPiece;
  const liveOrders = wfState?.liveOrders || [];
  const archivedClients = wfState?.archivedClientOrders || [];
  const archivedSamples = wfState?.archivedSampleOrders || [];

  const DEPARTMENTS_DATA = [
    {
      number: '01',
      title: 'Jurídico & Compliance',
      owner: 'Flávio',
      icon: '⚖️',
      desc: 'Fila de Registro Blockchain (.ots Bitcoin) das artes aprovadas, Contrato Social MEI ➔ LTDA, INPI e Dr. Lex.',
      href: '/admin/juridico',
      metric:
        pilot?.status === 'APPROVED_PENDING_BLOCKCHAIN'
          ? '1 Arte Aguardando Blockchain'
          : pilot?.blockchainTxId
          ? '1 Arte Registrada (.ots)'
          : '0 Pendências Blockchain',
      status:
        pilot?.status === 'APPROVED_PENDING_BLOCKCHAIN'
          ? '⚡ Ação Flávio: Registrar'
          : 'Fila Limpa',
    },
    {
      number: '02',
      title: 'Financeiro, Fiscal & ERP',
      owner: 'Flávio',
      icon: '💎',
      desc: 'Unit Economics (DRE Real), Precificação da Peça Única p/ Urna 4/4 e emissão do PDF "Vale uma NF-e" na Sala de Reuniões.',
      href: '/admin/financeiro',
      metric: `Amostras P&D: R$ 472,80`,
      status:
        pilot?.status === 'REGISTERED_ON_BLOCKCHAIN'
          ? '⚡ Ação Flávio: Precificar'
          : liveOrders.some((o) => !o.nfeAttachedInBoardroom)
          ? '⚡ Anexar Vale uma NF-e'
          : 'Contabilidade Real',
    },
    {
      number: '03',
      title: 'Arquitetura & TI',
      owner: 'Armando',
      icon: '📐',
      desc: 'Arquitetura de Sistemas, Next.js 16, PostgreSQL ACID, VPS Contabo, Design System, feeds XML/JSON e GEO (/llms.txt).',
      href: '/admin/engenharia',
      metric: 'VPS 31.220.102.2',
      status: 'Online · PM2 OK',
    },
    {
      number: '04',
      title: 'Produção & Fornecedores',
      owner: 'Armando',
      icon: '🏭',
      desc: 'Esteira Viva de Pedidos de Clientes até a Doca (Amostras Dimona #755-460-927 arquivadas na Diretoria).',
      href: '/admin/producao',
      metric: `${liveOrders.filter((o) => o.productionStep !== '5_COLETADO_SAC').length} Pedido(s) na Fábrica`,
      status:
        liveOrders.length > 0 ? '⚡ Em Fabricação PoD' : 'Esteira Limpa (0 Ativos)',
    },
    {
      number: '05',
      title: 'SAC',
      owner: 'Gustavo',
      icon: '💬',
      desc: 'Torre Logística Pós-Coleta (J&T/Intelipost), Entrega ao Cliente e Arquivamento na Diretoria (Pasta: Clientes).',
      href: '/admin/atendimento',
      metric: `${liveOrders.filter((o) => o.productionStep === '5_COLETADO_SAC').length} Entrega(s) Pós-Coleta`,
      status:
        liveOrders.some((o) => o.productionStep === '5_COLETADO_SAC')
          ? '⚡ Ação Gustavo: Entregar'
          : '0 Chamados Abertos',
    },
    {
      number: '06',
      title: 'Marketing de Vendas',
      owner: 'Gustavo',
      icon: '📈',
      desc: 'Relatório Inteligente da Diretoria (Mais Vendido / Menos Vendido), Simulador de Compra de Cliente e 10 Canais.',
      href: '/admin/vendas',
      metric: `${archivedClients.length} Venda(s) Concluída(s)`,
      status:
        pilot?.status === 'PUBLISHED_IN_STOREFRONT'
          ? '⚡ Pronto p/ Simular Compra'
          : 'Ciclo PDCA',
    },
    {
      number: '07',
      title: 'Marketing de Produto',
      owner: 'Tripoint',
      icon: '🚀',
      desc: 'PONTO DE PARTIDA (Fase 0): Os 5 Pilares da Coleção (Nome, Tema, Estética, Mensagem e Mix Dimona) e Vitrine Oficial.',
      href: '/admin/marketing',
      metric: charter ? `Coleção: ${charter.name}` : '1º Passo: Criar Coleção',
      status: !charter
        ? '⚡ Iniciar Fase 0 Aqui'
        : pilot?.status === 'PRICE_APPROVED'
        ? '⚡ Publicar na Vitrine'
        : charter.status === 'HOMOLOGADA_4_4'
        ? '✓ Coleção Homologada 4/4'
        : '⏳ Em Votação na Urna',
    },
    {
      number: '08',
      title: 'Atelier Criativo & Mídias',
      owner: 'Tripoint',
      icon: '🎨',
      desc: 'Criação da Peça Única com Matriz Canônica MDV (26 Chaves) & 300 DPI. Envia para Registro Blockchain no Jurídico.',
      href: '/admin/atelier',
      metric: pilot ? `Peça: ${pilot.code}` : 'MDV 26 Chaves · 300 DPI',
      status:
        charter?.status === 'HOMOLOGADA_4_4' && !pilot
          ? '⚡ Criar & Aprovar Peça Única'
          : pilot
          ? `✓ ${pilot.status}`
          : 'Aguarda Fase 0 (07)',
    },
  ];

  return (
    <div className={styles.adminLayout}>
      <AdminHeader />

      <main className={styles.mainContainer}>
        <section className={styles.deptsPanel}>
          <div className={styles.decisionQueueHeader}>
            <h2 className={styles.sectionHeading}>
              8 Departamentos Operacionais da Empresa (2 por Sócio)
            </h2>
            <div className={styles.flexRowStart}>
              <span className={styles.statusPill}>
                🧪 Amostras Arquivadas: {archivedSamples.length} (#755-460-927)
              </span>
              <span className={`${styles.statusPill} ${styles.statusPillSuccess}`}>
                👤 Pedidos de Clientes Arquivados: {archivedClients.length}
              </span>
            </div>
          </div>

          <div className={styles.deptGrid}>
            {DEPARTMENTS_DATA.map((dept) => (
              <Link key={dept.number} href={dept.href} className={styles.deptCard}>
                <div>
                  <div className={styles.deptCardTop}>
                    <span className={styles.deptNumber}>{dept.number}</span>
                    <span className={styles.partnerOwnerBadge}>
                      👤 Titular: {dept.owner}
                    </span>
                    <span className={styles.deptCardIcon}>{dept.icon}</span>
                  </div>
                  <h3 className={styles.deptTitle}>{dept.title}</h3>
                  <p className={styles.deptDesc}>{dept.desc}</p>
                </div>

                <div className={styles.deptMetrics}>
                  <span>{dept.metric}</span>
                  <span className={styles.textPrimaryBold}>{dept.status}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
