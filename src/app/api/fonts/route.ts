import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { revalidatePath } from 'next/cache';
import fs from 'fs';
import path from 'path';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

const CUSTOM_FONTS_KEY = 'ava_custom_fonts_v1';
const FONTS_DIR = path.join(process.cwd(), 'data', 'custom-fonts');
const ALLOWED_EXTS = new Set(['.ttf', '.otf', '.woff', '.woff2']);

export interface CustomFontEntry {
  name: string;
  filename: string;
  url: string;
  format: string;
  createdAt: string;
}

async function readCustomFonts(): Promise<CustomFontEntry[]> {
  try {
    const row = await prisma.siteSettings.findUnique({
      where: { config_key: CUSTOM_FONTS_KEY },
    });
    if (row?.config_value && Array.isArray(row.config_value)) {
      return row.config_value as unknown as CustomFontEntry[];
    }
    return [];
  } catch {
    return [];
  }
}

async function saveCustomFonts(fonts: CustomFontEntry[]): Promise<void> {
  await prisma.siteSettings.upsert({
    where: { config_key: CUSTOM_FONTS_KEY },
    update: { config_value: fonts as any },
    create: { config_key: CUSTOM_FONTS_KEY, config_value: fonts as any },
  });
}

function getCssFormat(ext: string): string {
  if (ext === '.woff2') return 'woff2';
  if (ext === '.woff') return 'woff';
  if (ext === '.otf') return 'opentype';
  return 'truetype';
}

export async function GET() {
  const fonts = await readCustomFonts();
  return NextResponse.json({ success: true, fonts });
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Sessão expirada. Faça login novamente.' },
        { status: 401 }
      );
    }

    const form = await req.formData();
    const file = form.get('file') as File | null;
    const customName = String(form.get('name') || '').trim();

    if (!file || !file.name) {
      return NextResponse.json(
        { success: false, error: 'Selecione um arquivo de fonte (.ttf, .otf, .woff ou .woff2).' },
        { status: 400 }
      );
    }

    const ext = path.extname(file.name).toLowerCase();
    if (!ALLOWED_EXTS.has(ext)) {
      return NextResponse.json(
        { success: false, error: 'Formato inválido. Use .ttf, .otf, .woff ou .woff2.' },
        { status: 400 }
      );
    }

    const baseName = path.basename(file.name, ext);
    const displayName = (customName || baseName)
      .replace(/[_-]+/g, ' ')
      .replace(/["'<>]/g, '')
      .trim()
      .slice(0, 60);

    const safeFileBase = baseName.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 48) || 'font';
    const uniqueFilename = `${safeFileBase}_${Date.now()}${ext}`;

    if (!fs.existsSync(FONTS_DIR)) {
      fs.mkdirSync(FONTS_DIR, { recursive: true });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(path.join(FONTS_DIR, uniqueFilename), buffer);

    const entry: CustomFontEntry = {
      name: displayName || safeFileBase,
      filename: uniqueFilename,
      url: `/api/fonts/${encodeURIComponent(uniqueFilename)}`,
      format: getCssFormat(ext),
      createdAt: new Date().toISOString(),
    };

    const current = await readCustomFonts();
    const next = [entry, ...current.filter((f) => f.name.toLowerCase() !== entry.name.toLowerCase())];
    await saveCustomFonts(next);

    revalidatePath('/');
    revalidatePath('/admin/design-system');

    return NextResponse.json({
      success: true,
      font: entry,
      fonts: next,
      message: `Fonte "${entry.name}" instalada com sucesso!`,
    });
  } catch (err: any) {
    console.error('Erro em POST /api/fonts:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro ao instalar fonte.' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ success: false, error: 'Não autorizado.' }, { status: 401 });
    }
    const filename = path.basename(req.nextUrl.searchParams.get('filename') || '');
    if (!filename) {
      return NextResponse.json({ success: false, error: 'Arquivo não informado.' }, { status: 400 });
    }

    const filePath = path.join(FONTS_DIR, filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    const current = await readCustomFonts();
    const next = current.filter((f) => f.filename !== filename);
    await saveCustomFonts(next);

    revalidatePath('/');
    revalidatePath('/admin/design-system');

    return NextResponse.json({ success: true, fonts: next });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro ao remover fonte.' },
      { status: 500 }
    );
  }
}
