import React from "react";
import Image from "next/image";
import { prisma } from "@/lib/db";
import { notFound } from "next/navigation";
import ProductDetailsClient, {
  ProductGalleryColumn,
  ScrollToTopButton,
} from "./ProductDetailsClient";
import styles from "./product-details.module.css";

export const dynamic = "force-dynamic";

interface ProductPageProps {
  params: Promise<{
    slug: string;
  }>;
  searchParams?: Promise<{
    cor?: string;
  }>;
}

export default async function ProductPage({ params, searchParams }: ProductPageProps) {
  const { slug } = await params;
  const resolvedSearch = searchParams ? await searchParams : {};
  const initialColor = typeof resolvedSearch?.cor === "string" ? resolvedSearch.cor : undefined;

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

  // Cor padrão da Tela de Compra: ?cor= da Vitrine > sorteio randômico entre as cores disponíveis
  const availableColors = Array.from(new Set(serializedProduct.variants.map((v) => v.color)));
  const randomFallbackColor =
    availableColors.length > 0
      ? availableColors[Math.floor(Math.random() * availableColors.length)]
      : undefined;
  const resolvedInitialColor =
    (initialColor &&
      availableColors.find((c) => c.toLowerCase() === initialColor.trim().toLowerCase())) ||
    randomFallbackColor;

  return (
    <div className={styles.pageWrapper}>
      <div className={styles.container}>
        {/* Grid Unificado de 2 Colunas: Fotos 1:1 roláveis à esquerda (trocam por cor) | Compra fixa (sticky) à direita */}
        <div className={styles.unifiedGrid}>
          {/* Coluna 1 (Esquerda): Galeria 1:1 reativa por cor selecionada */}
          <ProductGalleryColumn
            defaultImages={images}
            initialColor={resolvedInitialColor}
            alt={product.name}
          />

          {/* Coluna 2 (Direita): Detalhes e Compra sempre visíveis (sticky) */}
          <div className={styles.detailsSidebar}>
            <ProductDetailsClient
              product={serializedProduct}
              initialColor={resolvedInitialColor}
            />
          </div>
        </div>

        {/* Banner Editorial Full-Width da Gola em Alta Definição */}
        <section
          className={styles.collarBannerSection}
          aria-label="Detalhe da Gola AVA Sem Limites"
        >
          <Image
            src="/imagens/HERO/hero-gola-ava-prata.jpg"
            alt="AVA Sem Limites — Detalhe Gola Algodão Fio 30.1"
            width={2230}
            height={705}
            sizes="100vw"
            className={styles.collarBannerImage}
          />
        </section>

        {/* Botão Voltar ao Topo */}
        <ScrollToTopButton />
      </div>
    </div>
  );
}
