import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

const FONTS_DIR = path.join(process.cwd(), 'data', 'custom-fonts');

const FONT_MIME: Record<string, string> = {
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  try {
    const { filename } = await context.params;
    const safeName = path.basename(decodeURIComponent(filename || ''));
    if (!safeName || safeName.includes('..')) {
      return NextResponse.json({ error: 'Fonte inválida.' }, { status: 400 });
    }

    const filePath = path.join(FONTS_DIR, safeName);
    if (!fs.existsSync(filePath)) {
      return NextResponse.json({ error: 'Fonte não encontrada.' }, { status: 404 });
    }

    const ext = path.extname(safeName).toLowerCase();
    const contentType = FONT_MIME[ext] || 'application/octet-stream';
    const buf = fs.readFileSync(filePath);

    return new NextResponse(buf, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Erro ao servir fonte.' },
      { status: 500 }
    );
  }
}
