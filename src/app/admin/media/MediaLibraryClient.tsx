"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { uploadMediaAction, getMediaAssets } from "../grid-manager/actions";
import type { CollectionMediaFolderEntry } from "@/lib/productGrid";
import styles from "./media-library.module.css";

interface MediaAsset {
  id: string;
  filename: string;
  file_url: string;
  mime_type: string;
  collection_id: string | null;
  created_at: string;
}

interface CollectionType {
  id: string;
  name: string;
  slug: string;
  year: number;
  season: string;
}

interface MediaLibraryClientProps {
  initialMedia: MediaAsset[];
  collectionsList: CollectionType[];
  initialCollectionId: string;
  selectingForProduct?: string | null;
  targetProductName?: string | null;
  activeStoreCollectionId?: string | null;
  collectionFolders?: CollectionMediaFolderEntry[];
}

export default function MediaLibraryClient({
  initialMedia,
  collectionsList,
  initialCollectionId,
  selectingForProduct = null,
  targetProductName = null,
  activeStoreCollectionId = null,
  collectionFolders = [],
}: MediaLibraryClientProps) {
  const router = useRouter();
  const pathname = usePathname();

  // Estados
  const [mediaList, setMediaList] = useState<MediaAsset[]>(initialMedia);
  const [filterCollectionId, setFilterCollectionId] = useState(initialCollectionId);
  const [activeStoreColId, setActiveStoreColId] = useState<string | null>(activeStoreCollectionId || null);
  const [uploading, setUploading] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [zoomedAsset, setZoomedAsset] = useState<MediaAsset | null>(null);
  const [foldersList, setFoldersList] = useState<CollectionMediaFolderEntry[]>(collectionFolders);
  const [deletingFolderId, setDeletingFolderId] = useState<string | null>(null);
  const [publishingFolderKey, setPublishingFolderKey] = useState<string | null>(null);
  const [resettingStudio, setResettingStudio] = useState(false);
  const [folderSubtabById, setFolderSubtabById] = useState<Record<string, "atelier" | "vitrine" | "producao">>({});
  const [feedback, setFeedback] = useState<{ type: "success" | "error" | null; message: string }>({
    type: null,
    message: "",
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Fechar modal de ampliação com ESC
  useEffect(() => {
    if (!zoomedAsset) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setZoomedAsset(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [zoomedAsset]);

  // Sincronizar o estado da lista e coleção quando as props mudam
  useEffect(() => {
    setMediaList(initialMedia);
    setFilterCollectionId(initialCollectionId);
    setActiveStoreColId(activeStoreCollectionId || null);
  }, [initialMedia, initialCollectionId, activeStoreCollectionId]);

  // Mostrar mensagens temporárias
  const triggerFeedback = (type: "success" | "error", message: string) => {
    setFeedback({ type, message });
    setTimeout(() => {
      setFeedback({ type: null, message: "" });
    }, 4000);
  };

  // Zerar Coleção Selecionada OU Zerar Tudo ("Todas as Coleções" -> MediaAsset + Studio + R2 + A001)
  const handleResetAllStudio = async () => {
    const isAllCollections = !filterCollectionId || filterCollectionId === "Todos";
    const selectedColObj = !isAllCollections
      ? collectionsList.find((c) => c.id === filterCollectionId)
      : null;
    const selectedColName = selectedColObj?.name || "";

    const confirmMsg = isAllCollections
      ? "ATENÇÃO: Como 'Todas as Coleções' está selecionado, isso vai zerar todas as Grades e Mídias da Biblioteca (incluindo pastas de Grade no Cloudflare R2).\n\nSuas Artes da Bandeja do Studio (Iniciais, Intermediárias, Finais e Aplicadas), Prompts e Códigos serão 100% PRESERVADOS para regerar as grades.\n\nDeseja continuar?"
      : `ATENÇÃO: Isso vai apagar todas as mídias e pastas de Grade da coleção "${selectedColName}" (preservando suas Artes da Bandeja do Studio e as demais coleções).\n\nDeseja continuar?`;

    if (!confirm(confirmMsg)) {
      return;
    }
    setResettingStudio(true);
    try {
      const res = await fetch("/api/admin/product-grid", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "RESET_ALL_STUDIO",
          collectionId: isAllCollections ? "Todos" : filterCollectionId,
          collectionName: selectedColName,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setMediaList([]);
        setFoldersList(Array.isArray(data.folders) ? data.folders : []);
        triggerFeedback("success", data.message || "Limpeza concluída!");
      } else {
        triggerFeedback("error", data.error || "Erro ao zerar mídias.");
      }
    } catch (err: any) {
      triggerFeedback("error", "Erro ao zerar mídias: " + (err?.message || "falha de rede"));
    } finally {
      setResettingStudio(false);
    }
  };

  // Alterar filtro de coleção (força carregamento limpo do servidor)
  const handleFilterChange = (colId: string) => {
    setFilterCollectionId(colId);
    
    const params = new URLSearchParams();
    if (colId !== "Todos") {
      params.set("collection", colId);
    }
    if (selectingForProduct) {
      params.set("selectingForProduct", selectingForProduct);
    }
    const query = params.toString();
    window.location.href = query ? `${pathname}?${query}` : pathname;
  };

  // Upload em lote de mídias direto na coleção selecionada
  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    if (filterCollectionId === "Todos" || !filterCollectionId) {
      triggerFeedback("error", "Selecione uma Coleção específica para fazer upload de mídias.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setUploading(true);
    const formData = new FormData();
    for (let i = 0; i < files.length; i++) {
      formData.append("files", files[i]);
    }

    try {
      const result = await uploadMediaAction(filterCollectionId, formData);
      if (result.success) {
        triggerFeedback("success", `${files.length} mídias carregadas com sucesso na coleção.`);
        
        // Atualizar lista local
        const media = await getMediaAssets(filterCollectionId);
        const serialized = media.map((asset) => ({
          id: asset.id,
          filename: asset.filename,
          file_url: asset.file_url,
          mime_type: asset.mime_type,
          collection_id: asset.collection_id,
          created_at: asset.created_at.toISOString(),
        }));
        setMediaList(serialized);

        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    } catch (err: any) {
      triggerFeedback("error", "Erro no upload: " + err.message);
    } finally {
      setUploading(false);
    }
  };

  // Excluir mídia permanentemente
  const handleDeleteAsset = async (assetId: string) => {
    if (!confirm("Deseja mesmo excluir permanentemente este arquivo da biblioteca?")) return;

    try {
      const res = await fetch(`/api/admin/media?id=${encodeURIComponent(assetId)}`, {
        method: "DELETE",
      });
      const result = await res.json();
      if (res.ok && result.success) {
        setMediaList((prev) => prev.filter((item) => item.id !== assetId));
        if (zoomedAsset?.id === assetId) setZoomedAsset(null);
        triggerFeedback("success", "Arquivo excluído da biblioteca.");
      } else {
        triggerFeedback("error", result.error || "Erro ao excluir arquivo.");
      }
    } catch (err: any) {
      triggerFeedback("error", "Erro ao excluir arquivo: " + (err?.message || "falha de rede"));
    }
  };

  // Selecionar mídia (Modo de Desvio — quando vier de uma Pasta da Grade, sincroniza automaticamente Nome, Código, Preço e Bolinhas de Cores)
  const handleSelectMedia = async (mediaUrl: string, folderId?: string) => {
    if (!selectingForProduct) return;
    setUploading(true);
    try {
      const res = await fetch("/api/admin/media/associate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: selectingForProduct,
          mediaUrl,
          ...(folderId ? { folderId } : {}),
        }),
      });
      const result = await res.json();
      if (!res.ok || !result.success) {
        triggerFeedback("error", result.error || "Erro ao vincular mídia ao produto.");
        return;
      }

      const activeColId =
        result.collectionId ||
        (filterCollectionId !== "Todos"
          ? filterCollectionId
          : collectionsList.length > 0
            ? collectionsList[0].id
            : "");
      window.location.href = `/admin/grid-manager?collection=${activeColId}&focusProduct=${selectingForProduct}&newMediaAdded=true`;
    } catch (err: any) {
      triggerFeedback("error", "Erro ao vincular mídia: " + (err?.message || "falha de rede"));
    } finally {
      setUploading(false);
    }
  };

  // Publicar coleção na Vitrine da Loja diretamente da Biblioteca
  const handlePublishStorefront = async (colId: string) => {
    setPublishing(true);
    try {
      const res = await fetch("/api/collections", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ collectionId: colId }),
      });
      const data = await res.json();
      if (data.success) {
        setActiveStoreColId(colId);
        const colName = collectionsList.find((c) => c.id === colId)?.name || "Coleção";
        triggerFeedback("success", `★ "${colName}" definida como Vitrine Ativa da Loja!`);
        router.refresh();
      } else {
        triggerFeedback("error", data.error || "Erro ao publicar na vitrine.");
      }
    } catch (err: any) {
      triggerFeedback("error", "Erro ao publicar: " + err.message);
    } finally {
      setPublishing(false);
    }
  };

  const isCollectionSelected = filterCollectionId !== "Todos" && !!filterCollectionId;
  const currentCollection = collectionsList.find((c) => c.id === filterCollectionId);

  return (
    <div className={styles.mediaContainer}>
      {/* Barra de Controles Unificada */}
      <section className={styles.controlsSection}>
        <div className={styles.toolbarLeft}>
          <div className={styles.fieldGroup}>
            <label className={styles.label}>Pasta da Coleção:</label>
            <select
              className={styles.select}
              value={filterCollectionId}
              onChange={(e) => handleFilterChange(e.target.value)}
            >
              <option value="Todos">Exibir Todas as Coleções</option>
              {collectionsList.map((col) => (
                <option key={col.id} value={col.id}>
                  {col.name} ({col.year} - {col.season}) {col.id === activeStoreColId ? "★ (Vitrine Ativa)" : ""}
                </option>
              ))}
            </select>
          </div>

          {/* Controle Direto de Publicação na Vitrine da Loja */}
          {isCollectionSelected && (
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              {filterCollectionId === activeStoreColId ? (
                <span
                  style={{
                    backgroundColor: "rgba(5, 150, 105, 0.14)",
                    border: "1px solid rgba(5, 150, 105, 0.35)",
                    color: "#065F46",
                    fontSize: "11px",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.6px",
                    padding: "8px 12px",
                    height: "38px",
                    display: "inline-flex",
                    alignItems: "center",
                    boxSizing: "border-box",
                  }}
                >
                  ★ Vitrine Ativa do Site
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => handlePublishStorefront(filterCollectionId)}
                  disabled={publishing}
                  style={{
                    backgroundColor: "#000000",
                    border: "1px solid #000000",
                    color: "#FEFCF5",
                    fontSize: "11px",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.6px",
                    padding: "8px 16px",
                    height: "38px",
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                    display: "inline-flex",
                    alignItems: "center",
                    boxSizing: "border-box",
                    transition: "all 0.2s ease",
                  }}
                  title="Publicar os produtos desta coleção na vitrine oficial da loja"
                >
                  {publishing ? "Publicando..." : "⚡ Definir como Vitrine Ativa"}
                </button>
              )}

              <Link
                href={`/admin/grid-manager?collection=${filterCollectionId}`}
                style={{
                  backgroundColor: "#FEFCF5",
                  border: "1px solid rgba(0, 0, 0, 0.22)",
                  color: "#000000",
                  fontSize: "11px",
                  fontWeight: 600,
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                  padding: "8px 12px",
                  height: "38px",
                  display: "inline-flex",
                  alignItems: "center",
                  textDecoration: "none",
                  boxSizing: "border-box",
                  whiteSpace: "nowrap",
                }}
              >
                Abrir Grid Manager ↗
              </Link>
            </div>
          )}

          <div className={styles.uploadGroup} style={{ gap: "8px" }}>
            <button
              type="button"
              onClick={handleResetAllStudio}
              disabled={resettingStudio}
              style={{
                backgroundColor: "rgba(220, 38, 38, 0.12)",
                border: "1px solid rgba(220, 38, 38, 0.50)",
                color: "#991B1B",
                fontSize: "11px",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.5px",
                padding: "8px 12px",
                height: "38px",
                cursor: resettingStudio ? "wait" : "pointer",
                whiteSpace: "nowrap",
                display: "inline-flex",
                alignItems: "center",
                boxSizing: "border-box",
              }}
              title={
                isCollectionSelected
                  ? "Apaga apenas as mídias e pastas de Grade da coleção selecionada (preservando as Artes da Bandeja e demais coleções)"
                  : "Zera apenas as Grades e Mídias da Biblioteca (preservando 100% das Artes da Bandeja do Studio, Prompts e Códigos)"
              }
            >
              {resettingStudio
                ? "Zerando..."
                : isCollectionSelected
                  ? "Zerar Coleção"
                  : "Zerar Grades & Biblioteca"}
            </button>
            <input
              type="file"
              multiple
              accept="image/*,video/*"
              className={styles.fileInputHidden}
              ref={fileInputRef}
              onChange={handleUpload}
              id="media-page-upload"
              disabled={!isCollectionSelected || uploading}
            />
            <label
              htmlFor="media-page-upload"
              className={`${styles.uploadBtn} ${!isCollectionSelected ? styles.uploadBtnDisabled : ""}`}
              title={
                !isCollectionSelected
                  ? "Selecione uma coleção específica para fazer upload"
                  : `Adicionar mídias para ${currentCollection?.name || "a coleção selecionada"}`
              }
            >
              {uploading
                ? "Importando..."
                : "Importar Mídia Externa"}
            </label>
          </div>
        </div>

        <div className={styles.toolbarRight}>
          <div className={styles.counterBadge}>
            <span className={styles.counterNumber}>{mediaList.length}</span>
            <span className={styles.counterLabel}>arquivos</span>
          </div>
        </div>
      </section>

      {/* Pastas Automáticas da Grade (Depto 07 -> Depto 08: Atelier Artístico · Vitrine · Produção) */}
      {(() => {
        const selectedCol = collectionsList.find((c) => c.id === filterCollectionId) || null;
        const visibleFolders =
          selectedCol && filterCollectionId !== "Todos"
            ? foldersList.filter(
                (f) =>
                  f.collectionName.trim().toLowerCase() === selectedCol.name.trim().toLowerCase()
              )
            : foldersList;

        const handleDeleteFolder = async (folder: CollectionMediaFolderEntry) => {
          if (
            !window.confirm(
              `Excluir a pasta "${folder.folderName}" da Biblioteca de Mídias (e remover arquivos vinculados no Cloudflare R2)?`
            )
          ) {
            return;
          }
          setDeletingFolderId(folder.id);
          try {
            const res = await fetch("/api/admin/product-grid", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "DELETE_MEDIA_LIBRARY_FOLDER",
                folderId: folder.id,
              }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
              throw new Error(data.error || "Erro ao excluir pasta.");
            }
            setFoldersList(Array.isArray(data.folders) ? data.folders : foldersList.filter((f) => f.id !== folder.id));
            triggerFeedback("success", data.message || `Pasta "${folder.folderName}" excluída.`);
          } catch (err: any) {
            triggerFeedback("error", err?.message || "Erro ao excluir pasta.");
          } finally {
            setDeletingFolderId(null);
          }
        };

        const handlePublishFolderToVitrine = async (
          folder: CollectionMediaFolderEntry,
          style: "artistic" | "technical"
        ) => {
          const busyKey = `${folder.id}:${style}`;
          setPublishingFolderKey(busyKey);
          try {
            const res = await fetch("/api/admin/product-grid", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "PUBLISH_FOLDER_TO_VITRINE",
                folderId: folder.id,
                style,
                collectionId: filterCollectionId !== "Todos" ? filterCollectionId : undefined,
              }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
              throw new Error(data.error || "Erro ao enviar para a Vitrine.");
            }
            triggerFeedback("success", data.message || "Card enviado para a Vitrine!");
          } catch (err: any) {
            triggerFeedback("error", err?.message || "Erro ao enviar para a Vitrine.");
          } finally {
            setPublishingFolderKey(null);
          }
        };

        const handleDeleteFolderAsset = async (
          folder: CollectionMediaFolderEntry,
          subtab: "atelier" | "vitrine" | "producao",
          assetUrl: string,
          assetLabel: string
        ) => {
          if (!window.confirm(`Excluir "${assetLabel}" desta subpasta?`)) return;
          try {
            const res = await fetch("/api/admin/product-grid", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "DELETE_MEDIA_LIBRARY_ASSET",
                folderId: folder.id,
                subtab,
                assetUrl,
              }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
              throw new Error(data.error || "Erro ao excluir imagem.");
            }
            if (Array.isArray(data.folders)) {
              setFoldersList(data.folders);
            }
            triggerFeedback("success", `"${assetLabel}" excluída.`);
          } catch (err: any) {
            triggerFeedback("error", err?.message || "Erro ao excluir imagem.");
          }
        };

        if (visibleFolders.length === 0) return null;

        return (
          <section className={styles.gallerySection} style={{ marginBottom: "18px" }}>
            <div className={styles.galleryHeader}>
              <h2 className={styles.galleryTitle}>
                Pastas da Coleção · Grade do Studio ({visibleFolders.length} arte{visibleFolders.length === 1 ? "" : "s"})
              </h2>
              <p className={styles.gallerySubtitle}>
                Links automáticos gerados ao criar a Grade no Depto 07 — Mockups Artísticos, Vitrine e Produção organizados sem duplicar arquivos.
              </p>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {visibleFolders.map((folder) => {
                const defaultTab = selectingForProduct ? "vitrine" : "atelier";
                const subtab = folderSubtabById[folder.id] || defaultTab;
                const atelierAssets = folder.subfolders.atelier.assets || [];
                const vitrineAssets = folder.subfolders.vitrine.assets || [];
                const producaoAssets = folder.subfolders.producao.assets || [];
                const activeAssets =
                  subtab === "atelier"
                    ? atelierAssets
                    : subtab === "vitrine"
                      ? vitrineAssets
                      : producaoAssets;

                return (
                  <div
                    key={folder.id}
                    style={{
                      background: "#F5F5F8",
                      border: "1px solid rgba(0,0,0,0.14)",
                      padding: "12px 14px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "10px",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                      <div>
                        <strong style={{ fontSize: "13px", textTransform: "uppercase", letterSpacing: "0.04em", color: "#111114" }}>
                          📁 {folder.collectionName} / {folder.folderName}
                        </strong>
                        <div style={{ fontSize: "11px", color: "#52525B", marginTop: "2px" }}>
                          Preço Vitrine: R$ {folder.subfolders.vitrine.cardData.suggestedPriceBrl.toFixed(2)} ·{" "}
                          {folder.subfolders.vitrine.cardData.colors.length} cor(es) ·{" "}
                          {folder.subfolders.producao.skus.length} SKUs Dimona
                        </div>
                      </div>

                      <div style={{ display: "inline-flex", gap: "6px", flexWrap: "wrap" }}>
                        {(
                          [
                            { key: "atelier", label: `Atelier · Instagram (${atelierAssets.length})` },
                            { key: "vitrine", label: `Biblioteca (${vitrineAssets.length})` },
                            { key: "producao", label: `Produção · Dimona (${producaoAssets.length})` },
                          ] as const
                        ).map((t) => {
                          const isActive = subtab === t.key;
                          return (
                            <button
                              key={t.key}
                              type="button"
                              onClick={() =>
                                setFolderSubtabById((prev) => ({ ...prev, [folder.id]: t.key }))
                              }
                              style={{
                                padding: "5px 10px",
                                fontSize: "11px",
                                fontWeight: 700,
                                cursor: "pointer",
                                border: isActive
                                  ? "1px solid rgba(220, 38, 38, 0.55)"
                                  : "1px solid rgba(0, 0, 0, 0.16)",
                                background: isActive ? "rgba(220, 38, 38, 0.14)" : "#FFFFFF",
                                color: isActive ? "#991B1B" : "#18181B",
                              }}
                            >
                              {t.label}
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          disabled={publishingFolderKey !== null}
                          onClick={() => void handlePublishFolderToVitrine(folder, "artistic")}
                          style={{
                            padding: "5px 10px",
                            fontSize: "11px",
                            fontWeight: 700,
                            cursor: publishingFolderKey ? "wait" : "pointer",
                            border: "1px solid #18181B",
                            background: "#18181B",
                            color: "#FEFCF5",
                          }}
                          title="Cria ou atualiza automaticamente o Card na Vitrine abrindo no Artístico com todas as bolinhas de cores selecionadas na Grade"
                        >
                          {publishingFolderKey === `${folder.id}:artistic`
                            ? "Enviando..."
                            : "⚡ Vitrine (Artístico)"}
                        </button>
                        <button
                          type="button"
                          disabled={publishingFolderKey !== null}
                          onClick={() => void handlePublishFolderToVitrine(folder, "technical")}
                          style={{
                            padding: "5px 10px",
                            fontSize: "11px",
                            fontWeight: 700,
                            cursor: publishingFolderKey ? "wait" : "pointer",
                            border: "1px solid #18181B",
                            background: "#FFFFFF",
                            color: "#18181B",
                          }}
                          title="Cria ou atualiza automaticamente o Card na Vitrine abrindo no Técnico com todas as bolinhas de cores selecionadas na Grade"
                        >
                          {publishingFolderKey === `${folder.id}:technical`
                            ? "Enviando..."
                            : "⚡ Vitrine (Técnico)"}
                        </button>
                        <button
                          type="button"
                          disabled={deletingFolderId === folder.id}
                          onClick={() => void handleDeleteFolder(folder)}
                          style={{
                            padding: "5px 10px",
                            fontSize: "11px",
                            fontWeight: 700,
                            cursor: deletingFolderId === folder.id ? "wait" : "pointer",
                            border: "1px solid rgba(185, 28, 28, 0.35)",
                            background: "#FEF2F2",
                            color: "#991B1B",
                          }}
                          title="Excluir esta pasta da Biblioteca de Mídias e limpar arquivos no Cloudflare R2"
                        >
                          {deletingFolderId === folder.id ? "Excluindo..." : "Excluir Pasta ×"}
                        </button>
                      </div>
                    </div>

                    {activeAssets.length === 0 ? (
                      <div style={{ fontSize: "12px", color: "#71717A", padding: "8px 0" }}>
                        Nenhum arquivo nesta subpasta ainda.
                      </div>
                    ) : (
                      <div className={styles.mediaGrid}>
                        {activeAssets.map((asset, idx) => {
                          const isTransparentA3 = asset.label.toLowerCase().includes("arte a3");
                          const thumbBgStyle: React.CSSProperties = isTransparentA3
                            ? {
                                backgroundColor: "#52525B",
                                backgroundImage:
                                  "linear-gradient(45deg, #62626B 25%, transparent 25%), linear-gradient(-45deg, #62626B 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #62626B 75%), linear-gradient(-45deg, transparent 75%, #62626B 75%)",
                                backgroundSize: "14px 14px",
                                backgroundPosition: "0 0, 0 7px, 7px -7px, -7px 0",
                              }
                            : {};
                          return (
                          <div key={`${folder.id}-${subtab}-${idx}`} className={styles.mediaCard}>
                            {selectingForProduct ? (
                              <button
                                type="button"
                                disabled={uploading}
                                onClick={() => void handleSelectMedia(asset.url, folder.id)}
                                className={styles.mediaThumbWrapper}
                                title={`Clique para vincular "${asset.label} — ${asset.colorName}" ao produto`}
                                style={{
                                  display: "block",
                                  width: "100%",
                                  padding: 0,
                                  border: "none",
                                  background: "transparent",
                                  cursor: uploading ? "wait" : "pointer",
                                  ...thumbBgStyle,
                                }}
                              >
                                <img
                                  src={asset.url}
                                  alt={`${asset.label} — ${asset.colorName}`}
                                  className={styles.mediaThumb}
                                />
                              </button>
                            ) : (
                              <a
                                href={asset.url}
                                target="_blank"
                                rel="noreferrer"
                                className={styles.mediaThumbWrapper}
                                title="Clique para abrir a imagem em tamanho real em uma nova guia"
                                style={{ display: "block", ...thumbBgStyle }}
                              >
                                <img
                                  src={asset.url}
                                  alt={`${asset.label} — ${asset.colorName}`}
                                  className={styles.mediaThumb}
                                />
                              </a>
                            )}
                            <div style={{ padding: "8px", display: "flex", flexDirection: "column", gap: "4px" }}>
                              <strong style={{ fontSize: "11px", color: "#18181B" }}>{asset.label}</strong>
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "6px" }}>
                                <span style={{ fontSize: "10.5px", color: "#52525B" }}>{asset.colorName}</span>
                                {selectingForProduct ? (
                                  <button
                                    type="button"
                                    disabled={uploading}
                                    onClick={() => void handleSelectMedia(asset.url, folder.id)}
                                    style={{
                                      padding: "3px 8px",
                                      fontSize: "10px",
                                      fontWeight: 700,
                                      textTransform: "uppercase",
                                      background: "#18181B",
                                      color: "#FEFCF5",
                                      border: "1px solid #18181B",
                                      cursor: uploading ? "wait" : "pointer",
                                    }}
                                  >
                                    {uploading ? "Vinculando..." : "VINCULAR"}
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleDeleteFolderAsset(
                                        folder,
                                        subtab,
                                        asset.url,
                                        `${asset.label} · ${asset.colorName}`
                                      )
                                    }
                                    className={styles.deleteBtn}
                                    title="Excluir apenas esta imagem"
                                  >
                                    EXCLUIR
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })()}

      {/* Grid de Mídias Cadastradas */}
      <section className={styles.gallerySection}>
        <div className={styles.galleryHeader}>
          <h2 className={styles.galleryTitle}>Mídias Cadastradas ({mediaList.length} arquivos)</h2>
          <p className={styles.gallerySubtitle}>Uploads manuais da Biblioteca (Cloudflare R2 / local) prontos para vinculação.</p>
        </div>

        <div className={styles.mediaGrid}>
          {mediaList.length === 0 ? (
            <div className={styles.emptyGallery}>Sem mídias cadastradas para o filtro ativo. Faça uploads acima.</div>
          ) : (
            mediaList.map((asset) => {
              const isVideo = asset.mime_type.startsWith("video");
              // Achar o nome da coleção correspondente
              const col = collectionsList.find((c) => c.id === asset.collection_id);
              
              return (
                <div
                  key={asset.id}
                  className={`${styles.mediaCard} ${selectingForProduct ? styles.mediaCardSelectable : ""}`}
                  onDoubleClick={() => selectingForProduct && handleSelectMedia(asset.file_url)}
                  title={selectingForProduct ? "Clique duplo para vincular este arquivo" : undefined}
                >
                  <div className={styles.mediaThumbWrapper}>
                    {isVideo ? (
                      <video src={asset.file_url} muted playsInline className={styles.mediaThumb} />
                    ) : (
                      <img src={asset.file_url} alt={asset.filename} className={styles.mediaThumb} />
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setZoomedAsset(asset);
                      }}
                      className={styles.zoomBtn}
                      title="Ampliar imagem para tamanho original"
                      aria-label="Ampliar imagem"
                    >
                      <svg
                        width="13"
                        height="13"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <circle cx="11" cy="11" r="8" />
                        <line x1="21" y1="21" x2="16.65" y2="16.65" />
                        <line x1="11" y1="8" x2="11" y2="14" />
                        <line x1="8" y1="11" x2="14" y2="11" />
                      </svg>
                    </button>
                  </div>
                  <div className={styles.mediaDetails}>
                    <span className={styles.filename} title={asset.filename}>
                      {asset.filename}
                    </span>
                    <div className={styles.mediaFooterRow}>
                      <span className={styles.collectionBadge}>
                        {col ? col.name : "Sem Coleção"}
                      </span>
                      <div className={styles.mediaFooterActions}>
                        {selectingForProduct && (
                          <button
                            type="button"
                            onClick={() => handleSelectMedia(asset.file_url)}
                            className={styles.selectAssetBtn}
                          >
                            Vincular
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteAsset(asset.id);
                          }}
                          className={styles.deleteBtn}
                          title="Excluir arquivo definitivamente da biblioteca"
                        >
                          Excluir
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Modal de Inspeção em Tamanho Original (Acionado por clique na Lupa) */}
      {zoomedAsset && (
        <div
          className={styles.zoomModalOverlay}
          onClick={() => setZoomedAsset(null)}
        >
          <div
            className={styles.zoomModalContent}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.zoomModalHeader}>
              <span className={styles.zoomModalFilename}>{zoomedAsset.filename}</span>
              <button
                type="button"
                className={styles.zoomModalCloseBtn}
                onClick={() => setZoomedAsset(null)}
                title="Fechar visualização (ESC)"
              >
                ×
              </button>
            </div>
            <div className={styles.zoomModalBody}>
              {zoomedAsset.mime_type.startsWith("video") ? (
                <video
                  src={zoomedAsset.file_url}
                  controls
                  autoPlay
                  className={styles.zoomModalMedia}
                />
              ) : (
                <img
                  src={zoomedAsset.file_url}
                  alt={zoomedAsset.filename}
                  className={styles.zoomModalMedia}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mensagens de Feedback */}
      {feedback.message && (
        <div
          className={`${styles.feedbackToast} ${
            feedback.type === "success" ? styles.toastSuccess : styles.toastError
          }`}
        >
          {feedback.message}
        </div>
      )}

    </div>
  );
}
