import { prisma } from '@/lib/db';
import {
  INITIAL_OPERATIONAL_COSTS,
  type OperationalCostItem,
} from '@/app/api/financeiro/custo-operacional/route';

export const CASHFLOW_ENTRIES_KEY = 'ava_cashflow_entries_v1';
const COST_MATRIX_KEY = 'ava_custo_operacional_v4';
const DEFAULT_POD_UNIT_COST = 67.9;
const DEFAULT_MP_FEE_RATE = 0.035; // 3,5% média (PIX ~0,99% | Cartão ~4,98%)
export const MEI_ANNUAL_LIMIT_BRL = 81000;
export const MEI_TOLERANCE_LIMIT_BRL = 97200; // +20% desenquadramento retroativo

export type ManualEntryType = 'ENTRADA' | 'SAIDA';

export interface ManualCashflowEntry {
  id: string;
  date: string; // YYYY-MM-DD
  type: ManualEntryType;
  category: string;
  description: string;
  amountBrl: number;
  countsTowardMeiRevenue?: boolean;
  createdAt: string;
}

export interface CashflowStatementRow {
  id: string;
  date: string;
  type: 'ENTRADA' | 'SAIDA';
  source: 'VENDA_MP' | 'TAXA_MP' | 'CUSTO_DIMONA' | 'CUSTO_FIXO' | 'MANUAL';
  category: string;
  description: string;
  amountBrl: number;
  deletable?: boolean;
}

export interface MeiThermometer {
  year: number;
  annualLimitBrl: number;
  toleranceLimitBrl: number;
  grossRevenueYtdBrl: number;
  remainingBrl: number;
  usedPercent: number;
  monthlyAverageBrl: number;
  projectedAnnualBrl: number;
  status: 'SEGURO' | 'ATENCAO' | 'TRANSICAO_LTDA' | 'EXCEDIDO';
  statusLabel: string;
}

export interface CashflowSnapshot {
  monthKey: string; // YYYY-MM
  generatedAt: string;
  summary: {
    grossSalesBrl: number;
    paidOrdersCount: number;
    mpFeesBrl: number;
    dimonaPodCostBrl: number;
    fixedCostsPaidBrl: number;
    fixedCostsPlannedBrl: number;
    manualInflowsBrl: number;
    manualOutflowsBrl: number;
    totalInflowsBrl: number;
    totalOutflowsBrl: number;
    netBalanceBrl: number;
    contributionMarginBrl: number;
  };
  meiThermometer: MeiThermometer;
  entries: CashflowStatementRow[];
  manualEntries: ManualCashflowEntry[];
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function normalizeMonthKey(input?: string | null): string {
  if (input && /^\d{4}-\d{2}$/.test(input.trim())) {
    return input.trim();
  }
  return getCurrentMonthKey();
}

export async function loadManualCashflowEntries(): Promise<ManualCashflowEntry[]> {
  try {
    const row = await prisma.siteSettings.findUnique({
      where: { config_key: CASHFLOW_ENTRIES_KEY },
    });
    if (row && Array.isArray(row.config_value)) {
      return row.config_value as unknown as ManualCashflowEntry[];
    }
  } catch (err) {
    console.error('[cashflowEngine] Erro ao ler lançamentos manuais:', err);
  }
  return [];
}

export async function saveManualCashflowEntries(entries: ManualCashflowEntry[]): Promise<void> {
  await prisma.siteSettings.upsert({
    where: { config_key: CASHFLOW_ENTRIES_KEY },
    update: { config_value: entries as any },
    create: { config_key: CASHFLOW_ENTRIES_KEY, config_value: entries as any },
  });
}

async function loadOperationalCosts(): Promise<OperationalCostItem[]> {
  try {
    const row = await prisma.siteSettings.findUnique({
      where: { config_key: COST_MATRIX_KEY },
    });
    if (row && Array.isArray(row.config_value)) {
      return row.config_value as unknown as OperationalCostItem[];
    }
  } catch {
    // fallback para lista inicial
  }
  return INITIAL_OPERATIONAL_COSTS;
}

export async function buildCashflowSnapshot(monthInput?: string | null): Promise<CashflowSnapshot> {
  const monthKey = normalizeMonthKey(monthInput);
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr); // 1..12

  const monthStart = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0));
  const monthEnd = new Date(Date.UTC(year, month, 1, 0, 0, 0));
  const yearStart = new Date(Date.UTC(year, 0, 1, 0, 0, 0));
  const yearEnd = new Date(Date.UTC(year + 1, 0, 1, 0, 0, 0));

  const [yearPaidOrders, costItems, manualEntries] = await Promise.all([
    prisma.order.findMany({
      where: {
        status: 'paid',
        created_at: { gte: yearStart, lt: yearEnd },
      },
      include: {
        items: {
          include: {
            variant: {
              include: {
                product: true,
              },
            },
          },
        },
      },
      orderBy: { created_at: 'desc' },
    }),
    loadOperationalCosts(),
    loadManualCashflowEntries(),
  ]);

  const monthPaidOrders = yearPaidOrders.filter(
    (o) => o.created_at >= monthStart && o.created_at < monthEnd
  );

  const statement: CashflowStatementRow[] = [];

  let grossSalesBrl = 0;
  let mpFeesBrl = 0;
  let dimonaPodCostBrl = 0;

  for (const ord of monthPaidOrders) {
    const amount = Number(ord.total_amount || 0);
    const shortCode = `AVA-${ord.id.slice(0, 8).toUpperCase()}`;
    const isoDate = ord.created_at.toISOString().slice(0, 10);

    grossSalesBrl += amount;
    statement.push({
      id: `sale-${ord.id}`,
      date: isoDate,
      type: 'ENTRADA',
      source: 'VENDA_MP',
      category: 'Venda Vitrine (Mercado Pago)',
      description: `Pedido ${shortCode} · ${ord.customer_name}`,
      amountBrl: Number(amount.toFixed(2)),
    });

    const mpFee = Number((amount * DEFAULT_MP_FEE_RATE).toFixed(2));
    mpFeesBrl += mpFee;
    statement.push({
      id: `fee-${ord.id}`,
      date: isoDate,
      type: 'SAIDA',
      source: 'TAXA_MP',
      category: 'Taxa Gateway (Mercado Pago)',
      description: `Taxa estimada (3,5%) · Pedido ${shortCode}`,
      amountBrl: mpFee,
    });

    let orderPodCost = 0;
    for (const item of ord.items) {
      const unitCost = Number(item.variant?.product?.cost_price || DEFAULT_POD_UNIT_COST);
      orderPodCost += unitCost * item.quantity;
    }
    if (ord.items.length === 0) {
      orderPodCost = DEFAULT_POD_UNIT_COST;
    }
    orderPodCost = Number(orderPodCost.toFixed(2));
    dimonaPodCostBrl += orderPodCost;

    statement.push({
      id: `pod-${ord.id}`,
      date: isoDate,
      type: 'SAIDA',
      source: 'CUSTO_DIMONA',
      category: 'Produção PoD (Dimona)',
      description: `Custo fabril PoD · Pedido ${shortCode}`,
      amountBrl: orderPodCost,
    });
  }

  // Custos Fixos da Matriz Operacional
  let fixedCostsPlannedBrl = 0;
  let fixedCostsPaidBrl = 0;

  for (const item of costItems) {
    const cost = Number(item.monthlyCostBrl || 0);
    if (cost <= 0) continue;
    if (item.status === 'ATIVO' || item.status === 'A_CONTRATAR') {
      fixedCostsPlannedBrl += cost;
    }
    const isPaidThisMonth = Array.isArray(item.paidMonths) && item.paidMonths.includes(monthKey);
    if (isPaidThisMonth) {
      fixedCostsPaidBrl += cost;
      const day = String(item.dueDay || 10).padStart(2, '0');
      statement.push({
        id: `fixed-${item.id}-${monthKey}`,
        date: `${monthKey}-${day}`,
        type: 'SAIDA',
        source: 'CUSTO_FIXO',
        category: `Custo Fixo · ${item.department}`,
        description: `${item.service} (${item.providerApi})`,
        amountBrl: Number(cost.toFixed(2)),
      });
    }
  }

  // Lançamentos Avulsos no mês selecionado
  const monthManualEntries = manualEntries.filter((e) => e.date.startsWith(monthKey));
  let manualInflowsBrl = 0;
  let manualOutflowsBrl = 0;

  for (const entry of monthManualEntries) {
    const val = Number(entry.amountBrl || 0);
    if (entry.type === 'ENTRADA') {
      manualInflowsBrl += val;
    } else {
      manualOutflowsBrl += val;
    }
    statement.push({
      id: entry.id,
      date: entry.date,
      type: entry.type,
      source: 'MANUAL',
      category: entry.category,
      description: entry.description,
      amountBrl: Number(val.toFixed(2)),
      deletable: true,
    });
  }

  // Ordenar extrato por data decrescente
  statement.sort((a, b) => b.date.localeCompare(a.date));

  const totalInflowsBrl = Number((grossSalesBrl + manualInflowsBrl).toFixed(2));
  const totalOutflowsBrl = Number(
    (mpFeesBrl + dimonaPodCostBrl + fixedCostsPaidBrl + manualOutflowsBrl).toFixed(2)
  );
  const netBalanceBrl = Number((totalInflowsBrl - totalOutflowsBrl).toFixed(2));
  const contributionMarginBrl = Number(
    (grossSalesBrl - mpFeesBrl - dimonaPodCostBrl).toFixed(2)
  );

  // Termômetro Teto MEI (Faturamento Bruto Acumulado no Ano)
  const yearOrdersGrossBrl = yearPaidOrders.reduce(
    (acc, o) => acc + Number(o.total_amount || 0),
    0
  );
  const yearManualRevenueBrl = manualEntries
    .filter(
      (e) =>
        e.type === 'ENTRADA' &&
        e.countsTowardMeiRevenue !== false &&
        e.date.startsWith(`${year}-`)
    )
    .reduce((acc, e) => acc + Number(e.amountBrl || 0), 0);

  const grossRevenueYtdBrl = Number((yearOrdersGrossBrl + yearManualRevenueBrl).toFixed(2));
  const remainingBrl = Number(Math.max(0, MEI_ANNUAL_LIMIT_BRL - grossRevenueYtdBrl).toFixed(2));
  const usedPercent = Number(((grossRevenueYtdBrl / MEI_ANNUAL_LIMIT_BRL) * 100).toFixed(2));

  const now = new Date();
  const elapsedMonths =
    year === now.getFullYear() ? Math.max(1, now.getMonth() + 1) : 12;
  const monthlyAverageBrl = Number((grossRevenueYtdBrl / elapsedMonths).toFixed(2));
  const projectedAnnualBrl = Number((monthlyAverageBrl * 12).toFixed(2));

  let meiStatus: MeiThermometer['status'] = 'SEGURO';
  let statusLabel = 'Zona Segura MEI (< 70% do teto)';
  if (grossRevenueYtdBrl > MEI_ANNUAL_LIMIT_BRL) {
    meiStatus = 'EXCEDIDO';
    statusLabel = 'Teto MEI R$ 81.000 ultrapassado — Acionar desenquadramento LTDA';
  } else if (usedPercent >= 85) {
    meiStatus = 'TRANSICAO_LTDA';
    statusLabel = 'Zona de Transição MEI ➔ LTDA (>= 85%) — Preparar Simplifica ES';
  } else if (usedPercent >= 70) {
    meiStatus = 'ATENCAO';
    statusLabel = 'Atenção MEI (70%–85% do teto) — Planejar migração Simples Nacional';
  }

  return {
    monthKey,
    generatedAt: new Date().toISOString(),
    summary: {
      grossSalesBrl: Number(grossSalesBrl.toFixed(2)),
      paidOrdersCount: monthPaidOrders.length,
      mpFeesBrl: Number(mpFeesBrl.toFixed(2)),
      dimonaPodCostBrl: Number(dimonaPodCostBrl.toFixed(2)),
      fixedCostsPaidBrl: Number(fixedCostsPaidBrl.toFixed(2)),
      fixedCostsPlannedBrl: Number(fixedCostsPlannedBrl.toFixed(2)),
      manualInflowsBrl: Number(manualInflowsBrl.toFixed(2)),
      manualOutflowsBrl: Number(manualOutflowsBrl.toFixed(2)),
      totalInflowsBrl,
      totalOutflowsBrl,
      netBalanceBrl,
      contributionMarginBrl,
    },
    meiThermometer: {
      year,
      annualLimitBrl: MEI_ANNUAL_LIMIT_BRL,
      toleranceLimitBrl: MEI_TOLERANCE_LIMIT_BRL,
      grossRevenueYtdBrl,
      remainingBrl,
      usedPercent,
      monthlyAverageBrl,
      projectedAnnualBrl,
      status: meiStatus,
      statusLabel,
    },
    entries: statement,
    manualEntries,
  };
}
