import React from "react";
import { prisma } from "@/lib/db";
import { getMediaAssets, getActiveStoreCollectionId } from "../grid-manager/actions";
import MediaLibraryClient from "./MediaLibraryClient";
import type { CollectionMediaFolderEntry } from "@/lib/productGrid";
import AdminHeader from "../AdminHeader";
import adminStyles from "../admin-cockpit.module.css";
import styles from "./media-library.module.css";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function MediaLibraryPage({ searchParams }: PageProps) {
  const resolvedSearchParams = await searchParams;
  const collectionId = (resolvedSearchParams.collection as string) || "Todos";
  const selectingForProduct = (resolvedSearchParams.selectingForProduct as string) || null;

  // 1. Buscar todas as mídias da coleção selecionada (ou todas), a vitrine ativa e as pastas automáticas da Grade
  const [rawMedia, rawCollections, activeStoreCollectionId, mediaLibRow] = await Promise.all([
    getMediaAssets(collectionId),
    prisma.collection.findMany({
      orderBy: { created_at: "desc" },
    }),
    getActiveStoreCollectionId(),
    prisma.siteSettings.findUnique({
      where: { config_key: "ava_collection_media_library_v1" },
    }),
  ]);

  const collectionFolders: CollectionMediaFolderEntry[] = Array.isArray(mediaLibRow?.config_value)
    ? (mediaLibRow.config_value as unknown as CollectionMediaFolderEntry[])
    : [];

  // 2. Buscar nome do produto alvo se estiver em modo de seleção
  let targetProductName: string | null = null;
  if (selectingForProduct) {
    const prod = await prisma.product.findUnique({
      where: { id: selectingForProduct },
      select: { name: true },
    });
    if (prod) {
      targetProductName = prod.name;
    }
  }

  // Serialização dos objetos Prisma (Decimal/Date -> Plain Objects)
  const mediaList = rawMedia.map((asset) => ({
    id: asset.id,
    filename: asset.filename,
    file_url: asset.file_url,
    mime_type: asset.mime_type,
    collection_id: asset.collection_id,
    created_at: asset.created_at.toISOString(),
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
        <MediaLibraryClient
          key={collectionId}
          initialMedia={mediaList}
          collectionsList={collections}
          initialCollectionId={collectionId}
          selectingForProduct={selectingForProduct}
          targetProductName={targetProductName}
          activeStoreCollectionId={activeStoreCollectionId}
          collectionFolders={collectionFolders}
        />
      </main>
    </div>
  );
}
