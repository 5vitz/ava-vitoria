import { NextResponse } from 'next/server';
import crypto from 'crypto';
import {
  clearBlingTokens,
  getBlingAuthUrl,
  getBlingConnectionStatus,
  getBlingEnvConfig,
  testBlingConnection,
} from '@/lib/blingClient';
import { requireAdminSession } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;
  try {
    const { searchParams } = new URL(req.url);
    const action = searchParams.get('action') || 'status';

    if (action === 'connect') {
      const env = getBlingEnvConfig();
      if (!env.configured) {
        const publicBaseUrl = (process.env.NEXTAUTH_URL || 'https://avasemlimites.com.br').replace(/\/+$/, '');
        return NextResponse.redirect(
          `${publicBaseUrl}/admin/engenharia?bling=error&msg=${encodeURIComponent(
            'Configure BLING_CLIENT_ID e BLING_CLIENT_SECRET no arquivo .env.'
          )}`
        );
      }
      const state = crypto.randomBytes(12).toString('hex');
      const authUrl = getBlingAuthUrl(state);
      return NextResponse.redirect(authUrl);
    }

    if (action === 'test') {
      const test = await testBlingConnection();
      const status = await getBlingConnectionStatus();
      return NextResponse.json({
        success: test.success,
        status,
        companyName: test.companyName,
        companyCnpj: test.companyCnpj,
        error: test.error,
      });
    }

    if (action === 'disconnect') {
      await clearBlingTokens();
      const status = await getBlingConnectionStatus();
      return NextResponse.json({
        success: true,
        status,
        message: 'Conexão OAuth 2.0 com o Bling desconectada.',
      });
    }

    const status = await getBlingConnectionStatus();
    return NextResponse.json({ success: true, status });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro ao consultar status do Bling.' },
      { status: 500 }
    );
  }
}
