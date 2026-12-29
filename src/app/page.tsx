import React from "react";
import Image from "next/image";
import { prisma } from "@/lib/db";
import ProductGrid from "@/app/components/ProductGrid";
import CartStatus from "@/app/components/CartStatus";
import SalesChannelsSection from "@/app/components/SalesChannelsSection";
import HeroSlideshow from "@/app/components/HeroSlideshow";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

export default async function Home() {
  // 1. Identificar qual Coleção está definida como a vitrine ativa da loja
  let activeCollection: any = null;
  let activeCollectionId: string | null = null;

  try {
    const setting = await prisma.siteSettings.findUnique({
      where: { config_key: "active_collection" },
    });
    if (setting && (setting.config_value as any)?.collection_id) {
      activeCollectionId = (setting.config_value as any).collection_id;
    }

    if (activeCollectionId) {
      activeCollection = await prisma.collection.findUnique({
        where: { id: activeCollectionId },
      });
    }

    // Fallback: se não houver coleção explicitamente chaveada, usa a mais recente
    if (!activeCollection) {
      activeCollection = await prisma.collection.findFirst({
        orderBy: { created_at: "desc" },
      });
      activeCollectionId = activeCollection?.id || null;
    }
  } catch (error) {
    console.error("Erro ao buscar coleção ativa:", error);
  }

  // 2. Buscar os produtos ativos exclusivamente da Coleção selecionada
  let products: any[] = [];
  try {
    const whereClause: any = {
      is_active: true,
    };
    if (activeCollectionId) {
      whereClause.collection_id = activeCollectionId;
    }

    products = await prisma.product.findMany({
      where: whereClause,
      include: {
        images: {
          orderBy: {
            display_order: "asc",
          },
        },
        variants: true,
      },
      orderBy: {
        display_order: "asc",
      },
    });
  } catch (error) {
    console.error("Erro ao buscar produtos do PostgreSQL:", error);
  }

  // Serializar os produtos para converter objetos Decimal do Prisma em numbers simples
  const serializedProducts = products.map((product) => ({
    id: product.id,
    name: product.name,
    slug: product.slug,
    price: Number(product.price),
    sku_master: product.sku_master || null,
    card_type: product.card_type,
    colors: Array.from(
      new Set(
        (product.variants || [])
          .map((v: any) => String(v.color || "").trim())
          .filter(Boolean)
      )
    ) as string[],
    images: product.images.map((img: any) => ({
      image_url:
        typeof img.image_url === "string" &&
        img.image_url.startsWith("/uploads/") &&
        !img.image_url.startsWith("/uploads/boardroom-docs/")
          ? `/api/media/${encodeURIComponent(img.image_url.slice("/uploads/".length))}`
          : img.image_url,
    })),
  }));

  return (
    <div className={styles.page}>
      <main className={styles.main}>
        {/* Seção Hero / Banner Principal (Slideshow Editorial com 3 artes no Desktop) */}
        <section className={styles.hero}>
          <HeroSlideshow />

          {/* Versão Card para Celular (Mesmo padrão dos cards de produto) */}
          <div className={styles.heroCardMobile}>
            <div className={styles.heroImageContainerMobile}>
              <Image
                src="/imagens/CAPA/CapaCelular.png"
                alt="AVA Sem Limites Banner Mobile"
                fill
                priority
                sizes="(max-width: 768px) 100vw, 0vw"
                className={styles.heroImageMobile}
              />
            </div>
          </div>
        </section>

        {/* Seção da Vitrine de Produtos */}
        <section id="vitrine" className={styles.collectionSection}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <span className={styles.titleMain}>
                {activeCollection ? activeCollection.name : "Summer Collection"}
              </span>
              <span className={styles.titleYear}>
                {" "}{activeCollection ? `${activeCollection.season} ${activeCollection.year}` : "2027"}
              </span>
            </h2>
          </div>
          {/* Grid de 3 colunas com controle de inspeção ativa e vidro fumê nos 8 vizinhos */}
          <ProductGrid products={serializedProducts} />
        </section>

        {/* Autoridade Nacional — Os 10 Canais de Venda */}
        <SalesChannelsSection />
      </main>

      <footer id="footer" className={styles.footer}>
        <span>© {new Date().getFullYear()} AVA SEM LIMITES. Todos os direitos reservados.</span>
        {" · "}
        <a href="/rastreio" style={{ color: "inherit", textDecoration: "underline", textUnderlineOffset: "3px" }}>
          Rastrear Pedido
        </a>
      </footer>
    </div>
  );
}
