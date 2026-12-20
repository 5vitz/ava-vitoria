import { NextResponse } from 'next/server';
import { getMercadoPagoConfig } from '@/lib/mercadopagoClient';
import { requireAdminSession } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;
  try {
    const { searchParams } = new URL(req.url);
    const action = searchParams.get('action') || 'status';
    const cfg = getMercadoPagoConfig();

    const baseStatus = {
      configured: cfg.configured,
      isSandbox: cfg.isSandbox,
      modeLabel: !cfg.configured
        ? 'Aguardando MERCADOPAGO_ACCESS_TOKEN no .env'
        : cfg.isSandbox
        ? 'Conectado · Modo Teste (Sandbox)'
        : 'Conectado · Produção (PIX & Cartão)',
      webhookUrl: `${cfg.publicBaseUrl}/api/webhooks/mercadopago`,
    };

    if (action === 'test') {
      if (!cfg.configured) {
        return NextResponse.json({
          success: false,
          status: baseStatus,
          error: 'MERCADOPAGO_ACCESS_TOKEN ainda não configurado no .env.',
        });
      }

      const res = await fetch('https://api.mercadopago.com/users/me', {
        headers: {
          Authorization: `Bearer ${cfg.accessToken}`,
        },
        cache: 'no-store',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.id) {
        return NextResponse.json({
          success: false,
          status: baseStatus,
          error: data?.message || `Token recusado pelo Mercado Pago (HTTP ${res.status}).`,
        });
      }

      return NextResponse.json({
        success: true,
        status: baseStatus,
        account: {
          id: data.id,
          nickname: data.nickname || null,
          email: data.email || null,
          siteId: data.site_id || 'MLB',
        },
      });
    }

    return NextResponse.json({
      success: true,
      status: baseStatus,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro ao consultar status do Mercado Pago.' },
      { status: 500 }
    );
  }
}
