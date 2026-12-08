import React from "react";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import GridManagerClient from "./GridManagerClient";
import { getMediaAssets, getActiveStoreCollectionId } from "./actions";
import AdminHeader from "../AdminHeader";
import adminStyles from "../admin-cockpit.module.css";
import styles from "./grid-manager.module.css";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function GridManagerPage({ searchParams }: PageProps) {
  const resolvedSearchParams = await searchParams;
  let collectionId = resolvedSearchParams.collection as string;
  const selectingForProduct = (resolvedSearchParams.selectingForProduct as string) || "";

  // Resolver ID da coleção ativa caso não tenha sido passado explicitamente na URL
  const activeStoreCollectionId = await getActiveStoreCollectionId();

  if (!collectionId) {
    if (activeStoreCollectionId) {
      collectionId = activeStoreCollectionId;
    } else {
      const latestCol = await prisma.collection.findFirst({
        orderBy: { created_at: "desc" },
      });
      if (latestCol) {
        collectionId = latestCol.id;
      }
    }
    // Redireciona para URL canônica com o collectionId resolvido
    if (collectionId) {
      redirect(`/admin/grid-manager?collection=${collectionId}`);
    } else {
      redirect("/admin/atelier");
    }
  }

  // Buscar a Coleção atual
  const currentCollection = await prisma.collection.findUnique({
    where: { id: collectionId },
  });

  if (!currentCollection) {
    redirect("/admin/atelier");
  }

  // 1. Buscar produtos desta coleção ordenados por display_order com suas imagens e variantes de estoque
  const rawProducts = await prisma.product.findMany({
    where: {
      collection_id: collectionId,
    },
    orderBy: {
      display_order: "asc",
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

  // 2. Buscar todas as coleções para possibilitar troca rápida
  const rawCollections = await prisma.collection.findMany({
    orderBy: {
      created_at: "desc",
    },
  });

  // Serialização cirúrgica para evitar quebras do Next.js (Decimal/Date -> Plain Objects)
  const products = rawProducts.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    description: p.description,
    price: Number(p.price), // Decimal -> number
    is_active: p.is_active,
    display_order: p.display_order,
    card_type: p.card_type,
    size_chart: p.size_chart, // JSON
    collection_id: p.collection_id,
    images: p.images.map((img) => ({
      id: img.id,
      image_url:
        img.image_url.startsWith("/uploads/") && !img.image_url.startsWith("/uploads/boardroom-docs/")
          ? `/api/media/${encodeURIComponent(img.image_url.slice("/uploads/".length))}`
          : img.image_url,
      display_order: img.display_order,
    })),
    variants: p.variants.map((v) => ({
      id: v.id,
      size: v.size,
      color: v.color,
      quantity: v.quantity,
    })),
  }));

  const collections = rawCollections.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    year: c.year,
    season: c.season,
  }));

  return (
    <div className={`${adminStyles.adminLayout} ${styles.adminContainer}`}>
      <AdminHeader />

      <main className={styles.adminMain}>
        <GridManagerClient 
          key={currentCollection.id}
          initialProducts={products} 
          collectionsList={collections}
          currentCollection={currentCollection}
          initialSelectingForProduct={selectingForProduct}
          initialIsStorefrontActive={activeStoreCollectionId === currentCollection.id}
          activeStoreCollectionId={activeStoreCollectionId}
        />
      </main>
    </div>
  );
}
