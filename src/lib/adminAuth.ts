import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';

/**
 * Garante que a rota interna de API seja acessada apenas por um sócio/admin autenticado.
 * Retorna `null` se autorizado, ou uma `NextResponse` 401 JSON pronta para retorno imediato.
 */
export async function requireAdminSession(): Promise<NextResponse | null> {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json(
      { ok: false, error: 'Acesso não autorizado. Faça login no Cockpit AVA.' },
      { status: 401 }
    );
  }
  return null;
}
