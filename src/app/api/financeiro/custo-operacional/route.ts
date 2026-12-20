import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdminSession } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

const COST_MATRIX_KEY = 'ava_custo_operacional_v4';

export type CostOrigin = 'ARMANDO_PESSOAL' | 'CONTA_PJ_AVA' | 'INCLUSO_VPS' | 'SEM_MENSALIDADE';

export interface OperationalCostItem {
  id: string;
  department: string;
  service: string;
  providerApi: string;
  agentsDemand: string;
  dueDay: number | null; // 1 a 31 (para Agenda de Pagamentos & Alertas)
  monthlyCostBrl: number;
  costNote?: string;
  origin: CostOrigin;
  status: 'ATIVO' | 'A_CONTRATAR' | 'SOB_DEMANDA' | 'STANDBY';
  paidMonths?: string[]; // Ex: ["2026-12"]
}

export const INITIAL_OPERATIONAL_COSTS: OperationalCostItem[] = [
  {
    id: 'dir-webrtc',
    department: '00 · Diretoria',
    service: 'Sala de Reuniões (Vídeo, Voz e Chat)',
    providerApi: 'WebRTC Nativo AVA (VPS Contabo)',
    agentsDemand: 'Porteiro de Pautas · 4 Sócios',
    dueDay: null,
    monthlyCostBrl: 0,
    costNote: 'Incluso na VPS Contabo',
    origin: 'INCLUSO_VPS',
    status: 'ATIVO',
    paidMonths: [],
  },
  {
    id: 'jur-blockchain',
    department: '01 · Jurídico',
    service: 'Registro Blockchain de Prompts & Contratos',
    providerApi: 'OpenTimestamps Bitcoin (API Própria)',
    agentsDemand: 'Certificados .ots',
    dueDay: null,
    monthlyCostBrl: 0,
    costNote: 'Sem mensalidade',
    origin: 'SEM_MENSALIDADE',
    status: 'ATIVO',
    paidMonths: [],
  },
  {
    id: 'jur-drlex',
    department: '01 · Jurídico',
    service: 'Assessoria Jurídica & Contábil IA',
    providerApi: 'Google Gemini 3 Flash (Hub IA)',
    agentsDemand: 'Dr. Lex (sob demanda)',
    dueDay: 10,
    monthlyCostBrl: 0,
    costNote: 'US$ 10/mês crédito gratuito',
    origin: 'CONTA_PJ_AVA',
    status: 'SOB_DEMANDA',
    paidMonths: [],
  },
  {
    id: 'fin-bling',
    department: '02 · Financeiro',
    service: 'Emissão NF-e 55 + Estoque + 10 Marketplaces',
    providerApi: 'Bling',
    agentsDemand: 'Fiscal, Estoque e Omnichannel',
    dueDay: 10,
    monthlyCostBrl: 89.0,
    origin: 'CONTA_PJ_AVA',
    status: 'A_CONTRATAR',
    paidMonths: [],
  },
  {
    id: 'fin-ecnpj',
    department: '02 · Financeiro',
    service: 'Certificado Digital e-CNPJ A1 (.pfx)',
    providerApi: 'Certificadora ICP-Brasil (Serasa / Soluti)',
    agentsDemand: 'Assinatura NF-e SEFAZ',
    dueDay: 15,
    monthlyCostBrl: 16.6,
    costNote: 'R$ 199/ano',
    origin: 'CONTA_PJ_AVA',
    status: 'A_CONTRATAR',
    paidMonths: [],
  },
  {
    id: 'fin-gateway',
    department: '02 · Financeiro',
    service: 'Gateway de Pagamento (PIX / Cartão)',
    providerApi: 'Mercado Pago / Asaas',
    agentsDemand: 'Checkout da Vitrine',
    dueDay: null,
    monthlyCostBrl: 0,
    costNote: '~3,5% por venda',
    origin: 'SEM_MENSALIDADE',
    status: 'A_CONTRATAR',
    paidMonths: [],
  },
  {
    id: 'fin-das',
    department: '02 · Financeiro',
    service: 'Guia DAS (Simples Nacional)',
    providerApi: 'Receita Federal (PGDAS)',
    agentsDemand: 'Dr. Lex (Assessoria Contábil)',
    dueDay: 20,
    monthlyCostBrl: 0,
    costNote: 'Variável s/ faturamento',
    origin: 'CONTA_PJ_AVA',
    status: 'ATIVO',
    paidMonths: [],
  },
  {
    id: 'ti-vps',
    department: '03 · Arq & TI',
    service: 'Servidor Produção + Backup Automático (Site, Admin, Banco, WebRTC)',
    providerApi: 'VPS Contabo',
    agentsDemand: 'Base de todos os 8 Deptos',
    dueDay: 14,
    monthlyCostBrl: 68.4,
    costNote: 'US$ 11,40/mês (VPS + Backup · Recibo Contabo)',
    origin: 'ARMANDO_PESSOAL',
    status: 'ATIVO',
    paidMonths: [],
  },
  {
    id: 'ti-dominio',
    department: '03 · Arq & TI',
    service: 'Domínio avasemlimites.com.br',
    providerApi: 'GoDaddy',
    agentsDemand: 'Vitrine e E-mails',
    dueDay: 15,
    monthlyCostBrl: 6.0,
    costNote: '~R$ 72/ano',
    origin: 'CONTA_PJ_AVA',
    status: 'ATIVO',
    paidMonths: [],
  },
  {
    id: 'ti-antigravity',
    department: '03 · Arq & TI',
    service: 'Plataforma de Engenharia & Orquestração IA',
    providerApi: 'Google One / Gemini',
    agentsDemand: 'Maestro Lincoln',
    dueDay: 10,
    monthlyCostBrl: 96.99,
    origin: 'ARMANDO_PESSOAL',
    status: 'ATIVO',
    paidMonths: [],
  },
  {
    id: 'prod-dimona',
    department: '04 · Produção',
    service: 'Estamparia Silk HD & Envio PoD',
    providerApi: 'Dimona Dropsimples',
    agentsDemand: 'Factory Dispatcher',
    dueDay: null,
    monthlyCostBrl: 0,
    costNote: 'Por peça vendida',
    origin: 'SEM_MENSALIDADE',
    status: 'ATIVO',
    paidMonths: [],
  },
  {
    id: 'sac-rastreio',
    department: '05 · SAC',
    service: 'Rastreio Logístico Pós-Coleta',
    providerApi: 'J&T Express / Intelipost',
    agentsDemand: 'Torre Logística',
    dueDay: null,
    monthlyCostBrl: 0,
    costNote: 'Sem mensalidade',
    origin: 'SEM_MENSALIDADE',
    status: 'ATIVO',
    paidMonths: [],
  },
  {
    id: 'sac-evolution',
    department: '05 · SAC',
    service: 'WhatsApp Automatizado',
    providerApi: 'Evolution API (VPS Contabo)',
    agentsDemand: 'Concierge Sofia',
    dueDay: null,
    monthlyCostBrl: 0,
    costNote: 'Incluso na VPS Contabo',
    origin: 'INCLUSO_VPS',
    status: 'STANDBY',
    paidMonths: [],
  },
  {
    id: 'vendas-marketplaces',
    department: '06 · Mkt Vendas',
    service: 'Marketplaces (ML, Shopee, Amazon, Shein, etc.)',
    providerApi: 'Bling',
    agentsDemand: 'Omnichannel',
    dueDay: null,
    monthlyCostBrl: 0,
    costNote: 'Incluso no Bling',
    origin: 'CONTA_PJ_AVA',
    status: 'A_CONTRATAR',
    paidMonths: [],
  },
  {
    id: 'vendas-gemini-hub',
    department: '06 · Mkt Vendas',
    service: 'Hub IA Compartilhado (Agentes Cognitivos)',
    providerApi: 'Google Gemini (Chave Única)',
    agentsDemand: 'Sofia SAC, Copywriter, Growth, Curador',
    dueDay: 10,
    monthlyCostBrl: 0,
    costNote: 'Mesma chave Gemini (US$ 10 grátis)',
    origin: 'CONTA_PJ_AVA',
    status: 'SOB_DEMANDA',
    paidMonths: [],
  },
  {
    id: 'prod-xml',
    department: '07 · Mkt Produto',
    service: 'Catálogo Meta Shopping & Google Merchant',
    providerApi: 'Feed XML Próprio (VPS Contabo)',
    agentsDemand: 'Vitrine & Catálogo',
    dueDay: null,
    monthlyCostBrl: 0,
    costNote: 'Incluso na VPS Contabo',
    origin: 'INCLUSO_VPS',
    status: 'ATIVO',
    paidMonths: [],
  },
  {
    id: 'atelier-magnific',
    department: '08 · Atelier',
    service: 'Busca 250M+, Geração Mystic & Upscale 300 DPI',
    providerApi: 'Magnific',
    agentsDemand: 'Atelier & Curador MDV 26',
    dueDay: 15,
    monthlyCostBrl: 80.0,
    costNote: '20.000 créditos/mês',
    origin: 'ARMANDO_PESSOAL',
    status: 'ATIVO',
    paidMonths: [],
  },
];

async function loadMatrix(): Promise<OperationalCostItem[]> {
  const row = await prisma.siteSettings.findUnique({
    where: { config_key: COST_MATRIX_KEY },
  });
  if (!row || !Array.isArray(row.config_value) || row.config_value.length === 0) {
    await prisma.siteSettings.upsert({
      where: { config_key: COST_MATRIX_KEY },
      update: { config_value: INITIAL_OPERATIONAL_COSTS as any },
      create: { config_key: COST_MATRIX_KEY, config_value: INITIAL_OPERATIONAL_COSTS as any },
    });
    return INITIAL_OPERATIONAL_COSTS;
  }
  return row.config_value as unknown as OperationalCostItem[];
}

async function saveMatrix(items: OperationalCostItem[]): Promise<void> {
  await prisma.siteSettings.upsert({
    where: { config_key: COST_MATRIX_KEY },
    update: { config_value: items as any },
    create: { config_key: COST_MATRIX_KEY, config_value: items as any },
  });
}

export async function GET() {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;
  try {
    const items = await loadMatrix();
    return NextResponse.json({ success: true, items });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro ao carregar Matriz de Custo Operacional.' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;
  try {
    const body = await req.json();
    const { action } = body;
    let items = await loadMatrix();

    if (action === 'ADD_ITEM') {
      const { department, service, providerApi, agentsDemand, dueDay, monthlyCostBrl, costNote, origin, status } = body;
      if (!department || !service || !providerApi) {
        return NextResponse.json({ success: false, error: 'Preencha departamento, serviço e fornecedor.' }, { status: 400 });
      }
      const newItem: OperationalCostItem = {
        id: `cost-${Date.now()}`,
        department: String(department).trim(),
        service: String(service).trim(),
        providerApi: String(providerApi).trim(),
        agentsDemand: String(agentsDemand || '-').trim(),
        dueDay: dueDay ? Math.min(31, Math.max(1, Number(dueDay))) : null,
        monthlyCostBrl: Math.max(0, Number(monthlyCostBrl) || 0),
        costNote: costNote ? String(costNote).trim() : undefined,
        origin: (origin as CostOrigin) || 'CONTA_PJ_AVA',
        status: status || 'ATIVO',
        paidMonths: [],
      };
      items = [...items, newItem];
      await saveMatrix(items);
      return NextResponse.json({ success: true, items });
    }

    if (action === 'UPDATE_ITEM') {
      const { id, monthlyCostBrl, dueDay, origin, status } = body;
      items = items.map((item) => {
        if (item.id !== id) return item;
        return {
          ...item,
          ...(monthlyCostBrl !== undefined ? { monthlyCostBrl: Math.max(0, Number(monthlyCostBrl) || 0) } : {}),
          ...(dueDay !== undefined ? { dueDay: dueDay === '' || dueDay === null ? null : Math.min(31, Math.max(1, Number(dueDay))) } : {}),
          ...(origin ? { origin } : {}),
          ...(status ? { status } : {}),
        };
      });
      await saveMatrix(items);
      return NextResponse.json({ success: true, items });
    }

    if (action === 'TOGGLE_PAID_MONTH') {
      const { id, monthKey } = body as { id: string; monthKey: string };
      items = items.map((item) => {
        if (item.id !== id) return item;
        const current = Array.isArray(item.paidMonths) ? item.paidMonths : [];
        const exists = current.includes(monthKey);
        return {
          ...item,
          paidMonths: exists ? current.filter((m) => m !== monthKey) : [...current, monthKey],
        };
      });
      await saveMatrix(items);
      return NextResponse.json({ success: true, items });
    }

    if (action === 'DELETE_ITEM') {
      const { id } = body;
      items = items.filter((i) => i.id !== id);
      await saveMatrix(items);
      return NextResponse.json({ success: true, items });
    }

    return NextResponse.json({ success: false, error: 'Ação inválida.' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro ao atualizar Matriz.' },
      { status: 500 }
    );
  }
}
