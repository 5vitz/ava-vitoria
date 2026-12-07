import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

const DATA_DOCS_DIR = path.join(process.cwd(), 'data', 'boardroom-docs');
const LEGACY_PUBLIC_DOCS_DIR = path.join(process.cwd(), 'public', 'uploads', 'boardroom-docs');

const MIME_BY_EXT: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.zip': 'application/zip',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ots': 'application/octet-stream',
};

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  try {
    const { filename } = await context.params;
    const decoded = decodeURIComponent(filename || '');
    const safeName = path.basename(decoded);

    if (!safeName || safeName.includes('..')) {
      return NextResponse.json({ error: 'Nome de arquivo inválido.' }, { status: 400 });
    }

    const primaryPath = path.join(DATA_DOCS_DIR, safeName);
    const legacyPath = path.join(LEGACY_PUBLIC_DOCS_DIR, safeName);

    const resolvedPath = fs.existsSync(primaryPath)
      ? primaryPath
      : fs.existsSync(legacyPath)
        ? legacyPath
        : null;

    if (!resolvedPath) {
      return NextResponse.json(
        { error: 'Arquivo não encontrado no servidor.' },
        { status: 404 }
      );
    }

    const ext = path.extname(safeName).toLowerCase();
    const contentType = MIME_BY_EXT[ext] || 'application/octet-stream';
    const fileBuffer = fs.readFileSync(resolvedPath);
    const forceDownload = req.nextUrl.searchParams.get('download') === '1';

    // Remove prefixo timestamp_ apenas para o nome sugerido ao baixar
    const displayName = safeName.replace(/^\d{10,}_/, '') || safeName;
    const disposition = forceDownload ? 'attachment' : 'inline';

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `${disposition}; filename="${displayName.replace(/"/g, '')}"`,
        'Cache-Control': 'private, max-age=3600',
      },
    });
  } catch (err: any) {
    console.error('Erro ao servir anexo da Sala de Reuniões:', err);
    return NextResponse.json(
      { error: err?.message || 'Erro ao servir documento.' },
      { status: 500 }
    );
  }
}
