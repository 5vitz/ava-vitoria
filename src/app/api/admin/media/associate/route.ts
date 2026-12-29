import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { revalidatePath } from 'next/cache';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { prisma } from '@/lib/db';
import type { CollectionMediaFolderEntry } from '@/lib/productGrid';

export const dynamic = 'force-dynamic';

const MEDIA_LIBRARY_KEY = 'ava_collection_media_library_v1';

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
    const folderId = typeof body.folderId === 'string' ? body.folderId.trim() : '';

    if (!productId || !rawMediaUrl) {
      return NextResponse.json(
        { success: false, error: 'Produto e URL da mídia são obrigatórios.' },
        { status: 400 }
      );
    }

    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, slug: true, collection_id: true },
    });

    if (!product) {
      return NextResponse.json(
        { success: false, error: 'Card/produto não encontrado no banco de dados.' },
        { status: 404 }
      );
    }

    const mediaUrl = normalizeMediaUrl(rawMediaUrl);

    // Vínculo Inteligente via Pasta da Grade (popula Nome, Código AVA, Preço indexado Dimona, Cores selecionadas e Galeria R2)
    if (folderId) {
      const libRow = await prisma.siteSettings.findUnique({
        where: { config_key: MEDIA_LIBRARY_KEY },
      });
      const folders: CollectionMediaFolderEntry[] = Array.isArray(libRow?.config_value)
        ? (libRow.config_value as unknown as CollectionMediaFolderEntry[])
        : [];
      const folder = folders.find((f) => f.id === folderId);

      if (folder) {
        const cardData = folder.subfolders.vitrine.cardData;
        const vitrineAssets = folder.subfolders.vitrine.assets || [];
        const producaoAssets = folder.subfolders.producao.assets || [];

        const clickedLower = mediaUrl.toLowerCase();
        const preferTechnical = clickedLower.includes('mock_') && !clickedLower.includes('artistic_');

        // Monta galeria ordenada: 1) imagem clicada como Capa #1; 2) todas as cores selecionadas no estilo escolhido (Frente 9:16 + Costas 9:16 + 1:1); 3) Quadro A3
        const orderedUrls: string[] = [];
        const pushUrl = (u?: string) => {
          if (!u) return;
          const norm = normalizeMediaUrl(u);
          if (norm && !orderedUrls.includes(norm)) orderedUrls.push(norm);
        };

        pushUrl(mediaUrl);

        // Prioriza a mesma família (Técnico ou Artístico) em 9:16 para as bolinhas da Vitrine
        const sameStyleVitrine = vitrineAssets.filter((a) => {
          const low = a.url.toLowerCase();
          if (low.includes('quadro_')) return false;
          return preferTechnical ? low.includes('mock_') : low.includes('artistic_');
        });
        const otherStyleVitrine = vitrineAssets.filter((a) => {
          const low = a.url.toLowerCase();
          if (low.includes('quadro_')) return false;
          return preferTechnical ? low.includes('artistic_') : low.includes('mock_');
        });
        const quadroAssets = vitrineAssets.filter((a) => a.url.toLowerCase().includes('quadro_'));

        // Primeiro os 3:4 (ou 9:16 em grades antigas) para o Card da Vitrine, depois 1:1 e Quadro A3
        const sameStyle3x4 = sameStyleVitrine.filter((x) => x.format === '3:4');
        const sameStyleCard = sameStyle3x4.length > 0 ? sameStyle3x4 : sameStyleVitrine.filter((x) => x.format === '9:16');
        for (const a of sameStyleCard) pushUrl(a.url);
        for (const a of sameStyleVitrine.filter((x) => x.format === '1:1')) pushUrl(a.url);
        for (const a of otherStyleVitrine.filter((x) => x.format === '1:1')) pushUrl(a.url);
        for (const a of quadroAssets) pushUrl(a.url);

        const designFront = producaoAssets.find((a) => a.label.includes('Arte A3') && a.side === 'front')?.url;
        const designBack = producaoAssets.find((a) => a.label.includes('Arte A3') && a.side === 'back')?.url;

        // 1) Atualiza metadados do produto (Nome da Arte, Código AVA, Preço indexado Dimona)
        await prisma.product.update({
          where: { id: productId },
          data: {
            name: cardData.name || folder.artworkTitle,
            sku_master: cardData.artworkCode || folder.artworkCode,
            price: cardData.suggestedPriceBrl,
            cost_price: cardData.unitCostBrl,
            cost_baseline: cardData.unitCostBrl,
            is_price_indexed: true,
            ...(designFront ? { print_file_front_url: designFront } : {}),
            ...(designBack ? { print_file_back_url: designBack } : { print_file_back_url: null }),
          },
        });

        // 2) Substitui as imagens do card pela galeria completa ordenada da Grade
        await prisma.productImage.deleteMany({ where: { product_id: productId } });
        if (orderedUrls.length > 0) {
          await prisma.productImage.createMany({
            data: orderedUrls.map((u, idx) => ({
              product_id: productId,
              image_url: u,
              display_order: idx,
            })),
          });
        }

        // 3) Sincroniza StockVariant exclusivamente com as Cores × Tamanhos selecionadas na Grade
        const selectedColors = (cardData.colors || []).map((c) => c.name).filter(Boolean);
        const selectedSizes = (cardData.sizes || []).filter(Boolean);
        if (selectedColors.length > 0 && selectedSizes.length > 0) {
          const validKeys = new Set<string>();
          for (const color of selectedColors) {
            for (const size of selectedSizes) {
              validKeys.add(`${size}::${color}`);
              await prisma.stockVariant.upsert({
                where: { product_id_size_color: { product_id: productId, size, color } },
                update: { quantity: 99 },
                create: { product_id: productId, size, color, quantity: 99 },
              });
            }
          }
          // Remove variantes antigas que não fazem parte das cores/tamanhos selecionados na Grade (preservando se houver pedido vinculado)
          const existingVars = await prisma.stockVariant.findMany({
            where: { product_id: productId },
            include: { _count: { select: { order_items: true } } },
          });
          for (const v of existingVars) {
            if (!validKeys.has(`${v.size}::${v.color}`) && v._count.order_items === 0) {
              await prisma.stockVariant.delete({ where: { id: v.id } });
            }
          }
        }

        revalidatePath('/');
        revalidatePath(`/produtos/${product.slug}`);
        revalidatePath('/admin/grid-manager');

        return NextResponse.json({
          success: true,
          syncedFromGrade: true,
          colorsCount: selectedColors.length,
          imagesCount: orderedUrls.length,
          collectionId: product.collection_id,
        });
      }
    }

    // Vínculo avulso (mídia externa importada manualmente)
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
