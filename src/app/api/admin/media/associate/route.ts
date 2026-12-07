import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { revalidatePath } from 'next/cache';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

function normalizeMediaUrl(url: string): string {
  const trimmed = (url || '').trim();
  if (trimmed.startsWith('/uploads/') && !trimmed.startsWith('/uploads/boardroom-docs/')) {
    const filename = trimmed.slice('/uploads/'.length);
    return `/api/media/${encodeURIComponent(filename)}`;
  }
  return trimmed;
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

    const body = await req.json();
    const productId = String(body.productId || '').trim();
    const rawMediaUrl = String(body.mediaUrl || '').trim();

    if (!productId || !rawMediaUrl) {
      return NextResponse.json(
        { success: false, error: 'Produto e URL da mídia são obrigatórios.' },
        { status: 400 }
      );
    }

    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, collection_id: true },
    });

    if (!product) {
      return NextResponse.json(
        { success: false, error: 'Card/produto não encontrado no banco de dados.' },
        { status: 404 }
      );
    }

    const mediaUrl = normalizeMediaUrl(rawMediaUrl);

    const lastImage = await prisma.productImage.findFirst({
      where: { product_id: productId },
      orderBy: { display_order: 'desc' },
    });

    const nextOrder = lastImage ? lastImage.display_order + 1 : 0;

    const productImage = await prisma.productImage.create({
      data: {
        product_id: productId,
        image_url: mediaUrl,
        display_order: nextOrder,
      },
    });

    revalidatePath('/');
    revalidatePath('/admin/grid-manager');

    return NextResponse.json({
      success: true,
      productImage,
      collectionId: product.collection_id,
    });
  } catch (err: any) {
    console.error('Erro em POST /api/admin/media/associate:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro interno ao vincular mídia.' },
      { status: 500 }
    );
  }
}
