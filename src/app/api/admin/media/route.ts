import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import fs from 'fs/promises';
import path from 'path';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { prisma } from '@/lib/db';
import { deleteMediaFromStorage } from '@/lib/storage';

export const dynamic = 'force-dynamic';

export async function DELETE(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Sessão expirada. Faça login novamente.' },
        { status: 401 }
      );
    }

    const id = req.nextUrl.searchParams.get('id')?.trim() || '';
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'ID da mídia é obrigatório.' },
        { status: 400 }
      );
    }

    const asset = await prisma.mediaAsset.findUnique({ where: { id } });
    if (!asset) {
      return NextResponse.json(
        { success: false, error: 'Mídia não encontrada na biblioteca.' },
        { status: 404 }
      );
    }

    // Tenta remover o arquivo físico tanto em data/media-uploads quanto em public/uploads
    const candidatePaths: string[] = [];
    if (asset.file_url.startsWith('/api/media/')) {
      const name = path.basename(decodeURIComponent(asset.file_url.slice('/api/media/'.length)));
      candidatePaths.push(path.join(process.cwd(), 'data', 'media-uploads', name));
      candidatePaths.push(path.join(process.cwd(), 'public', 'uploads', name));
    } else if (asset.file_url.startsWith('/uploads/')) {
      const name = path.basename(decodeURIComponent(asset.file_url.slice('/uploads/'.length)));
      candidatePaths.push(path.join(process.cwd(), 'public', 'uploads', name));
      candidatePaths.push(path.join(process.cwd(), 'data', 'media-uploads', name));
    }

    for (const filePath of candidatePaths) {
      try {
        await fs.unlink(filePath);
      } catch {
        // Ignora se já não existir no disco
      }
    }

    await deleteMediaFromStorage(asset.file_url);

    await prisma.mediaAsset.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('Erro em DELETE /api/admin/media:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro ao excluir mídia.' },
      { status: 500 }
    );
  }
}
