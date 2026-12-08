'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import styles from '../admin-cockpit.module.css';
import studioStyles from './marketing-studio.module.css';
import {
  WritingMatrix26,
  MATRIX_26_KEYS_METADATA,
  DEFAULT_MATRIX_JAZZ_3D,
  compilePromptFromMatrix26,
} from '@/lib/artworks';
import {
  PrimaryArtType,
  PRIMARY_ART_TYPES,
  ProductGridItem,
} from '@/lib/productGrid';
import { setRuntimeDimonaSkuTable } from '@/lib/dimonaSkuCatalog';
import DimonaMockupStudio from './DimonaMockupStudio';
import ProductGridGallery from './ProductGridGallery';

interface MagnificRefItem {
  id: string;
  title: string;
  previewUrl: string;
  type: string;
}

interface ProductBuilderCardProps {
  collectionName: string;
  collectionSeason: string;
  collectionYear: string;
  collectionTheme: string;
  collectionConcept: string;
  activeMixModelIds: string[];
  totalMixPieces: number;
  onNotify?: (msg: string) => void;
}

type MatrixCategoryTab =
  | 'CENA_SUJEITO'
  | 'CAMERA_ENQUADRAMENTO'
  | 'LUZ_COR_CONTRASTE'
  | 'TRACO_TEXTURA_ESTAMPA'
  | 'CUSTOM';

interface CustomPromptKey {
  id: string;
  label: string;
  value: string;
  enabled: boolean;
}

interface CinePhotoKeySpec {
  key: keyof WritingMatrix26;
  category: Exclude<MatrixCategoryTab, 'CUSTOM'>;
  label: string;
}

const MATRIX_CATEGORY_TABS: Array<{ id: MatrixCategoryTab; label: string }> = [
  { id: 'CENA_SUJEITO', label: '1. Cena & Sujeito' },
  { id: 'CAMERA_ENQUADRAMENTO', label: '2. Câmera & Enquadramento' },
  { id: 'LUZ_COR_CONTRASTE', label: '3. Luz, Cor & Contraste' },
  { id: 'TRACO_TEXTURA_ESTAMPA', label: '4. Traço, Textura & Estampa' },
  { id: 'CUSTOM', label: '+ Extras' },
];

const CINE_PHOTO_KEYS: CinePhotoKeySpec[] = [
  // 1. Cena & Sujeito
  { key: '04_primary_subject', category: 'CENA_SUJEITO', label: 'Sujeito Principal' },
  { key: '01_ontological_essence', category: 'CENA_SUJEITO', label: 'Conceito da Cena' },
  { key: '03_emotional_gravity', category: 'CENA_SUJEITO', label: 'Clima / Atmosfera' },
  { key: '02_archetypal_symbolism', category: 'CENA_SUJEITO', label: 'Simbolismo / Referência' },
  { key: '05_satellite_elements', category: 'CENA_SUJEITO', label: 'Elementos Secundários' },
  { key: '06_narrative_context', category: 'CENA_SUJEITO', label: 'Fundo / Isolamento' },
  { key: '07_typography_and_epigraphy', category: 'CENA_SUJEITO', label: 'Tipografia (se houver)' },

  // 2. Câmera & Enquadramento
  { key: '09_compositional_geometry', category: 'CAMERA_ENQUADRAMENTO', label: 'Ângulo de Câmera & Perspectiva' },
  { key: '23_framing_and_containment', category: 'CAMERA_ENQUADRAMENTO', label: 'Plano & Enquadramento (sem moldura)' },
  { key: '10_focal_anchor_point', category: 'CAMERA_ENQUADRAMENTO', label: 'Ponto Focal' },
  { key: '15_scale_and_proportions', category: 'CAMERA_ENQUADRAMENTO', label: 'Lente & Proporção' },
  { key: '11_dynamic_force_vectors', category: 'CAMERA_ENQUADRAMENTO', label: 'Linhas de Força & Movimento' },
  { key: '08_spatial_density_ratio', category: 'CAMERA_ENQUADRAMENTO', label: 'Espaço Negativo (Respiro na Malha)' },
  { key: '16_visual_silence_level', category: 'CAMERA_ENQUADRAMENTO', label: 'Limpeza de Quadro' },

  // 3. Luz, Cor & Contraste
  { key: '12_lighting_source_and_angle', category: 'LUZ_COR_CONTRASTE', label: 'Direção e Tipo de Luz' },
  { key: '13_chiaroscuro_depth', category: 'LUZ_COR_CONTRASTE', label: 'Contraste & Sombras' },
  { key: '14_chromatic_hierarchy', category: 'LUZ_COR_CONTRASTE', label: 'Paleta de Cores' },
  { key: '22_optical_effects', category: 'LUZ_COR_CONTRASTE', label: 'Efeitos Ópticos / Ilusão' },
  { key: '19_mass_and_fill_treatment', category: 'LUZ_COR_CONTRASTE', label: 'Equilíbrio de Massa (Cheio × Vazio)' },

  // 4. Traço, Textura & Estampa
  { key: '17_linework_typology', category: 'TRACO_TEXTURA_ESTAMPA', label: 'Linguagem Visual / Traço' },
  { key: '18_stroke_weight_and_pressure', category: 'TRACO_TEXTURA_ESTAMPA', label: 'Espessura de Linha' },
  { key: '20_edge_definition', category: 'TRACO_TEXTURA_ESTAMPA', label: 'Recorte & Definição de Bordas' },
  { key: '21_texture_and_surface_grain', category: 'TRACO_TEXTURA_ESTAMPA', label: 'Textura & Grão' },
  { key: '24_medium_simulation', category: 'TRACO_TEXTURA_ESTAMPA', label: 'Acabamento & Gabarito 300 DPI' },
  { key: '25_zonal_complexity_map', category: 'TRACO_TEXTURA_ESTAMPA', label: 'Mapa de Densidade na Peça' },
  { key: '26_autonomous_signature_dna', category: 'TRACO_TEXTURA_ESTAMPA', label: 'Assinatura Visual AVA' },
];

const HUMAN_ANATOMY_KEYS: Array<keyof WritingMatrix26> = [
  '10_focal_anchor_point',
  '11_dynamic_force_vectors',
  '12_lighting_source_and_angle',
  '13_chiaroscuro_depth',
];

export default function ProductBuilderCard({
  collectionName,
  collectionSeason,
  collectionYear,
  collectionTheme,
  collectionConcept,
  activeMixModelIds,
  totalMixPieces,
  onNotify,
}: ProductBuilderCardProps) {
  const [openCard, setOpenCard] = useState(false);

  // Passo 2 · Definição Primária (6 tipos)
  const [artType, setArtType] = useState<PrimaryArtType>('GEOMETRIC');
  const [artworkCode, setArtworkCode] = useState('OP01');
  const [artworkTitle, setArtworkTitle] = useState('Obra 01');

  // Passo 3 · Referência (Magnific Search + Upload Local + Paginação/Fechar)
  const [searchTerm, setSearchTerm] = useState('op art geometric monochrome');
  const [searchLimit, setSearchLimit] = useState<number>(18);
  const [searchPage, setSearchPage] = useState<number>(1);
  const [searchingRefs, setSearchingRefs] = useState(false);
  const [refResults, setRefResults] = useState<MagnificRefItem[]>([]);
  const [showRefResults, setShowRefResults] = useState<boolean>(false);
  const [selectedRef, setSelectedRef] = useState<MagnificRefItem | null>(null);

  // Passo 4 & 5 · Prompt de Leitura x Prompt de Escrita (Categorias Fotográficas/Cinematográficas + Tela Cheia + Novas Chaves)
  const [decomposing, setDecomposing] = useState(false);
  const [readingMatrix, setReadingMatrix] = useState<WritingMatrix26 | null>(null);
  const [writingMatrix, setWritingMatrix] = useState<WritingMatrix26>({
    ...DEFAULT_MATRIX_JAZZ_3D,
  });
  const [disabledKeys, setDisabledKeys] = useState<Set<keyof WritingMatrix26>>(
    () => new Set(HUMAN_ANATOMY_KEYS)
  );
  const [activeCategory, setActiveCategory] = useState<MatrixCategoryTab>('CENA_SUJEITO');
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
  const [artSha256, setArtSha256] = useState<string>('');
  const [juridicoStatus, setJuridicoStatus] = useState<'PENDING' | 'SENT' | 'REGISTERED_OTS'>(
    'PENDING'
  );
  const [sendingJuridico, setSendingJuridico] = useState(false);
  const [step6Status, setStep6Status] = useState<string | null>(null);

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
  const [savingArtName, setSavingArtName] = useState(false);
  const [showAllSavedGrid, setShowAllSavedGrid] = useState(false);
  const [draftHydrated, setDraftHydrated] = useState(false);

  const DRAFT_STORAGE_KEY = 'ava_product_builder_draft_v1';

  // Restaura automaticamente o rascunho ao voltar para o Depto 07
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.artworkCode) setArtworkCode(parsed.artworkCode);
        if (parsed.artworkTitle) setArtworkTitle(parsed.artworkTitle);
        if (parsed.artType) setArtType(parsed.artType);
        if (parsed.writingMatrix) setWritingMatrix(parsed.writingMatrix);
        if (Array.isArray(parsed.disabledKeys)) setDisabledKeys(new Set(parsed.disabledKeys));
        if (Array.isArray(parsed.customKeys)) setCustomKeys(parsed.customKeys);
        if (parsed.generatedArtUrl) setGeneratedArtUrl(parsed.generatedArtUrl);
        if (parsed.artSha256) setArtSha256(parsed.artSha256);
        if (parsed.juridicoStatus) setJuridicoStatus(parsed.juridicoStatus);
        if (parsed.promptSavedAt) setPromptSavedAt(parsed.promptSavedAt);
      }
    } catch {
      // ignore
    } finally {
      setDraftHydrated(true);
    }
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
          writingMatrix,
          disabledKeys: Array.from(disabledKeys),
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
    writingMatrix,
    disabledKeys,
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

  // Recalcula o Prompt Compilado quando Matriz / Tipo de Arte / Chaves / Chaves Extras mudam
  const autoCompiledPrompt = useMemo(() => {
    const basePrompt = compilePromptFromMatrix26(writingMatrix, artworkTitle, {
      subjectCategory: artType,
      disabledKeys,
    });
    const activeExtras = customKeys.filter((k) => k.enabled && k.value.trim().length > 0);
    if (activeExtras.length === 0) return basePrompt;
    const extrasText = activeExtras
      .map((k) => `• ${k.label}: ${k.value.trim()}`)
      .join('\n');
    return `${basePrompt}\n${extrasText}`;
  }, [writingMatrix, artworkTitle, artType, disabledKeys, customKeys]);

  useEffect(() => {
    if (!promptDirty) {
      setCompiledPrompt(autoCompiledPrompt);
    }
  }, [autoCompiledPrompt, promptDirty]);

  // Ao trocar Tipo de Arte, liga/desliga automaticamente chaves anatômicas humanas
  const handleSelectArtType = (nextType: PrimaryArtType) => {
    setArtType(nextType);
    setDisabledKeys((prev) => {
      const next = new Set(prev);
      if (nextType === 'HUMAN') {
        HUMAN_ANATOMY_KEYS.forEach((k) => next.delete(k));
      } else {
        HUMAN_ANATOMY_KEYS.forEach((k) => next.add(k));
      }
      return next;
    });
    setPromptDirty(false);
  };

  // Passo 3: Buscar imagens de referência via Magnific/Freepik (com limite até 100 e paginação)
  const fetchReferencesPage = async (pageToLoad: number, limitToLoad: number) => {
    setSearchingRefs(true);
    try {
      const res = await fetch(
        `/api/atelier/magnific?action=search&term=${encodeURIComponent(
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

  const handleSaveWritingPrompt = async () => {
    setSavingPrompt(true);
    try {
      const res = await fetch('/api/admin/product-grid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'SAVE_WRITING_PROMPT',
          artworkCode,
          artworkTitle,
          artType,
          writingMatrix,
          disabledKeys: Array.from(disabledKeys),
          customKeys,
          compiledPrompt: autoCompiledPrompt,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Erro ao salvar Prompt de Escrita.');
      }
      setPromptSavedAt(data.savedAt || new Date().toISOString());
      onNotify?.(data.message || 'Prompt de Escrita salvo no banco de dados.');
    } catch (err: any) {
      onNotify?.(err?.message || 'Erro ao salvar Prompt de Escrita.');
    } finally {
      setSavingPrompt(false);
    }
  };

  // Passo 3: Upload local de referência (ou arte pronta para teste direto no Studio)
  const handleLocalFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    asDirectArt: boolean
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      if (!dataUrl) return;
      if (asDirectArt) {
        // Sobe como arte final já gerada + calcula SHA-256 real + grava nome legível
        const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
        const effectiveLabel =
          artworkTitle && artworkTitle !== 'Obra 01' ? artworkTitle : baseName || artworkTitle;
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
            setStep6Status(`Arte "${effectiveLabel}" carregada no Mockup (área de estampa) e salva na lista.`);
            onNotify?.(`Arte "${effectiveLabel}" aplicada direto no Mockup da camiseta.`);
            fetch('/api/admin/product-grid', { cache: 'no-store' })
              .then((r) => r.json())
              .then((g) => {
                if (g.success && Array.isArray(g.savedArts)) setSavedArts(g.savedArts);
              })
              .catch(() => {});
          }
        } catch {
          onNotify?.('Erro ao carregar arte local.');
        }
      } else {
        setSelectedRef({
          id: `LOCAL-${Date.now()}`,
          title: file.name,
          previewUrl: dataUrl,
          type: 'local',
        });
      }
    };
    reader.readAsDataURL(file);
  };

  // Passo 4: Decompor Imagem de Referência -> Prompt de Leitura (MDV 26)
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
      const res = await fetch('/api/atelier/magnific', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'DECOMPOSE_REFERENCE_TO_MATRIX26',
          referenceUrl: selectedRef.previewUrl,
          referenceTitle: selectedRef.title,
          hasHumanSubject: artType === 'HUMAN',
          subjectCategory: apiCategory,
          humanReadingFocus: `${collectionTheme} — ${collectionConcept}`,
          emphasisLevel: 'ALTO_REALCE',
        }),
      });
      const data = await res.json();
      if (data.success && data.readingMatrix26) {
        setReadingMatrix(data.readingMatrix26);
        setWritingMatrix(data.writingMatrix26 || data.readingMatrix26);
        setPromptDirty(false);
        onNotify?.('Prompt de Leitura gerado. Clique em "Expandir Tela Cheia" no Passo 5 para editar e salvar.');
      } else {
        onNotify?.(data.error || 'Falha ao decompor imagem de referência.');
      }
    } catch {
      onNotify?.('Erro de conexão ao gerar Prompt de Leitura.');
    } finally {
      setDecomposing(false);
    }
  };

  const toggleMatrixKey = (key: keyof WritingMatrix26) => {
    setDisabledKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
    setPromptDirty(false);
  };

  // Helper de polling Magnific (Mystic ou Upscaler) + upload para /api/media + SHA-256
  const pollAndPersistMagnificTask = async (
    taskId: string,
    endpointType: 'mystic' | 'image-upscaler',
    prefix: string
  ) => {
    for (let attempt = 0; attempt < 26; attempt++) {
      await new Promise((r) => setTimeout(r, 3500));
      const pollRes = await fetch(
        `/api/atelier/magnific?action=task_status&taskId=${encodeURIComponent(
          taskId
        )}&endpointType=${endpointType}`,
        { cache: 'no-store' }
      );
      const pollData = await pollRes.json();
      if (
        pollData.status === 'COMPLETED' &&
        (pollData.savedLocalUrl || pollData.generatedUrls?.[0])
      ) {
        const rawUrl = pollData.savedLocalUrl || pollData.generatedUrls[0];
        const upRes = await fetch('/api/admin/product-grid', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'UPLOAD_MEDIA',
            dataUrl: rawUrl,
            prefix,
            label: artworkTitle,
            artworkCode,
          }),
        });
        const upData = await upRes.json();
        if (upData.success) {
          setGeneratedArtUrl(upData.url);
          setArtSha256(upData.sha256);
          setJuridicoStatus('PENDING');
          // Atualiza lista de artes recuperáveis imediatamente
          fetch('/api/admin/product-grid', { cache: 'no-store' })
            .then((r) => r.json())
            .then((g) => {
              if (g.success && Array.isArray(g.savedArts)) setSavedArts(g.savedArts);
            })
            .catch(() => {});
          return upData;
        }
        throw new Error(upData.error || 'Falha ao persistir arte gerada.');
      }
      if (pollData.status === 'FAILED') {
        throw new Error('A geração falhou na Magnific API.');
      }
    }
    throw new Error('Tempo limite excedido aguardando a Magnific API.');
  };

  // Nomear / Renomear a arte atualmente no palco para aparecer legível em "Recuperar Arte Salva"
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
    const usedCodes = new Set(gridItems.map((it) => it.artworkCode.toUpperCase()));
    usedCodes.add(artworkCode.toUpperCase());

    const matchPrefix = artworkCode.match(/^([A-Z]+)(\d+)$/i);
    const prefix = matchPrefix ? matchPrefix[1].toUpperCase() : 'OP';
    let nextNum = matchPrefix ? Number(matchPrefix[2]) + 1 : 2;
    let nextCode = `${prefix}${String(nextNum).padStart(2, '0')}`;
    while (usedCodes.has(nextCode)) {
      nextNum += 1;
      nextCode = `${prefix}${String(nextNum).padStart(2, '0')}`;
    }

    setArtworkCode(nextCode);
    setArtworkTitle(`Obra ${String(nextNum).padStart(2, '0')}`);
    setGeneratedArtUrl('');
    setArtSha256('');
    setJuridicoStatus('PENDING');
    setStep6Status(null);
    setSelectedRef(null);
    setReadingMatrix(null);
    setShowAllSavedGrid(false);

    try {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // ignore
    }

    onNotify?.(
      `Bancada limpa para nova arte (${nextCode}). Todas as artes anteriores continuam salvas no banco e no Depto 08!`
    );
  };

  // Passo 6: Gerar Arte via Magnific Mystic (Padrão Dimona)
  const handleGenerateArt = async () => {
    if (!compiledPrompt.trim()) {
      onNotify?.('O Prompt de Escrita está vazio.');
      return;
    }
    setGeneratingArt(true);
    setStep6Status('Gerando arte na Magnific Mystic API...');
    try {
      const dimonaPrompt = `${compiledPrompt}\n\nPRINT PRODUCTION SPEC: Clean isolated graphic print matrix for Dimona Silk HD 300 DPI (29x42cm A3 vertical proportion), razor-sharp edges, solid background easy to isolate, zero borders or frames.`;

      const res = await fetch('/api/atelier/magnific', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'GENERATE_MYSTIC_IMAGE',
          prompt: dimonaPrompt,
          aspectRatio: 'traditional_3_4',
          resolution: '2k',
        }),
      });
      const data = await res.json();
      if (!data.success || !data.taskId) {
        throw new Error(data.error || 'Erro ao iniciar geração na Magnific.');
      }

      setStep6Status(`Processando tarefa Magnific (${data.taskId.slice(0, 8)})...`);
      await pollAndPersistMagnificTask(data.taskId, 'mystic', `art_${artworkCode}`);
      setStep6Status('Arte gerada, hospedada em HTTPS e SHA-256 calculado.');
    } catch (err: any) {
      setStep6Status(err?.message || 'Erro ao gerar arte.');
      onNotify?.(err?.message || 'Erro ao gerar arte.');
    } finally {
      setGeneratingArt(false);
    }
  };

  // Passo 6b: Upscale 300 DPI (Padrão Dimona Silk HD)
  const handleUpscale300Dpi = async () => {
    if (!generatedArtUrl) return;
    setUpscalingArt(true);
    setStep6Status('Aplicando Upscale 300 DPI (Padrão Dimona Silk HD)...');
    try {
      const res = await fetch('/api/atelier/magnific', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'UPSCALE_IMAGE_300DPI',
          imageUrl: generatedArtUrl,
          scaleFactor: '2x',
          prompt: compiledPrompt.slice(0, 400),
        }),
      });
      const data = await res.json();
      if (!data.success || !data.taskId) {
        throw new Error(data.error || 'Erro ao iniciar Upscale 300 DPI.');
      }
      await pollAndPersistMagnificTask(
        data.taskId,
        'image-upscaler',
        `art300dpi_${artworkCode}`
      );
      setStep6Status('Upscale 300 DPI concluído e novo SHA-256 atualizado.');
    } catch (err: any) {
      setStep6Status(err?.message || 'Erro no Upscale 300 DPI.');
      onNotify?.(err?.message || 'Erro no Upscale 300 DPI.');
    } finally {
      setUpscalingArt(false);
    }
  };

  // Excluir arte da lista Recuperar Arte Salva
  const handleDeleteSavedArt = async () => {
    const currentInList = savedArts.find((a) => a.url === generatedArtUrl);
    if (!currentInList) {
      onNotify?.('Selecione primeiro uma arte na lista "Recuperar Arte Salva" para excluir.');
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
        setGeneratedArtUrl('');
        setArtSha256('');
        setJuridicoStatus('PENDING');
        setStep6Status('Arte excluída da lista.');
        onNotify?.(`Arte "${friendly}" excluída com sucesso.`);
      } else {
        onNotify?.(data.error || 'Erro ao excluir arte salva.');
      }
    } catch {
      onNotify?.('Erro de conexão ao excluir arte salva.');
    }
  };

  // Passo 6c: Enviar SHA-256 + Imagem Correspondente + JSON de Escrita para o Depto 01 · Jurídico (OpenTimestamps Bitcoin)
  const handleSendToJuridico = async () => {
    if (!artSha256) {
      onNotify?.('Gere ou carregue uma arte primeiro para calcular o SHA-256.');
      return;
    }
    setSendingJuridico(true);
    try {
      const dossierPayload = JSON.stringify(
        {
          collection: `${collectionName} (${collectionSeason} ${collectionYear})`,
          artworkCode,
          artworkTitle,
          artType,
          imageSha256: artSha256,
          imageUrl: generatedArtUrl,
          compiledPrompt,
          writingMatrix26: writingMatrix,
          customKeys: customKeys.filter((k) => k.enabled),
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
          imageUrl: generatedArtUrl,
          imageSha256: artSha256,
          sourceType: 'ATELIER_PILOT',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Erro ao enviar registro para o Jurídico.');
      }

      // Protocola também no Cofre Arquivados > Artes (destinatário Flávio · Depto 01 · Jurídico)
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
            content: `Par probatório (SHA-256 + Imagem Correspondente) da arte "${artworkTitle}" (${artworkCode}) ancorado no Depto 01 · Jurídico (Blockchain Bitcoin). SHA-256: ${artSha256}`,
            attachmentUrl: generatedArtUrl,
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
          sha256Hash: artSha256,
        }),
      });

      setJuridicoStatus('REGISTERED_OTS');
      setStep6Status('Par SHA-256 + Imagem Correspondente ancorado no Depto 01 · Jurídico e salvo em Arquivados > Artes.');
      onNotify?.('Par SHA-256 + Imagem registrado no Jurídico e salvo em Arquivados > Artes!');
      loadGridItems();
    } catch (err: any) {
      onNotify?.(err?.message || 'Erro ao enviar para o Jurídico.');
    } finally {
      setSendingJuridico(false);
    }
  };

  // Renderizador compartilhado do Editor por Categorias (funciona no Card e em Tela Cheia)
  const renderMatrixCategoryEditor = () => {
    const visibleCanonicalKeys =
      activeCategory === 'CUSTOM'
        ? []
        : CINE_PHOTO_KEYS.filter((m) => m.category === activeCategory);

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {/* Menu de Categorias — exibe 1 categoria por vez */}
        <div className={studioStyles.categoryTabsBar}>
          {MATRIX_CATEGORY_TABS.map((tab) => {
            const countLabel =
              tab.id === 'CUSTOM' && customKeys.length > 0
                ? `${tab.label} (${customKeys.length})`
                : tab.label;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveCategory(tab.id)}
                className={`${studioStyles.categoryTabBtn} ${
                  activeCategory === tab.id ? studioStyles.categoryTabBtnActive : ''
                }`}
              >
                {countLabel}
              </button>
            );
          })}
        </div>

        {/* Chaves Fotográficas / Cinematográficas da Categoria Ativa */}
        {activeCategory !== 'CUSTOM' && (
          <div className={studioStyles.matrixGrid}>
            {visibleCanonicalKeys.map((meta) => {
              const isDisabled = disabledKeys.has(meta.key);
              return (
                <div
                  key={meta.key}
                  className={`${studioStyles.matrixKeyCard} ${
                    isDisabled ? studioStyles.matrixKeyCardDisabled : ''
                  }`}
                >
                  <div className={studioStyles.matrixKeyTop}>
                    <span className={studioStyles.matrixKeyName}>{meta.label}</span>
                    <button
                      type="button"
                      onClick={() => toggleMatrixKey(meta.key)}
                      className={studioStyles.miniActionBtn}
                      style={{ flex: 'none', padding: '3px 10px' }}
                    >
                      {isDisabled ? 'Desligada' : 'Ligada'}
                    </button>
                  </div>

                  <textarea
                    rows={3}
                    disabled={isDisabled}
                    value={writingMatrix[meta.key]}
                    onChange={(e) => {
                      setWritingMatrix((prev) => ({
                        ...prev,
                        [meta.key]: e.target.value,
                      }));
                      setPromptDirty(false);
                    }}
                    className={styles.formTextarea}
                  />
                </div>
              );
            })}
          </div>
        )}

        {/* Aba + Extras: Inclusão e Edição de Novas Chaves */}
        {activeCategory === 'CUSTOM' && (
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
          <h2 className={styles.cardHeadingNoBorder}>
            PRODUTO - Prompt to Image, Studio &amp; Grade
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
          {/* PASSO 1 · PRÉ-REQUISITO: COLEÇÃO */}
          <div className={studioStyles.stepBlock}>
            <div className={studioStyles.stepHeader}>
              <h3 className={studioStyles.stepTitle}>1 - Coleção (Pré-requisito)</h3>
              <span className={studioStyles.stepMeta}>
                {collectionName} · {collectionSeason} {collectionYear} · {totalMixPieces} peça(s) no Mix
              </span>
            </div>
            <div className={styles.autoGridSmall}>
              <div>
                <label className={styles.formLabel}>Código da Arte</label>
                <input
                  type="text"
                  value={artworkCode}
                  onChange={(e) => setArtworkCode(e.target.value.toUpperCase())}
                  placeholder="Ex: OP01"
                  className={styles.formInput}
                />
              </div>
              <div>
                <label className={styles.formLabel}>Nome da Obra / Produto</label>
                <input
                  type="text"
                  value={artworkTitle}
                  onChange={(e) => setArtworkTitle(e.target.value)}
                  placeholder="Ex: Vórtice 01"
                  className={styles.formInput}
                />
              </div>
            </div>
          </div>

          {/* PASSO 2 · DEFINIÇÃO PRIMÁRIA (5 TIPOS DE ARTE) */}
          <div className={studioStyles.stepBlock}>
            <div className={studioStyles.stepHeader}>
              <h3 className={studioStyles.stepTitle}>2 - Tipo de Arte</h3>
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

          {/* PASSO 3 · ESCOLHA DA IMAGEM DE REFERÊNCIA */}
          <div className={studioStyles.stepBlock}>
            <div className={studioStyles.stepHeader}>
              <h3 className={studioStyles.stepTitle}>3 - Imagem de Referência</h3>
              <label className={styles.btnSecondary} style={{ cursor: 'pointer' }}>
                Enviar Arte / Referência Local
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
                  {refResults.map((item) => {
                    const isSel = selectedRef?.id === item.id;
                    return (
                      <div
                        key={item.id}
                        onClick={() => setSelectedRef(item)}
                        className={`${studioStyles.refThumbCard} ${
                          isSel ? studioStyles.refThumbCardSelected : ''
                        }`}
                      >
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
              </>
            )}

            {selectedRef && (
              <div className={studioStyles.stepMeta}>
                Referência selecionada: <strong>{selectedRef.title}</strong>
              </div>
            )}
          </div>

          {/* PASSO 4 · CRIAÇÃO DO PROMPT DE LEITURA */}
          <div className={studioStyles.stepBlock}>
            <div className={studioStyles.stepHeader}>
              <h3 className={studioStyles.stepTitle}>4 - Prompt de Leitura (MDV 26 Chaves)</h3>
              <button
                type="button"
                disabled={decomposing || !selectedRef}
                onClick={handleGenerateReadingPrompt}
                className={styles.btnPrimary}
              >
                {decomposing ? 'Decompondo Referência...' : 'Gerar Prompt de Leitura'}
              </button>
            </div>
            {readingMatrix ? (
              <div className={studioStyles.stepMeta}>
                Leitura concluída ({MATRIX_26_KEYS_METADATA.length} chaves extraídas · referência descartada da saída final).
              </div>
            ) : (
              <div className={studioStyles.stepMeta}>
                Selecione uma imagem no Passo 3 e clique em &ldquo;Gerar Prompt de Leitura&rdquo;.
              </div>
            )}
          </div>

          {/* PASSO 5 · EDIÇÃO DO PROMPT DE LEITURA -> PROMPT DE ESCRITA */}
          <div className={studioStyles.stepBlock}>
            <div className={studioStyles.stepHeader}>
              <h3 className={studioStyles.stepTitle}>5 - Prompt de Escrita</h3>
              <div className={styles.flexRowStart}>
                {promptSavedAt && (
                  <button
                    type="button"
                    onClick={() => setShowJsonPreview(true)}
                    className={styles.btnSecondary}
                  >
                    Visualizar JSON
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsMatrixFullscreen(true)}
                  className={styles.btnPrimary}
                >
                  Expandir Tela Cheia ⛶
                </button>
              </div>
            </div>

            {promptSavedAt && (
              <div className={studioStyles.stepMeta}>
                Prompt de Escrita salvo no banco ({new Date(promptSavedAt).toLocaleTimeString('pt-BR')}) — pronto para gerar a imagem no Passo 6.
              </div>
            )}
          </div>

          {/* MODO TELA CHEIA DO EDITOR DE CHAVES */}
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
                    5 - Prompt de Escrita · Editor por Categorias ({artworkTitle})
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
                    {promptSavedAt && (
                      <button
                        type="button"
                        onClick={() => setShowJsonPreview(true)}
                        className={styles.btnSecondary}
                      >
                        Visualizar JSON
                      </button>
                    )}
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

          {/* MODAL OPCIONAL: VISUALIZAR JSON DE ESCRITA EM TELA CHEIA */}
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
                    JSON de Escrita — {artworkCode} ({artworkTitle})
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
                        artworkCode,
                        artworkTitle,
                        artType,
                        writingMatrix,
                        disabledKeys: Array.from(disabledKeys),
                        customKeys: customKeys.filter((k) => k.enabled),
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

          {/* PASSO 6 · GERAÇÃO DA ARTE (300 DPI DIMONA) + SHA-256 + JURÍDICO */}
          <div className={studioStyles.stepBlock}>
            <div className={studioStyles.stepHeader}>
              <h3 className={studioStyles.stepTitle}>
                6 - Geração da Arte (Padrão Dimona 300 DPI) &amp; SHA-256
              </h3>
              <div className={styles.flexRowStart}>
                {savedArts.length > 0 && (
                  <>
                    <select
                      value={savedArts.some((a) => a.url === generatedArtUrl) ? generatedArtUrl : ''}
                      onChange={(e) => {
                        const picked = savedArts.find((a) => a.url === e.target.value);
                        if (!picked) return;
                        setGeneratedArtUrl(picked.url);
                        setArtSha256(picked.sha256);
                        if (picked.label) setArtworkTitle(picked.label);
                        if (picked.artworkCode) setArtworkCode(picked.artworkCode);
                        const friendly = picked.label
                          ? `${picked.label} (${picked.artworkCode || 'ART'})`
                          : picked.filename;
                        setStep6Status(`Arte recuperada: ${friendly}.`);
                        onNotify?.(`Arte "${friendly}" recuperada para o Palco e Studio!`);
                      }}
                      className={studioStyles.refLimitSelect}
                      title="Recuperar uma arte já gerada e salva no servidor (máx. 10; excedentes vão para Arquivados)"
                    >
                      <option value="">Recuperar Arte Salva ({savedArts.length}/10)</option>
                      {savedArts.map((a) => {
                        const dt = new Date(a.createdAt).toLocaleString('pt-BR', {
                          day: '2-digit',
                          month: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        });
                        const dpiTag = a.is300Dpi ? '300 DPI' : 'Original';
                        const displayName = a.label
                          ? `${a.label} (${a.artworkCode || 'ART'}) · ${dpiTag} — ${dt}`
                          : `Sem nome (${a.artworkCode || 'ART'}) · ${dpiTag} — ${dt}`;
                        return (
                          <option key={a.filename} value={a.url}>
                            {displayName}
                          </option>
                        );
                      })}
                    </select>
                    <button
                      type="button"
                      disabled={!savedArts.some((a) => a.url === generatedArtUrl)}
                      onClick={handleDeleteSavedArt}
                      className={styles.btnSecondary}
                      style={{
                        color: '#991B1B',
                        borderColor: 'rgba(220, 38, 38, 0.45)',
                        padding: '6px 10px',
                      }}
                      title="Excluir a arte selecionada da lista Recuperar Arte Salva"
                    >
                      Excluir
                    </button>
                  </>
                )}

                <label className={styles.btnSecondary} style={{ cursor: 'pointer' }}>
                  Importar Arte PNG Pronta
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={(e) => handleLocalFileUpload(e, true)}
                  />
                </label>
              </div>
            </div>

            <div className={studioStyles.artStageRow}>
              <div className={studioStyles.artPreviewBox}>
                {generatedArtUrl ? (
                  <img
                    src={generatedArtUrl}
                    alt={artworkTitle}
                    className={studioStyles.artPreviewImg}
                  />
                ) : (
                  <span className={studioStyles.stepMeta}>Prévia da Arte</span>
                )}
              </div>

              <div className={studioStyles.studioControls}>
                <div className={studioStyles.artTypeBar}>
                  <button
                    type="button"
                    disabled={generatingArt}
                    onClick={handleGenerateArt}
                    className={styles.btnPrimary}
                  >
                    {generatingArt ? 'Gerando Arte...' : 'Gerar Imagem (Magnific)'}
                  </button>

                  <button
                    type="button"
                    disabled={upscalingArt || !generatedArtUrl}
                    onClick={handleUpscale300Dpi}
                    className={styles.btnSecondary}
                  >
                    {upscalingArt ? 'Processando 300 DPI...' : 'Upscale 300 DPI Dimona'}
                  </button>

                  <button
                    type="button"
                    disabled={sendingJuridico || !artSha256}
                    onClick={handleSendToJuridico}
                    className={styles.btnSecondary}
                  >
                    {sendingJuridico
                      ? 'Enviando ao Jurídico...'
                      : juridicoStatus === 'REGISTERED_OTS'
                      ? 'Registrado no Jurídico ✓'
                      : 'Enviar SHA-256 ao Jurídico'}
                  </button>
                </div>

                <div className={styles.autoGridSmall} style={{ alignItems: 'end' }}>
                  <div>
                    <label className={styles.formLabel}>Nome da Imagem / Arte (p/ Recuperação)</label>
                    <input
                      type="text"
                      value={artworkTitle}
                      onChange={(e) => setArtworkTitle(e.target.value)}
                      placeholder="Ex: Coruja Geométrica 01"
                      className={styles.formInput}
                    />
                  </div>
                  <div>
                    <label className={styles.formLabel}>Código da Arte</label>
                    <input
                      type="text"
                      value={artworkCode}
                      onChange={(e) => setArtworkCode(e.target.value.toUpperCase())}
                      placeholder="Ex: OP01"
                      className={styles.formInput}
                    />
                  </div>
                  <div>
                    <button
                      type="button"
                      disabled={savingArtName || !generatedArtUrl}
                      onClick={handleSaveArtName}
                      className={styles.btnSecondary}
                      style={{ width: '100%' }}
                      title="Grava este nome na lista Recuperar Arte Salva"
                    >
                      {savingArtName ? 'Salvando...' : 'Salvar Nome na Lista'}
                    </button>
                  </div>
                </div>

                {artSha256 && (
                  <div>
                    <label className={styles.formLabel}>
                      SHA-256 — {artworkTitle || 'Sem nome'} ({artworkCode || 'SEM-COD'})
                    </label>
                    <div className={studioStyles.shaBox}>{artSha256}</div>
                  </div>
                )}

                {step6Status && <div className={studioStyles.stepMeta}>{step6Status}</div>}
              </div>
            </div>
          </div>

          {/* PASSO 7 · STUDIO DE MOCKUPS NATIVO AVA (RETÂNGULO VERMELHO A3 DIMONA) */}
          <DimonaMockupStudio
            key={`studio-${artworkCode}`}
            collectionName={collectionName}
            artworkId={`art-${artworkCode}`}
            artworkCode={artworkCode}
            artworkTitle={artworkTitle}
            artType={artType}
            artworkImageUrl={generatedArtUrl}
            sha256Hash={artSha256}
            juridicoStatus={juridicoStatus}
            activeMixModelIds={activeMixModelIds}
            onGridSaved={(items, msg) => {
              setGridItems(items);
              onNotify?.(msg);
            }}
          />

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
      )}
    </section>
  );
}
