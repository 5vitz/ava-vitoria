"use server";

import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { prisma } from "@/lib/db";
import { revalidatePath } from "next/cache";
import fs from "fs/promises";
import path from "path";
import { uploadMediaToStorage, guessContentTypeFromFilename } from "@/lib/storage";

// Auxiliar para verificar autenticação
async function requireAuth() {
  const session = await getServerSession(authOptions);
  if (!session) {
    throw new Error("Não autorizado. Você precisa estar autenticado.");
  }
  return session;
}

// 1. Criar novo produto vazio (card no grid) associado a uma coleção
export async function createProductCard(collectionId: string, cardType = 1, targetPosition?: number) {
  await requireAuth();

  const timestamp = Date.now();

  const result = await prisma.$transaction(async (tx) => {
    // Buscar todos os produtos desta coleção ordenados por display_order
    const existingProducts = await tx.product.findMany({
      where: { collection_id: collectionId },
      orderBy: { display_order: "asc" },
    });

    let newOrder = existingProducts.length;

    // Se uma posição específica foi solicitada e ela está dentro do intervalo de produtos existentes
    if (targetPosition !== undefined && targetPosition >= 1 && targetPosition <= existingProducts.length) {
      const targetIndex = targetPosition - 1;
      newOrder = targetIndex;

      // Incrementar em 1 o display_order de todos os produtos que estão no índice alvo ou posterior
      await tx.product.updateMany({
        where: {
          collection_id: collectionId,
          display_order: { gte: targetIndex },
        },
        data: {
          display_order: { increment: 1 },
        },
      });
    }

    // Criar o novo produto na posição de ordem correspondente
    const product = await tx.product.create({
      data: {
        name: "Novo Produto",
        slug: `novo-produto-${timestamp}`,
        description: "Edite a descrição deste produto.",
        price: 0,
        is_active: true,
        display_order: newOrder,
        collection_id: collectionId,
        card_type: cardType,
      },
    });

    // Sem variantes legadas falsas (Branco/Preto): as cores reais entram via Grade (Ponte 1-Clique) ou configuração explícita do produto.

    return product;
  });

  revalidatePath("/");
  revalidatePath("/admin/grid-manager");
  return { success: true, product: result };
}

// 2. Deletar produto (ou arquivar com segurança se houver pedidos vinculados)
export async function deleteProductCard(productId: string) {
  await requireAuth();

  try {
    const linkedOrdersCount = await prisma.orderItem.count({
      where: {
        variant: { product_id: productId },
      },
    });

    if (linkedOrdersCount > 0) {
      const existing = await prisma.product.findUnique({
        where: { id: productId },
        select: { slug: true },
      });

      await prisma.product.update({
        where: { id: productId },
        data: {
          is_active: false,
          collection_id: null,
          slug: `${existing?.slug || productId.slice(0, 8)}-arq-${Date.now().toString().slice(-6)}`,
        },
      });

      revalidatePath("/");
      revalidatePath("/admin/grid-manager");
      return {
        success: true,
        archived: true,
        message:
          "Card removido da coleção e da vitrine (arquivado no banco para preservar o histórico de pedidos vinculados).",
      };
    }

    await prisma.product.delete({
      where: { id: productId },
    });

    revalidatePath("/");
    revalidatePath("/admin/grid-manager");
    return { success: true, archived: false };
  } catch (err: any) {
    console.error("Erro em deleteProductCard:", err);
    return {
      success: false,
      error: err?.message || "Não foi possível remover o produto.",
    };
  }
}

// 3. Persistir a ordenação dos produtos
export async function reorderProductCards(orderedIds: string[]) {
  await requireAuth();

  // Executar as atualizações em uma transação do Prisma
  await prisma.$transaction(
    orderedIds.map((id, index) =>
      prisma.product.update({
        where: { id },
        data: { display_order: index },
      })
    )
  );

  revalidatePath("/");
  revalidatePath("/admin/grid-manager");
  return { success: true };
}

// 4. Salvar detalhes editados do produto (metadados apenas para o Grid Manager)
export async function saveProductDetails(
  productId: string,
  data: {
    name: string;
    price: number;
    description: string;
    cardType: number;
  }
) {
  await requireAuth();

  // Gerar slug a partir do nome
  const cleanSlug = data.name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");

  // Garantir unicidade do slug se já existir outro
  let slug = cleanSlug || `produto-${productId.slice(0, 8)}`;
  const existingProduct = await prisma.product.findFirst({
    where: {
      slug,
      NOT: { id: productId },
    },
  });
  if (existingProduct) {
    slug = `${slug}-${Date.now().toString().slice(-4)}`;
  }

  await prisma.product.update({
    where: { id: productId },
    data: {
      name: data.name,
      price: data.price,
      description: data.description,
      card_type: data.cardType,
      slug,
    },
  });

  revalidatePath("/");
  revalidatePath("/admin/grid-manager");
  return { success: true };
}

export async function saveProductStockAndVariants(
  productId: string,
  data: {
    sizes: string[];
    colors: string[];
    variantsStock: { [key: string]: number }; // chave "tamanho:cor" -> quantidade
  }
) {
  await requireAuth();

  // Armazenar os tamanhos e cores ativos no campo JSONB size_chart para facilidade de carregamento
  const sizeChartConfig = {
    sizes: data.sizes,
    colors: data.colors,
  };

  await prisma.product.update({
    where: { id: productId },
    data: {
      size_chart: sizeChartConfig as any,
    },
  });

  // Atualizar/Criar as variantes de estoque
  const existingVariants = await prisma.stockVariant.findMany({
    where: { product_id: productId },
  });

  // 1. Atualizar ou Criar para as combinações ativas
  for (const size of data.sizes) {
    for (const color of data.colors) {
      const key = `${size}:${color}`;
      const qty = typeof data.variantsStock[key] === "number" ? data.variantsStock[key] : 0;

      const existing = existingVariants.find((v) => v.size === size && v.color === color);

      if (existing) {
        await prisma.stockVariant.update({
          where: { id: existing.id },
          data: { quantity: qty },
        });
      } else {
        await prisma.stockVariant.create({
          data: {
            product_id: productId,
            size,
            color,
            quantity: qty,
          },
        });
      }
    }
  }

  // 2. Limpar ou desativar variações antigas que não estão mais nas combinações ativas
  for (const extVar of existingVariants) {
    const isStillActive = data.sizes.includes(extVar.size) && data.colors.includes(extVar.color);
    if (!isStillActive) {
      try {
        await prisma.stockVariant.delete({
          where: { id: extVar.id },
        });
      } catch (err) {
        // Se houver pedidos vinculados e falhar a deleção por restrição física, zeramos o estoque
        await prisma.stockVariant.update({
          where: { id: extVar.id },
          data: { quantity: 0 },
        });
      }
    }
  }

  revalidatePath("/");
  revalidatePath("/admin/grid-manager");
  return { success: true };
}

// 5. Obter biblioteca de mídias por coleção
export async function getMediaAssets(collectionId?: string) {
  await requireAuth();

  const where = collectionId && collectionId !== "Todos" ? { collection_id: collectionId } : {};
  const assets = await prisma.mediaAsset.findMany({
    where,
    orderBy: { created_at: "desc" },
  });

  return assets.map((asset) => {
    if (asset.file_url.startsWith("/uploads/") && !asset.file_url.startsWith("/uploads/boardroom-docs/")) {
      const filename = asset.file_url.slice("/uploads/".length);
      return {
        ...asset,
        file_url: `/api/media/${encodeURIComponent(filename)}`,
      };
    }
    return asset;
  });
}

// 6. Criar Coleção (Projeto)
export async function createCollectionAction(data: { name: string; year: number; season: string }) {
  await requireAuth();

  const cleanSlug = data.name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");

  const slug = cleanSlug || `collection-${Date.now()}`;

  // Verificar duplicidade de nome ou slug
  const existing = await prisma.collection.findFirst({
    where: {
      OR: [
        { name: { equals: data.name, mode: "insensitive" } },
        { slug: slug }
      ]
    }
  });

  if (existing) {
    throw new Error("Uma coleção com este nome já existe.");
  }

  const collection = await prisma.collection.create({
    data: {
      name: data.name,
      year: data.year,
      season: data.season,
      slug: slug,
    },
  });

  revalidatePath("/admin");
  return { success: true, collection };
}

// 7. Obter Coleções com Busca Inteligente Cruzada (nome, ano, season, nome de produto)
export async function getCollections(searchQuery?: string) {
  await requireAuth();

  if (!searchQuery || searchQuery.trim() === "") {
    return await prisma.collection.findMany({
      orderBy: { created_at: "desc" },
    });
  }

  const query = searchQuery.trim();
  const parsedYear = parseInt(query);

  const orConditions: any[] = [
    { name: { contains: query, mode: "insensitive" } },
    { season: { contains: query, mode: "insensitive" } },
    {
      products: {
        some: {
          name: { contains: query, mode: "insensitive" },
        },
      },
    },
  ];

  if (!isNaN(parsedYear)) {
    orConditions.push({ year: parsedYear });
  }

  return await prisma.collection.findMany({
    where: {
      OR: orConditions,
    },
    orderBy: { created_at: "desc" },
  });
}

// 8. Deletar mídia da biblioteca
export async function deleteMediaAsset(assetId: string) {
  await requireAuth();

  const asset = await prisma.mediaAsset.findUnique({
    where: { id: assetId },
  });

  if (asset) {
    // Tentar remover o arquivo físico (data/media-uploads ou legado public/uploads)
    try {
      const filePath = asset.file_url.startsWith("/api/media/")
        ? path.join(process.cwd(), "data", "media-uploads", path.basename(decodeURIComponent(asset.file_url.slice("/api/media/".length))))
        : path.join(process.cwd(), "public", asset.file_url);
      await fs.unlink(filePath);
    } catch (err) {
      console.warn("Erro ao apagar arquivo físico, prosseguindo com exclusão no banco:", err);
    }

    await prisma.mediaAsset.delete({
      where: { id: assetId },
    });
  }

  return { success: true };
}

// 9. Vincular mídia da biblioteca a um produto
export async function associateMediaToProduct(productId: string, mediaUrl: string) {
  await requireAuth();

  const normalizedUrl =
    mediaUrl.startsWith("/uploads/") && !mediaUrl.startsWith("/uploads/boardroom-docs/")
      ? `/api/media/${encodeURIComponent(mediaUrl.slice("/uploads/".length))}`
      : mediaUrl;

  // Achar o display_order máximo das imagens atuais deste produto
  const lastImage = await prisma.productImage.findFirst({
    where: { product_id: productId },
    orderBy: { display_order: "desc" },
  });

  const nextOrder = lastImage ? lastImage.display_order + 1 : 0;

  const productImage = await prisma.productImage.create({
    data: {
      product_id: productId,
      image_url: normalizedUrl,
      display_order: nextOrder,
    },
  });

  revalidatePath("/");
  revalidatePath("/admin/grid-manager");
  return { success: true, productImage };
}

// 10. Desvincular/deletar mídia de um produto
export async function disassociateMediaFromProduct(productImageId: string) {
  await requireAuth();

  await prisma.productImage.delete({
    where: { id: productImageId },
  });

  revalidatePath("/");
  revalidatePath("/admin/grid-manager");
  return { success: true };
}

// 11. Upload em lote de mídias para uma Coleção
export async function uploadMediaAction(collectionId: string, formData: FormData) {
  await requireAuth();

  const files = formData.getAll("files") as File[];
  if (!files || files.length === 0) {
    throw new Error("Nenhum arquivo enviado.");
  }

  const savedAssets = [];

  for (const file of files) {
    if (!file.name) continue;

    const sanitizeFilename = file.name
      .toLowerCase()
      .replace(/[^a-z0-9.]+/g, "_");
    
    // Evitar colisões de nomes de arquivos anexando um hash/timestamp
    const ext = path.extname(sanitizeFilename);
    const base = path.basename(sanitizeFilename, ext);
    const uniqueFilename = `${base}_${Date.now()}${ext}`;

    const buffer = Buffer.from(await file.arrayBuffer());
    const uploaded = await uploadMediaToStorage({
      storeId: "ava",
      folder: "library",
      filename: uniqueFilename,
      buffer,
      contentType: file.type || guessContentTypeFromFilename(uniqueFilename),
      visibility: "public",
    });

    const fileUrl = uploaded.url;

    // Registrar na tabela do banco
    const asset = await prisma.mediaAsset.create({
      data: {
        filename: file.name,
        file_url: fileUrl,
        mime_type: file.type || "application/octet-stream",
        collection_id: collectionId && collectionId !== "Todos" ? collectionId : null,
      },
    });

    savedAssets.push(asset);
  }

  return { success: true, assets: savedAssets };
}

// 12. Deletar Coleção (Projeto)
export async function deleteCollectionAction(collectionId: string) {
  await requireAuth();

  // Deletar os produtos associados a esta coleção primeiro (limpeza completa em cascata)
  await prisma.product.deleteMany({
    where: { collection_id: collectionId },
  });

  // Deletar a coleção em si
  await prisma.collection.delete({
    where: { id: collectionId },
  });

  revalidatePath("/admin");
  revalidatePath("/");
  return { success: true };
}

// 13. Definir Coleção Ativa da Vitrine da Loja
export async function setActiveStoreCollection(collectionId: string) {
  await requireAuth();

  await prisma.siteSettings.upsert({
    where: { config_key: "active_collection" },
    update: {
      config_value: { collection_id: collectionId },
    },
    create: {
      config_key: "active_collection",
      config_value: { collection_id: collectionId },
    },
  });

  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/admin/media");
  revalidatePath("/admin/grid-manager");
  return { success: true, activeCollectionId: collectionId };
}

// 14. Obter ID da Coleção Ativa da Vitrine da Loja
export async function getActiveStoreCollectionId(): Promise<string | null> {
  try {
    const setting = await prisma.siteSettings.findUnique({
      where: { config_key: "active_collection" },
    });
    if (setting && (setting.config_value as any)?.collection_id) {
      return (setting.config_value as any).collection_id;
    }
  } catch (err) {
    console.error("Erro ao buscar active_collection:", err);
  }
  return null;
}

