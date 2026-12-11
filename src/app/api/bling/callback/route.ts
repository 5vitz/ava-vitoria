import { NextResponse } from 'next/server';
import { exchangeBlingCodeForTokens, testBlingConnection } from '@/lib/blingClient';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get('code');
  const error = searchParams.get('error');
  const errorDescription = searchParams.get('error_description');

  const publicBaseUrl = (process.env.NEXTAUTH_URL || 'https://avasemlimites.com.br').replace(/\/+$/, '');

  if (error) {
    const msg = errorDescription || error || 'Autorização recusada no Bling.';
    return NextResponse.redirect(
      `${publicBaseUrl}/admin/arquitetura?bling=error&msg=${encodeURIComponent(msg)}`
    );
  }

  if (!code) {
    return NextResponse.redirect(
      `${publicBaseUrl}/admin/arquitetura?bling=error&msg=${encodeURIComponent('Código OAuth ausente no retorno do Bling.')}`
    );
  }

  try {
    await exchangeBlingCodeForTokens(code);
    await testBlingConnection();
    return NextResponse.redirect(`${publicBaseUrl}/admin/arquitetura?bling=connected`);
  } catch (err: any) {
    const msg = err?.message || 'Erro ao finalizar autenticação OAuth com o Bling.';
    return NextResponse.redirect(
      `${publicBaseUrl}/admin/arquitetura?bling=error&msg=${encodeURIComponent(msg)}`
    );
  }
}
