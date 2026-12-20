import { NextResponse } from 'next/server';
import crypto from 'crypto';
import {
  buildCashflowSnapshot,
  loadManualCashflowEntries,
  saveManualCashflowEntries,
  normalizeMonthKey,
  type ManualCashflowEntry,
} from '@/lib/cashflowEngine';
import { requireAdminSession } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;
  try {
    const { searchParams } = new URL(req.url);
    const month = normalizeMonthKey(searchParams.get('month'));
    const snapshot = await buildCashflowSnapshot(month);
    return NextResponse.json({ success: true, snapshot });
  } catch (err: any) {
    console.error('[GET /api/financeiro/fluxo-caixa] Erro:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro ao calcular Fluxo de Caixa.' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;
  try {
    const body = await req.json();
    const action = String(body.action || '');
    const month = normalizeMonthKey(body.month);

    const existing = await loadManualCashflowEntries();

    if (action === 'ADD_ENTRY') {
      const type = body.type === 'ENTRADA' ? 'ENTRADA' : 'SAIDA';
      const date =
        typeof body.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date)
          ? body.date
          : new Date().toISOString().slice(0, 10);
      const category = String(body.category || (type === 'ENTRADA' ? 'Receita Avulsa' : 'Despesa Operacional')).trim();
      const description = String(body.description || '').trim();
      const amountBrl = Number(body.amountBrl);
      const countsTowardMeiRevenue =
        type === 'ENTRADA' ? body.countsTowardMeiRevenue !== false : false;

      if (!description) {
        return NextResponse.json(
          { success: false, error: 'Informe uma descrição para o lançamento.' },
          { status: 400 }
        );
      }
      if (!Number.isFinite(amountBrl) || amountBrl <= 0) {
        return NextResponse.json(
          { success: false, error: 'Informe um valor maior que zero.' },
          { status: 400 }
        );
      }

      const newEntry: ManualCashflowEntry = {
        id: `cf-${crypto.randomUUID().slice(0, 8)}`,
        date,
        type,
        category,
        description,
        amountBrl: Number(amountBrl.toFixed(2)),
        countsTowardMeiRevenue,
        createdAt: new Date().toISOString(),
      };

      const next = [newEntry, ...existing];
      await saveManualCashflowEntries(next);

      const snapshot = await buildCashflowSnapshot(month);
      return NextResponse.json({
        success: true,
        message: 'Lançamento registrado no Fluxo de Caixa.',
        snapshot,
      });
    }

    if (action === 'DELETE_ENTRY') {
      const id = String(body.id || '').trim();
      if (!id) {
        return NextResponse.json(
          { success: false, error: 'ID do lançamento ausente.' },
          { status: 400 }
        );
      }
      const next = existing.filter((e) => e.id !== id);
      await saveManualCashflowEntries(next);

      const snapshot = await buildCashflowSnapshot(month);
      return NextResponse.json({
        success: true,
        message: 'Lançamento removido do Fluxo de Caixa.',
        snapshot,
      });
    }

    return NextResponse.json(
      { success: false, error: 'Ação inválida para fluxo-caixa.' },
      { status: 400 }
    );
  } catch (err: any) {
    console.error('[POST /api/financeiro/fluxo-caixa] Erro:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro ao salvar lançamento no caixa.' },
      { status: 500 }
    );
  }
}
