'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import styles from '../admin-cockpit.module.css';
import studioStyles from './marketing-studio.module.css';
import {
  VisualPromptV2,
  VisualPromptBlockKey,
  VISUAL_PROMPT_V2_BLOCKS,
  DEFAULT_VISUAL_PROMPT_V2,
  compileVisualPromptV2,
} from '@/lib/artworks';
import {
  PrimaryArtType,
  PRIMARY_ART_TYPES,
  ProductGridItem,
} from '@/lib/productGrid';
import { setRuntimeDimonaSkuTable } from '@/lib/dimonaSkuCatalog';
import AvaMockupStudio, { type LiveA3PreviewPayload } from './AvaMockupStudio';
import ProductGridGallery from './ProductGridGallery';
import TypographicAgentCard from './TypographicAgentCard';
import StudioPhaseActionBar from './studio/StudioPhaseActionBar';
import {
  upscaleImageTo300DpiDataUrl,
  extractTransparentPngOnCanvas,
  smoothImageEdgesDataUrl,
  convertImageToHighContrastBwDataUrl,
} from '@/lib/studio/imageProcessing';

interface StudioRefItem {
  id: string;
  title: string;
  previewUrl: string;
  type: string;
}

export interface IncomingTypoArtPayload {
  id: string;
  mode: 'replace' | 'overlay';
  title: string;
  frontImageUrl?: string;
  backImageUrl?: string;
  sha256: string;
}

interface ProductBuilderCardProps {
  collectionName: string;
  collectionSeason: string;
  collectionYear: string;
  collectionTheme: string;
  collectionConcept: string;
  activeMixModelIds: string[];
  totalMixPieces: number;
  incomingTypoArt?: IncomingTypoArtPayload | null;
  onActiveArtChange?: (hasActiveArt: boolean) => void;
  onNotify?: (msg: string) => void;
}

type EditorTabKey = VisualPromptBlockKey | 'CUSTOM';

interface CustomPromptKey {
  id: string;
  label: string;
  value: string;
  enabled: boolean;
}

interface SavedWritingPromptItem {
  artworkCode: string;
  artworkTitle: string;
  artType: string;
  writingMatrix: VisualPromptV2;
  disabledKeys: VisualPromptBlockKey[];
  customKeys: CustomPromptKey[];
  compiledPrompt: string;
  savedAt: string;
  sha256?: string;
}

export default function ProductBuilderCard({
  collectionName,
  collectionSeason,
  collectionYear,
  collectionTheme,
  collectionConcept,
  activeMixModelIds,
  totalMixPieces,
  incomingTypoArt,
  onActiveArtChange,
  onNotify,
}: ProductBuilderCardProps) {
  const [openCard, setOpenCard] = useState(false);

  // Passo 1 · Identidade Única (Nome da Arte + Código Sequencial Automático A001, A002... + Trava Somente Leitura / Renomear)
  const [artType, setArtType] = useState<PrimaryArtType>('GEOMETRIC');
  const [nextArtworkCode, setNextArtworkCode] = useState('A001');
  const [artworkCode, setArtworkCode] = useState('A001');
  const [artworkTitle, setArtworkTitle] = useState('');
  const [identityReservedFor, setIdentityReservedFor] = useState<string>('');
  const [reservingIdentity, setReservingIdentity] = useState(false);
  const [isNameLocked, setIsNameLocked] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameBackupTitle, setRenameBackupTitle] = useState('');
  const [showSavedArtsPicker, setShowSavedArtsPicker] = useState(false);
  const savedArtsPickerRef = useRef<HTMLDivElement | null>(null);

  // Passo 3 · Referência (Busca Pública Openverse/Wikimedia + Upload Local + Paginação/Fechar)
  const [searchTerm, setSearchTerm] = useState('op art geometric monochrome');
  const [searchLimit, setSearchLimit] = useState<number>(18);
  const [searchPage, setSearchPage] = useState<number>(1);
  const [searchingRefs, setSearchingRefs] = useState(false);
  const [refResults, setRefResults] = useState<StudioRefItem[]>([]);
  const [showRefResults, setShowRefResults] = useState<boolean>(false);
  const [selectedRef, setSelectedRef] = useState<StudioRefItem | null>(null);
  const [zoomedRefIndex, setZoomedRefIndex] = useState<number | null>(null);

  // Passo 4 & 5 · Motor Visual JSON v2 (8 Blocos Visuais Puros + Tipografia Opcional + Extras)
  const [decomposing, setDecomposing] = useState(false);
  const [readingPrompt, setReadingPrompt] = useState<VisualPromptV2 | null>(null);
  const [writingPrompt, setWritingPrompt] = useState<VisualPromptV2>(() =>
    structuredClone(DEFAULT_VISUAL_PROMPT_V2)
  );
  const [disabledBlocks, setDisabledBlocks] = useState<Set<VisualPromptBlockKey>>(
    () => new Set<VisualPromptBlockKey>(['typography'])
  );
  const [activeBlock, setActiveBlock] = useState<EditorTabKey>('style_and_medium');
  const [isMatrixFullscreen, setIsMatrixFullscreen] = useState(false);
  const [customKeys, setCustomKeys] = useState<CustomPromptKey[]>([]);
  const [newKeyLabel, setNewKeyLabel] = useState('');
  const [newKeyValue, setNewKeyValue] = useState('');
  const [compiledPrompt, setCompiledPrompt] = useState('');
  const [promptDirty, setPromptDirty] = useState(false);
  const [savingPrompt, setSavingPrompt] = useState(false);
  const [promptSavedAt, setPromptSavedAt] = useState<string | null>(null);
  const [showJsonPreview, setShowJsonPreview] = useState(false);

  // Passo 6 · Geração da Arte 300 DPI + SHA-256 + Envio ao Jurídico
  const [generatingArt, setGeneratingArt] = useState(false);
  const [upscalingArt, setUpscalingArt] = useState(false);
  const [generatedArtUrl, setGeneratedArtUrl] = useState<string>('');
  const [backArtUrl, setBackArtUrl] = useState<string>('');
  const [overlayTypoArt, setOverlayTypoArt] = useState<{
    id: string;
    frontUrl?: string;
    backUrl?: string;
  } | null>(null);
  const lastTypoPayloadIdRef = useRef<string | null>(null);
  const [artSha256, setArtSha256] = useState<string>('');

  useEffect(() => {
    onActiveArtChange?.(Boolean(generatedArtUrl));
  }, [generatedArtUrl, onActiveArtChange]);

  const handleReceiveTypoArt = useCallback(
    (payload: IncomingTypoArtPayload) => {
      if (payload.mode === 'replace') {
        setArtType('TYPOGRAPHY');
        const isDefaultTitle = !artworkTitle.trim() || /^Obra\s+\d+$/i.test(artworkTitle.trim());
        if (isDefaultTitle && payload.title) {
          setArtworkTitle(payload.title);
        }
        setGeneratedArtUrl(payload.frontImageUrl || payload.backImageUrl || '');
        setBackArtUrl(payload.backImageUrl || '');
        setOverlayTypoArt(null);
        setArtSha256(payload.sha256 || '');
        setJuridicoStatus('PENDING');
        setStep6Status('Frase 300 DPI pronta no Palco!');
      } else {
        setOverlayTypoArt({
          id: payload.id,
          frontUrl: payload.frontImageUrl,
          backUrl: payload.backImageUrl,
        });
        setStep6Status('Frase 300 DPI sobreposta como 2ª camada no Palco!');
      }
      setOpenCard(true);
      setActiveBuilderTab('studio');
    },
    [artworkTitle]
  );

  useEffect(() => {
    if (!incomingTypoArt || !incomingTypoArt.id) return;
    if (lastTypoPayloadIdRef.current === incomingTypoArt.id) return;
    lastTypoPayloadIdRef.current = incomingTypoArt.id;
    handleReceiveTypoArt(incomingTypoArt);
  }, [incomingTypoArt, handleReceiveTypoArt]);
  const [juridicoStatus, setJuridicoStatus] = useState<'PENDING' | 'SENT' | 'REGISTERED_OTS'>(
    'PENDING'
  );
  const [sendingJuridico, setSendingJuridico] = useState(false);
  const [step6Status, setStep6Status] = useState<string | null>(null);
  const [step6PreviewMode, setStep6PreviewMode] = useState<'original' | 'a3_live'>('a3_live');
  const [liveA3Preview, setLiveA3Preview] = useState<LiveA3PreviewPayload | null>(null);
  const exportA3PngRef = useRef<(() => void) | null>(null);
  const [activeBuilderTab, setActiveBuilderTab] = useState<
    'briefing' | 'prompt' | 'typo' | 'finish' | 'studio' | 'grid'
  >('briefing');
  const [creationOrigin, setCreationOrigin] = useState<
    'create_image' | 'recreate_image' | 'create_phrase' | 'import' | null
  >(null);
  const isImageOrigin =
    creationOrigin === 'create_image' || creationOrigin === 'recreate_image';
  const [isDraggingImportFile, setIsDraggingImportFile] = useState(false);
  const [removingBg, setRemovingBg] = useState(false);
  const [smoothingEdges, setSmoothingEdges] = useState(false);
  const [convertingBw, setConvertingBw] = useState(false);
  const [refineChatInput, setRefineChatInput] = useState('');
  const [refiningWithChat, setRefiningWithChat] = useState(false);
  const [refineChatHistory, setRefineChatHistory] = useState<
    Array<{ role: 'user' | 'ai'; text: string }>
  >([]);

  // Passo 8 · Galeria / Grade persistida no PostgreSQL + Artes salvas no servidor
  const [gridItems, setGridItems] = useState<ProductGridItem[]>([]);
  const [savedArts, setSavedArts] = useState<
    Array<{
      filename: string;
      url: string;
      sha256: string;
      createdAt: string;
      label?: string;
      artworkCode?: string;
      is300Dpi?: boolean;
    }>
  >([]);
  const [savedPrompts, setSavedPrompts] = useState<SavedWritingPromptItem[]>([]);
  const [activeSavedPromptCode, setActiveSavedPromptCode] = useState<string>('');
  const [savingArtName, setSavingArtName] = useState(false);
  const [showAllSavedGrid, setShowAllSavedGrid] = useState(false);
  const [draftHydrated, setDraftHydrated] = useState(false);

  const DRAFT_STORAGE_KEY = 'ava_product_builder_draft_v2';

  // Toda nova instância do site nasce com o palco 100% limpo; para continuar uma obra, usa-se "Recuperar Arte Inicial"
  useEffect(() => {
    setDraftHydrated(true);
  }, []);

  // Salva automaticamente o rascunho no navegador a cada alteração
  useEffect(() => {
    if (!draftHydrated) return;
    try {
      window.localStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({
          artworkCode,
          artworkTitle,
          artType,
          writingPrompt,
          disabledBlocks: Array.from(disabledBlocks),
          customKeys,
          generatedArtUrl,
          artSha256,
          juridicoStatus,
          promptSavedAt,
        })
      );
    } catch {
      // ignore
    }
  }, [
    draftHydrated,
    artworkCode,
    artworkTitle,
    artType,
    writingPrompt,
    disabledBlocks,
    customKeys,
    generatedArtUrl,
    artSha256,
    juridicoStatus,
    promptSavedAt,
  ]);

  const loadGridItems = useCallback(async () => {
    try {
      const [res, skuRes] = await Promise.all([
        fetch('/api/admin/product-grid', { cache: 'no-store' }),
        fetch('/api/admin/dimona-skus', { cache: 'no-store' }),
      ]);
      const data = await res.json();
      if (data.success) {
        if (Array.isArray(data.items)) setGridItems(data.items);
        if (Array.isArray(data.savedArts)) setSavedArts(data.savedArts);
        if (Array.isArray(data.savedPrompts)) setSavedPrompts(data.savedPrompts);
        if (typeof data.nextArtworkCode === 'string' && data.nextArtworkCode) {
          setNextArtworkCode(data.nextArtworkCode);
          setArtworkCode((prev) => (prev === 'A001' || !prev ? data.nextArtworkCode : prev));
        }
      }
      const skuData = await skuRes.json();
      if (skuData.success && skuData.table) {
        setRuntimeDimonaSkuTable(skuData.table);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadGridItems();
  }, [loadGridItems]);

  // Tecla ESC fecha o modo Tela Cheia do editor de chaves
  useEffect(() => {
    if (!isMatrixFullscreen) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setIsMatrixFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMatrixFullscreen]);

  // Teclado no Lightbox de Referências (ESC fecha, setas ←/→ navegam pelas imagens ampliadas)
  useEffect(() => {
    if (zoomedRefIndex === null) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setZoomedRefIndex(null);
      } else if (ev.key === 'ArrowRight') {
        setZoomedRefIndex((prev) =>
          prev === null ? null : (prev + 1) % Math.max(1, refResults.length)
        );
      } else if (ev.key === 'ArrowLeft') {
        setZoomedRefIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + Math.max(1, refResults.length)) % Math.max(1, refResults.length)
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomedRefIndex, refResults.length]);

  // Recalcula o Prompt Compilado (JSON Visual v2 -> texto estruturado em ordem de prioridade)
  const autoCompiledPrompt = useMemo(() => {
    return compileVisualPromptV2(writingPrompt, {
      disabledBlocks,
      customKeys,
    });
  }, [writingPrompt, disabledBlocks, customKeys]);

  useEffect(() => {
    if (!promptDirty) {
      setCompiledPrompt(autoCompiledPrompt);
    }
  }, [autoCompiledPrompt, promptDirty]);

  // Fecha o menu flutuante de Recuperar Arte Inicial ao clicar fora ou pressionar ESC
  useEffect(() => {
    if (!showSavedArtsPicker) return;
    const onPointerDown = (ev: MouseEvent) => {
      if (
        savedArtsPickerRef.current &&
        !savedArtsPickerRef.current.contains(ev.target as Node)
      ) {
        setShowSavedArtsPicker(false);
      }
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setShowSavedArtsPicker(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showSavedArtsPicker]);

  // Reserva/valida/renomeia Identidade Única no PostgreSQL (só consome +1 quando existe arte real; renameOnly jamais incrementa!)
  const ensureArtworkIdentity = async (
    silentEmpty = false,
    checkOnly = false,
    renameOnly = false
  ): Promise<boolean> => {
    const trimmed = artworkTitle.trim();
    if (trimmed.length < 2) {
      if (!silentEmpty) {
        onNotify?.('Preencha o Nome da Arte (mínimo 2 caracteres) antes de continuar.');
      }
      return false;
    }
    const norm = trimmed.toLowerCase();
    if (!checkOnly && !renameOnly && identityReservedFor === norm && artworkCode) {
      return true;
    }
    setReservingIdentity(true);
    try {
      const res = await fetch('/api/admin/product-grid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'RESERVE_ARTWORK_IDENTITY',
          name: trimmed,
          checkOnly,
          renameOnly,
          currentCode: renameOnly || identityReservedFor || isNameLocked ? artworkCode : undefined,
        }),
      });
      const data = await res.json();
      if (data.duplicate) {
        const confirmOverwrite = window.confirm(
          `Já existe uma arte cadastrada com o nome "${data.existingName}" (Código ${data.existingCode}).\n\nDeseja SOBRESCREVER / CONTINUAR esta arte mantendo o mesmo código ${data.existingCode}?`
        );
        if (!confirmOverwrite) {
          onNotify?.('Escolha um nome único para a arte.');
          return false;
        }
        const owRes = await fetch('/api/admin/product-grid', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'RESERVE_ARTWORK_IDENTITY',
            name: trimmed,
            overwrite: true,
            checkOnly,
            renameOnly,
          }),
        });
        const owData = await owRes.json();
        if (owData.success && owData.code) {
          setArtworkCode(owData.code);
          if (!checkOnly) setIdentityReservedFor(norm);
          if (owData.nextArtworkCode) setNextArtworkCode(owData.nextArtworkCode);
          setIsNameLocked(true);
          setIsRenaming(false);
          onNotify?.(`Continuando arte "${trimmed}" com o código original ${owData.code}.`);
          return true;
        }
        return false;
      }
      if (data.success && data.code) {
        setArtworkCode(data.code);
        if (!checkOnly) setIdentityReservedFor(norm);
        if (data.nextArtworkCode) setNextArtworkCode(data.nextArtworkCode);
        if (Array.isArray(data.items) && data.items.length > 0) {
          setGridItems(data.items);
        }
        if (renameOnly) {
          // Atualiza imediatamente a lista de Artes Iniciais, Palco (Intermediárias/Finais) e Grade sem precisar de F5
          setSavedArts((prev) =>
            prev.map((a) =>
              (a.artworkCode || '').toUpperCase() === String(data.code).toUpperCase()
                ? { ...a, label: trimmed }
                : a
            )
          );
          if (typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent('ava:artwork-renamed', {
                detail: {
                  code: String(data.code).toUpperCase(),
                  name: trimmed,
                  savedMockups: Array.isArray(data.savedMockups) ? data.savedMockups : null,
                },
              })
            );
          }
        }
        setIsNameLocked(true);
        setIsRenaming(false);
        onNotify?.(
          renameOnly
            ? `Arte renomeada em cascata para "${trimmed}" (${data.code}) em Palco, Grade e Vitrine.`
            : checkOnly
            ? `Nome "${trimmed}" salvo (código ${data.code} preservado sem incrementar).`
            : `Identidade registrada: "${trimmed}" ➔ Código ${data.code}.`
        );
        return true;
      }
      onNotify?.(data.error || 'Erro ao reservar identidade da arte.');
      return false;
    } catch {
      onNotify?.('Erro de conexão ao validar nome único da arte.');
      return false;
    } finally {
      setReservingIdentity(false);
    }
  };

  // Passo 1 · Definição Primária (6 tipos) — mantida para retrocompatibilidade interna
  const handleSelectArtType = (nextType: PrimaryArtType) => {
    setArtType(nextType);
    setDisabledBlocks((prev) => {
      const next = new Set(prev);
      if (nextType === 'TYPOGRAPHY') {
        next.delete('typography');
      } else if (!writingPrompt.typography.exact_text.trim()) {
        next.add('typography');
      }
      return next;
    });
    setPromptDirty(false);
  };

  // Passo 3: Buscar imagens de referência via Openverse / Wikimedia Commons (público e gratuito)
  const fetchReferencesPage = async (pageToLoad: number, limitToLoad: number) => {
    setSearchingRefs(true);
    try {
      const res = await fetch(
        `/api/studio/ai?action=search&term=${encodeURIComponent(
          searchTerm.trim() || collectionTheme
        )}&limit=${limitToLoad}&page=${pageToLoad}`,
        { cache: 'no-store' }
      );
      const data = await res.json();
      if (data.success && Array.isArray(data.resources)) {
        setRefResults(data.resources);
        setSearchPage(pageToLoad);
        setShowRefResults(true);
      } else {
        onNotify?.(data.error || 'Nenhum resultado encontrado na busca.');
      }
    } catch {
      onNotify?.('Erro ao buscar referências.');
    } finally {
      setSearchingRefs(false);
    }
  };

  const handleSearchReferences = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    await fetchReferencesPage(1, searchLimit);
  };

  const handleAddCustomKey = () => {
    const label = newKeyLabel.trim();
    const value = newKeyValue.trim();
    if (!label || !value) return;
    setCustomKeys((prev) => [
      ...prev,
      { id: `custom-${Date.now()}`, label, value, enabled: true },
    ]);
    setNewKeyLabel('');
    setNewKeyValue('');
    setPromptDirty(false);
  };

  const persistWritingPrompt = async (
    silent: boolean,
    override?: {
      writingMatrix?: VisualPromptV2;
      compiled?: string;
    }
  ) => {
    const matrixToSave = override?.writingMatrix || writingPrompt;
    const compiledToSave = override?.compiled || autoCompiledPrompt;
    const normalizedCode = (artworkCode || 'OP01').trim().toUpperCase();
    if (!silent) setSavingPrompt(true);
    try {
      const res = await fetch('/api/admin/product-grid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'SAVE_WRITING_PROMPT',
          artworkCode: normalizedCode,
          artworkTitle,
          artType,
          writingMatrix: matrixToSave,
          disabledKeys: Array.from(disabledBlocks),
          customKeys,
          compiledPrompt: compiledToSave,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Erro ao salvar Prompt de Escrita.');
      }
      setPromptSavedAt(data.savedAt || new Date().toISOString());
      setActiveSavedPromptCode(normalizedCode);
      if (Array.isArray(data.savedPrompts)) {
        setSavedPrompts(data.savedPrompts);
      }
      if (!silent) {
        onNotify?.(data.message || 'Prompt de Escrita salvo no banco de dados.');
      }
    } catch (err: any) {
      if (!silent) {
        onNotify?.(err?.message || 'Erro ao salvar Prompt de Escrita.');
      }
    } finally {
      if (!silent) setSavingPrompt(false);
    }
  };

  const handleSaveWritingPrompt = async () => {
    await persistWritingPrompt(false);
  };

  const applySavedWritingPrompt = (picked: SavedWritingPromptItem, silent = false) => {
    const emptyV2: VisualPromptV2 = {
      style_and_medium: { medium: '', art_movement: '', rendering_quality: '' },
      subject: {
        main_element: '',
        pose_and_orientation: '',
        expression_or_mood: '',
        distinctive_details: '',
      },
      composition: { framing: '', symmetry_and_balance: '', negative_space: '' },
      camera_and_optics: { viewpoint: '', lens_and_depth: '' },
      lighting: { direction_and_type: '', shadows_and_contrast: '' },
      color_palette: { dominant_colors: '', accent_colors: '' },
      textures_and_details: { surface_finish: '', line_precision: '' },
      background: { type: '' },
      typography: { exact_text: '', lettering_style: '', placement: '' },
    };

    const raw = (picked.writingMatrix || {}) as Record<string, any>;
    const hasV2Block = VISUAL_PROMPT_V2_BLOCKS.some(
      (b) => raw[b.id] && typeof raw[b.id] === 'object' && !Array.isArray(raw[b.id])
    );

    const nextDisabled = new Set<VisualPromptBlockKey>();
    const validV2Ids = new Set<string>(VISUAL_PROMPT_V2_BLOCKS.map((b) => b.id));
    if (Array.isArray(picked.disabledKeys)) {
      for (const k of picked.disabledKeys) {
        if (validV2Ids.has(k)) nextDisabled.add(k as VisualPromptBlockKey);
      }
    }

    if (hasV2Block) {
      const merged: VisualPromptV2 = structuredClone(emptyV2);
      for (const block of VISUAL_PROMPT_V2_BLOCKS) {
        const incomingBlock = raw[block.id];
        if (incomingBlock && typeof incomingBlock === 'object') {
          (merged as Record<string, any>)[block.id] = {
            ...(merged as Record<string, any>)[block.id],
            ...incomingBlock,
          };
        }
      }
      setWritingPrompt(merged);
    } else {
      // Conversão automática de prompts legados (Matriz 26 Chaves v1 -> JSON Visual v2 sem fallback de Op-Art)
      const str = (k: string) => (typeof raw[k] === 'string' ? raw[k].trim() : '');
      const join = (...vals: string[]) => vals.filter(Boolean).join(' · ');
      const converted: VisualPromptV2 = {
        style_and_medium: {
          medium: join(str('24_medium_simulation'), str('17_linework_typology')),
          art_movement: join(str('01_ontological_essence'), str('02_archetypal_symbolism')),
          rendering_quality: join(str('20_edge_definition'), str('22_optical_effects')),
        },
        subject: {
          main_element: str('04_primary_subject') || (picked.compiledPrompt || '').trim(),
          pose_and_orientation: join(str('11_dynamic_force_vectors'), str('15_scale_and_proportions')),
          expression_or_mood: str('03_emotional_gravity'),
          distinctive_details: join(str('05_satellite_elements'), str('19_mass_and_fill_treatment')),
        },
        composition: {
          framing: str('23_framing_and_containment'),
          symmetry_and_balance: join(str('09_compositional_geometry'), str('10_focal_anchor_point')),
          negative_space: join(str('08_spatial_density_ratio'), str('16_visual_silence_level')),
        },
        camera_and_optics: {
          viewpoint: str('09_compositional_geometry'),
          lens_and_depth: str('25_zonal_complexity_map'),
        },
        lighting: {
          direction_and_type: str('12_lighting_source_and_angle'),
          shadows_and_contrast: str('13_chiaroscuro_depth'),
        },
        color_palette: {
          dominant_colors: str('14_chromatic_hierarchy'),
          accent_colors: '',
        },
        textures_and_details: {
          surface_finish: str('21_texture_and_surface_grain'),
          line_precision: join(str('18_stroke_weight_and_pressure'), str('17_linework_typology')),
        },
        background: {
          type: str('06_narrative_context'),
        },
        typography: {
          exact_text: str('07_typography_and_epigraphy'),
          lettering_style: '',
          placement: '',
        },
      };
      if (!converted.typography.exact_text) {
        nextDisabled.add('typography');
      }
      setWritingPrompt(converted);
    }

    setDisabledBlocks(nextDisabled);
    if (Array.isArray(picked.customKeys)) {
      setCustomKeys(picked.customKeys);
    }
    if (picked.artType) {
      setArtType(picked.artType as PrimaryArtType);
    }
    if (!silent) {
      if (picked.artworkCode) setArtworkCode(picked.artworkCode);
      if (picked.artworkTitle) setArtworkTitle(picked.artworkTitle);
    }
    setPromptSavedAt(picked.savedAt || null);
    setActiveSavedPromptCode(picked.artworkCode);
    setPromptDirty(false);
    setCreationOrigin('recreate_image');
    if (!silent) {
      onNotify?.(
        `Prompt de Escrita "${picked.artworkTitle || picked.artworkCode}" (${picked.artworkCode}) recuperado! Edite os blocos e gere a nova imagem.`
      );
    }
  };

  const handleDeleteWritingPrompt = async () => {
    const codeToDelete = activeSavedPromptCode || artworkCode.trim().toUpperCase();
    const target = savedPrompts.find((p) => p.artworkCode === codeToDelete);
    if (!target) {
      onNotify?.('Selecione primeiro um Prompt de Escrita salvo para excluir.');
      return;
    }
    const label = target.artworkTitle
      ? `${target.artworkTitle} (${target.artworkCode})`
      : target.artworkCode;
    if (!confirm(`Deseja excluir o Prompt de Escrita "${label}"?`)) return;

    try {
      const res = await fetch('/api/admin/product-grid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'DELETE_WRITING_PROMPT',
          artworkCode: target.artworkCode,
        }),
      });
      const data = await res.json();
      if (data.success) {
        if (Array.isArray(data.savedPrompts)) setSavedPrompts(data.savedPrompts);
        setActiveSavedPromptCode('');
        setPromptSavedAt(null);
        onNotify?.(data.message || `Prompt de Escrita "${label}" excluído.`);
      } else {
        onNotify?.(data.error || 'Erro ao excluir Prompt de Escrita.');
      }
    } catch {
      onNotify?.('Erro de conexão ao excluir Prompt de Escrita.');
    }
  };

  // Passo 1: Upload local de referência visual (asDirectArt=false) ou importação direta de arte pronta (asDirectArt=true)
  const processLocalFile = (file: File, asDirectArt: boolean) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      if (!dataUrl) return;
      if (asDirectArt) {
        const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
        const isDefaultTitle = !artworkTitle.trim() || /^(Obra|Arte)\s+\d+$/i.test(artworkTitle.trim());
        const effectiveLabel = !isDefaultTitle ? artworkTitle.trim() : baseName || artworkTitle || 'Arte 01';
        if (effectiveLabel !== artworkTitle) setArtworkTitle(effectiveLabel);

        try {
          const res = await fetch('/api/admin/product-grid', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'UPLOAD_MEDIA',
              dataUrl,
              prefix: `art_${artworkCode}`,
              label: effectiveLabel,
              artworkCode,
            }),
          });
          const data = await res.json();
          if (data.success) {
            setGeneratedArtUrl(data.url);
            setArtSha256(data.sha256);
            setJuridicoStatus('PENDING');
            setCreationOrigin('import');
            setActiveBuilderTab('finish');
            setStep6Status(`Arte "${effectiveLabel}" importada e salva na lista.`);
            onNotify?.(`Arte "${effectiveLabel}" importada! Seguindo para Tratamento.`);
            fetch('/api/admin/product-grid', { cache: 'no-store' })
              .then((r) => r.json())
              .then((g) => {
                if (g.success && Array.isArray(g.savedArts)) setSavedArts(g.savedArts);
              })
              .catch(() => {});
          }
        } catch {
          onNotify?.('Erro ao importar arte local.');
        }
      } else {
        setSelectedRef({
          id: `LOCAL-${Date.now()}`,
          title: file.name,
          previewUrl: dataUrl,
          type: 'local',
        });
        onNotify?.(`Referência visual "${file.name}" carregada.`);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleLocalFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    asDirectArt: boolean
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processLocalFile(file, asDirectArt);
  };

  // Passo 4: Decompor Imagem de Referência -> Prompt de Leitura (JSON Visual v2 · 8 Blocos)
  const handleGenerateReadingPrompt = async () => {
    if (!selectedRef?.previewUrl) {
      onNotify?.('Escolha ou envie uma Imagem de Referência no Passo 3.');
      return;
    }
    setDecomposing(true);
    try {
      const apiCategory =
        artType === 'ABSTRACT'
          ? 'GEOMETRIC'
          : artType === 'NATURE'
          ? 'ORGANIC'
          : artType;
      const res = await fetch('/api/studio/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'DECOMPOSE_REFERENCE_TO_VISUAL_V2',
          referenceUrl: selectedRef.previewUrl,
          referenceTitle: selectedRef.title,
          subjectCategory: apiCategory,
          focusContext: `${collectionTheme} — ${collectionConcept}`,
        }),
      });
      const data = await res.json();
      if (data.success && data.visualPromptV2) {
        setReadingPrompt(data.visualPromptV2);
        setWritingPrompt(structuredClone(data.visualPromptV2));
        if (Array.isArray(data.recommendedDisabledBlocks)) {
          setDisabledBlocks(new Set(data.recommendedDisabledBlocks));
        }
        setPromptDirty(false);
        onNotify?.(
          data.message ||
            'Leitura Visual v2 concluída. Clique em "Expandir Tela Cheia" no Passo 5 para editar e salvar.'
        );
      } else {
        onNotify?.(data.error || 'Falha ao decompor imagem de referência.');
      }
    } catch {
      onNotify?.('Erro de conexão ao gerar Prompt de Leitura.');
    } finally {
      setDecomposing(false);
    }
  };

  const togglePromptBlock = (blockKey: VisualPromptBlockKey) => {
    setDisabledBlocks((prev) => {
      const next = new Set(prev);
      if (next.has(blockKey)) next.delete(blockKey);
      else next.add(blockKey);
      return next;
    });
    setPromptDirty(false);
  };

  const updateBlockField = (
    blockKey: VisualPromptBlockKey,
    fieldKey: string,
    nextValue: string
  ) => {
    setWritingPrompt((prev) => ({
      ...prev,
      [blockKey]: {
        ...(prev[blockKey] as Record<string, string>),
        [fieldKey]: nextValue,
      },
    }));
    setPromptDirty(false);
  };


  // Nomear / Renomear a arte atualmente no palco para aparecer legível em "Recuperar Arte Inicial"
  const handleSaveArtName = async () => {
    if (!generatedArtUrl) {
      onNotify?.('Gere, importe ou recupere uma arte primeiro para nomeá-la.');
      return;
    }
    const cleanLabel = artworkTitle.trim();
    if (!cleanLabel) {
      onNotify?.('Digite o Nome da Imagem / Arte antes de salvar.');
      return;
    }
    const match = generatedArtUrl.match(/\/api\/media\/([^/?#]+)/);
    const filename = match ? decodeURIComponent(match[1]) : '';
    if (!filename) {
      onNotify?.('Esta arte ainda não foi salva no servidor.');
      return;
    }

    setSavingArtName(true);
    try {
      const res = await fetch('/api/admin/product-grid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'RENAME_SAVED_ART',
          filename,
          label: cleanLabel,
          artworkCode: artworkCode.trim().toUpperCase(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        if (Array.isArray(data.savedArts)) setSavedArts(data.savedArts);
        setStep6Status(data.message || `Arte salva como "${cleanLabel}".`);
        onNotify?.(data.message || `Nome "${cleanLabel}" gravado na lista de artes recuperáveis.`);
      } else {
        onNotify?.(data.error || 'Erro ao salvar nome da arte.');
      }
    } catch {
      onNotify?.('Erro de conexão ao salvar nome da arte.');
    } finally {
      setSavingArtName(false);
    }
  };

  // Inicia uma nova arte limpando Palco, Studio Técnico e Prévia da Grade (preserva 100% do que já foi salvo no banco e no Depto 08)
  const handleStartNewArtwork = () => {
    const freshCode = nextArtworkCode || 'A001';

    setArtworkCode(freshCode);
    setArtworkTitle('');
    setIdentityReservedFor('');
    setIsNameLocked(false);
    setIsRenaming(false);
    setRenameBackupTitle('');
    setShowSavedArtsPicker(false);
    setGeneratedArtUrl('');
    setBackArtUrl('');
    setOverlayTypoArt(null);
    setArtSha256('');
    setJuridicoStatus('PENDING');
    setStep6Status(null);
    setSelectedRef(null);
    setReadingPrompt(null);
    setActiveSavedPromptCode('');
    setPromptSavedAt(null);
    setShowAllSavedGrid(false);
    setCreationOrigin(null);
    setActiveBuilderTab('briefing');

    try {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // ignore
    }

    onNotify?.(
      `Nova arte iniciada (${freshCode}). Escolha Imagem, Criar Frase ou Importar Arquivo.`
    );
  };

  // Helper: persiste dataUrl gerado (Gemini / local) no /api/media + SHA-256 + atualiza lista Recuperar Arte Inicial
  const persistArtDataUrl = async (dataUrl: string, prefix: string, customLabel?: string) => {
    const upRes = await fetch('/api/admin/product-grid', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'UPLOAD_MEDIA',
        dataUrl,
        prefix,
        label: customLabel || artworkTitle || artworkCode,
        artworkCode,
      }),
    });
    const upData = await upRes.json();
    if (!upData.success) {
      throw new Error(upData.error || 'Falha ao persistir arte gerada.');
    }
    setGeneratedArtUrl(upData.url);
    setArtSha256(upData.sha256);
    setJuridicoStatus('PENDING');
    fetch('/api/admin/product-grid', { cache: 'no-store' })
      .then((r) => r.json())
      .then((g) => {
        if (g.success && Array.isArray(g.savedArts)) setSavedArts(g.savedArts);
      })
      .catch(() => {});
    return upData;
  };

  // Passo 6: Gerar Arte 100% via Gemini Image Generation (síncrono, zero Freepik/Magnific)
  const handleGenerateArt = async () => {
    if (!compiledPrompt.trim()) {
      onNotify?.('O Prompt de Escrita está vazio.');
      return;
    }
    setGeneratingArt(true);
    setStep6Status('Gerando arte em alta definição via Gemini IA...');
    // Salva automaticamente o Prompt de Escrita no banco para futura recuperação/edição
    persistWritingPrompt(true, { compiled: compiledPrompt }).catch(() => {});
    try {
      const res = await fetch('/api/studio/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'GENERATE_IMAGE',
          prompt: compiledPrompt,
          aspectRatio: 'traditional_3_4',
        }),
      });
      const data = await res.json();
      if (!data.success || !data.dataUrl) {
        throw new Error(data.error || 'Erro ao gerar imagem no Gemini IA.');
      }

      await persistArtDataUrl(data.dataUrl, `art_${artworkCode}`);
      setStep6Status(`Arte gerada via Gemini (${data.modelUsed || 'Image'}) e salva na lista.`);
    } catch (err: any) {
      setStep6Status(err?.message || 'Erro ao gerar arte.');
      onNotify?.(err?.message || 'Erro ao gerar arte.');
    } finally {
      setGeneratingArt(false);
    }
  };

  // Passo 6b: Upscale 300 DPI 100% local (R$ 0 — padrão Dimona A3 preservando 100% da transparência e da pose)
  const handleUpscale300Dpi = async () => {
    if (!generatedArtUrl) return;
    setUpscalingArt(true);
    setStep6Status('Aplicando Upscale 300 DPI local (padrão Dimona A3, preservando transparência)...');
    try {
      const dataUrl = await upscaleImageTo300DpiDataUrl(generatedArtUrl);
      await persistArtDataUrl(
        dataUrl,
        `art300dpi_${artworkCode}`,
        `${artworkTitle || artworkCode} (300 DPI)`
      );
      setStep6Status('Upscale 300 DPI concluído localmente (R$ 0) preservando 100% da transparência!');
      onNotify?.('Upscale 300 DPI concluído com nitidez Dimona A3!');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro no Upscale 300 DPI.';
      setStep6Status(msg);
      onNotify?.(msg);
    } finally {
      setUpscalingArt(false);
    }
  };

  // Remover Fundo por IA (Gemini Chroma-Key + Recorte Alpha Local)
  const handleRemoveBackgroundAi = async () => {
    if (!generatedArtUrl) return;
    setRemovingBg(true);
    setStep6Status('Removendo fundo via Gemini IA + recorte Alpha transparente...');
    try {
      let transparentDataUrl: string;
      try {
        const res = await fetch('/api/studio/ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'REMOVE_BACKGROUND',
            imageUrl: generatedArtUrl,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success || !data.dataUrl) {
          throw new Error(data.error || 'Fallback para recorte local.');
        }
        transparentDataUrl = await extractTransparentPngOnCanvas(data.dataUrl, 'chroma_magenta');
      } catch {
        setStep6Status('Aplicando recorte inteligente local de fundo (R$ 0)...');
        transparentDataUrl = await extractTransparentPngOnCanvas(generatedArtUrl, 'auto_corners');
      }

      await persistArtDataUrl(
        transparentDataUrl,
        `art_nobg_${artworkCode}`,
        `${artworkTitle || artworkCode} (Sem Fundo)`
      );
      setStep6Status('Fundo removido com transparência real! (Versão anterior preservada em Recuperar Arte Inicial.)');
      onNotify?.('Fundo removido com transparência real!');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro ao remover fundo.';
      setStep6Status(msg);
      onNotify?.(msg);
    } finally {
      setRemovingBg(false);
    }
  };

  // Suavizar Bordas do Contorno (Gaussian 3x3 exclusivo no Alpha)
  const handleSmoothEdges = async () => {
    if (!generatedArtUrl) return;
    setSmoothingEdges(true);
    setStep6Status('Suavizando bordas da arte (preservando transparência)...');
    try {
      const dataUrl = await smoothImageEdgesDataUrl(generatedArtUrl);
      await persistArtDataUrl(
        dataUrl,
        `art_smooth_${artworkCode}`,
        `${artworkTitle || artworkCode} (Bordas Suaves)`
      );
      setStep6Status('Bordas suavizadas! (Versão anterior preservada em Recuperar Arte Inicial.)');
      onNotify?.('Bordas da arte suavizadas com sucesso!');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro ao suavizar bordas.';
      setStep6Status(msg);
      onNotify?.(msg);
    } finally {
      setSmoothingEdges(false);
    }
  };

  // Converter para Preto & Branco Alto Contraste (preservando transparência + novo SHA-256)
  const handleConvertBlackAndWhite = async () => {
    if (!generatedArtUrl) return;
    setConvertingBw(true);
    setStep6Status('Convertendo para Preto & Branco Alto Contraste (preservando transparência)...');
    try {
      const dataUrl = await convertImageToHighContrastBwDataUrl(generatedArtUrl);
      await persistArtDataUrl(
        dataUrl,
        `art_pb_${artworkCode}`,
        `${artworkTitle || artworkCode} (P&B)`
      );
      setStep6Status('Convertida para P&B Alto Contraste com novo SHA-256! (Versão anterior preservada em Recuperar Arte Inicial.)');
      onNotify?.('Arte convertida para Preto & Branco Alto Contraste preservando 100% dos pixels e transparência!');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro ao converter para P&B.';
      setStep6Status(msg);
      onNotify?.(msg);
    } finally {
      setConvertingBw(false);
    }
  };

  // Passo 6b-3: Chat de Reajuste Criativo (atualiza Prompt de Escrita V2 -> regera imagem + novo SHA-256)
  const handleRefineArtWithChat = async () => {
    const instruction = refineChatInput.trim();
    if (!instruction || refiningWithChat || generatingArt || removingBg || convertingBw) return;

    setRefiningWithChat(true);
    setRefineChatInput('');
    setRefineChatHistory((prev) => [...prev.slice(-5), { role: 'user', text: instruction }]);
    setStep6Status('IA analisando a arte atual e ajustando o Prompt de Escrita...');

    try {
      const res = await fetch('/api/studio/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'REFINE_WRITING_PROMPT_WITH_CHAT',
          instruction,
          imageUrl: generatedArtUrl,
          currentWritingPrompt: writingPrompt,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Erro ao processar ajuste criativo.');
      }

      if (data.aiReply) {
        setRefineChatHistory((prev) => [...prev.slice(-5), { role: 'ai', text: data.aiReply }]);
      }

      if (data.intent === 'REMOVE_BACKGROUND') {
        setRefiningWithChat(false);
        await handleRemoveBackgroundAi();
        return;
      }

      if (data.intent === 'GRAYSCALE_HIGH_CONTRAST') {
        setRefiningWithChat(false);
        await handleConvertBlackAndWhite();
        return;
      }

      if (data.updatedWritingPrompt) {
        const nextPromptObj = data.updatedWritingPrompt;
        setWritingPrompt(nextPromptObj);
        const nextCompiled = compileVisualPromptV2(nextPromptObj, {
          disabledBlocks,
          customKeys,
        });
        setCompiledPrompt(nextCompiled);
        setPromptDirty(false);
        persistWritingPrompt(true, {
          writingMatrix: nextPromptObj,
          compiled: nextCompiled,
        }).catch(() => {});

        setGeneratingArt(true);
        setStep6Status('Prompt de Escrita atualizado! Editando e regerando arte no Gemini IA...');
        try {
          const genRes = await fetch('/api/studio/ai', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'GENERATE_IMAGE',
              prompt: nextCompiled,
              aspectRatio: 'traditional_3_4',
              structureReferenceUrl: generatedArtUrl || undefined,
              editInstruction: instruction,
            }),
          });
          const genData = await genRes.json();
          if (!genData.success || !genData.dataUrl) {
            throw new Error(genData.error || 'Erro ao regerar arte no Gemini IA.');
          }
          await persistArtDataUrl(genData.dataUrl, `art_${artworkCode}`);
          setStep6Status('Nova versão gerada via Gemini IA! (Versão anterior preservada em Recuperar Arte Inicial.)');
        } finally {
          setGeneratingArt(false);
        }
      }
    } catch (err: any) {
      const msg = err?.message || 'Erro ao aplicar ajuste criativo.';
      setRefineChatHistory((prev) => [...prev.slice(-5), { role: 'ai', text: `⚠️ ${msg}` }]);
      setStep6Status(msg);
      onNotify?.(msg);
    } finally {
      setRefiningWithChat(false);
    }
  };

  // Excluir arte da lista Recuperar Arte Inicial (aceita item específico direto da lista ou a arte ativa)
  const handleDeleteSavedArt = async (targetArt?: (typeof savedArts)[number]) => {
    const currentInList = targetArt || savedArts.find((a) => a.url === generatedArtUrl);
    if (!currentInList) {
      onNotify?.('Selecione primeiro uma arte na lista "Recuperar Arte Inicial" para excluir.');
      return;
    }
    const friendly = currentInList.label
      ? `${currentInList.label} (${currentInList.artworkCode || 'ART'})`
      : currentInList.filename;
    if (!confirm(`Deseja excluir permanentemente "${friendly}" da lista de imagens recuperadas?`)) {
      return;
    }

    try {
      const res = await fetch('/api/admin/product-grid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'DELETE_SAVED_ART',
          filename: currentInList.filename,
        }),
      });
      const data = await res.json();
      if (data.success) {
        if (Array.isArray(data.savedArts)) setSavedArts(data.savedArts);
        if (currentInList.url === generatedArtUrl) {
          setGeneratedArtUrl('');
          setArtSha256('');
          setJuridicoStatus('PENDING');
        }
        setStep6Status('Arte excluída da lista.');
        onNotify?.(`Arte "${friendly}" excluída com sucesso.`);
      } else {
        onNotify?.(data.error || 'Erro ao excluir arte salva.');
      }
    } catch {
      onNotify?.('Erro de conexão ao excluir arte salva.');
    }
  };

  // Registro Blockchain (SHA-256 da Composição Final Aprovada -> Depto 01 · Jurídico + Central de Arquivos)
  const handleSendToJuridico = async (override?: {
    compositionDataUrl?: string;
    side?: 'front' | 'back';
  }) => {
    if (!override?.compositionDataUrl && !artSha256) {
      onNotify?.('Aplique uma arte ou logo no Palco antes de registrar no Blockchain.');
      return;
    }
    setSendingJuridico(true);
    try {
      let finalImageUrl = generatedArtUrl;
      let finalSha256 = artSha256;
      const sideLabel = override?.side === 'back' ? 'Costas' : 'Frente';

      // Quando chamado pelo Palco com a composição final (Arte + 2ª Camada Logo + Cor), persiste e calcula o SHA-256 real dela
      if (override?.compositionDataUrl) {
        const upRes = await fetch('/api/admin/product-grid', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'UPLOAD_MEDIA',
            dataUrl: override.compositionDataUrl,
            prefix: `blockchain_${artworkCode}_${override.side || 'front'}`,
            label: `${artworkTitle || artworkCode} (Composição Final · ${sideLabel})`,
            artworkCode,
          }),
        });
        const upData = await upRes.json();
        if (!upData.success || !upData.sha256 || !upData.url) {
          throw new Error(upData.error || 'Falha ao gerar SHA-256 da composição final.');
        }
        finalImageUrl = upData.url;
        finalSha256 = upData.sha256;
        setArtSha256(finalSha256);
      }

      const dossierPayload = JSON.stringify(
        {
          collection: `${collectionName} (${collectionSeason} ${collectionYear})`,
          artworkCode,
          artworkTitle,
          artType,
          side: override?.side || 'front',
          imageSha256: finalSha256,
          imageUrl: finalImageUrl,
          compiledPrompt: isImageOrigin ? compiledPrompt : undefined,
          visualPromptV2: isImageOrigin ? writingPrompt : undefined,
          disabledBlocks: isImageOrigin ? Array.from(disabledBlocks) : undefined,
          customKeys:
            isImageOrigin ? customKeys.filter((k) => k.enabled) : undefined,
          stampedAt: new Date().toISOString(),
        },
        null,
        2
      );

      const safeTitle = artworkTitle.replace(/[^a-zA-Z0-9_-]+/g, '_');
      const docFileName = `AVA_${artworkCode}_${safeTitle}_SHA256.json`;
      const docLabel = `${artworkTitle} (${artworkCode}) — ${collectionName}`;

      const res = await fetch('/api/juridico/blockchain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: docLabel,
          fileName: docFileName,
          textContent: dossierPayload,
          imageUrl: finalImageUrl,
          imageSha256: finalSha256,
          sourceType: 'ATELIER_PILOT',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Erro ao enviar registro para o Jurídico.');
      }

      // Protocola também na Central de Arquivos > Artes (destinatário Flávio · Depto 01 · Jurídico)
      try {
        await fetch('/api/admin/boardroom/messages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pautaId: 'juridico-artes-blockchain',
            authorUsername: 'tripoint',
            authorName: 'Tripoint — Depto 07 · Marketing de Produto',
            recipients: ['Flávio · 01 Jurídico'],
            copySender: true,
            subject: `[📁 ARTES] ${artworkTitle} (${artworkCode}) · SHA-256`,
            content: `Par probatório (SHA-256 + Composição Final ${sideLabel}) da obra "${artworkTitle}" (${artworkCode}) ancorado no Depto 01 · Jurídico (Blockchain Bitcoin). SHA-256: ${finalSha256}`,
            attachmentUrl: finalImageUrl,
            attachmentName: `${artworkCode}_${safeTitle}.png`,
            attachmentMime: 'image/png',
          }),
        });
      } catch {
        // Não bloqueia se o protocolo de chat falhar
      }

      // Atualiza status na Grade
      await fetch('/api/admin/product-grid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'MARK_JURIDICO_SENT',
          artworkCode,
          sha256Hash: finalSha256,
        }),
      });

      setJuridicoStatus('REGISTERED_OTS');
      setStep6Status('Arte Final salva e protocolada automaticamente no Depto 01 · Jurídico.');
      loadGridItems();
    } catch (err: any) {
      console.error('Erro no protocolo automático do Jurídico:', err);
    } finally {
      setSendingJuridico(false);
    }
  };

  // Renderizador compartilhado do Editor JSON Visual v2 (8 Blocos Visuais + Tipografia Opcional + Extras)
  const renderMatrixCategoryEditor = () => {
    const activeBlockSpec =
      activeBlock === 'CUSTOM'
        ? null
        : VISUAL_PROMPT_V2_BLOCKS.find((b) => b.id === activeBlock) || VISUAL_PROMPT_V2_BLOCKS[0];

    const isCurrentBlockDisabled =
      activeBlockSpec ? disabledBlocks.has(activeBlockSpec.id) : false;

    const currentBlockValues = activeBlockSpec
      ? (writingPrompt[activeBlockSpec.id] as Record<string, string>)
      : {};

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {/* Menu dos 8 Blocos Visuais + Tipografia (Opcional) + Extras */}
        <div className={studioStyles.categoryTabsBar}>
          {VISUAL_PROMPT_V2_BLOCKS.map((block) => {
            const isOff = disabledBlocks.has(block.id);
            return (
              <button
                key={block.id}
                type="button"
                onClick={() => setActiveBlock(block.id)}
                className={`${studioStyles.categoryTabBtn} ${
                  activeBlock === block.id ? studioStyles.categoryTabBtnActive : ''
                }`}
                style={isOff ? { opacity: 0.55 } : undefined}
                title={isOff ? `${block.title} (Desligado)` : block.title}
              >
                {block.tabLabel}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setActiveBlock('CUSTOM')}
            className={`${studioStyles.categoryTabBtn} ${
              activeBlock === 'CUSTOM' ? studioStyles.categoryTabBtnActive : ''
            }`}
          >
            {customKeys.length > 0 ? `+ Extras (${customKeys.length})` : '+ Extras'}
          </button>
        </div>

        {/* Sub-campos objetivos do Bloco Visual Ativo */}
        {activeBlockSpec && (
          <div className={studioStyles.matrixGrid}>
            <div
              className={`${studioStyles.matrixKeyCard} ${
                isCurrentBlockDisabled ? studioStyles.matrixKeyCardDisabled : ''
              }`}
            >
              <div className={studioStyles.matrixKeyTop}>
                <span className={studioStyles.matrixKeyName}>
                  {activeBlockSpec.title}
                  {activeBlockSpec.optional ? ' · Liga apenas quando houver texto na arte' : ''}
                </span>
                <button
                  type="button"
                  onClick={() => togglePromptBlock(activeBlockSpec.id)}
                  className={studioStyles.miniActionBtn}
                  style={{ flex: 'none', padding: '3px 10px' }}
                >
                  {isCurrentBlockDisabled ? 'Bloco Desligado' : 'Bloco Ligado'}
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '6px' }}>
                {activeBlockSpec.fields.map((f) => (
                  <div key={f.field}>
                    <label className={styles.formLabel}>{f.label}</label>
                    <textarea
                      rows={2}
                      disabled={isCurrentBlockDisabled}
                      value={currentBlockValues[f.field] || ''}
                      placeholder={f.placeholder}
                      onChange={(e) =>
                        updateBlockField(activeBlockSpec.id, f.field, e.target.value)
                      }
                      className={styles.formTextarea}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Aba + Extras: Inclusão e Edição de Novas Chaves */}
        {activeBlock === 'CUSTOM' && (
          <div className={studioStyles.matrixGrid}>
            <div className={studioStyles.newKeyBox}>
              <span className={studioStyles.matrixKeyName}>Incluir Nova Chave no Prompt</span>
              <div className={styles.autoGridSmall}>
                <div>
                  <label className={styles.formLabel}>Nome da Chave</label>
                  <input
                    type="text"
                    value={newKeyLabel}
                    onChange={(e) => setNewKeyLabel(e.target.value)}
                    placeholder="Ex: Paleta Exclusiva / Restrição de Fundo"
                    className={styles.formInput}
                  />
                </div>
                <div>
                  <label className={styles.formLabel}>Valor</label>
                  <input
                    type="text"
                    value={newKeyValue}
                    onChange={(e) => setNewKeyValue(e.target.value)}
                    placeholder="Descreva a diretriz desta nova chave..."
                    className={styles.formInput}
                  />
                </div>
              </div>
              <div className={styles.flexRowStart}>
                <button
                  type="button"
                  onClick={handleAddCustomKey}
                  disabled={!newKeyLabel.trim() || !newKeyValue.trim()}
                  className={styles.btnPrimary}
                >
                  + Adicionar Chave
                </button>
              </div>
            </div>

            {customKeys.map((ck) => (
              <div
                key={ck.id}
                className={`${studioStyles.matrixKeyCard} ${
                  !ck.enabled ? studioStyles.matrixKeyCardDisabled : ''
                }`}
              >
                <div className={studioStyles.matrixKeyTop}>
                  <span className={studioStyles.matrixKeyName}>{ck.label}</span>
                  <div className={styles.flexRowStart}>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomKeys((prev) =>
                          prev.map((item) =>
                            item.id === ck.id ? { ...item, enabled: !item.enabled } : item
                          )
                        );
                        setPromptDirty(false);
                      }}
                      className={studioStyles.miniActionBtn}
                      style={{ flex: 'none', padding: '3px 10px' }}
                    >
                      {ck.enabled ? 'Ligada' : 'Desligada'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomKeys((prev) => prev.filter((item) => item.id !== ck.id));
                        setPromptDirty(false);
                      }}
                      className={studioStyles.miniActionBtn}
                      style={{ flex: 'none', padding: '3px 8px' }}
                      title="Excluir chave"
                    >
                      ×
                    </button>
                  </div>
                </div>
                <textarea
                  rows={2}
                  disabled={!ck.enabled}
                  value={ck.value}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setCustomKeys((prev) =>
                      prev.map((item) =>
                        item.id === ck.id ? { ...item, value: nextVal } : item
                      )
                    );
                    setPromptDirty(false);
                  }}
                  className={styles.formTextarea}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <section className={styles.moduleCard}>
      <div
        className={styles.accordionHeaderBar}
        onClick={() => setOpenCard(!openCard)}
      >
        <div className={styles.accordionTitleGroup}>
          <h2
            className={styles.cardHeadingNoBorder}
            style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}
          >
            <span>ARTE DO PRODUTO - Criação, Palco &amp; Grade</span>
            {collectionName && (
              <>
                <span style={{ opacity: 0.35, fontWeight: 400 }}>|</span>
                <span>
                  COLEÇÃO: {collectionName}
                  {collectionSeason || collectionYear
                    ? ` - ${[collectionSeason, collectionYear].filter(Boolean).join(' ')}`
                    : ''}
                </span>
              </>
            )}
          </h2>
        </div>

        <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setOpenCard(!openCard)}
            className={`${styles.accordionToggleBtn} ${
              openCard ? styles.accordionToggleBtnOpen : ''
            }`}
            aria-label={openCard ? 'Recolher' : 'Expandir'}
            title={openCard ? 'Recolher' : 'Expandir'}
          >
            {openCard ? '▴' : '▾'}
          </button>
        </div>
      </div>

      {openCard && (
        <div className={styles.accordionBody} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* FAIXA FIXA DA OBRA ATIVA + BARRA DE PASSOS DINÂMICA */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              padding: '10px 12px',
              background: '#F5F5F8',
              border: '1px solid rgba(0,0,0,0.12)',
              borderRadius: '4px',
            }}
          >
            <div className={styles.flexRowBetween} style={{ gap: '8px', flexWrap: 'wrap' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                {generatedArtUrl && (
                  <img
                    src={generatedArtUrl}
                    alt={artworkTitle}
                    style={{
                      width: '32px',
                      height: '32px',
                      objectFit: 'contain',
                      borderRadius: '3px',
                      border: '1px solid rgba(0,0,0,0.15)',
                      background: '#FFFFFF',
                    }}
                  />
                )}
                <input
                  type="text"
                  value={artworkTitle}
                  readOnly={isNameLocked && !isRenaming}
                  onChange={(e) => setArtworkTitle(e.target.value)}
                  placeholder="Nome da Arte"
                  className={styles.inputField}
                  style={{
                    width: '210px',
                    fontSize: '12px',
                    fontWeight: 600,
                    padding: '4px 8px',
                    background: isNameLocked && !isRenaming ? '#ECECF0' : '#FFFFFF',
                    color: '#1D1D1F',
                    cursor: isNameLocked && !isRenaming ? 'default' : 'text',
                  }}
                  title={
                    isNameLocked && !isRenaming
                      ? 'Nome travado. Clique em "Renomear" para alterar mantendo o mesmo código.'
                      : 'Digite o Nome da Arte'
                  }
                />
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    color: '#1D1D1F',
                    background: '#E4E4E7',
                    padding: '4px 8px',
                    borderRadius: '3px',
                  }}
                  title="Código sequencial automático da arte"
                >
                  {artworkCode || nextArtworkCode}
                </span>

                {!isNameLocked && activeBuilderTab !== 'studio' && activeBuilderTab !== 'grid' && (
                  <button
                    type="button"
                    disabled={savingArtName || reservingIdentity || artworkTitle.trim().length < 2}
                    onClick={async () => {
                      const ok = await ensureArtworkIdentity(false, !generatedArtUrl, false);
                      if (ok && generatedArtUrl) {
                        await handleSaveArtName();
                      }
                    }}
                    className={styles.btnSecondary}
                    style={{ padding: '4px 9px', fontSize: '11px' }}
                    title="Salva o Nome da Arte e trava o campo como somente leitura"
                  >
                    {savingArtName || reservingIdentity ? 'Salvando...' : 'Salvar Nome'}
                  </button>
                )}

                {isNameLocked && !isRenaming && (
                  <button
                    type="button"
                    onClick={() => {
                      setRenameBackupTitle(artworkTitle);
                      setIsRenaming(true);
                    }}
                    className={styles.btnSecondary}
                    style={{ padding: '4px 9px', fontSize: '11px' }}
                    title="Renomear a arte mantendo o mesmo código (sem incrementar o contador)"
                  >
                    Renomear
                  </button>
                )}

                {isNameLocked && isRenaming && (
                  <>
                    <button
                      type="button"
                      disabled={savingArtName || reservingIdentity || artworkTitle.trim().length < 2}
                      onClick={async () => {
                        const ok = await ensureArtworkIdentity(false, false, true);
                        if (ok && generatedArtUrl) {
                          await handleSaveArtName();
                        }
                      }}
                      className={styles.btnPrimary}
                      style={{ padding: '4px 9px', fontSize: '11px' }}
                      title="Confirmar novo nome mantendo exatamente o mesmo código"
                    >
                      {savingArtName || reservingIdentity ? 'Salvando...' : 'Confirmar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setArtworkTitle(renameBackupTitle);
                        setIsRenaming(false);
                      }}
                      className={styles.btnSecondary}
                      style={{ padding: '4px 9px', fontSize: '11px' }}
                    >
                      Cancelar
                    </button>
                  </>
                )}

                {(generatedArtUrl || creationOrigin !== null) && (
                  <button
                    type="button"
                    onClick={handleStartNewArtwork}
                    className={styles.btnSecondary}
                    style={{ padding: '4px 9px', fontSize: '11px' }}
                    title="Limpa os campos para iniciar uma nova arte do zero (preservando tudo que foi salvo)"
                  >
                    + Nova Arte
                  </button>
                )}
              </div>

              <div
                ref={savedArtsPickerRef}
                style={{
                  position: 'relative',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  flexWrap: 'wrap',
                }}
              >
                {savedArts.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowSavedArtsPicker((prev) => !prev)}
                      className={styles.btnSecondary}
                      style={{
                        padding: '4px 10px',
                        fontSize: '11px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                      title="Recuperar ou excluir uma Arte Inicial salva (pasta 01-inicial)"
                    >
                      <span>Artes Iniciais Salvas ({savedArts.length})</span>
                      <span style={{ fontSize: '9px' }}>{showSavedArtsPicker ? '▴' : '▾'}</span>
                    </button>

                    {showSavedArtsPicker && (
                      <div
                        style={{
                          position: 'absolute',
                          top: 'calc(100% + 6px)',
                          right: 0,
                          zIndex: 60,
                          minWidth: '300px',
                          maxWidth: '360px',
                          maxHeight: '320px',
                          overflowY: 'auto',
                          background: '#FFFFFF',
                          border: '1px solid rgba(0,0,0,0.18)',
                          borderRadius: '4px',
                          boxShadow: '0 10px 28px rgba(0,0,0,0.16)',
                          padding: '6px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '4px',
                        }}
                      >
                        {savedArts.map((a) => {
                          const dt = new Date(a.createdAt).toLocaleString('pt-BR', {
                            day: '2-digit',
                            month: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                          });
                          const dpiTag = a.is300Dpi ? '300 DPI' : 'Original';
                          const displayName = a.label
                            ? `${a.label} (${a.artworkCode || 'ART'})`
                            : `Sem nome (${a.artworkCode || 'ART'})`;
                          const isCurrent = a.url === generatedArtUrl;
                          return (
                            <div
                              key={a.filename}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                                width: '100%',
                                padding: '5px 6px',
                                borderRadius: '3px',
                                border: isCurrent
                                  ? '1px solid rgba(220, 38, 38, 0.55)'
                                  : '1px solid rgba(0,0,0,0.08)',
                                background: isCurrent ? 'rgba(220, 38, 38, 0.10)' : '#FAFAFB',
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setGeneratedArtUrl(a.url);
                                  setArtSha256(a.sha256);
                                  if (a.label) {
                                    setArtworkTitle(a.label);
                                    setIsNameLocked(true);
                                    setIsRenaming(false);
                                  }
                                  if (a.artworkCode) setArtworkCode(a.artworkCode);
                                  const normCode = (s: string) => s.replace(/[^A-Z0-9]/gi, '').toUpperCase();
                                  const matchingPrompt = a.artworkCode
                                    ? savedPrompts.find(
                                        (p) =>
                                          p.artworkCode.toUpperCase() === a.artworkCode!.toUpperCase() ||
                                          normCode(p.artworkCode) === normCode(a.artworkCode!)
                                      )
                                    : undefined;
                                  if (matchingPrompt) {
                                    applySavedWritingPrompt(matchingPrompt, true);
                                    setCreationOrigin('recreate_image');
                                    setActiveBuilderTab('finish');
                                  } else {
                                    setCreationOrigin((prev) => prev || 'import');
                                    setActiveBuilderTab('finish');
                                  }
                                  setShowSavedArtsPicker(false);
                                  const friendly = a.label
                                    ? `${a.label} (${a.artworkCode || 'ART'})`
                                    : a.filename;
                                  setStep6Status(
                                    matchingPrompt
                                      ? `Arte recuperada: ${friendly} (Prompt de Escrita vinculado também disponível em 2 · Prompt to Image).`
                                      : `Arte recuperada: ${friendly}.`
                                  );
                                  onNotify?.(`Arte "${friendly}" recuperada e pronta no Tratamento!`);
                                }}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '8px',
                                  flex: 1,
                                  minWidth: 0,
                                  textAlign: 'left',
                                  padding: 0,
                                  border: 'none',
                                  background: 'transparent',
                                  cursor: 'pointer',
                                }}
                              >
                                <img
                                  src={a.url}
                                  alt={displayName}
                                  style={{
                                    width: '30px',
                                    height: '30px',
                                    objectFit: 'contain',
                                    background: '#FFFFFF',
                                    border: '1px solid rgba(0,0,0,0.1)',
                                    borderRadius: '2px',
                                    flexShrink: 0,
                                  }}
                                />
                                <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                                  <span
                                    style={{
                                      fontSize: '11.5px',
                                      fontWeight: 700,
                                      color: '#1D1D1F',
                                      whiteSpace: 'nowrap',
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                    }}
                                  >
                                    {displayName}
                                  </span>
                                  <span style={{ fontSize: '10px', color: '#52525B' }}>
                                    {dpiTag} · {dt}
                                  </span>
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleDeleteSavedArt(a);
                                }}
                                className={styles.btnSecondary}
                                style={{
                                  padding: '3px 7px',
                                  fontSize: '11px',
                                  color: '#991B1B',
                                  borderColor: 'rgba(220, 38, 38, 0.35)',
                                  flexShrink: 0,
                                }}
                                title={`Excluir "${displayName}"`}
                              >
                                ×
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {savedArts.some((a) => a.url === generatedArtUrl) && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteSavedArt()}
                        className={styles.btnSecondary}
                        style={{
                          color: '#991B1B',
                          borderColor: 'rgba(220, 38, 38, 0.45)',
                          padding: '4px 9px',
                          fontSize: '11px',
                        }}
                        title="Excluir a arte selecionada da lista de artes salvas"
                      >
                        Excluir
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className={studioStyles.artTypeBar} style={{ gap: '6px' }}>
              {(creationOrigin === null
                ? ([
                    { id: 'briefing', label: '1 · Origem da Arte' },
                    { id: 'prompt', label: '2 · Prompt to Image' },
                    { id: 'typo', label: '3 · Agente Tipográfico' },
                    { id: 'finish', label: '4 · Tratamento' },
                    { id: 'studio', label: '5 · Palco (Técnico | Artístico)' },
                    { id: 'grid', label: `6 · Grade de Produtos (${gridItems.length})` },
                  ] as const)
                : creationOrigin === 'create_image' || creationOrigin === 'recreate_image'
                ? ([
                    { id: 'briefing', label: '1 · Origem da Arte' },
                    { id: 'prompt', label: '2 · Prompt to Image' },
                    { id: 'finish', label: '3 · Tratamento' },
                    { id: 'studio', label: '4 · Palco (Técnico | Artístico)' },
                    { id: 'grid', label: `5 · Grade de Produtos (${gridItems.length})` },
                  ] as const)
                : creationOrigin === 'create_phrase'
                ? ([
                    { id: 'briefing', label: '1 · Origem da Arte' },
                    { id: 'typo', label: '2 · Agente Tipográfico' },
                    { id: 'studio', label: '3 · Palco (Técnico | Artístico)' },
                    { id: 'grid', label: `4 · Grade de Produtos (${gridItems.length})` },
                  ] as const)
                : ([
                    { id: 'briefing', label: '1 · Origem da Arte' },
                    { id: 'finish', label: '2 · Tratamento' },
                    { id: 'studio', label: '3 · Palco (Técnico | Artístico)' },
                    { id: 'grid', label: `4 · Grade de Produtos (${gridItems.length})` },
                  ] as const)
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveBuilderTab(tab.id)}
                  className={`${studioStyles.artTypeBtn} ${
                    activeBuilderTab === tab.id ? studioStyles.artTypeBtnActive : ''
                  }`}
                  style={{ padding: '6px 12px', fontSize: '11.5px', fontWeight: 700 }}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* PASSO 1 · ORIGEM DA ARTE (3 CATEGORIAS — Identidade já vive única na Faixa Fixa Superior) */}
          <div
            style={{
              display: activeBuilderTab === 'briefing' ? 'flex' : 'none',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            {/* SELETOR SOBERANO DE 3 CATEGORIAS */}
            <div className={studioStyles.stepBlock}>
              <div className={studioStyles.stepHeader}>
                <h3 className={studioStyles.stepTitle}>Como deseja iniciar esta arte?</h3>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: '10px',
                }}
              >
                <div
                  className={studioStyles.artTypeBtn}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    textAlign: 'left',
                    gap: '10px',
                    padding: '14px 16px',
                    cursor: 'default',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <span style={{ fontSize: '13px', fontWeight: 700 }}>1 · Imagem</span>
                    <span style={{ fontSize: '11.5px', fontWeight: 400, opacity: 0.85 }}>
                      Criar imagem do zero ou recriar a partir de um Prompt de Escrita salvo no banco.
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', width: '100%' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setCreationOrigin('create_image');
                        setActiveBuilderTab('prompt');
                      }}
                      className={`${studioStyles.artTypeBtn} ${
                        creationOrigin === 'create_image' ? studioStyles.artTypeBtnActive : ''
                      }`}
                      style={{ flex: 1, padding: '6px 10px', fontSize: '11.5px', fontWeight: 700 }}
                      title="Iniciar nova imagem do zero (Referência ➔ Prompt de Leitura ➔ Prompt de Escrita)"
                    >
                      Criar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (savedArts.length > 0) {
                          setShowSavedArtsPicker(true);
                        } else if (savedPrompts.length > 0) {
                          setCreationOrigin('recreate_image');
                          setActiveBuilderTab('prompt');
                        } else {
                          onNotify?.('Ainda não há artes salvas para recuperar.');
                        }
                      }}
                      className={`${studioStyles.artTypeBtn} ${
                        showSavedArtsPicker || creationOrigin === 'recreate_image'
                          ? studioStyles.artTypeBtnActive
                          : ''
                      }`}
                      style={{ flex: 1, padding: '6px 10px', fontSize: '11.5px', fontWeight: 700 }}
                      title="Abre a lista de Artes Salvas no canto superior direito para recuperar e continuar"
                    >
                      Recriar
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setCreationOrigin('create_phrase');
                    setActiveBuilderTab('typo');
                  }}
                  className={`${studioStyles.artTypeBtn} ${
                    creationOrigin === 'create_phrase' ? studioStyles.artTypeBtnActive : ''
                  }`}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    textAlign: 'left',
                    gap: '4px',
                    padding: '14px 16px',
                  }}
                >
                  <span style={{ fontSize: '13px', fontWeight: 700 }}>2 · Criar Frase</span>
                  <span style={{ fontSize: '11.5px', fontWeight: 400, opacity: 0.85 }}>
                    Agente Tipográfico AVA: frases autorais, fontes e PNG 300 DPI direto no Palco.
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setCreationOrigin('import')}
                  className={`${studioStyles.artTypeBtn} ${
                    creationOrigin === 'import' ? studioStyles.artTypeBtnActive : ''
                  }`}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    textAlign: 'left',
                    gap: '4px',
                    padding: '14px 16px',
                  }}
                >
                  <span style={{ fontSize: '13px', fontWeight: 700 }}>3 · Importar Arquivo</span>
                  <span style={{ fontSize: '11.5px', fontWeight: 400, opacity: 0.85 }}>
                    PNG, JPG ou WEBP pronto (imagem ou frase) — pula direto para Tratamento.
                  </span>
                </button>
              </div>
            </div>

            {/* CAMINHO C: IMPORTAR ARQUIVO PRONTO */}
            {creationOrigin === 'import' && (
              <div className={studioStyles.stepBlock}>
                <div className={studioStyles.stepHeader}>
                  <h3 className={studioStyles.stepTitle}>Importar Arquivo da Arte</h3>
                  <span className={studioStyles.stepMeta}>
                    Ao importar, a obra é salva com o nome definido acima e segue para Tratamento.
                  </span>
                </div>

                <label
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingImportFile(true);
                  }}
                  onDragLeave={() => setIsDraggingImportFile(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingImportFile(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) processLocalFile(file, true);
                  }}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    padding: '28px 18px',
                    borderRadius: '4px',
                    border: isDraggingImportFile
                      ? '2px dashed #991B1B'
                      : '1px dashed rgba(0, 0, 0, 0.28)',
                    background: isDraggingImportFile ? 'rgba(220, 38, 38, 0.06)' : '#FAFAFC',
                    cursor: 'pointer',
                    textAlign: 'center',
                  }}
                >
                  <span style={{ fontSize: '13px', fontWeight: 700, color: '#1D1D1F' }}>
                    Clique para escolher ou arraste o arquivo pronto aqui
                  </span>
                  <span style={{ fontSize: '11.5px', color: '#52525B' }}>
                    PNG (recomendado com fundo transparente), JPG ou WEBP
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      handleLocalFileUpload(e, true);
                      e.currentTarget.value = '';
                    }}
                  />
                </label>
              </div>
            )}

          </div>

          {/* ABA 2 · PROMPT & CRIAÇÃO IA (PASSOS 4 E 5) */}
          <div
            style={{
              display: activeBuilderTab === 'prompt' ? 'flex' : 'none',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            {/* CAMINHO A: CRIAR IMAGEM (PROMPT TO IMAGE) */}
            {creationOrigin !== 'recreate_image' && (
              <>
                <div className={studioStyles.stepBlock}>
                  <div className={studioStyles.stepHeader}>
                    <h3 className={studioStyles.stepTitle}>Tipo de Arte</h3>
                  </div>
                  <div className={studioStyles.artTypeBar}>
                    {PRIMARY_ART_TYPES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handleSelectArtType(t.id)}
                        className={`${studioStyles.artTypeBtn} ${
                          artType === t.id ? studioStyles.artTypeBtnActive : ''
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className={studioStyles.stepBlock}>
                  <div className={studioStyles.stepHeader}>
                    <h3 className={studioStyles.stepTitle}>Imagem de Referência</h3>
                    <div className={styles.flexRowStart}>
                      <label className={styles.btnSecondary} style={{ cursor: 'pointer' }}>
                        Subir Referência Local
                        <input
                          type="file"
                          accept="image/*"
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            handleLocalFileUpload(e, false);
                            e.currentTarget.value = '';
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  <form onSubmit={handleSearchReferences} className={styles.flexRowStart}>
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Buscar referência (ex: op art geometric black white)..."
                      className={styles.formInput}
                    />
                    <select
                      value={searchLimit}
                      onChange={(e) => {
                        const nextLimit = Number(e.target.value);
                        setSearchLimit(nextLimit);
                        if (showRefResults) {
                          fetchReferencesPage(1, nextLimit);
                        }
                      }}
                      className={studioStyles.refLimitSelect}
                      title="Imagens por página"
                    >
                      <option value={18}>18 / pág</option>
                      <option value={36}>36 / pág</option>
                      <option value={60}>60 / pág</option>
                      <option value={100}>100 / pág</option>
                    </select>
                    <button
                      type="submit"
                      disabled={searchingRefs}
                      className={styles.btnPrimary}
                    >
                      {searchingRefs ? 'Buscando...' : 'Buscar'}
                    </button>
                  </form>

                  {showRefResults && refResults.length > 0 && (
                    <>
                      <div className={studioStyles.refToolbarRow}>
                        <span className={studioStyles.stepMeta}>
                          {refResults.length} resultado(s) · Página {searchPage}
                        </span>
                        <div className={styles.flexRowStart}>
                          <button
                            type="button"
                            disabled={searchingRefs || searchPage <= 1}
                            onClick={() => fetchReferencesPage(searchPage - 1, searchLimit)}
                            className={styles.btnSecondary}
                            style={{ padding: '4px 9px' }}
                          >
                            ‹
                          </button>
                          <button
                            type="button"
                            disabled={searchingRefs}
                            onClick={() => fetchReferencesPage(searchPage + 1, searchLimit)}
                            className={styles.btnSecondary}
                            style={{ padding: '4px 9px' }}
                          >
                            ›
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowRefResults(false)}
                            className={styles.btnSecondary}
                            style={{ padding: '4px 10px' }}
                          >
                            Fechar ×
                          </button>
                        </div>
                      </div>

                      <div className={studioStyles.refGrid}>
                        {refResults.map((item, idx) => {
                          const isSel = selectedRef?.id === item.id;
                          return (
                            <div
                              key={item.id}
                              onClick={() => {
                                setSelectedRef(item);
                                setZoomedRefIndex(idx);
                              }}
                              className={`${studioStyles.refThumbCard} ${
                                isSel ? studioStyles.refThumbCardSelected : ''
                              }`}
                              title="Clique para ampliar e avaliar detalhes"
                            >
                              <span className={studioStyles.refZoomBadge}>⤢ Ampliar</span>
                              <img
                                src={item.previewUrl}
                                alt={item.title}
                                className={studioStyles.refThumbImg}
                              />
                              <span className={studioStyles.refThumbLabel}>{item.title}</span>
                            </div>
                          );
                        })}
                      </div>

                      {zoomedRefIndex !== null && refResults[zoomedRefIndex] && (
                        <div
                          className={studioStyles.refLightboxBackdrop}
                          onClick={() => setZoomedRefIndex(null)}
                        >
                          <div
                            className={studioStyles.refLightboxPanel}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className={studioStyles.refLightboxHeader}>
                              <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#1D1D1F' }}>
                                {refResults[zoomedRefIndex].title} ({zoomedRefIndex + 1}/{refResults.length})
                              </span>
                              <button
                                type="button"
                                onClick={() => setZoomedRefIndex(null)}
                                className={styles.btnSecondary}
                                style={{ padding: '4px 10px', fontSize: '11.5px' }}
                              >
                                Fechar ×
                              </button>
                            </div>
                            <div className={studioStyles.refLightboxStage}>
                              <img
                                src={refResults[zoomedRefIndex].previewUrl}
                                alt={refResults[zoomedRefIndex].title}
                                className={studioStyles.refLightboxImg}
                              />
                            </div>
                            <div className={studioStyles.refLightboxFooter}>
                              <div className={styles.flexRowStart} style={{ gap: '6px' }}>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setZoomedRefIndex(
                                      (zoomedRefIndex - 1 + refResults.length) % refResults.length
                                    )
                                  }
                                  className={styles.btnSecondary}
                                >
                                  ‹ Anterior
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setZoomedRefIndex((zoomedRefIndex + 1) % refResults.length)
                                  }
                                  className={styles.btnSecondary}
                                >
                                  Próxima ›
                                </button>
                              </div>
                              <div className={styles.flexRowStart} style={{ gap: '8px' }}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedRef(refResults[zoomedRefIndex]);
                                    setZoomedRefIndex(null);
                                  }}
                                  className={styles.btnSecondary}
                                >
                                  Selecionar esta
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedRef(refResults[zoomedRefIndex]);
                                    setZoomedRefIndex(null);
                                    setActiveBuilderTab('prompt');
                                  }}
                                  className={styles.btnPrimary}
                                >
                                  Usar &amp; Avançar p/ Prompt to Image ➔
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Paginação inferior */}
                      <div className={studioStyles.refToolbarRow} style={{ marginTop: '6px' }}>
                        <span className={studioStyles.stepMeta}>
                          {refResults.length} resultado(s) · Página {searchPage}
                        </span>
                        <div className={styles.flexRowStart}>
                          <button
                            type="button"
                            disabled={searchingRefs || searchPage <= 1}
                            onClick={() => fetchReferencesPage(searchPage - 1, searchLimit)}
                            className={styles.btnSecondary}
                            style={{ padding: '4px 10px' }}
                          >
                            ‹ Anterior
                          </button>
                          <button
                            type="button"
                            disabled={searchingRefs}
                            onClick={() => fetchReferencesPage(searchPage + 1, searchLimit)}
                            className={styles.btnSecondary}
                            style={{ padding: '4px 10px' }}
                          >
                            Próxima ›
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowRefResults(false)}
                            className={styles.btnSecondary}
                            style={{ padding: '4px 10px' }}
                          >
                            Fechar ×
                          </button>
                        </div>
                      </div>
                    </>
                  )}

                  {selectedRef && (
                    <div className={styles.flexRowBetween} style={{ gap: '10px', flexWrap: 'wrap', marginTop: '6px' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                        <img
                          src={selectedRef.previewUrl}
                          alt={selectedRef.title}
                          style={{
                            width: '36px',
                            height: '36px',
                            objectFit: 'cover',
                            borderRadius: '3px',
                            border: '1px solid rgba(0,0,0,0.15)',
                          }}
                        />
                        <span className={studioStyles.stepMeta}>
                          Referência selecionada: <strong>{selectedRef.title}</strong>
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

          {/* PASSO 4 · CRIAÇÃO DO PROMPT DE LEITURA (APENAS NO MODO CRIAR — OCULTO EM RECRIAR) */}
          {creationOrigin !== 'recreate_image' && (
          <div className={studioStyles.stepBlock}>
            <div className={studioStyles.stepHeader}>
              <h3 className={studioStyles.stepTitle}>4 - Prompt de Leitura (JSON Visual · 8 Blocos)</h3>
              <button
                type="button"
                disabled={decomposing || !selectedRef}
                onClick={handleGenerateReadingPrompt}
                className={styles.btnPrimary}
              >
                {decomposing ? 'Analisando Imagem...' : 'Gerar Prompt de Leitura'}
              </button>
            </div>
            {readingPrompt ? (
              <div className={studioStyles.stepMeta}>
                Leitura Visual v2 concluída ({VISUAL_PROMPT_V2_BLOCKS.length - disabledBlocks.size} blocos ativos · zero termos de gráfica/tecido).
              </div>
            ) : (
              <div className={studioStyles.stepMeta}>
                Selecione uma imagem no Passo 3 e clique em &ldquo;Gerar Prompt de Leitura&rdquo;.
              </div>
            )}
          </div>
          )}

          {/* PASSO 5 · EDIÇÃO DO PROMPT DE LEITURA -> PROMPT DE ESCRITA */}
          <div className={studioStyles.stepBlock}>
            <div className={studioStyles.stepHeader}>
              <h3 className={studioStyles.stepTitle}>
                {creationOrigin === 'recreate_image'
                  ? 'Prompt de Escrita — Recriar a partir do Banco'
                  : '5 - Prompt de Escrita (JSON Visual v2)'}
              </h3>
              <div className={styles.flexRowStart} style={{ flexWrap: 'wrap', gap: '6px' }}>
                <select
                  value={
                    savedPrompts.some((p) => p.artworkCode === activeSavedPromptCode)
                      ? activeSavedPromptCode
                      : ''
                  }
                  disabled={savedPrompts.length === 0}
                  onChange={(e) => {
                    const picked = savedPrompts.find((p) => p.artworkCode === e.target.value);
                    if (picked) applySavedWritingPrompt(picked, false);
                  }}
                  className={studioStyles.refLimitSelect}
                  style={{ maxWidth: '250px', fontSize: '11px', padding: '4px 8px' }}
                  title="Recuperar um Prompt de Escrita salvo para editar e gerar nova imagem"
                >
                  <option value="">
                    {savedPrompts.length > 0
                      ? `Recuperar Prompt de Escrita (${savedPrompts.length})`
                      : 'Recuperar Prompt de Escrita (0 salvos)'}
                  </option>
                  {savedPrompts.map((p) => {
                    const dt = p.savedAt
                      ? new Date(p.savedAt).toLocaleString('pt-BR', {
                          day: '2-digit',
                          month: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : '';
                    const name = p.artworkTitle
                      ? `${p.artworkTitle} (${p.artworkCode})`
                      : p.artworkCode;
                    return (
                      <option key={p.artworkCode} value={p.artworkCode}>
                        {dt ? `${name} — ${dt}` : name}
                      </option>
                    );
                  })}
                </select>
                {savedPrompts.some((p) => p.artworkCode === activeSavedPromptCode) && (
                  <button
                    type="button"
                    onClick={handleDeleteWritingPrompt}
                    className={styles.btnSecondary}
                    style={{
                      color: '#991B1B',
                      borderColor: 'rgba(220, 38, 38, 0.45)',
                      padding: '4px 9px',
                      fontSize: '11px',
                    }}
                    title="Excluir o Prompt de Escrita selecionado"
                  >
                    Excluir
                  </button>
                )}
                <button
                  type="button"
                  disabled={
                    savingPrompt ||
                    (creationOrigin === 'recreate_image' && !activeSavedPromptCode)
                  }
                  onClick={handleSaveWritingPrompt}
                  className={styles.btnSecondary}
                >
                  {savingPrompt ? 'Salvando...' : 'Salvar Prompt'}
                </button>
                <button
                  type="button"
                  disabled={creationOrigin === 'recreate_image' && !activeSavedPromptCode}
                  onClick={() => setShowJsonPreview(true)}
                  className={styles.btnSecondary}
                >
                  Visualizar JSON
                </button>
                <button
                  type="button"
                  disabled={creationOrigin === 'recreate_image' && !activeSavedPromptCode}
                  onClick={() => setIsMatrixFullscreen(true)}
                  className={styles.btnPrimary}
                >
                  Expandir Tela Cheia ⛶
                </button>
              </div>
            </div>

            {creationOrigin === 'recreate_image' && !activeSavedPromptCode && (
              <div className={studioStyles.stepMeta}>
                Escolha um Prompt de Escrita na lista acima (&ldquo;Recuperar Prompt de Escrita&rdquo;) para carregar seus blocos antes de editar ou gerar.
              </div>
            )}

            {promptSavedAt && (
              <div className={studioStyles.stepMeta}>
                Prompt de Escrita salvo no banco ({new Date(promptSavedAt).toLocaleTimeString('pt-BR')}) — pronto para editar ou gerar a imagem.
              </div>
            )}
          </div>

          {/* MODO TELA CHEIA DO EDITOR DE BLOCOS */}
          {isMatrixFullscreen && (
            <div
              className={studioStyles.matrixFullscreenBackdrop}
              onClick={() => setIsMatrixFullscreen(false)}
            >
              <div
                className={studioStyles.matrixFullscreenPanel}
                onClick={(e) => e.stopPropagation()}
              >
                <div className={studioStyles.matrixFullscreenHeader}>
                  <h3 className={styles.cardHeadingNoBorder}>
                    5 - Prompt de Escrita · Editor JSON Visual v2 ({artworkTitle})
                  </h3>
                  <div className={styles.flexRowStart}>
                    <button
                      type="button"
                      disabled={savingPrompt}
                      onClick={handleSaveWritingPrompt}
                      className={styles.btnPrimary}
                    >
                      {savingPrompt ? 'Salvando...' : 'Salvar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowJsonPreview(true)}
                      className={styles.btnSecondary}
                    >
                      Visualizar JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsMatrixFullscreen(false)}
                      className={styles.btnSecondary}
                    >
                      Fechar Tela Cheia ×
                    </button>
                  </div>
                </div>

                <div className={studioStyles.matrixFullscreenBody}>
                  {renderMatrixCategoryEditor()}
                </div>
              </div>
            </div>
          )}

          {/* MODAL OPCIONAL: VISUALIZAR JSON VISUAL v2 EM TELA CHEIA */}
          {showJsonPreview && (
            <div
              className={studioStyles.matrixFullscreenBackdrop}
              onClick={() => setShowJsonPreview(false)}
            >
              <div
                className={studioStyles.matrixFullscreenPanel}
                onClick={(e) => e.stopPropagation()}
              >
                <div className={studioStyles.matrixFullscreenHeader}>
                  <h3 className={styles.cardHeadingNoBorder}>
                    JSON Visual v2 — {artworkCode} ({artworkTitle})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowJsonPreview(false)}
                    className={styles.btnPrimary}
                  >
                    Fechar ×
                  </button>
                </div>
                <div className={studioStyles.matrixFullscreenBody}>
                  <pre
                    className={styles.jsonInspectorDrawer}
                    style={{ margin: 0, maxHeight: 'none', flex: 1, whiteSpace: 'pre-wrap' }}
                  >
                    {JSON.stringify(
                      {
                        schema: 'AVA_VISUAL_PROMPT_V2',
                        artworkCode,
                        artworkTitle,
                        artType,
                        prompt: Object.fromEntries(
                          VISUAL_PROMPT_V2_BLOCKS.filter((b) => !disabledBlocks.has(b.id)).map(
                            (b) => [b.id, writingPrompt[b.id]]
                          )
                        ),
                        extra_directives: customKeys
                          .filter((k) => k.enabled)
                          .map((k) => ({ label: k.label, value: k.value })),
                        compiledPrompt,
                      },
                      null,
                      2
                    )}
                  </pre>
                </div>
              </div>
            </div>
          )}
            <div className={styles.flexRowBetween} style={{ gap: '8px', flexWrap: 'wrap' }}>
              <span className={studioStyles.stepMeta}>
                Prompt compilado pronto — gere a imagem e siga para Tratamento.
              </span>
              <button
                type="button"
                disabled={
                  generatingArt ||
                  refiningWithChat ||
                  (creationOrigin === 'recreate_image' && !activeSavedPromptCode)
                }
                onClick={() => {
                  setActiveBuilderTab('finish');
                  handleGenerateArt();
                }}
                className={styles.btnPrimary}
              >
                {generatingArt ? 'Gerando Arte...' : 'Gerar Imagem (Gemini IA) & Ir p/ Tratamento ➔'}
              </button>
            </div>
          </div>

          {/* ABA · AGENTE TIPOGRÁFICO (INTEGRADO AO CAMINHO CRIAR FRASE) */}
          <div
            style={{
              display: activeBuilderTab === 'typo' ? 'flex' : 'none',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            <TypographicAgentCard
              embedded
              collectionName={collectionName}
              collectionTheme={collectionTheme}
              collectionConcept={collectionConcept}
              hasActiveStudioArt={Boolean(generatedArtUrl)}
              onSendToStudio={handleReceiveTypoArt}
              onNotify={onNotify}
            />
          </div>

          {/* ABA · TRATAMENTO (LIMPO: PRÉVIA DA ARTE + TRATAMENTO ANTES DO PALCO) */}
          <div
            style={{
              display: activeBuilderTab === 'finish' ? 'flex' : 'none',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
          <div className={studioStyles.stepBlock}>
            <div className={studioStyles.stepHeader}>
              <h3 className={studioStyles.stepTitle}>
                Tratamento — {artworkTitle || 'Sem nome'} ({artworkCode || nextArtworkCode})
              </h3>
            </div>

            <div className={studioStyles.artStageRow}>
              <div
                className={studioStyles.artPreviewBox}
                style={{
                  backgroundImage:
                    'linear-gradient(45deg, #E4E4E7 25%, transparent 25%), linear-gradient(-45deg, #E4E4E7 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #E4E4E7 75%), linear-gradient(-45deg, transparent 75%, #E4E4E7 75%)',
                  backgroundSize: '14px 14px',
                  backgroundPosition: '0 0, 0 7px, 7px -7px, -7px 0',
                  backgroundColor: '#F4F4F5',
                }}
              >
                {generatedArtUrl ? (
                  <img
                    src={generatedArtUrl}
                    alt={artworkTitle}
                    className={studioStyles.artPreviewImg}
                    style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                  />
                ) : (
                  <span className={studioStyles.stepMeta}>Prévia da Arte</span>
                )}
              </div>

              <div className={studioStyles.studioControls}>
                <div className={studioStyles.artTypeBar}>
                  {isImageOrigin && (
                    <button
                      type="button"
                      disabled={generatingArt || refiningWithChat}
                      onClick={handleGenerateArt}
                      className={styles.btnPrimary}
                    >
                      {generatingArt ? 'Gerando Arte...' : 'Regerar Imagem (Gemini IA)'}
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={removingBg || !generatedArtUrl || generatingArt || convertingBw || smoothingEdges}
                    onClick={handleRemoveBackgroundAi}
                    className={styles.btnSecondary}
                    title="Recorte profissional de fundo por IA mantendo a versão anterior em Recuperar Arte Inicial"
                  >
                    {removingBg ? 'Removendo Fundo...' : 'Remover Fundo (IA)'}
                  </button>

                  <button
                    type="button"
                    disabled={smoothingEdges || !generatedArtUrl || generatingArt || removingBg || convertingBw}
                    onClick={handleSmoothEdges}
                    className={styles.btnSecondary}
                    title="Suaviza as bordas do contorno transparente para eliminar serrilhado em malhas escuras"
                  >
                    {smoothingEdges ? 'Suavizando Bordas...' : 'Suavizar Bordas'}
                  </button>

                  <button
                    type="button"
                    disabled={convertingBw || !generatedArtUrl || generatingArt || removingBg || smoothingEdges}
                    onClick={handleConvertBlackAndWhite}
                    className={styles.btnSecondary}
                    title="Converte exatamente esta imagem para Preto & Branco Alto Contraste preservando 100% da pose e transparência"
                  >
                    {convertingBw ? 'Convertendo P&B...' : 'P&B Alto Contraste'}
                  </button>

                  <button
                    type="button"
                    disabled={upscalingArt || !generatedArtUrl}
                    onClick={handleUpscale300Dpi}
                    className={styles.btnSecondary}
                  >
                    {upscalingArt ? 'Processando 300 DPI...' : 'Upscale 300 DPI'}
                  </button>
                </div>

                {/* Chat de Reajuste Criativo: exclusivo do caminho Imagem (Criar ou Recriar) */}
                {isImageOrigin && (
                  <div
                    style={{
                      border: '1px solid rgba(0,0,0,0.12)',
                      borderRadius: '4px',
                      padding: '9px 11px',
                      background: '#FAFAFC',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '7px',
                    }}
                  >
                    <div className={styles.flexRowBetween} style={{ gap: '6px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#1D1D1F' }}>
                        Chat de Reajuste Criativo (IA ➔ Prompt de Escrita ➔ Nova Imagem)
                      </span>
                      {refineChatHistory.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setRefineChatHistory([])}
                          className={styles.btnSecondary}
                          style={{ padding: '2px 7px', fontSize: '10px' }}
                        >
                          Limpar histórico
                        </button>
                      )}
                    </div>

                    {refineChatHistory.length > 0 && (
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '4px',
                          maxHeight: '110px',
                          overflowY: 'auto',
                          padding: '4px 2px',
                        }}
                      >
                        {refineChatHistory.map((m, idx) => (
                          <div
                            key={idx}
                            style={{
                              fontSize: '11px',
                              lineHeight: 1.35,
                              padding: '5px 8px',
                              borderRadius: '4px',
                              background: m.role === 'user' ? '#F1F1F5' : '#FFFFFF',
                              border: '1px solid rgba(0,0,0,0.08)',
                              color: '#1D1D1F',
                            }}
                          >
                            <strong>{m.role === 'user' ? 'Você:' : 'IA:'}</strong> {m.text}
                          </div>
                        ))}
                      </div>
                    )}

                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                      <input
                        type="text"
                        value={refineChatInput}
                        onChange={(e) => setRefineChatInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleRefineArtWithChat();
                          }
                        }}
                        placeholder='Ex.: "Remover o fundo", "Tirar a fumaça atrás", "Trocar o vestido para bordô"...'
                        className={styles.formInput}
                        style={{ flex: 1, minWidth: '220px', fontSize: '11.5px', padding: '6px 9px' }}
                        disabled={refiningWithChat || generatingArt || removingBg}
                      />
                      <button
                        type="button"
                        disabled={
                          !refineChatInput.trim() || refiningWithChat || generatingArt || removingBg
                        }
                        onClick={handleRefineArtWithChat}
                        className={styles.btnPrimary}
                        style={{ fontSize: '11.5px', padding: '6px 12px', whiteSpace: 'nowrap' }}
                      >
                        {refiningWithChat || generatingArt
                          ? 'Reajustando...'
                          : 'Ajustar & Regerar'}
                      </button>
                    </div>
                  </div>
                )}

                {step6Status && <div className={studioStyles.stepMeta}>{step6Status}</div>}

                {/* Barra Padronizada de Ações da Fase (Posição fixa igual nas 3 interfaces) */}
                <StudioPhaseActionBar
                  phaseLabel="Fase 1 · Arte Inicial"
                  centerSlot={
                    <button
                      type="button"
                      onClick={handleStartNewArtwork}
                      className={styles.btnSecondary}
                      title="Limpa a Arte Inicial atual para começar outra"
                    >
                      Limpar / Nova Arte
                    </button>
                  }
                  secondarySaveAction={{
                    label: savingArtName ? 'Salvando...' : 'Salvar Arte Inicial',
                    onClick: () => void handleSaveArtName(),
                    disabled: !generatedArtUrl || savingArtName,
                    title: 'Salva o nome e mantém esta Arte Inicial pronta para recuperar depois',
                  }}
                  primaryAction={{
                    label: 'Enviar p/ Palco ➔',
                    onClick: () => setActiveBuilderTab('studio'),
                    disabled: !generatedArtUrl,
                    title: 'Leva esta Arte Inicial para o Palco (composição da Arte Intermediária e Arte Final)',
                  }}
                />
              </div>
            </div>
          </div>
          </div>

          {/* ABA · PALCO (TÉCNICO | ARTÍSTICO) */}
          <div style={{ display: activeBuilderTab === 'studio' ? 'block' : 'none' }}>
          <AvaMockupStudio
            collectionName={collectionName}
            artworkId={`art-${artworkCode}`}
            artworkCode={artworkCode}
            artworkTitle={artworkTitle}
            artType={artType}
            artworkImageUrl={generatedArtUrl}
            backArtworkImageUrl={backArtUrl || undefined}
            incomingOverlay={overlayTypoArt}
            sha256Hash={artSha256}
            juridicoStatus={juridicoStatus}
            activeMixModelIds={activeMixModelIds}
            onGridSaved={(items, msg) => {
              setGridItems(items);
              onNotify?.(msg);
              setActiveBuilderTab('grid');
            }}
            onRestoreMockupIdentity={({ artworkTitle: restoredTitle, artworkCode: restoredCode }) => {
              if (restoredTitle) {
                setArtworkTitle(restoredTitle);
                setIsNameLocked(true);
                setIsRenaming(false);
              }
              if (restoredCode) {
                setArtworkCode(restoredCode);
              }
            }}
            onLiveA3Preview={setLiveA3Preview}
            exportA3PngRef={exportA3PngRef}
            onRegisterBlockchain={handleSendToJuridico}
            registeringBlockchain={sendingJuridico}
          />
          </div>

          {/* ABA 5 · GRADE DE PRODUTOS (1 CARD = 1 COR + CARROSSEL P–XGG) */}
          <div style={{ display: activeBuilderTab === 'grid' ? 'block' : 'none' }}>
          {/* PASSO 8 · PRÉVIA TÉCNICA DA GRADE (ARTE ATUAL LIMPA AO INICIAR NOVA ARTE, SEM APAGAR O BANCO) */}
          <ProductGridGallery
            items={
              showAllSavedGrid
                ? gridItems
                : gridItems.filter(
                    (it) => it.artworkCode.toUpperCase() === artworkCode.trim().toUpperCase()
                  )
            }
            onItemsChange={setGridItems}
            onNotify={onNotify}
            headerActions={
              <>
                <button
                  type="button"
                  onClick={() => setShowAllSavedGrid((v) => !v)}
                  className={styles.btnSecondary}
                  style={{ padding: '4px 9px', fontSize: '11px' }}
                  title="Alternar entre apenas a arte atual ou todas as artes já salvas na coleção"
                >
                  {showAllSavedGrid
                    ? `Mostrar só ${artworkCode}`
                    : `Ver todas salvas (${gridItems.length} SKUs)`}
                </button>
                <button
                  type="button"
                  onClick={handleStartNewArtwork}
                  className={styles.btnSecondary}
                  style={{ padding: '4px 9px', fontSize: '11px' }}
                  title="Limpa o Palco, o Studio Técnico e a Prévia para começar uma nova arte (tudo que foi salvo permanece intacto no banco e no Depto 08)"
                >
                  + Nova Arte (Limpar Bancada)
                </button>
              </>
            }
          />
          </div>
        </div>
      )}
    </section>
  );
}
