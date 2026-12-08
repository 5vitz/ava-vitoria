import React from "react";
import { prisma } from "@/lib/db";
import { notFound } from "next/navigation";
import Image from "next/image";
import ProductDetailsClient, {
  ProductPrimaryImage,
  ScrollToTopButton,
} from "./ProductDetailsClient";
import styles from "./product-details.module.css";

export const dynamic = "force-dynamic";

interface ProductPageProps {
  params: Promise<{
    slug: string;
  }>;
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;

  // Buscar o produto com suas imagens e variantes de estoque no PostgreSQL
  const product = await prisma.product.findUnique({
    where: {
      slug,
      is_active: true,
    },
    include: {
      images: {
        orderBy: {
          display_order: "asc",
        },
      },
      variants: true,
    },
  });

  if (!product) {
    notFound();
  }

  const serializedProduct = {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    price: Number(product.price),
    product_category: product.product_category,
    size_chart: product.size_chart,
    images: product.images.map((img) => ({
      image_url:
        img.image_url.startsWith("/uploads/") && !img.image_url.startsWith("/uploads/boardroom-docs/")
          ? `/api/media/${encodeURIComponent(img.image_url.slice("/uploads/".length))}`
          : img.image_url,
    })),
    variants: product.variants.map((v) => ({
      id: v.id,
      size: v.size,
      color: v.color,
      quantity: v.quantity,
    })),
  };

  const images = serializedProduct.images.length > 0
    ? serializedProduct.images.map((img) => img.image_url)
    : ["/imagens/COLECAO/01.jpg"];

  const firstImage = images[0];
  const remainingImages = images.slice(1);
  const totalItemsCount = 1 + 1 + remainingImages.length;
  const isOdd = totalItemsCount % 2 !== 0;

  return (
    <div className={styles.pageWrapper}>
      <div className={styles.container}>
        {/* Grid Unificado de 2 Colunas com bordas compartilhadas de 1px */}
        <div className={styles.unifiedGrid}>
          {/* Linha 1 - Coluna 1: Primeira Foto (reage ao clique nas bolinhas de cor) */}
          <ProductPrimaryImage defaultImageUrl={firstImage} alt={product.name} />

          {/* Linha 1 - Coluna 2: Detalhes e Compra */}
          <ProductDetailsClient product={serializedProduct} />

          {/* Linhas seguintes: Fotos Adicionais */}
          {remainingImages.map((imageUrl, idx) => (
            <div key={idx} className={styles.imageCard}>
              <Image
                src={imageUrl}
                alt={`${product.name} - foto ${idx + 2}`}
                fill
                sizes="(max-width: 768px) 100vw, 50vw"
                className={styles.productImage}
              />
            </div>
          ))}

          {/* Célula em branco para manter alinhamento perfeito se a quantidade total de cards for ímpar */}
          {isOdd && <div className={styles.emptyCard} />}
        </div>

        {/* Botão Voltar ao Topo */}
        <ScrollToTopButton />
      </div>
    </div>
  );
}
