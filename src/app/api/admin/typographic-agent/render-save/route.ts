import { NextResponse } from 'next/server';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { requireAdminSession } from '@/lib/adminAuth';
import { uploadMediaToStorage } from '@/lib/storage';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;
  try {
    const body = await req.json();
    const dataUrl = String(body.dataUrl || '').trim();
    const side = body.side === 'back' ? 'back' : 'front';
    const slugRaw = String(body.slug || 'frase')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 32);

    if (!dataUrl.startsWith('data:image/png;base64,')) {
      return NextResponse.json(
        { success: false, error: 'PNG transparente inválido para materialização.' },
        { status: 400 }
      );
    }

    const base64 = dataUrl.slice('data:image/png;base64,'.length);
    const buffer = Buffer.from(base64, 'base64');
    if (buffer.length < 100) {
      return NextResponse.json(
        { success: false, error: 'Imagem tipográfica vazia.' },
        { status: 400 }
      );
    }

    const filename = `typo_${slugRaw || 'ava'}_${side}_${Date.now()}.png`;
    const uploaded = await uploadMediaToStorage({
      storeId: 'ava',
      folder: '01-inicial',
      filename,
      buffer,
      contentType: 'image/png',
      visibility: 'public',
    });

    const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');

    return NextResponse.json({
      success: true,
      filename,
      imageUrl: uploaded.url,
      storage: uploaded.storage,
      sha256,
      bytes: buffer.length,
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Erro ao salvar arte tipográfica.' },
      { status: 500 }
    );
  }
}
