import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdminSession } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

const CAMPAIGNS_KEY = 'ava_vendas_campanhas_v1';

export interface SalesCampaignRecord {
  id: string;
  name: string;
  channel: string;
  couponCode: string;
  budgetBrl: number;
  status: 'ATIVA' | 'PAUSADA' | 'ENCERRADA';
  notes: string;
  createdAt: string;
}

async function readCampaigns(): Promise<SalesCampaignRecord[]> {
  try {
    const row = await prisma.siteSettings.findUnique({ where: { config_key: CAMPAIGNS_KEY } });
    if (row?.config_value && Array.isArray(row.config_value)) {
      return row.config_value as unknown as SalesCampaignRecord[];
    }
    return [];
  } catch {
    return [];
  }
}

async function saveCampaigns(list: SalesCampaignRecord[]): Promise<void> {
  await prisma.siteSettings.upsert({
    where: { config_key: CAMPAIGNS_KEY },
    update: { config_value: list as any },
    create: { config_key: CAMPAIGNS_KEY, config_value: list as any },
  });
}

export async function GET() {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;
  try {
    const campaigns = await readCampaigns();
    return NextResponse.json({ success: true, campaigns });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro ao carregar campanhas.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;
  try {
    const body = await req.json();
    const action = String(body?.action || '');

    if (action === 'CREATE_CAMPAIGN') {
      const name = String(body?.name || '').trim();
      const channel = String(body?.channel || 'Meta Ads (Instagram/Facebook)').trim();
      const couponCode = String(body?.couponCode || '').trim().toUpperCase();
      const budgetBrl = Math.max(0, Number(body?.budgetBrl) || 0);
      const notes = String(body?.notes || '').trim();
      if (!name) {
        return NextResponse.json({ success: false, error: 'Informe o nome da campanha.' }, { status: 400 });
      }
      const current = await readCampaigns();
      const created: SalesCampaignRecord = {
        id: `CMP-${Date.now().toString().slice(-6)}`,
        name,
        channel,
        couponCode,
        budgetBrl,
        status: 'ATIVA',
        notes,
        createdAt: new Date().toISOString(),
      };
      const updated = [created, ...current];
      await saveCampaigns(updated);
      return NextResponse.json({
        success: true,
        campaigns: updated,
        message: `Campanha "${name}" registrada.`,
      });
    }

    if (action === 'UPDATE_STATUS') {
      const id = String(body?.id || '');
      const status = body?.status as SalesCampaignRecord['status'];
      const current = await readCampaigns();
      const updated = current.map((c) => (c.id === id ? { ...c, status } : c));
      await saveCampaigns(updated);
      return NextResponse.json({ success: true, campaigns: updated });
    }

    if (action === 'DELETE_CAMPAIGN') {
      const id = String(body?.id || '');
      const current = await readCampaigns();
      const updated = current.filter((c) => c.id !== id);
      await saveCampaigns(updated);
      return NextResponse.json({ success: true, campaigns: updated });
    }

    return NextResponse.json({ success: false, error: 'Ação desconhecida.' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro ao salvar campanha.' },
      { status: 500 }
    );
  }
}
