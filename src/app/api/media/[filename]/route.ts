import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

const MEDIA_DIR = path.join(process.cwd(), 'data', 'media-uploads');
const LEGACY_UPLOADS_DIR = path.join(process.cwd(), 'public', 'uploads');

const MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
};

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  try {
    const { filename } = await context.params;
    const safeName = path.basename(decodeURIComponent(filename || ''));
    if (!safeName || safeName.includes('..')) {
      return NextResponse.json({ error: 'Arquivo inválido' }, { status: 400 });
    }

    const primaryPath = path.join(MEDIA_DIR, safeName);
    const legacyPath = path.join(LEGACY_UPLOADS_DIR, safeName);
    const filePath = fs.existsSync(primaryPath)
      ? primaryPath
      : fs.existsSync(legacyPath)
        ? legacyPath
        : null;

    if (!filePath) {
      return NextResponse.json({ error: 'Mídia não encontrada' }, { status: 404 });
    }

    const ext = path.extname(safeName).toLowerCase();
    const contentType = MIME_BY_EXT[ext] || 'application/octet-stream';
    const fileBuffer = fs.readFileSync(filePath);

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Erro ao servir mídia' },
      { status: 500 }
    );
  }
}
