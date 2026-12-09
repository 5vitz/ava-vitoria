import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import fs from 'fs';
import path from 'path';
import {
  COMPANY_VAULT_DIR,
  VAULT_UNLOCK_COOKIE,
  loadCompanyVault,
  verifyVaultUnlockToken,
} from '@/lib/companyVault';

export const dynamic = 'force-dynamic';

const MIME_BY_EXT: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.zip': 'application/zip',
  '.pfx': 'application/x-pkcs12',
  '.p12': 'application/x-pkcs12',
  '.cer': 'application/pkix-cert',
  '.crt': 'application/x-x509-ca-cert',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ots': 'application/octet-stream',
};

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
    }

    const userKey = String((session.user as any)?.email || (session.user as any)?.name || 'admin');
    const cookieToken = req.cookies.get(VAULT_UNLOCK_COOKIE)?.value;
    const unlockCheck = verifyVaultUnlockToken(cookieToken, userKey);

    if (!unlockCheck.valid) {
      return NextResponse.json(
        { error: 'Cofre trancado ou expirado. Destrave o Cofre no Depto 01 · Jurídico para abrir este documento.' },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const vault = await loadCompanyVault();
    const record = vault.files.find((f) => f.id === id);

    if (!record) {
      return NextResponse.json({ error: 'Documento não encontrado.' }, { status: 404 });
    }

    const safeFolder = path.basename(record.folderId);
    const safeFile = path.basename(record.storedName);
    const diskPath = path.join(COMPANY_VAULT_DIR, safeFolder, safeFile);

    if (!fs.existsSync(diskPath)) {
      return NextResponse.json(
        { error: 'Arquivo físico não encontrado no servidor.' },
        { status: 404 }
      );
    }

    const ext = path.extname(record.originalName || safeFile).toLowerCase();
    const contentType = MIME_BY_EXT[ext] || record.mimeType || 'application/octet-stream';
    const fileBuffer = fs.readFileSync(diskPath);
    const forceDownload = req.nextUrl.searchParams.get('download') === '1';
    const disposition = forceDownload ? 'attachment' : 'inline';
    const downloadName = (record.originalName || safeFile).replace(/"/g, '');

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `${disposition}; filename="${downloadName}"`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (err: any) {
    console.error('[COMPANY VAULT FILE GET] Erro:', err);
    return NextResponse.json(
      { error: err?.message || 'Erro ao servir documento do Cofre.' },
      { status: 500 }
    );
  }
}
