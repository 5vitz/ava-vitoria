'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import AdminHeader from '../AdminHeader';
import styles from '../admin-cockpit.module.css';
import {
  ArtworkRecord,
  WritingMatrix26,
  SubjectCategory,
  MATRIX_26_KEYS_METADATA,
  DEFAULT_MATRIX_JAZZ_3D,
  compilePromptFromMatrix26,
} from '@/lib/artworks';
import { DIMONA_CATALOG_ITEMS } from '@/lib/workflowState';
import { AGENTS_DOSSIER, AgentDossier } from '../agentDossierData';
import AgentDossierModal from '../AgentDossierModal';

interface CollectionItem {
  id: string;
  name: string;
  slug: string;
  year: number;
  season: string;
  productsCount: number;
  isActiveStorefront: boolean;
}

interface MagnificResourceItem {
  id: string;
  title: string;
  previewUrl: string;
  type: string;
  orientation: string;
  author: string;
  license: string;
}

export default function AtelierPage() {
  const [activeTab, setActiveTab] = useState<'artworks' | 'collections' | 'media'>('artworks');
  const [selectedAgentModal, setSelectedAgentModal] = useState<AgentDossier | null>(null);

  // Controle de Accordions para enxugar altura vertical
  const [openStep1Magnific, setOpenStep1Magnific] = useState(true);
  const [openStep2MatrixEditor, setOpenStep2MatrixEditor] = useState(true);
  const [openAcervoList, setOpenAcervoList] = useState(false); // Recolhido por default!
  const [openStep3ApproveBlockchain, setOpenStep3ApproveBlockchain] = useState(true);

  // Estado da Janela Buscadora Magnific / Freepik Stock API (com paginação e seletor de quantidade)
  const [stockSearchTerm, setStockSearchTerm] = useState('op art geometric 3d minimalism');
  const [stockContentType, setStockContentType] = useState('all');
  const [stockLimit, setStockLimit] = useState<number>(24);
  const [stockPage, setStockPage] = useState<number>(1);
  const [stockTotal, setStockTotal] = useState<number>(0);
  const [stockResources, setStockResources] = useState<MagnificResourceItem[]>([]);
  const [stockLoading, setStockLoading] = useState(false);
  const [stockApiSource, setStockApiSource] = useState<string>('MAGNIFIC_LIVE_API');
  const [stockApiNotice, setStockApiNotice] = useState<string | null>(null);
  const [selectedRefImage, setSelectedRefImage] = useState<MagnificResourceItem | null>(null);
  const [selectedBatchRefs, setSelectedBatchRefs] = useState<MagnificResourceItem[]>([]);
  const [activeBatchCategory, setActiveBatchCategory] = useState<{
    id: string;
    label: string;
    prefix: string;
    targetCount: number;
  }>({
    id: 'camisetasMasculinas',
    label: '👕 Camisetas Masculinas',
    prefix: 'MASC',
    targetCount: 4,
  });
  const [batchGeneratedArtworks, setBatchGeneratedArtworks] = useState<
    Array<{
      artwork: ArtworkRecord;
      readingBaseline: WritingMatrix26;
      scannerMetrics: any;
    }>
  >([]);
  const [activeBatchIndex, setActiveBatchIndex] = useState<number>(0);

  const [zoomedRefImage, setZoomedRefImage] = useState<MagnificResourceItem | null>(null);
  const [customRefUrlInput, setCustomRefUrlInput] = useState('');
  const [decomposingRef, setDecomposingRef] = useState(false);
  const [lastScannerMetrics, setLastScannerMetrics] = useState<any>(null);

  // ITEM 1: Diretriz Humana de Leitura (Guiar a IA sobre qual elemento da imagem de referência deve ser realçado/potencializado)
  const [humanReadingFocus, setHumanReadingFocus] = useState<string>('');
  const [emphasisLevel, setEmphasisLevel] = useState<
    'OBSERVACAO' | 'ALTO_REALCE' | 'PRIORIDADE_ABSOLUTA'
  >('ALTO_REALCE');
  const [editingReadingKey, setEditingReadingKey] = useState<keyof WritingMatrix26 | null>(null);

  // ITEM 2: Copiloto Conversacional de Calibragem do JSON de Escrita (Tripoint <-> IA)
  const [calibrationInstruction, setCalibrationInstruction] = useState<string>('');
  const [calibratingAi, setCalibratingAi] = useState<boolean>(false);
  const [calibrationHistory, setCalibrationHistory] = useState<
    Array<{
      id: string;
      userMsg: string;
      aiReply: string;
      calibratedKeys: Array<keyof WritingMatrix26>;
      previousMatrixSnapshot: WritingMatrix26;
      timestamp: string;
    }>
  >([]);

  // JSON DE LEITURA (Decomposição 100% fiel da Imagem de Referência) vs JSON DE ESCRITA (Editado na Matriz Ativa)
  const [readingMatrixBaseline, setReadingMatrixBaseline] = useState<WritingMatrix26 | null>(null);
  const [readingRefTitle, setReadingRefTitle] = useState<string>('');

  // Estado do Gerador Mystic & Upscaler 300 DPI (Magnific API)
  const [mysticGenerating, setMysticGenerating] = useState(false);
  const [upscaling300Dpi, setUpscaling300Dpi] = useState(false);
  const [activeMagnificTask, setActiveMagnificTask] = useState<{
    taskId: string;
    endpointType: 'mystic' | 'image-upscaler';
    status: string;
    resultUrl?: string | null;
  } | null>(null);

  // ITEM 3: As 4 Categorias Taxonômicas do Sujeito (1. HUMAN | 2. ORGANIC | 3. GEOMETRIC | 4. TYPOGRAPHY)
  const [subjectCategory, setSubjectCategory] = useState<SubjectCategory>('GEOMETRIC');
  const hasHumanSubject = subjectCategory === 'HUMAN';
  const [disabledKeysSet, setDisabledKeysSet] = useState<Set<keyof WritingMatrix26>>(
    new Set([
      '02_archetypal_symbolism',
      '03_emotional_gravity',
      '07_typography_and_epigraphy',
      '15_scale_and_proportions',
    ])
  );

  // Estado das Artes Matrizes & Matriz Canônica (26 Chaves)
  const [artworks, setArtworks] = useState<ArtworkRecord[]>([]);
  const [selectedArtwork, setSelectedArtwork] = useState<ArtworkRecord | null>(null);
  const [loadingArtworks, setLoadingArtworks] = useState(false);
  const [savingArtwork, setSavingArtwork] = useState(false);
  const [folderFilter, setFolderFilter] = useState<string>('Todas');
  const [axisFilter, setAxisFilter] = useState<string>('ESSENTIAL_8');
  const [manualPromptOverride, setManualPromptOverride] = useState<string | null>(null);
  const [zoomedGeneratedUrl, setZoomedGeneratedUrl] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const handleSelectSubjectCategory = (nextCat: SubjectCategory) => {
    setSubjectCategory(nextCat);
    setManualPromptOverride(null);
    if (nextCat === 'HUMAN') {
      // Humano: ativa chaves anatômicas e emocionais, desliga tipografia por default
      setDisabledKeysSet(new Set(['07_typography_and_epigraphy']));
    } else if (nextCat === 'ORGANIC') {
      // Orgânico / Ser Vivo (Cachorro, Coruja, Natureza): ativa anatomia orgânica e expressividade, desliga tipografia
      setDisabledKeysSet(new Set(['07_typography_and_epigraphy']));
    } else if (nextCat === 'TYPOGRAPHY') {
      // Tipografia / Mensagem de Texto: LIGA chave #07 com prioridade máxima e desliga anatomia humana/animal (#02, #15)
      setDisabledKeysSet(new Set(['02_archetypal_symbolism', '15_scale_and_proportions']));
    } else {
      // Geométrico / Op-Art: desliga fatores humanos/anatômicos e tipografia
      setDisabledKeysSet(
        new Set([
          '02_archetypal_symbolism',
          '03_emotional_gravity',
          '07_typography_and_epigraphy',
          '15_scale_and_proportions',
        ])
      );
    }
  };

  const handleToggleSingleKeyEnabled = (key: keyof WritingMatrix26) => {
    setManualPromptOverride(null);
    setDisabledKeysSet((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  // Alterna uma imagem na Seleção Múltipla em Lote (Matricial)
  const handleToggleRefInBatch = (item: MagnificResourceItem) => {
    setCustomRefUrlInput('');
    setSelectedBatchRefs((prev) => {
      const exists = prev.some((r) => r.id === item.id);
      const next = exists ? prev.filter((r) => r.id !== item.id) : [...prev, item];
      setSelectedRefImage(next[next.length - 1] || null);
      return next;
    });
  };

  // Cria uma matriz inicial dinâmica baseada nos 4 Pilares + Mix que foram digitados no Depto 07 (NUNCA na Bailarina estática!)
  const buildDynamicCharterMatrix = (charterData: any, catLabel = 'Camiseta Masculina', seqNum = 1): {
    artwork: ArtworkRecord;
    readingBaseline: WritingMatrix26;
  } => {
    const colName = charterData?.name || 'Coleção Nova Era — Peça Única';
    const colTheme = charterData?.themeTrend || 'Reload OP ART - anos 60';
    const colAesthetic = charterData?.aesthetic || 'Uso de Preto & Branco - Criação de Ilusão de Ótica';
    const colMessage = charterData?.brandMessage || 'O Futuro contém o Passado!';
    const code = `AVA-OPART-${String(seqNum).padStart(3, '0')}`;

    const dynamicMatrix: WritingMatrix26 = {
      '01_ontological_essence': `${colTheme} — "${colMessage}" (${colName}).`,
      '02_archetypal_symbolism': `[Fator Humano Desabilitado — Geometria & Ilusão Óptica Pura]`,
      '03_emotional_gravity': `[Fator Humano Desabilitado — Precisão Matemática e Movimento Retiniano]`,
      '04_primary_subject': `${colTheme} (${catLabel}) — ${colAesthetic} (strictly abstract geometric Op-Art pattern, ZERO human figures, ZERO people).`,
      '05_satellite_elements': 'Camadas geométricas concêntricas e gradientes ópticos em preto e branco.',
      '06_narrative_context': 'Fundo monocromático limpo com 64% de área clara e integração orgânica à peça.',
      '07_typography_and_epigraphy': 'Ausência de tipografia sobreposta (foco 100% na geometria Op-Art).',
      '08_spatial_density_ratio': '64% de espaço aberto / área clara vs. 36% de linhas e sombras pretas de alto contraste.',
      '09_compositional_geometry': `Geometria óptica centrada em "${colTheme}" com efeito de profundidade tridimensional.`,
      '10_focal_anchor_point': 'Ponto focal ancorado no centro geométrico da composição.',
      '11_dynamic_force_vectors': 'Vetores ópticos e repetição linear criando ilusão de movimento.',
      '12_lighting_source_and_angle': 'Sombreamento volumétrico entre as camadas geométricas criando relevo 3D.',
      '13_chiaroscuro_depth': `Contraste chiaroscuro estrito: ${colAesthetic}.`,
      '14_chromatic_hierarchy': 'Monocromia estrita Preto & Branco (Black #000000 & Pure White #FFFFFF).',
      '15_scale_and_proportions': '[Fator Anatômico Desabilitado — Proporção Geométrica Modular 1080×1440]',
      '16_visual_silence_level': 'Equilíbrio matemático nas zonas periféricas do grid 3x3.',
      '17_linework_typology': 'Linhas geométricas vetoriais de alta precisão e modulação Op-Art.',
      '18_stroke_weight_and_pressure': 'Espessura de linha nítida (1.35px) calibrada para serigrafia 300 DPI.',
      '19_mass_and_fill_treatment': 'Volumes ópticos construídos exclusivamente por linhas e sombras graduadas.',
      '20_edge_definition': 'Bordas geométricas ultra-nítidas sem ruído externo.',
      '21_texture_and_surface_grain': 'Superfície gráfica lisa e vetorial para estamparia 300 DPI.',
      '22_optical_effects': `${colAesthetic} (${colTheme}).`,
      '23_framing_and_containment': 'Geometria integrada à peça sem moldura externa artificial.',
      '24_medium_simulation': 'Matriz Fine-Art 300 DPI homologada para Silk HD (Dimona 3435×4680px) e DTG Kornit (4200×4800px).',
      '25_zonal_complexity_map': 'Telemetria MDV 3x3: Área Clara=64.2% | Traço=1.35px | Eixo=Geométrico Op-Art',
      '26_autonomous_signature_dna': `${colName}: ${colTheme} — "${colMessage}"`,
    };

    return {
      readingBaseline: dynamicMatrix,
      artwork: {
        id: `new-${Date.now()}-${seqNum}`,
        code,
        title: `${colTheme} (${catLabel} #${seqNum})`,
        concept: `${colAesthetic} · ${colMessage}`,
        project_folder: colName,
        is_registered: false,
        coa_hash_sha256: 'Calculado ao salvar o JSON de Escrita',
        mutated_keys_count: 0,
        writing_matrix_26: { ...dynamicMatrix },
        master_print_dimona_url: '3435 × 4680 px (300 DPI — Zero Margem)',
        master_print_reserva_url: '4200 × 4800 px (300 DPI — PNG Transparente)',
        preview_image_url: '',
        default_supplier: 'DIMONA',
      },
    };
  };

  // Estado para criação de Nova Arte Matriz
  const [showCreateArtModal, setShowCreateArtModal] = useState(false);
  const [newArtCode, setNewArtCode] = useState('');
  const [newArtTitle, setNewArtTitle] = useState('');
  const [newArtFolder, setNewArtFolder] = useState('Testes');
  const [newArtSupplier, setNewArtSupplier] = useState('DIMONA');
  const [newArtConcept, setNewArtConcept] = useState('');
  const [newArtPreviewUrl, setNewArtPreviewUrl] = useState('');

  // Coleções reais do banco de dados
  const [collections, setCollections] = useState<CollectionItem[]>([]);
  const [activeCollectionId, setActiveCollectionId] = useState<string | null>(null);
  const [loadingCols, setLoadingCols] = useState(false);
  const [showCreateCol, setShowCreateCol] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [newColYear, setNewColYear] = useState(new Date().getFullYear().toString());
  const [newColSeason, setNewColSeason] = useState('Outono');

  // Fluxo Unificado Fase 0 & Fase 1 (Carta Conceitual dos 4 Pilares + Aprovação Bipartite p/ Blockchain)
  const [wfState, setWfState] = useState<any>(null);
  const [garmentModel, setGarmentModel] = useState('T-Shirt Prime 180g (Pele de Pêssego)');
  const [garmentColor, setGarmentColor] = useState('Preta');
  const [garmentSize, setGarmentSize] = useState('G');
  const [approvingFlow, setApprovingFlow] = useState(false);

  const triggerFeedback = (msg: string) => {
    setFeedbackMsg(msg);
    setTimeout(() => setFeedbackMsg(null), 7000);
  };

  // Cálculo automático e limpo de quantas propriedades o criador alterou entre o JSON de Leitura e o JSON de Escrita
  const modifiedKeysSet = useMemo(() => {
    const set = new Set<keyof WritingMatrix26>();
    if (!selectedArtwork || !readingMatrixBaseline) return set;
    for (const meta of MATRIX_26_KEYS_METADATA) {
      const k = meta.key;
      const readingVal = (readingMatrixBaseline[k] || '').trim();
      const writingVal = (selectedArtwork.writing_matrix_26?.[k] || '').trim();
      if (readingVal !== writingVal) {
        set.add(k);
      }
    }
    return set;
  }, [selectedArtwork, readingMatrixBaseline]);

  const effectiveAlteredCount = readingMatrixBaseline
    ? modifiedKeysSet.size
    : selectedArtwork?.mutated_keys_count || 0;

  const fetchWorkflow = async () => {
    try {
      const res = await fetch('/api/admin/workflow', { cache: 'no-store' });
      const data = await res.json();
      if (data.success && data.state) {
        setWfState(data.state);
        // Puxa dinamicamente os dados que foram digitados no Depto 07 (4 Pilares + Mix)!
        if (!selectedArtwork) {
          const init = buildDynamicCharterMatrix(
            data.state.activeCharter,
            'Camiseta Masculina',
            1
          );
          setSelectedArtwork(init.artwork);
          setReadingMatrixBaseline(init.readingBaseline);
          setReadingRefTitle(data.state.activeCharter?.themeTrend || 'Reload OP ART - anos 60');
        }
      }
    } catch (err) {
      console.error('Erro ao buscar workflow no Atelier:', err);
    }
  };

  const handleSearchMagnificStock = async (targetPage = 1, targetLimit = stockLimit, e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setStockLoading(true);
    setStockApiNotice(null);
    try {
      const params = new URLSearchParams({
        action: 'search',
        term: stockSearchTerm,
        type: stockContentType,
        limit: String(targetLimit),
        page: String(targetPage),
      });
      const res = await fetch(`/api/atelier/magnific?${params.toString()}`, { cache: 'no-store' });
      const data = await res.json();
      if (data.success) {
        setStockResources(data.resources || []);
        setStockPage(targetPage);
        setStockTotal(data.total || data.resources?.length || 0);
        setStockApiSource(data.source || 'MAGNIFIC_LIVE_API');
        if (data.apiNotice) setStockApiNotice(data.apiNotice);
      }
    } catch (err) {
      console.error('Erro ao consultar Magnific Stock API:', err);
    } finally {
      setStockLoading(false);
    }
  };

  // Decompõe 1 ou MÚLTIPLAS imagens selecionadas em Lote (Processamento em Paralelo / Matricial!)
  const handleDecomposeReferenceToReadingJson = async () => {
    const batchTargets: Array<{ url: string; title: string; type: string }> =
      customRefUrlInput.trim().length > 0
        ? [
            {
              url: customRefUrlInput.trim(),
              title: `${wfState?.activeCharter?.themeTrend || 'Op-Art'} — ${activeBatchCategory.label}`,
              type: 'vector',
            },
          ]
        : selectedBatchRefs.length > 0
        ? selectedBatchRefs.map((r) => ({
            url: r.previewUrl,
            title: r.title,
            type: r.type || 'vector',
          }))
        : selectedRefImage
        ? [
            {
              url: selectedRefImage.previewUrl,
              title: selectedRefImage.title,
              type: selectedRefImage.type || 'vector',
            },
          ]
        : [];

    if (batchTargets.length === 0) {
      triggerFeedback('⚠️ Selecione 1 ou mais Imagens de Referência na grade acima para decompor em lote.');
      return;
    }

    setDecomposingRef(true);
    try {
      const activeCollectionFolder =
        wfState?.activeCharter?.name || 'Coleção Nova Era — Peça Única';
      const activeConcept =
        wfState?.activeCharter?.themeTrend
          ? `${wfState.activeCharter.themeTrend} · ${wfState.activeCharter.aesthetic || ''}`
          : 'Reload OP ART - anos 60 · Uso de Preto & Branco - Ilusão de Ótica';

      // Processamento Matricial em Paralelo (Promise.all) para todas as imagens selecionadas no lote!
      const results = await Promise.all(
        batchTargets.map(async (target, idx) => {
          const res = await fetch('/api/atelier/magnific', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'DECOMPOSE_REFERENCE_TO_MATRIX26',
              referenceUrl: target.url,
              referenceTitle: target.title,
              referenceType: target.type,
              hasHumanSubject,
              subjectCategory,
              humanReadingFocus,
              emphasisLevel,
            }),
          });
          const data = await res.json();
          const seq = idx + 1;
          const code = `AVA-${activeBatchCategory.prefix}-${String(seq).padStart(2, '0')}`;
          const matrix: WritingMatrix26 = data.readingMatrix26;

          const artRecord: ArtworkRecord = {
            id: `new-${Date.now()}-${seq}`,
            code,
            title: `${target.title} (${activeBatchCategory.label.replace(/^[^\wÀ-ÿ]+/, '')} #${seq}/${batchTargets.length})`,
            concept: activeConcept,
            project_folder: activeCollectionFolder,
            is_registered: false,
            coa_hash_sha256: 'Calculado ao salvar o JSON de Escrita',
            mutated_keys_count: 0,
            writing_matrix_26: { ...matrix },
            master_print_dimona_url: '3435 × 4680 px (300 DPI — Zero Margem)',
            master_print_reserva_url: '4200 × 4800 px (300 DPI — PNG Transparente)',
            preview_image_url: '',
            default_supplier: 'DIMONA',
          };

          return {
            artwork: artRecord,
            readingBaseline: matrix,
            scannerMetrics: data.scannerMetrics,
            recommendedDisabledKeys: data.recommendedDisabledKeys,
          };
        })
      );

      const validResults = results.filter((r) => Boolean(r.readingBaseline));
      if (validResults.length > 0) {
        setBatchGeneratedArtworks(validResults);
        setActiveBatchIndex(0);
        const first = validResults[0];
        setLastScannerMetrics(first.scannerMetrics);
        setReadingMatrixBaseline(first.readingBaseline);
        setReadingRefTitle(first.artwork.title);
        setSelectedArtwork(first.artwork);
        setManualPromptOverride(null);

        if (Array.isArray(first.recommendedDisabledKeys)) {
          setDisabledKeysSet(new Set(first.recommendedDisabledKeys));
        }

        setOpenStep2MatrixEditor(true);
        setAxisFilter('ESSENTIAL_8');
        triggerFeedback(
          `⚡ Processamento Matricial Concluído! ${validResults.length} Prompt(s) de Leitura e Escrita gerados em paralelo na Categoria [${subjectCategory}]${
            humanReadingFocus.trim()
              ? ` realçando "${humanReadingFocus.trim()}"`
              : ''
          }.`
        );
      } else {
        triggerFeedback('Erro ao decompor lote de referências.');
      }
    } catch {
      triggerFeedback('Erro de conexão ao processar lote de referências.');
    } finally {
      setDecomposingRef(false);
    }
  };

  // ITEM 1: Permite que o humano edite/potencialize diretamente qualquer chave do JSON de Leitura (e propague ao JSON de Escrita se desejar)
  const handleReadingKeyDirectChange = (
    key: keyof WritingMatrix26,
    newVal: string,
    syncToWriting = true
  ) => {
    setReadingMatrixBaseline((prev) => {
      if (!prev) return prev;
      return { ...prev, [key]: newVal };
    });
    if (syncToWriting && selectedArtwork) {
      setManualPromptOverride(null);
      setSelectedArtwork({
        ...selectedArtwork,
        writing_matrix_26: {
          ...selectedArtwork.writing_matrix_26,
          [key]: newVal,
        },
      });
    }
  };

  // ITEM 2: Copiloto Conversacional de Calibragem do JSON de Escrita (Tripoint <-> IA)
  const handleCalibrateWritingJsonWithAi = async (customText?: string) => {
    if (!selectedArtwork) return;
    const textToUse = (customText ?? calibrationInstruction).trim();
    if (!textToUse) {
      triggerFeedback('⚠️ Digite uma orientação de calibragem para a IA ajustar as chaves do JSON de Escrita.');
      return;
    }

    setCalibratingAi(true);
    try {
      const previousSnapshot: WritingMatrix26 = { ...selectedArtwork.writing_matrix_26 };
      const res = await fetch('/api/atelier/magnific', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'CALIBRATE_WRITING_MATRIX_WITH_AI',
          instruction: textToUse,
          currentWritingMatrix: selectedArtwork.writing_matrix_26,
          readingMatrix: readingMatrixBaseline,
          subjectCategory,
        }),
      });
      const data = await res.json();
      if (data.success && data.updatedWritingMatrix) {
        const nextMatrix: WritingMatrix26 = data.updatedWritingMatrix;
        let diff = 0;
        if (readingMatrixBaseline) {
          for (const m of MATRIX_26_KEYS_METADATA) {
            if ((readingMatrixBaseline[m.key] || '').trim() !== (nextMatrix[m.key] || '').trim()) {
              diff++;
            }
          }
        }
        const updatedArt: ArtworkRecord = {
          ...selectedArtwork,
          mutated_keys_count: diff,
          writing_matrix_26: nextMatrix,
        };
        setSelectedArtwork(updatedArt);
        setManualPromptOverride(null);

        setCalibrationHistory((prev) => [
          {
            id: `cal-${Date.now()}`,
            userMsg: textToUse,
            aiReply: data.aiReply || 'Chaves calibradas com sucesso.',
            calibratedKeys: data.calibratedKeys || [],
            previousMatrixSnapshot: previousSnapshot,
            timestamp: new Date().toLocaleTimeString('pt-BR', {
              hour: '2-digit',
              minute: '2-digit',
            }),
          },
          ...prev,
        ]);
        setCalibrationInstruction('');
        triggerFeedback(data.aiReply);
      } else {
        triggerFeedback(data.error || 'Erro ao calibrar chaves com a IA.');
      }
    } catch {
      triggerFeedback('Erro de conexão ao calibrar chaves com o Copiloto IA.');
    } finally {
      setCalibratingAi(false);
    }
  };

  const handleUndoCalibration = (entryId: string) => {
    const entry = calibrationHistory.find((h) => h.id === entryId);
    if (!entry || !selectedArtwork) return;
    setSelectedArtwork({
      ...selectedArtwork,
      writing_matrix_26: { ...entry.previousMatrixSnapshot },
    });
    setCalibrationHistory((prev) => prev.filter((h) => h.id !== entryId));
    setManualPromptOverride(null);
    triggerFeedback('↺ Calibragem desfeita! Valores anteriores das chaves restaurados.');
  };

  const handleSelectBatchMatrixTab = (index: number) => {
    const item = batchGeneratedArtworks[index];
    if (!item) return;
    // Salva alterações feitas na peça anterior dentro do array do lote antes de trocar de aba
    if (selectedArtwork && batchGeneratedArtworks[activeBatchIndex]) {
      setBatchGeneratedArtworks((prev) =>
        prev.map((entry, idx) =>
          idx === activeBatchIndex ? { ...entry, artwork: selectedArtwork } : entry
        )
      );
    }
    setActiveBatchIndex(index);
    setSelectedArtwork(item.artwork);
    setReadingMatrixBaseline(item.readingBaseline);
    setLastScannerMetrics(item.scannerMetrics);
    setReadingRefTitle(item.artwork.title);
    setManualPromptOverride(null);
  };

  const handleGenerateMysticFromWritingJson = async () => {
    if (!selectedArtwork) return;
    const prompt =
      manualPromptOverride !== null && manualPromptOverride.trim().length > 0
        ? manualPromptOverride.trim()
        : compilePromptFromMatrix26(
            selectedArtwork.writing_matrix_26,
            selectedArtwork.title,
            { disabledKeys: disabledKeysSet, hasHumanSubject, subjectCategory }
          );
    setMysticGenerating(true);
    try {
      const res = await fetch('/api/atelier/magnific', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'GENERATE_MYSTIC_IMAGE',
          prompt,
          aspectRatio: 'traditional_3_4',
          resolution: '2k',
          model: 'realism',
        }),
      });
      const data = await res.json();
      if (data.success && data.taskId) {
        setActiveMagnificTask({
          taskId: data.taskId,
          endpointType: 'mystic',
          status: data.status || 'IN_PROGRESS',
        });
        triggerFeedback(data.message);
      } else {
        triggerFeedback(
          `⚠️ Magnific Mystic API: ${data.error || 'Verifique os créditos ou parâmetros da chave.'}`
        );
      }
    } catch {
      triggerFeedback('Erro ao disparar geração Mystic na Magnific API.');
    } finally {
      setMysticGenerating(false);
    }
  };

  const handleUpscale300DpiMagnific = async () => {
    if (!selectedArtwork) return;
    const imageUrl =
      selectedArtwork.preview_image_url ||
      '/imagens/projetos/Testes/AVA-TEST-001_jazz_dancer_3d_75deg.jpg';
    const prompt = compilePromptFromMatrix26(
      selectedArtwork.writing_matrix_26,
      selectedArtwork.title
    );
    setUpscaling300Dpi(true);
    try {
      const res = await fetch('/api/atelier/magnific', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'UPSCALE_IMAGE_300DPI',
          imageUrl,
          prompt,
          scaleFactor: '2x',
          optimizedFor: 'art_n_illustration',
        }),
      });
      const data = await res.json();
      if (data.success && data.taskId) {
        setActiveMagnificTask({
          taskId: data.taskId,
          endpointType: 'image-upscaler',
          status: data.status || 'IN_PROGRESS',
        });
        triggerFeedback(data.message);
      } else {
        triggerFeedback(
          `⚠️ Magnific Upscaler API: ${data.error || 'Verifique os parâmetros da imagem.'}`
        );
      }
    } catch {
      triggerFeedback('Erro ao iniciar Upscale 300 DPI na Magnific API.');
    } finally {
      setUpscaling300Dpi(false);
    }
  };

  const handleCheckMagnificTaskStatus = async () => {
    if (!activeMagnificTask) return;
    try {
      const params = new URLSearchParams({
        action: 'task_status',
        taskId: activeMagnificTask.taskId,
        endpointType: activeMagnificTask.endpointType,
      });
      const res = await fetch(`/api/atelier/magnific?${params.toString()}`, { cache: 'no-store' });
      const data = await res.json();
      if (data.success) {
        setActiveMagnificTask({
          ...activeMagnificTask,
          status: data.status,
          resultUrl: data.savedLocalUrl || null,
        });
        if (data.status === 'COMPLETED' && data.savedLocalUrl && selectedArtwork) {
          const updatedArt = {
            ...selectedArtwork,
            preview_image_url: data.savedLocalUrl,
          };
          setSelectedArtwork(updatedArt);
          setBatchGeneratedArtworks((prev) =>
            prev.map((entry, idx) =>
              idx === activeBatchIndex ? { ...entry, artwork: updatedArt } : entry
            )
          );
          triggerFeedback(
            `★ Imagem gerada pelo JSON de Escrita na Magnific API e carregada no palco abaixo! Se gostou do resultado, salve e envie ao Jurídico (Flávio) no Passo 3.`
          );
        } else {
          triggerFeedback(
            `Status da Tarefa Magnific (${activeMagnificTask.taskId.slice(0, 8)}): ${data.status}`
          );
        }
      }
    } catch {
      triggerFeedback('Erro ao consultar status da tarefa na Magnific API.');
    }
  };

  // Salva o JSON de Escrita no banco (recalculando o SHA-256 definitivo) e envia automaticamente para a bandeja de Blockchain do Flávio (01 · Jurídico)
  const handleSaveWritingJsonAndSendToFlavio = async () => {
    if (!selectedArtwork) return;
    setApprovingFlow(true);
    try {
      const updatedCount = readingMatrixBaseline
        ? modifiedKeysSet.size
        : selectedArtwork.mutated_keys_count;

      const payloadToSave: ArtworkRecord = {
        ...selectedArtwork,
        mutated_keys_count: updatedCount,
        writing_matrix_26: {
          ...selectedArtwork.writing_matrix_26,
          '26_autonomous_signature_dna': `JSON DE ESCRITA AUTORAL AVA (${updatedCount}/26 propriedades editadas a partir do JSON de Leitura). Obra aprovada no Atelier para registro Blockchain.`,
        },
      };

      // 1. Persiste o JSON de Escrita no PostgreSQL e recalcula o Hash SHA-256 real
      const saveRes = await fetch('/api/artworks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloadToSave),
      });
      const saveData = await saveRes.json();
      const savedArt: ArtworkRecord = saveData?.artwork || payloadToSave;

      // 2. Envia o JSON de Escrita congelado + Hash SHA-256 para a bandeja do Flávio (Depto 01 · Jurídico & Blockchain)
      const baseCostMap: Record<string, number> = {
        'T-Shirt Prime 180g (Pele de Pêssego)': 67.9,
        'Camiseta Oversized Heavy 220g': 101.9,
        'Camiseta Estonada Vintage 30.1': 73.0,
        'T-Shirt Quality 30.1 (165g)': 59.9,
      };
      const baseCost = baseCostMap[garmentModel] || 67.9;

      const wfRes = await fetch('/api/admin/workflow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'APPROVE_ARTWORK_FOR_COLLECTION',
          code: savedArt.code,
          title: `${savedArt.title} (${garmentModel})`,
          previewImageUrl:
            savedArt.preview_image_url ||
            '/imagens/projetos/Testes/AVA-TEST-001_jazz_dancer_3d_75deg.jpg',
          supplier: savedArt.default_supplier || 'DIMONA',
          garmentModel,
          garmentColor,
          garmentSize,
          baseCost,
          sha256: savedArt.coa_hash_sha256,
          mutatedKeysCount: savedArt.mutated_keys_count,
        }),
      });
      const wfData = await wfRes.json();
      if (wfData.success) {
        setWfState(wfData.state);
        await fetchArtworks(savedArt.code);
        const isCharterVoted = wfData.state?.activeCharter?.status === 'HOMOLOGADA_4_4';
        const unvotedWarning = !isCharterVoted
          ? ' ⚠️ Aviso de Governança: Os 4 Pilares da Coleção (Depto 07) estão salvos no BD, mas ainda não foram submetidos à votação 4/4 (prosseguindo em modo de autonomia criativa).'
          : '';
        triggerFeedback(
          `✅ JSON de Escrita salvo (SHA-256: ${savedArt.coa_hash_sha256?.slice(0, 16)}...) e enviado para a bandeja do Flávio (Depto 01 · Jurídico) para Registro na Blockchain!${unvotedWarning}`
        );
      }
    } finally {
      setApprovingFlow(false);
    }
  };

  const fetchArtworks = async (selectCode?: string) => {
    setLoadingArtworks(true);
    try {
      const res = await fetch('/api/artworks');
      const data = await res.json();
      if (data.success && Array.isArray(data.artworks)) {
        setArtworks(data.artworks);
        if (selectCode) {
          const found = data.artworks.find((a: ArtworkRecord) => a.code === selectCode);
          if (found) setSelectedArtwork(found);
        }
      }
    } catch (err) {
      console.error('Erro ao buscar artes matrizes:', err);
    } finally {
      setLoadingArtworks(false);
    }
  };

  const fetchCollections = async () => {
    setLoadingCols(true);
    try {
      const res = await fetch('/api/collections');
      const data = await res.json();
      if (data.success) {
        setCollections(data.collections);
        setActiveCollectionId(data.activeCollectionId);
      }
    } catch (err) {
      console.error('Erro ao buscar coleções:', err);
    } finally {
      setLoadingCols(false);
    }
  };

  useEffect(() => {
    fetchArtworks();
    fetchCollections();
    fetchWorkflow();
    handleSearchMagnificStock(1, 24);
  }, []);

  const handleToggleRegistered = async (art: ArtworkRecord, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      const res = await fetch('/api/artworks', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: art.id,
          is_registered: !art.is_registered,
        }),
      });
      const data = await res.json();
      if (data.success) {
        triggerFeedback(
          `✓ Status de registro de "${art.code}" atualizado para: ${
            !art.is_registered ? 'REGISTRADO (SIM)' : 'NÃO REGISTRADO'
          }`
        );
        fetchArtworks(art.code);
      }
    } catch {
      alert('Erro ao alternar registro da matriz.');
    }
  };

  const handleMatrixKeyChange = (key: keyof WritingMatrix26, value: string) => {
    if (!selectedArtwork) return;
    const nextMatrix = {
      ...selectedArtwork.writing_matrix_26,
      [key]: value,
    };
    let count = selectedArtwork.mutated_keys_count;
    if (readingMatrixBaseline) {
      let diff = 0;
      for (const m of MATRIX_26_KEYS_METADATA) {
        if ((readingMatrixBaseline[m.key] || '').trim() !== (nextMatrix[m.key] || '').trim()) {
          diff++;
        }
      }
      count = diff;
    }
    setSelectedArtwork({
      ...selectedArtwork,
      mutated_keys_count: count,
      writing_matrix_26: nextMatrix,
    });
  };

  const handleResetKeyToReadingValue = (key: keyof WritingMatrix26) => {
    if (!selectedArtwork || !readingMatrixBaseline) return;
    handleMatrixKeyChange(key, readingMatrixBaseline[key] || '');
  };

  const handleSaveSelectedArtwork = async () => {
    if (!selectedArtwork) return;
    setSavingArtwork(true);
    try {
      const res = await fetch('/api/artworks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...selectedArtwork,
          mutated_keys_count: effectiveAlteredCount,
        }),
      });
      const data = await res.json();
      if (data.success) {
        triggerFeedback(
          `★ JSON de Escrita (26 Chaves) de "${selectedArtwork.code}" salvo no PostgreSQL e Hash SHA-256 recalculado! (Observação: para enviar ao Jurídico/Flávio, use o botão do Passo 3 abaixo quando aprovar a imagem).`
        );
        fetchArtworks(selectedArtwork.code);
      } else {
        alert(data.error || 'Erro ao salvar matriz.');
      }
    } catch {
      alert('Erro de conexão ao salvar matriz.');
    } finally {
      setSavingArtwork(false);
    }
  };

  const handleCreateNewArtwork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newArtCode.trim() || !newArtTitle.trim()) return;
    setSavingArtwork(true);

    try {
      const customMatrix: WritingMatrix26 = {
        ...DEFAULT_MATRIX_JAZZ_3D,
        '01_ontological_essence':
          newArtConcept || DEFAULT_MATRIX_JAZZ_3D['01_ontological_essence'],
        '04_primary_subject': newArtTitle,
      };

      const res = await fetch('/api/artworks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: newArtCode.trim().toUpperCase(),
          title: newArtTitle.trim(),
          concept: newArtConcept.trim(),
          project_folder: newArtFolder.trim() || 'Testes',
          default_supplier: newArtSupplier,
          is_registered: false,
          mutated_keys_count: 8,
          preview_image_url: newArtPreviewUrl.trim(),
          writing_matrix_26: customMatrix,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setShowCreateArtModal(false);
        setNewArtCode('');
        setNewArtTitle('');
        setNewArtConcept('');
        setNewArtPreviewUrl('');
        triggerFeedback(
          `★ Nova Arte Matriz "${data.artwork.code}" criada com 26 Chaves Canônicas!`
        );
        fetchArtworks(data.artwork.code);
      } else {
        alert(data.error || 'Erro ao criar arte matriz.');
      }
    } catch {
      alert('Erro ao criar nova arte matriz.');
    } finally {
      setSavingArtwork(false);
    }
  };

  const handleCopyCompiledPrompt = () => {
    if (!selectedArtwork) return;
    const compiled = compilePromptFromMatrix26(
      selectedArtwork.writing_matrix_26,
      selectedArtwork.title
    );
    navigator.clipboard.writeText(compiled);
    triggerFeedback(
      `📋 Prompt to Image do JSON de Escrita copiado para a área de transferência!`
    );
  };

  const handleDownloadMatrixJson = () => {
    if (!selectedArtwork) return;
    const payload = {
      $schema: 'https://ava-vitoria.com.br/schemas/mdv_writing_matrix.v26.json',
      matrix_type: 'WRITING_JSON_26_KEYS',
      artwork_code: selectedArtwork.code,
      title: selectedArtwork.title,
      project_folder: selectedArtwork.project_folder,
      is_registered: selectedArtwork.is_registered,
      coa_hash_sha256: selectedArtwork.coa_hash_sha256,
      altered_properties_count: effectiveAlteredCount,
      compiled_prompt_to_image: compilePromptFromMatrix26(
        selectedArtwork.writing_matrix_26,
        selectedArtwork.title
      ),
      writing_matrix_26: selectedArtwork.writing_matrix_26,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedArtwork.code}_writing_matrix26.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSetActiveStorefront = async (collectionId: string) => {
    try {
      const res = await fetch('/api/collections', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ collectionId }),
      });
      const data = await res.json();
      if (data.success) {
        setActiveCollectionId(collectionId);
        setCollections((prev) =>
          prev.map((c) => ({
            ...c,
            isActiveStorefront: c.id === collectionId,
          }))
        );
      }
    } catch {
      alert('Erro ao ativar coleção na vitrine.');
    }
  };

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColName.trim()) return;

    try {
      const res = await fetch('/api/collections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newColName,
          year: newColYear,
          season: newColSeason,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setNewColName('');
        setShowCreateCol(false);
        fetchCollections();
      }
    } catch {
      alert('Erro ao criar coleção.');
    }
  };

  const activeOrFirstColId = activeCollectionId || collections[0]?.id || '';

  const projectFolders = Array.from(
    new Set([
      'Todas',
      'Testes',
      'Coleção Sem Limites',
      'Op-Art Reload',
      ...artworks.map((a) => a.project_folder),
    ])
  );

  const filteredArtworks = artworks.filter(
    (a) => folderFilter === 'Todas' || a.project_folder === folderFilter
  );

  const ESSENTIAL_8_KEYS: Array<keyof WritingMatrix26> = [
    '04_primary_subject',
    '01_ontological_essence',
    '09_compositional_geometry',
    '11_dynamic_force_vectors',
    '05_satellite_elements',
    '14_chromatic_hierarchy',
    '06_narrative_context',
    '17_linework_typology',
  ];

  const filteredKeysMetadata = MATRIX_26_KEYS_METADATA.filter((m) => {
    if (axisFilter === 'ESSENTIAL_8') {
      return ESSENTIAL_8_KEYS.includes(m.key);
    }
    return axisFilter === 'ALL' || m.axis === axisFilter;
  });

  const compiledPromptPreview = selectedArtwork
    ? compilePromptFromMatrix26(
        selectedArtwork.writing_matrix_26,
        selectedArtwork.title,
        { disabledKeys: disabledKeysSet, hasHumanSubject, subjectCategory }
      )
    : '';

  const effectivePromptText =
    manualPromptOverride !== null ? manualPromptOverride : compiledPromptPreview;

  // Agentes dedicados ao Depto 08 · Atelier Criativo
  const atelierAgents = [
    AGENTS_DOSSIER.curador_matrizes,
    AGENTS_DOSSIER.lookbook_ia,
    AGENTS_DOSSIER.content_creator,
    AGENTS_DOSSIER.whimsy_injector,
  ].filter(Boolean);

  const SUBJECT_CATEGORIES_META: Array<{
    id: SubjectCategory;
    label: string;
    shortDesc: string;
  }> = [
    {
      id: 'HUMAN',
      label: '👤 1. Humano / Figurativo Humano',
      shortDesc: 'Pessoas, personagens, atletas, silhuetas humanas',
    },
    {
      id: 'ORGANIC',
      label: '🐾 2. Orgânico / Ser Vivo & Natureza',
      shortDesc: 'Cachorro, coruja, animais, fauna, flora (ZERO humanos)',
    },
    {
      id: 'GEOMETRIC',
      label: '📐 3. Geométrico / Op-Art & Abstrato',
      shortDesc: 'Ilusão óptica, geometria pura (ZERO humanos/animais)',
    },
    {
      id: 'TYPOGRAPHY',
      label: '🔤 4. Tipografia & Mensagem de Texto',
      shortDesc: 'Frases autorais, lettering, manifesto verbal (Chave #07 Protagonista)',
    },
  ];

  return (
    <div className={styles.adminLayout}>
      <AdminHeader />

      <main className={styles.mainContainer}>
        <div className={styles.deptModuleHeader}>
          <div>
            <h1 className={styles.moduleTitle}>
              Depto 08 · Atelier Criativo
            </h1>
            <p className={styles.moduleSubtitle}>
              Sócio Titular: <strong>Tripoint</strong> · 1. Decomposição Guiada da Imagem de Referência (<strong>JSON de Leitura</strong>) ➔ 2. Copiloto IA &amp; Edição de Propriedades (<strong>JSON de Escrita</strong>) ➔ 3. Geração Magnific Mystic, Vitrine (Fase 2) &amp; Blockchain (01)
            </p>
          </div>
          <div className={styles.flexRowStart}>
            <Link href="/admin/marketing" className={styles.btnSecondary}>
              🧭 Ver Fase 0 (4 Pilares no Depto 07)
            </Link>
            <Link href="/admin/marketing?open=fase2" className={styles.btnPrimary}>
              ★ Voltar para FASE 2 (Publicar na Vitrine · Depto 07) ➔
            </Link>
            <a
              href="/PDF/MATRIZ_24_CHAVES_ESTRUTURAIS_JSON.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.btnSecondary}
            >
              📄 PDF Matriz 26 Chaves ↗
            </a>
            <span className={styles.partnerOwnerBadge}>👤 Titular: Tripoint</span>
          </div>
        </div>

        {/* Faixa de Serviço dos 4 Agentes do Atelier (Clicáveis para ver Dossiê) */}
        <div className={styles.moduleCard}>
          <div className={styles.flexRowBetween}>
            <span className={styles.sectionHeading}>
              🤖 Equipe Agêntica do Depto 08 · Atelier Criativo (Alimentada por OpenRouter + Magnific API)
            </span>
            <span className={styles.textMutedSmall}>
              Clique em qualquer agente para ver seu serviço técnico no Atelier
            </span>
          </div>
          <div className={styles.agentsGrid}>
            {atelierAgents.map((ag) => (
              <div
                key={ag.id}
                onClick={() => setSelectedAgentModal(ag)}
                className={styles.agentBadge}
              >
                <span className={styles.agentStatusDotActive} />
                <div className={styles.agentInfo}>
                  <span className={styles.agentName}>{ag.name}</span>
                  <span className={styles.agentRole}>{ag.role}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {feedbackMsg && (
          <div className={`${styles.alertBanner} ${styles.alertBannerSuccess}`}>
            {feedbackMsg}
          </div>
        )}

        {/* Seletor de Abas do Atelier Unificado */}
        <div className={styles.tabStripContainer}>
          <button
            onClick={() => setActiveTab('artworks')}
            className={`${styles.tabBtn} ${activeTab === 'artworks' ? styles.tabBtnActive : ''}`}
          >
            🎨 Esteira Tecno-Criativa · Magnific API &amp; Matriz 26 Chaves
          </button>

          <button
            onClick={() => setActiveTab('collections')}
            className={`${styles.tabBtn} ${
              activeTab === 'collections' ? styles.tabBtnActive : ''
            }`}
          >
            ★ Projetos &amp; Coleções (Vitrine Ativa)
          </button>

          <button
            onClick={() => setActiveTab('media')}
            className={`${styles.tabBtn} ${activeTab === 'media' ? styles.tabBtnActive : ''}`}
          >
            🖼️ Biblioteca Geral de Mídias (9 Colunas)
          </button>
        </div>

        {/* ABA PRINCIPAL: ESTEIRA TECNO-CRIATIVA EM 3 ACCORDIONS SEQUENCIAIS */}
        {activeTab === 'artworks' && (
          <div className={styles.flexColStack}>
            {/* =================================================================== */}
            {/* ACCORDION 1 · PONTO DE PARTIDA: BUSCA & DECOMPOSIÇÃO NA ÍNTEGRA     */}
            {/* =================================================================== */}
            <section className={`${styles.moduleCard} ${styles.moduleCardSpaced}`}>
              <div
                className={styles.accordionHeaderBar}
                onClick={() => setOpenStep1Magnific(!openStep1Magnific)}
              >
                <div className={styles.accordionTitleGroup}>
                  <h2 className={styles.cardHeadingNoBorder}>
                    🔍 PASSO 1 (Início do Atelier): Escolher Imagem de Referência (Magnific API) ➔ Decompor com Diretriz Humana (JSON de Leitura)
                  </h2>
                  <p className={styles.textBodySmall}>
                    {wfState?.activeCharter ? (
                      <>
                        <strong>Coleção Ativa (Fase 0):</strong> {wfState.activeCharter.name} · <strong>Tema:</strong> {wfState.activeCharter.themeTrend}
                      </>
                    ) : (
                      <>
                        Navegue no acervo de <strong>250M+ imagens da Magnific/Freepik API</strong> (com paginação até 100 itens por página), selecione uma referência e extraia o <strong>JSON de Leitura</strong>.
                      </>
                    )}
                  </p>
                </div>

                <div className={styles.accordionRightGroup}>
                  <span
                    className={`${styles.statusPill} ${
                      stockApiSource === 'MAGNIFIC_LIVE_API'
                        ? styles.statusPillSuccess
                        : styles.statusPillInfo
                    }`}
                  >
                    {stockApiSource === 'MAGNIFIC_LIVE_API'
                      ? '🟢 Magnific API Conectada (20K Créditos)'
                      : '🔵 Acervo Híbrido AVA + Magnific'}
                  </span>
                  <button
                    type="button"
                    className={`${styles.accordionToggleBtn} ${
                      openStep1Magnific ? styles.accordionToggleBtnOpen : ''
                    }`}
                  >
                    {openStep1Magnific ? '▲ Recolher Passo 1' : '▼ Expandir Busca & Decomposição'}
                  </button>
                </div>
              </div>

              {openStep1Magnific && (
                <div className={styles.accordionBody}>
                  {/* FAIXA DE CONEXÃO DIRETA COM O DEPTO 07: OS 4 PILARES + LOTES DO CATÁLOGO DIMONA */}
                  <div className={`${styles.innerCard} ${styles.flexColStack}`}>
                    <div className={styles.flexRowBetween}>
                      <div>
                        <div className={styles.decisionTitle}>
                          📐 Os 4 Pilares Importados do Depto 07: {wfState?.activeCharter?.name || 'Coleção Nova Era — Peça Única'} ({wfState?.activeCharter?.season || 'Verão'}/{wfState?.activeCharter?.year || 2027})
                        </div>
                        <p className={styles.textBodySmall}>
                          <strong>Tema / Tendência:</strong> {wfState?.activeCharter?.themeTrend || 'Reload OP ART - anos 60'} · <strong>Mensagem Específica da Coleção:</strong> &ldquo;{wfState?.activeCharter?.brandMessage || 'O Futuro contém o Passado!'}&rdquo;
                        </p>
                      </div>
                      <span className={`${styles.statusPill} ${styles.statusPillSuccess}`}>
                        📊 4º Pilar (Mix Total da Vitrine): {wfState?.activeCharter?.productMix?.totalPieces ?? 0} Peças Dimensionadas
                      </span>
                    </div>

                    <div className={styles.flexRowBetween}>
                      <div className={styles.flexRowStart}>
                        <span className={styles.kpiLabel}>🎯 Lotes Dimensionados no Depto 07 (Catálogo Dimona):</span>
                        {(() => {
                          const counts = wfState?.activeCharter?.productMix?.dimonaCounts || {};
                          const activeCats = DIMONA_CATALOG_ITEMS.filter(
                            (it) => (Number(counts[it.id]) || 0) > 0
                          ).map((it) => ({
                            id: it.id,
                            label: it.label,
                            prefix: it.prefix,
                            targetCount: Number(counts[it.id]) || 1,
                          }));

                          if (activeCats.length === 0) {
                            return (
                              <span className={styles.textMutedSmall}>
                                Nenhum tipo com quantidade &gt; 0 definido ainda no 4º Pilar do Depto 07 (Modo Livre Ativo: selecione quantas imagens desejar abaixo).
                              </span>
                            );
                          }

                          return activeCats.map((cat) => (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => setActiveBatchCategory(cat)}
                              className={`${styles.executiveHeaderBtn} ${
                                activeBatchCategory.id === cat.id ? styles.executiveHeaderBtnActive : ''
                              }`}
                            >
                              {cat.label} ({cat.targetCount} un)
                            </button>
                          ));
                        })()}
                      </div>

                      <span className={`${styles.statusPill} ${styles.statusPillInfo}`}>
                        Selecionadas neste Lote: {selectedBatchRefs.length} imagem(ns)
                      </span>
                    </div>
                  </div>

                  {/* Barra de Busca na Janela Magnific / Freepik Stock API com Paginação & Seletor de Quantidade */}
                  <form
                    onSubmit={(e) => handleSearchMagnificStock(1, stockLimit, e)}
                    className={`${styles.innerCard} ${styles.flexColStack}`}
                  >
                    <div className={styles.flexRowBetween}>
                      <div className={styles.decisionTitle}>
                        🌐 Janela Visual: Acervo Magnific / Freepik Stock Content API (Selecione 1 ou até {activeBatchCategory.targetCount} imagens em lote)
                      </div>
                      <div className={styles.flexRowStart}>
                        <span className={styles.textMutedSmall}>
                          Página <strong>{stockPage}</strong> · Exibindo{' '}
                          <strong>{stockResources.length}</strong> resultados
                          {stockTotal > 0 ? ` (Total API: ${stockTotal.toLocaleString('pt-BR')})` : ''}
                        </span>
                      </div>
                    </div>

                    <div className={styles.autoGridSmall}>
                      <div>
                        <label className={styles.formLabel}>Termo de Busca (Inglês ou Português)</label>
                        <input
                          type="text"
                          value={stockSearchTerm}
                          onChange={(e) => setStockSearchTerm(e.target.value)}
                          placeholder="Ex: op art geometric 3d, dog illustration, typography streetwear..."
                          className={styles.formInput}
                        />
                      </div>

                      <div>
                        <label className={styles.formLabel}>Filtro de Formato</label>
                        <select
                          value={stockContentType}
                          onChange={(e) => setStockContentType(e.target.value)}
                          className={styles.formSelect}
                        >
                          <option value="all">Todos (Vetores + Fotos + PSDs)</option>
                          <option value="vector">Apenas Vetores (Ilustrações / Linhas)</option>
                          <option value="photo">Apenas Fotografias / Editorial</option>
                          <option value="psd">Apenas Mockups / PSD</option>
                        </select>
                      </div>

                      <div>
                        <label className={styles.formLabel}>Imagens por Página (Limite API)</label>
                        <select
                          value={stockLimit}
                          onChange={(e) => {
                            const newLim = Number(e.target.value);
                            setStockLimit(newLim);
                            handleSearchMagnificStock(1, newLim);
                          }}
                          className={styles.formSelect}
                        >
                          <option value={12}>12 Imagens por página</option>
                          <option value={24}>24 Imagens por página (Padrão)</option>
                          <option value={48}>48 Imagens por página</option>
                          <option value={100}>100 Imagens por página (Máximo API)</option>
                        </select>
                      </div>
                    </div>

                    <div className={styles.flexRowBetween}>
                      <button
                        type="submit"
                        disabled={stockLoading}
                        className={styles.btnPrimary}
                      >
                        {stockLoading
                          ? 'Buscando na Magnific API...'
                          : '🔎 Buscar Imagens de Referência'}
                      </button>

                      {/* Controles de Paginação */}
                      <div className={styles.flexRowStart}>
                        <button
                          type="button"
                          disabled={stockLoading || stockPage <= 1}
                          onClick={() => handleSearchMagnificStock(stockPage - 1, stockLimit)}
                          className={styles.btnSecondary}
                        >
                          ◀ Página Anterior
                        </button>
                        <span className={styles.statusPill}>Página {stockPage}</span>
                        <button
                          type="button"
                          disabled={stockLoading}
                          onClick={() => handleSearchMagnificStock(stockPage + 1, stockLimit)}
                          className={styles.btnSecondary}
                        >
                          Próxima Página ▶
                        </button>
                      </div>
                    </div>

                    {stockApiNotice && (
                      <div className={styles.textMutedSmall}>{stockApiNotice}</div>
                    )}

                    {/* Grade Visual de Miniaturas dentro do Painel: Clique na imagem = Amplia (Lightbox) | Clique no botão = Adiciona / Remove do Lote */}
                    <div className={styles.stockGalleryGrid}>
                      {stockResources.map((item) => {
                        const batchIndex = selectedBatchRefs.findIndex((r) => r.id === item.id);
                        const isChosen = !customRefUrlInput && batchIndex !== -1;
                        return (
                          <div
                            key={item.id}
                            className={`${styles.innerCardCompact} ${styles.flexColTight} ${
                              isChosen ? styles.innerCardSelected : ''
                            }`}
                          >
                            <div
                              className={styles.stockThumbWrapper}
                              onClick={() => setZoomedRefImage(item)}
                              title="Clique na imagem para ampliar em alta resolução"
                            >
                              <img
                                src={item.previewUrl}
                                alt={item.title}
                                className={styles.stockThumbImg}
                              />
                              <span className={styles.stockThumbZoomHint}>
                                🔍 Ampliar
                              </span>
                            </div>

                            <div className={styles.decisionTitle}>{item.title}</div>
                            <div className={styles.textMutedSmall}>
                              <strong>{item.type.toUpperCase()}</strong> · {item.author}
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleRefInBatch(item);
                              }}
                              className={isChosen ? styles.btnPrimary : styles.btnSecondary}
                              title={
                                isChosen
                                  ? 'Clique para remover esta imagem do lote'
                                  : 'Clique para adicionar esta imagem ao lote selecionado'
                              }
                            >
                              {isChosen
                                ? `✓ Selecionada no Lote (#${batchIndex + 1} de ${selectedBatchRefs.length}) — Desmarcar`
                                : `🎯 Selecionar p/ Lote (${activeBatchCategory.prefix})`}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </form>

                  {/* Disparo Limpo da Decomposição Matricial em Paralelo -> Gera 1 ou N JSONs de Leitura simultaneamente */}
                  <div className={`${styles.innerCard} ${styles.flexColStack}`}>
                    <div className={styles.flexRowBetween}>
                      <div>
                        <div className={styles.decisionTitle}>
                          🔬 Decomposição Matricial em Paralelo (MDV Python Scanner + Diretriz Humana ➔ {selectedBatchRefs.length || 1} Prompt(s) de Leitura)
                        </div>
                        <p className={styles.textBodySmall}>
                          Selecione <strong>1 ou várias imagens</strong> acima, escolha uma das <strong>4 Categorias de Sujeito</strong>, oriente opcionalmente a IA sobre qual elemento realçar na leitura e clique abaixo para gerar os Prompts de Leitura e Escrita!
                        </p>
                      </div>
                      {customRefUrlInput || selectedBatchRefs.length > 0 ? (
                        <div className={styles.flexRowStart}>
                          <span className={`${styles.statusPill} ${styles.statusPillSuccess}`}>
                            Lote Ativo ({activeBatchCategory.label}): {selectedBatchRefs.length} imagem(ns) selecionada(s)
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedBatchRefs([]);
                              setSelectedRefImage(null);
                              setCustomRefUrlInput('');
                            }}
                            className={styles.btnSecondary}
                          >
                            ✕ Limpar Lote Selecionado
                          </button>
                        </div>
                      ) : (
                        <span className={`${styles.statusPill} ${styles.statusPillWarning}`}>
                          Nenhuma referência selecionada no lote
                        </span>
                      )}
                    </div>

                    {/* ITEM 3: SELETOR DAS 4 CATEGORIAS TAXONÔMICAS DO SUJEITO */}
                    <div className={`${styles.innerCardCompact} ${styles.flexColTight}`}>
                      <div className={styles.flexRowBetween}>
                        <strong className={styles.textPrimaryBold}>
                          🧬 Categoria do Sujeito na Estampa (4 Categorias Taxonômicas AVA):
                        </strong>
                        <span className={styles.textMutedSmall}>
                          {26 - disabledKeysSet.size}/26 chaves ativas na análise ({disabledKeysSet.size} chaves não aplicáveis à categoria desligadas)
                        </span>
                      </div>

                      <div className={styles.autoGridSmall}>
                        {SUBJECT_CATEGORIES_META.map((cat) => {
                          const isSelectedCat = subjectCategory === cat.id;
                          return (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => handleSelectSubjectCategory(cat.id)}
                              className={`${styles.executiveHeaderBtn} ${
                                isSelectedCat ? styles.executiveHeaderBtnActive : ''
                              }`}
                              style={{
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'flex-start',
                                padding: '8px 12px',
                                height: 'auto',
                                textAlign: 'left',
                              }}
                            >
                              <strong>
                                {isSelectedCat ? '☑️ ' : '☐ '}
                                {cat.label}
                              </strong>
                              <span
                                style={{
                                  fontSize: '10.5px',
                                  opacity: 0.85,
                                  fontWeight: 400,
                                  marginTop: '2px',
                                }}
                              >
                                {cat.shortDesc}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* ITEM 1: INTERVENÇÃO / DIRETRIZ HUMANA NA MANEIRA DE A IA LER A IMAGEM DE REFERÊNCIA */}
                    <div className={`${styles.innerCardCompact} ${styles.flexColTight}`}>
                      <div className={styles.flexRowBetween}>
                        <div>
                          <strong className={styles.textPrimaryBold}>
                            🎯 Diretriz Humana de Leitura (Guiar a IA sobre o que Realçar / Potencializar na Imagem de Referência — Opcional):
                          </strong>
                          <div className={styles.textMutedSmall}>
                            Mesmo que a leitura seja automatizada, assegure-se de que um elemento decisivo da referência seja realçado e potencializado pela IA logo ao criar o Prompt de Leitura.
                          </div>
                        </div>

                        <div className={styles.flexRowStart}>
                          <span className={styles.kpiLabel}>Grau de Importância:</span>
                          {(
                            [
                              { id: 'OBSERVACAO', label: '📌 Normal' },
                              { id: 'ALTO_REALCE', label: '🎯 Alto Realce' },
                              { id: 'PRIORIDADE_ABSOLUTA', label: '🔥 Prioridade Absoluta' },
                            ] as const
                          ).map((emp) => (
                            <button
                              key={emp.id}
                              type="button"
                              onClick={() => setEmphasisLevel(emp.id)}
                              className={`${styles.executiveHeaderBtn} ${
                                emphasisLevel === emp.id ? styles.executiveHeaderBtnActive : ''
                              }`}
                            >
                              {emp.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <input
                        type="text"
                        value={humanReadingFocus}
                        onChange={(e) => setHumanReadingFocus(e.target.value)}
                        placeholder="Ex: Realçar e potencializar a esfera central em 3D e o espaçamento progressivo das linhas / ou destacar o olhar penetrante do cachorro em traço de gravura..."
                        className={styles.formInput}
                      />
                    </div>

                    <div className={styles.flexRowBetween}>
                      <div className={styles.flexRowStart}>
                        <button
                          type="button"
                          onClick={handleDecomposeReferenceToReadingJson}
                          disabled={
                            decomposingRef || (selectedBatchRefs.length === 0 && !customRefUrlInput.trim())
                          }
                          className={styles.btnPrimary}
                        >
                          {decomposingRef
                            ? `🔬 Processando Lote de ${selectedBatchRefs.length || 1} Imagem(ns) em Paralelo...`
                            : `⚡ Decompor ${selectedBatchRefs.length || 1} Imagem(ns) do Lote (Categoria: ${subjectCategory}${
                                humanReadingFocus.trim() ? ' + Realce Humano Ativo' : ''
                              })`}
                        </button>
                      </div>

                      {lastScannerMetrics && (
                        <span className={`${styles.statusPill} ${styles.statusPillSuccess}`}>
                          ✓ Leitura MDV: {lastScannerMetrics.negative_space_percent}% Espaço Negativo · Traço {lastScannerMetrics.estimated_stroke_px}px · Eixo {lastScannerMetrics.dominant_vector_axis}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* =================================================================== */}
            {/* ACCORDION 2 · MATRIZ ATIVA (100% LARGURA): JSON LEITURA -> ESCRITA  */}
            {/* =================================================================== */}
            <section className={`${styles.moduleCard} ${styles.moduleCardSpaced}`}>
              <div
                className={styles.accordionHeaderBar}
                onClick={() => setOpenStep2MatrixEditor(!openStep2MatrixEditor)}
              >
                <div className={styles.accordionTitleGroup}>
                  <h2 className={styles.cardHeadingNoBorder}>
                    🎨 PASSO 2: Copiloto IA de Calibragem &amp; Editor Matricial (JSON de Leitura ➔ JSON de Escrita)
                  </h2>
                  <p className={styles.textBodySmall}>
                    Sincronizado dinamicamente com a <strong>{wfState?.activeCharter?.name || 'Coleção Nova Era — Peça Única'}</strong> (Depto 07). Dialogue com a IA para calibrar as chaves, edite o Prompt de Leitura ou Escrita e gere as imagens até o resultado ideal.
                  </p>
                </div>

                <div className={styles.accordionRightGroup}>
                  {batchGeneratedArtworks.length > 1 && (
                    <span className={`${styles.statusPill} ${styles.statusPillSuccess}`}>
                      ⚡ Lote Matricial: {batchGeneratedArtworks.length} Peças Prontas
                    </span>
                  )}
                  <span className={styles.statusPill}>
                    🎛️ {26 - disabledKeysSet.size} Chaves Ligadas · {disabledKeysSet.size} Desligadas
                  </span>
                  <span
                    className={`${styles.statusPill} ${
                      effectiveAlteredCount >= 1
                        ? styles.statusPillSuccess
                        : styles.statusPillWarning
                    }`}
                  >
                    ✏️ {effectiveAlteredCount} Editadas
                  </span>
                  <button
                    type="button"
                    className={`${styles.accordionToggleBtn} ${
                      openStep2MatrixEditor ? styles.accordionToggleBtnOpen : ''
                    }`}
                  >
                    {openStep2MatrixEditor ? '▲ Recolher Passo 2' : '▼ Expandir Matriz Ativa'}
                  </button>
                </div>
              </div>

              {openStep2MatrixEditor && (
                <div className={styles.accordionBody}>
                  {/* SELETOR DE ABAS DAS PEÇAS DO LOTE PROCESSADO EM PARALELO */}
                  {batchGeneratedArtworks.length > 1 && (
                    <div className={`${styles.innerCardCompact} ${styles.flexRowBetween}`}>
                      <div className={styles.flexRowStart}>
                        <strong className={styles.textPrimaryBold}>
                          🗂️ Peças do Lote Processadas em Paralelo ({batchGeneratedArtworks.length}):
                        </strong>
                        {batchGeneratedArtworks.map((entry, idx) => (
                          <button
                            key={entry.artwork.code}
                            type="button"
                            onClick={() => handleSelectBatchMatrixTab(idx)}
                            className={`${styles.executiveHeaderBtn} ${
                              activeBatchIndex === idx ? styles.executiveHeaderBtnActive : ''
                            }`}
                          >
                            #{idx + 1} · {entry.artwork.code} ({entry.artwork.title.slice(0, 24)})
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedArtwork && (
                    <div className={`${styles.innerCard} ${styles.flexColStack}`}>
                      {/* Faixa de Identificação da Nova Obra Autoral AVA */}
                      <div className={styles.flexRowBetween}>
                        <div>
                          <h3 className={styles.cardHeadingNoBorder}>
                            Estúdio Autoral AVA: {selectedArtwork.code} — {selectedArtwork.title}
                          </h3>
                          <p className={styles.textBodySmall}>
                            🛡️ <strong>Conectado ao Depto 07 ({selectedArtwork.project_folder}):</strong> {selectedArtwork.concept}. À esquerda está o <strong>JSON de Leitura</strong> (com intervenção humana liberada) e à direita o seu <strong>JSON de Escrita</strong>.
                          </p>
                        </div>

                        <div className={styles.flexRowStart}>
                          <button
                            type="button"
                            onClick={handleDownloadMatrixJson}
                            className={styles.btnSecondary}
                          >
                            ⬇️ Baixar JSON de Escrita
                          </button>
                          <button
                            type="button"
                            onClick={handleSaveSelectedArtwork}
                            disabled={savingArtwork}
                            className={styles.btnPrimary}
                          >
                            {savingArtwork
                              ? 'Salvando...'
                              : '💾 Salvar Rascunho do JSON de Escrita'}
                          </button>
                        </div>
                      </div>

                      {/* Barra Rápida de Controle: 4 Categorias Taxonômicas dentro do Passo 2 (ITEM 3) */}
                      <div className={`${styles.innerCardCompact} ${styles.flexRowBetween}`}>
                        <div className={styles.flexRowStart}>
                          <strong className={styles.textPrimaryBold}>
                            🧬 Categoria do Sujeito (4 Categorias):
                          </strong>
                          {SUBJECT_CATEGORIES_META.map((cat) => (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => handleSelectSubjectCategory(cat.id)}
                              className={`${styles.executiveHeaderBtn} ${
                                subjectCategory === cat.id ? styles.executiveHeaderBtnActive : ''
                              }`}
                              title={cat.shortDesc}
                            >
                              {subjectCategory === cat.id ? '☑️ ' : '☐ '}
                              {cat.label}
                            </button>
                          ))}
                        </div>

                        <div className={styles.flexRowStart}>
                          <button
                            type="button"
                            onClick={() => {
                              setManualPromptOverride(null);
                              setDisabledKeysSet(new Set());
                            }}
                            className={styles.btnSecondary}
                          >
                            🟢 Ligar Todas as 26 Chaves
                          </button>
                        </div>
                      </div>

                      {/* =============================================================== */}
                      {/* ITEM 2 · COPILOTO CONVERSACIONAL DE CALIBRAGEM (TRIPOINT <-> IA)*/}
                      {/* =============================================================== */}
                      <div className={`${styles.innerCardCompact} ${styles.flexColStack}`}>
                        <div className={styles.flexRowBetween}>
                          <div>
                            <div className={styles.decisionTitle}>
                              🤖 Copiloto Conversacional de Calibragem (Dialogar com a IA que cria o Prompt de Escrita)
                            </div>
                            <p className={styles.textBodySmall}>
                              Analisou o Prompt de Leitura ou gerou uma imagem e quer ajustar? Converse com a IA abaixo para <strong>calibrar os valores das chaves automaticamente</strong>, gerar nova imagem e recalibrar até alcançar o resultado esperado!
                            </p>
                          </div>
                          {calibrationHistory.length > 0 && (
                            <span className={`${styles.statusPill} ${styles.statusPillSuccess}`}>
                              🔄 {calibrationHistory.length} Ciclo(s) de Calibragem Realizado(s)
                            </span>
                          )}
                        </div>

                        {/* Atalhos Rápidos de Calibragem com 1 Clique */}
                        <div className={styles.flexRowStart}>
                          <span className={styles.kpiLabel}>⚡ Sugestões Rápidas:</span>
                          {[
                            'Potencializar efeito 3D e relevo óptico no centro',
                            'Deixar o traço mais fino (1px hairline) e aumentar espaço negativo para 75%',
                            'Aumentar contraste P&B puro e remover elementos secundários',
                            'Realçar anatomia orgânica e nitidez do olhar/textura para serigrafia 300 DPI',
                            'Destacar tipografia autoral com kerning vetorial de alto impacto',
                          ].map((chip) => (
                            <button
                              key={chip}
                              type="button"
                              onClick={() => handleCalibrateWritingJsonWithAi(chip)}
                              disabled={calibratingAi}
                              className={styles.executiveHeaderBtn}
                            >
                              + {chip}
                            </button>
                          ))}
                        </div>

                        <div className={styles.flexRowStart}>
                          <input
                            type="text"
                            value={calibrationInstruction}
                            onChange={(e) => setCalibrationInstruction(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && !calibratingAi) {
                                e.preventDefault();
                                handleCalibrateWritingJsonWithAi();
                              }
                            }}
                            placeholder="Dialogue com a IA: Ex: 'A imagem ficou muito escura nas bordas, aumente o respiro branco, dê mais profundidade 3D e realce o elemento central'..."
                            className={styles.formInput}
                            style={{ flex: 1 }}
                          />
                          <button
                            type="button"
                            onClick={() => handleCalibrateWritingJsonWithAi()}
                            disabled={calibratingAi}
                            className={styles.btnPrimary}
                          >
                            {calibratingAi
                              ? '🤖 Calibrando Chaves...'
                              : '⚡ Calibrar Chaves do JSON de Escrita'}
                          </button>
                          <button
                            type="button"
                            onClick={handleGenerateMysticFromWritingJson}
                            disabled={mysticGenerating}
                            className={styles.btnSuccess}
                            title="Disparar geração de imagem na Magnific Mystic com a calibragem atual"
                          >
                            🎨 Gerar Imagem p/ Testar Calibragem
                          </button>
                        </div>

                        {/* Histórico Iterativo de Diálogo e Calibragens (Com botão Desfazer) */}
                        {calibrationHistory.length > 0 && (
                          <div className={styles.flexColTight}>
                            {calibrationHistory.slice(0, 3).map((item, idx) => (
                              <div
                                key={item.id}
                                className={styles.innerCard}
                                style={{ padding: '10px 14px' }}
                              >
                                <div className={styles.flexRowBetween}>
                                  <div>
                                    <span className={`${styles.statusPill} ${styles.statusPillInfo}`}>
                                      Ciclo #{calibrationHistory.length - idx} · {item.timestamp}
                                    </span>{' '}
                                    <strong>Você / Tripoint:</strong>{' '}
                                    <em>&ldquo;{item.userMsg}&rdquo;</em>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleUndoCalibration(item.id)}
                                    className={styles.btnSecondary}
                                    title="Restaurar os valores das chaves anteriores a esta calibragem"
                                  >
                                    ↺ Desfazer esta Calibragem
                                  </button>
                                </div>
                                <div
                                  className={styles.textBodySmall}
                                  style={{ marginTop: '6px' }}
                                >
                                  <strong>🤖 IA Compiladora:</strong> {item.aiReply}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Campos de Identidade da Obra Autoral */}
                      <div className={styles.autoGridSmall}>
                        <div>
                          <label className={styles.formLabel}>Código da Matriz AVA</label>
                          <input
                            type="text"
                            value={selectedArtwork.code}
                            onChange={(e) =>
                              setSelectedArtwork({
                                ...selectedArtwork,
                                code: e.target.value.toUpperCase(),
                              })
                            }
                            className={styles.formInput}
                          />
                        </div>
                        <div>
                          <label className={styles.formLabel}>Título Autoral da Nova Obra (AVA)</label>
                          <input
                            type="text"
                            value={selectedArtwork.title}
                            onChange={(e) => {
                              setManualPromptOverride(null);
                              setSelectedArtwork({
                                ...selectedArtwork,
                                title: e.target.value,
                              });
                            }}
                            className={styles.formInput}
                          />
                        </div>
                        <div>
                          <label className={styles.formLabel}>Pasta-Projeto da Coleção</label>
                          <input
                            type="text"
                            value={selectedArtwork.project_folder}
                            onChange={(e) =>
                              setSelectedArtwork({
                                ...selectedArtwork,
                                project_folder: e.target.value,
                              })
                            }
                            className={styles.formInput}
                          />
                        </div>
                        <div>
                          <label className={styles.formLabel}>
                            Status das Chaves no Prompt
                          </label>
                          <div className={styles.innerCardCompact}>
                            <strong className={styles.textPrimaryBold}>
                              🟢 {26 - disabledKeysSet.size} Ligadas · ⚪ {disabledKeysSet.size} Desligadas
                            </strong>
                          </div>
                        </div>
                      </div>

                      {/* =============================================================== */}
                      {/* BLOCO A · EDITOR COMPARATIVO LADO A LADO: LEITURA -> ESCRITA    */}
                      {/* =============================================================== */}
                      <div className={`${styles.innerCardCompact} ${styles.flexColStack}`}>
                        <div className={styles.flexRowBetween}>
                          <div>
                            <div className={styles.decisionTitle}>
                              📋 1. De ➔ Para: Parâmetros do JSON de Leitura (Esquerda · Intervenção Humana Liberada) ➔ Seu JSON de Escrita (Direita)
                            </div>
                            <p className={styles.textBodySmall}>
                              Você pode intervir até mesmo no <strong>📖 JSON de Leitura</strong> (clicando em <em>&ldquo;🎯 Realçar / Editar Leitura&rdquo;</em> na coluna esquerda) ou calibrar o <strong>✏️ JSON de Escrita</strong> na coluna direita.
                            </p>
                          </div>
                        </div>

                        {/* Abas Amigáveis com "★ 8 Propriedades Principais" em 1º lugar */}
                        <div className={styles.flexRowStart}>
                          {[
                            {
                              id: 'ESSENTIAL_8',
                              label: '★ 8 Propriedades Principais (Edição Rápida)',
                            },
                            {
                              id: 'I_ONTOLOGICO',
                              label: 'Eixo 1 · Sujeito & Conceito (01–07)',
                            },
                            {
                              id: 'II_EPISTEMOLOGICO',
                              label: 'Eixo 2 · Ângulo, Luz & Cores (08–16)',
                            },
                            {
                              id: 'III_METODOLOGICO',
                              label: 'Eixo 3 · Traço & Serigrafia 300 DPI (17–24)',
                            },
                            {
                              id: 'IV_EXTENSAO_MDV',
                              label: 'Eixo 4 · Telemetria MDV & DNA (25–26)',
                            },
                            {
                              id: 'ALL',
                              label: 'Todas as 26 Propriedades',
                            },
                          ].map((ax) => (
                            <button
                              key={ax.id}
                              type="button"
                              onClick={() => setAxisFilter(ax.id)}
                              className={`${styles.executiveHeaderBtn} ${
                                axisFilter === ax.id ? styles.executiveHeaderBtnActive : ''
                              }`}
                            >
                              {ax.label}
                            </button>
                          ))}
                        </div>

                        {/* Lista Comparativa Lado a Lado: Esquerda (Leitura c/ Intervenção Humana) vs Direita (Escrita Editável + Botão Liga/Desliga) */}
                        <div className={styles.flexColStack}>
                          {filteredKeysMetadata.map((meta) => {
                            const val = selectedArtwork.writing_matrix_26?.[meta.key] || '';
                            const readingVal =
                              readingMatrixBaseline?.[meta.key] ||
                              selectedArtwork.writing_matrix_26?.[meta.key] ||
                              '';
                            const isDisabled = disabledKeysSet.has(meta.key);
                            const isModified =
                              !isDisabled &&
                              readingMatrixBaseline !== null &&
                              readingVal.trim() !== val.trim();
                            const isEditingThisReading = editingReadingKey === meta.key;

                            return (
                              <div
                                key={meta.key}
                                className={`${styles.readingVsWritingRow} ${
                                  isDisabled
                                    ? styles.keyCardDisabled
                                    : isModified
                                    ? styles.keyCardModified
                                    : ''
                                }`}
                              >
                                {/* Coluna da Esquerda: JSON DE LEITURA (Com Intervenção Humana Liberada — Item 1!) */}
                                <div className={styles.readingColumnBox}>
                                  <div>
                                    <div className={styles.flexRowBetween}>
                                      <strong className={styles.textPrimaryBold}>
                                        📖 JSON de Leitura · #{meta.number} {meta.label}
                                      </strong>
                                      <div className={styles.flexRowStart}>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setEditingReadingKey(
                                              isEditingThisReading ? null : meta.key
                                            )
                                          }
                                          className={styles.executiveHeaderBtn}
                                          title="Intervir manualmente na maneira como a IA leu esta propriedade da imagem de referência"
                                        >
                                          {isEditingThisReading
                                            ? '✓ Concluir Leitura'
                                            : '🎯 Realçar / Editar Leitura'}
                                        </button>
                                        <span className={styles.statusPill}>
                                          {isDisabled ? '⚪ Ignorada' : 'Leitura MDV'}
                                        </span>
                                      </div>
                                    </div>
                                    <div className={styles.textMutedSmall} style={{ marginTop: '2px' }}>
                                      {meta.description}
                                    </div>
                                  </div>

                                  {isEditingThisReading ? (
                                    <div style={{ marginTop: '6px' }}>
                                      <textarea
                                        rows={2}
                                        value={readingVal}
                                        onChange={(e) =>
                                          handleReadingKeyDirectChange(
                                            meta.key,
                                            e.target.value,
                                            true
                                          )
                                        }
                                        className={styles.formTextarea}
                                        placeholder="Ajuste ou potencialize a leitura desta propriedade..."
                                      />
                                      <div className={styles.textMutedSmall} style={{ marginTop: '3px' }}>
                                        ⚡ Intervenção Humana na Leitura ativa: altera a leitura base e propaga automaticamente para a Escrita ao lado.
                                      </div>
                                    </div>
                                  ) : (
                                    <div style={{ marginTop: '4px' }}>
                                      <em>&ldquo;{readingVal}&rdquo;</em>
                                    </div>
                                  )}
                                </div>

                                {/* Coluna da Direita: JSON DE ESCRITA (Editável pelo Criador + Botão Liga/Desliga) */}
                                <div className={styles.writingColumnBox}>
                                  <div className={styles.flexRowBetween}>
                                    <strong className={styles.textPrimaryBold}>
                                      ✏️ JSON de Escrita · #{meta.number} {meta.label}
                                    </strong>
                                    <div className={styles.flexRowStart}>
                                      <button
                                        type="button"
                                        onClick={() => handleToggleSingleKeyEnabled(meta.key)}
                                        className={`${styles.executiveHeaderBtn} ${
                                          !isDisabled ? styles.executiveHeaderBtnActive : ''
                                        }`}
                                        title="Ligar ou desligar esta propriedade na geração do Prompt to Image"
                                      >
                                        {isDisabled
                                          ? '⚪ Desligada (Clique p/ Ligar)'
                                          : '🟢 Ligada no Prompt'}
                                      </button>

                                      {!isDisabled && isModified && (
                                        <>
                                          <span
                                            className={`${styles.statusPill} ${styles.statusPillSuccess}`}
                                          >
                                            ✓ Calibrada / Editada
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setManualPromptOverride(null);
                                              handleResetKeyToReadingValue(meta.key);
                                            }}
                                            className={styles.btnSecondary}
                                            title="Voltar ao texto do JSON de Leitura"
                                          >
                                            ↺ Restaurar Leitura
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  </div>

                                  <textarea
                                    rows={2}
                                    disabled={isDisabled}
                                    value={val}
                                    onChange={(e) => {
                                      setManualPromptOverride(null);
                                      handleMatrixKeyChange(meta.key, e.target.value);
                                    }}
                                    placeholder={`Digite a definição autoral para ${meta.label}...`}
                                    className={styles.formTextarea}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* =============================================================== */}
                      {/* BLOCO B · PROMPT TO IMAGE LIMPO E EDITÁVEL (JSON DE ESCRITA)    */}
                      {/* =============================================================== */}
                      <div className={`${styles.innerCardCompact} ${styles.flexColStack}`}>
                        <div className={styles.flexRowBetween}>
                          <div>
                            <div className={styles.decisionTitle}>
                              ⚡ 2. Prompt to Image Compilado do JSON de Escrita (100% Editável)
                            </div>
                            <p className={styles.textBodySmall}>
                              Este é o comando final em linguagem natural compilado a partir do seu <strong>JSON de Escrita</strong>. Você pode ajustá-lo diretamente na caixa abaixo antes de disparar a geração na Magnific Mystic API.
                            </p>
                          </div>

                          <div className={styles.flexRowStart}>
                            {manualPromptOverride !== null && (
                              <button
                                type="button"
                                onClick={() => setManualPromptOverride(null)}
                                className={styles.btnSecondary}
                              >
                                ↺ Recompilar das Chaves Acima
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(effectivePromptText);
                                triggerFeedback('📋 Prompt to Image copiado para a área de transferência!');
                              }}
                              className={styles.btnSecondary}
                            >
                              📋 Copiar Prompt
                            </button>
                            <button
                              type="button"
                              onClick={handleGenerateMysticFromWritingJson}
                              disabled={mysticGenerating}
                              className={styles.btnPrimary}
                            >
                              {mysticGenerating
                                ? '🎨 Enviando ao Motor Magnific Mystic...'
                                : '🎨 Gerar Imagem a partir do Prompt de Escrita (Magnific Mystic)'}
                            </button>
                          </div>
                        </div>

                        <textarea
                          rows={8}
                          value={effectivePromptText}
                          onChange={(e) => setManualPromptOverride(e.target.value)}
                          className={styles.promptEditableTextarea}
                        />

                        {activeMagnificTask && (
                          <div className={styles.innerRowItem}>
                            <div>
                              <strong>
                                Tarefa Magnific em Execução ({activeMagnificTask.endpointType}):
                              </strong>{' '}
                              <code>{activeMagnificTask.taskId}</code> · Status:{' '}
                              <span
                                className={`${styles.statusPill} ${
                                  activeMagnificTask.status === 'COMPLETED'
                                    ? styles.statusPillSuccess
                                    : styles.statusPillWarning
                                }`}
                              >
                                {activeMagnificTask.status}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={handleCheckMagnificTaskStatus}
                              className={styles.btnPrimary}
                            >
                              🔄 Atualizar Status &amp; Carregar Imagem Gerada no Palco Abaixo
                            </button>
                          </div>
                        )}
                      </div>

                      {/* =============================================================== */}
                      {/* BLOCO C · PALCO DA OBRA GERADA & PARECER DO AGENTE CURADOR      */}
                      {/* =============================================================== */}
                      <div className={`${styles.innerCardCompact} ${styles.flexColStack}`}>
                        <div className={styles.flexRowBetween}>
                          <div>
                            <div className={styles.decisionTitle}>
                              🖼️ 3. Palco da Nova Imagem Gerada &amp; Auditoria do Agente Curador de Matrizes 300 DPI
                            </div>
                            <p className={styles.textBodySmall}>
                              Visualize a arte inédita gerada pelo seu Prompt de Escrita, faça o <strong>Upscale 300 DPI</strong> e confira o laudo do <strong>Agente Curador de Matrizes</strong> antes de aprovar no Passo 3.
                            </p>
                          </div>

                          {selectedArtwork.preview_image_url && (
                            <div className={styles.flexRowStart}>
                              <button
                                type="button"
                                onClick={() => setZoomedGeneratedUrl(selectedArtwork.preview_image_url)}
                                className={styles.btnSecondary}
                              >
                                🔍 Ampliar Arte Gerada
                              </button>
                              <button
                                type="button"
                                onClick={handleUpscale300DpiMagnific}
                                disabled={upscaling300Dpi}
                                className={styles.btnSuccess}
                              >
                                {upscaling300Dpi
                                  ? 'Iniciando Upscale 300 DPI...'
                                  : '🔬 Upscale 300 DPI p/ Produção (Magnific Sparkle)'}
                              </button>
                            </div>
                          )}
                        </div>

                        <div className={styles.generatedStageGrid}>
                          {/* Vitrine da Nova Imagem Gerada (Isolada de qualquer referência externa) */}
                          <div className={styles.generatedArtworkShowcase}>
                            {selectedArtwork.preview_image_url ? (
                              <>
                                <img
                                  src={selectedArtwork.preview_image_url}
                                  alt={selectedArtwork.title}
                                  className={styles.generatedArtworkImg}
                                  onClick={() => setZoomedGeneratedUrl(selectedArtwork.preview_image_url)}
                                  title="Clique para ampliar a obra gerada"
                                />
                                <div className={styles.textMutedSmall} style={{ color: '#D6D6DE', marginTop: '8px' }}>
                                  Clique na imagem para inspecionar em alta resolução
                                </div>
                              </>
                            ) : (
                              <div className={styles.flexColTight}>
                                <div style={{ fontSize: '24px' }}>🎨</div>
                                <strong style={{ color: '#FFFFFF', fontSize: '13px' }}>
                                  Aguardando Geração da Nova Arte Autoral
                                </strong>
                                <span style={{ fontSize: '11.5px', color: '#B8B8C2' }}>
                                  Edite o JSON de Escrita acima e clique em &ldquo;🎨 Gerar Imagem a partir do Prompt de Escrita&rdquo;. A imagem gerada aparecerá aqui sem nenhum vínculo com a referência de estudo.
                                </span>
                              </div>
                            )}
                          </div>

                          {/* Parecer Técnico do Agente Curador de Matrizes 300 DPI */}
                          <div className={`${styles.innerCard} ${styles.flexColStack}`}>
                            <div className={styles.flexRowBetween}>
                              <div className={styles.flexRowStart}>
                                <span className={styles.agentStatusDotActive} />
                                <strong className={styles.textPrimaryBold}>
                                  🤖 Parecer do Agente Curador de Matrizes 300 DPI
                                </strong>
                              </div>
                              <span
                                className={`${styles.statusPill} ${
                                  selectedArtwork.preview_image_url
                                    ? styles.statusPillSuccess
                                    : styles.statusPillInfo
                                }`}
                              >
                                {selectedArtwork.preview_image_url
                                  ? '✓ Arte Pronta p/ Aprovação & Blockchain'
                                  : 'Aguardando Geração Mystic'}
                              </span>
                            </div>

                            <div className={styles.autoGridSmall}>
                              <div className={styles.innerCardCompact}>
                                <div className={styles.kpiLabel}>Originalidade &amp; Anti-REA</div>
                                <div className={styles.textPrimaryBold}>
                                  100% Text-to-Image ({effectiveAlteredCount} chaves autorais)
                                </div>
                                <div className={styles.textMutedSmall}>
                                  Zero rastro de URL ou ID externo no JSON
                                </div>
                              </div>

                              <div className={styles.innerCardCompact}>
                                <div className={styles.kpiLabel}>Gabarito Industrial PoD</div>
                                <div className={styles.textPrimaryBold}>
                                  {selectedArtwork.master_print_dimona_url}
                                </div>
                                <div className={styles.textMutedSmall}>
                                  Fornecedor: {selectedArtwork.default_supplier}
                                </div>
                              </div>
                            </div>

                            <div className={styles.shaHashBar}>
                              <strong>Hash Criptográfico SHA-256 (Para Registro Blockchain no Depto 01 · Jurídico):</strong>{' '}
                              <code>{selectedArtwork.coa_hash_sha256}</code>
                            </div>

                            <div className={styles.textBodySmall}>
                              <strong>Próximo passo na esteira:</strong> Assim que a imagem gerada estiver ao seu gosto, desça ao <strong>Passo 3</strong> logo abaixo para aprová-la com o Agente Curador, congelar o código <strong>SHA-256</strong>, enviar ao <strong>Jurídico (Blockchain)</strong> e disponibilizá-la para <strong>Produção &amp; Vitrine</strong>.
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* =============================================================== */}
                  {/* SUB-ACCORDION EMBAIXO DA MATRIZ ATIVA (RECOLHIDO POR DEFAULT!)  */}
                  {/* =============================================================== */}
                  <div className={styles.subAccordionBox}>
                    <div
                      className={styles.subAccordionHeader}
                      onClick={() => setOpenAcervoList(!openAcervoList)}
                    >
                      <span>
                        🗄️ Acervo de Matrizes Salvas no Banco PostgreSQL ({filteredArtworks.length} obras) — Clique para alternar de obra ou criar nova
                      </span>
                      <span className={styles.accordionToggleBtn}>
                        {openAcervoList ? '▲ Recolher Acervo' : '▼ Abrir Acervo de Matrizes'}
                      </span>
                    </div>

                    {openAcervoList && (
                      <div className={styles.subAccordionContent}>
                        <div className={styles.flexRowBetween}>
                          <div className={styles.flexRowStart}>
                            <span className={styles.kpiLabel}>📁 Pasta-Projeto:</span>
                            {projectFolders.map((folder) => (
                              <button
                                key={folder}
                                type="button"
                                onClick={() => setFolderFilter(folder)}
                                className={`${styles.executiveHeaderBtn} ${
                                  folderFilter === folder
                                    ? styles.executiveHeaderBtnActive
                                    : ''
                                }`}
                              >
                                {folder}
                              </button>
                            ))}
                          </div>

                          <div className={styles.flexRowStart}>
                            {artworks.length > 0 && (
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!confirm(`Deseja deletar todas as ${artworks.length} obras de teste do Banco de Dados PostgreSQL para iniciar do zero?`)) return;
                                  const res = await fetch('/api/artworks?all=true', { method: 'DELETE' });
                                  const data = await res.json();
                                  if (data.success) {
                                    await fetch('/api/admin/workflow', {
                                      method: 'POST',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({ action: 'RESET_CLEAN_SLATE' }),
                                    });
                                    setArtworks([]);
                                    setSelectedArtwork(null);
                                    setReadingMatrixBaseline(null);
                                    await fetchWorkflow();
                                    triggerFeedback('🗑️ Banco de Dados limpo! Todas as obras de teste foram deletadas (0 obras no acervo).');
                                  }
                                }}
                                className={styles.btnSecondary}
                              >
                                🗑️ Limpar Todos os Testes do BD ({artworks.length})
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                const nextNum = artworks.length + 1;
                                setNewArtCode(`AVA-ART-${String(nextNum).padStart(3, '0')}`);
                                setShowCreateArtModal(!showCreateArtModal);
                              }}
                              className={styles.btnSecondary}
                            >
                              {showCreateArtModal
                                ? '✕ Fechar Cadastro'
                                : '+ Cadastrar Nova Arte Matriz'}
                            </button>
                          </div>
                        </div>

                        {showCreateArtModal && (
                          <form
                            onSubmit={handleCreateNewArtwork}
                            className={`${styles.innerCard} ${styles.flexColStack} ${styles.moduleCardTopSpaced}`}
                          >
                            <h3 className={styles.decisionTitle}>
                              + Cadastrar Nova Arte Matriz na Matriz Canônica (26 Chaves)
                            </h3>
                            <div className={styles.autoGridSmall}>
                              <div>
                                <label className={styles.formLabel}>Código da Obra *</label>
                                <input
                                  type="text"
                                  required
                                  value={newArtCode}
                                  onChange={(e) => setNewArtCode(e.target.value)}
                                  placeholder="Ex: AVA-TEST-003"
                                  className={styles.formInput}
                                />
                              </div>
                              <div>
                                <label className={styles.formLabel}>Título da Obra *</label>
                                <input
                                  type="text"
                                  required
                                  value={newArtTitle}
                                  onChange={(e) => setNewArtTitle(e.target.value)}
                                  placeholder="Ex: Skatista Urbano Cinético 3D"
                                  className={styles.formInput}
                                />
                              </div>
                              <div>
                                <label className={styles.formLabel}>Pasta-Projeto</label>
                                <input
                                  type="text"
                                  value={newArtFolder}
                                  onChange={(e) => setNewArtFolder(e.target.value)}
                                  placeholder="Ex: Testes ou Coleção Sem Limites"
                                  className={styles.formInput}
                                />
                              </div>
                              <div>
                                <label className={styles.formLabel}>Fornecedor Padrão</label>
                                <select
                                  value={newArtSupplier}
                                  onChange={(e) => setNewArtSupplier(e.target.value)}
                                  className={styles.formSelect}
                                >
                                  <option value="DIMONA">DIMONA (Silk HD 3435×4680)</option>
                                  <option value="RESERVA_INK">
                                    RESERVA INK (DTG 4200×4800)
                                  </option>
                                </select>
                              </div>
                            </div>

                            <div className={styles.moduleGrid2Cols}>
                              <div>
                                <label className={styles.formLabel}>
                                  Conceito Filosófico / Tese da Obra
                                </label>
                                <input
                                  type="text"
                                  value={newArtConcept}
                                  onChange={(e) => setNewArtConcept(e.target.value)}
                                  placeholder="Descreva a essência autoral..."
                                  className={styles.formInput}
                                />
                              </div>
                              <div>
                                <label className={styles.formLabel}>
                                  URL da Imagem Preview (Opcional)
                                </label>
                                <input
                                  type="text"
                                  value={newArtPreviewUrl}
                                  onChange={(e) => setNewArtPreviewUrl(e.target.value)}
                                  placeholder="/imagens/projetos/Testes/..."
                                  className={styles.formInput}
                                />
                              </div>
                            </div>

                            <div>
                              <button
                                type="submit"
                                disabled={savingArtwork}
                                className={styles.btnPrimary}
                              >
                                {savingArtwork
                                  ? 'Gravando no PostgreSQL...'
                                  : 'Gravar Obra & Inicializar 26 Chaves Canônicas'}
                              </button>
                            </div>
                          </form>
                        )}

                        {loadingArtworks ? (
                          <div className={styles.textMutedSmall}>
                            Carregando matrizes do PostgreSQL...
                          </div>
                        ) : (
                          <div className={`${styles.autoGridCards} ${styles.moduleCardTopSpaced}`}>
                            {filteredArtworks.map((art) => {
                              const isSelected = selectedArtwork?.id === art.id;
                              return (
                                <div
                                  key={art.id}
                                  onClick={() => setSelectedArtwork(art)}
                                  className={`${styles.innerCardInteractive} ${styles.flexRowStart} ${
                                    isSelected ? styles.innerCardSelected : ''
                                  }`}
                                >
                                  {art.preview_image_url && (
                                    <img
                                      src={art.preview_image_url}
                                      alt={art.title}
                                      width={64}
                                      height={64}
                                      className={styles.innerCardCompact}
                                    />
                                  )}

                                  <div className={styles.flexColTight} style={{ flex: 1 }}>
                                    <div className={styles.flexRowBetween}>
                                      <span className={styles.decisionTitle}>{art.title}</span>
                                      <button
                                        type="button"
                                        onClick={(e) => handleToggleRegistered(art, e)}
                                        className={`${styles.statusPill} ${
                                          art.is_registered
                                            ? styles.statusPillSuccess
                                            : styles.statusPillWarning
                                        }`}
                                      >
                                        {art.is_registered
                                          ? '✓ Registrado: SIM'
                                          : '○ Registrado: NÃO'}
                                      </button>
                                    </div>

                                    <div className={styles.textBodySmall}>
                                      <strong>{art.code}</strong> · Pasta:{' '}
                                      <strong>{art.project_folder}</strong> · {art.default_supplier}
                                    </div>

                                    <div className={styles.flexRowBetween}>
                                      <span className={styles.textPrimaryBold}>
                                        ✏️ {art.mutated_keys_count}/26 Propriedades Editadas
                                      </span>
                                      <span className={styles.textMutedSmall}>
                                        SHA-256: {art.coa_hash_sha256?.slice(0, 12)}...
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>

            {/* =================================================================== */}
            {/* ACCORDION 3 · GEROU UMA BOA? SALVAR JSON DE ESCRITA & ENVIAR AO 01  */}
            {/* =================================================================== */}
            <section className={`${styles.moduleCard} ${styles.moduleCardSpaced}`}>
              <div
                className={styles.accordionHeaderBar}
                onClick={() =>
                  setOpenStep3ApproveBlockchain(!openStep3ApproveBlockchain)
                }
              >
                <div className={styles.accordionTitleGroup}>
                  <h2 className={styles.cardHeadingNoBorder}>
                    🔐 PASSO 3 (Aprovação Autoral): Gostou da Imagem Gerada? Salvar JSON de Escrita &amp; Enviar ao Jurídico (Flávio · Blockchain)
                  </h2>
                  <p className={styles.textBodySmall}>
                    <strong>O envio não é automático na leitura!</strong> Somente quando você e o Tripoint aprovarem a imagem gerada pelo <strong>JSON de Escrita</strong>, clique no botão abaixo para salvar o JSON definitivo, gerar o Hash <strong>SHA-256</strong> e enviá-lo para a bandeja do <strong>Flávio (Depto 01 · Jurídico)</strong> registrar na Blockchain.
                  </p>
                </div>

                <div className={styles.accordionRightGroup}>
                  {wfState?.pilotPiece ? (
                    <span className={`${styles.statusPill} ${styles.statusPillSuccess}`}>
                      Enviado ao Jurídico: {wfState.pilotPiece.status}
                    </span>
                  ) : (
                    <span className={styles.statusPill}>Aguardando Aprovação da Arte</span>
                  )}

                  <button
                    type="button"
                    className={`${styles.accordionToggleBtn} ${
                      openStep3ApproveBlockchain ? styles.accordionToggleBtnOpen : ''
                    }`}
                  >
                    {openStep3ApproveBlockchain
                      ? '▲ Recolher Passo 3'
                      : '▼ Expandir Aprovação & Envio'}
                  </button>
                </div>
              </div>

              {openStep3ApproveBlockchain && (
                <div className={styles.accordionBody}>
                  <div className={styles.autoGridSmall}>
                    <div>
                      <label className={styles.formLabel}>
                        Obra &amp; JSON de Escrita a ser Enviado ao Jurídico
                      </label>
                      <div className={styles.innerCardCompact}>
                        <strong className={styles.textPrimaryBold}>
                          {selectedArtwork
                            ? `${selectedArtwork.code} — ${selectedArtwork.title} (${effectiveAlteredCount} propriedades editadas)`
                            : 'Selecione no Passo 2 acima'}
                        </strong>
                      </div>
                    </div>

                    <div>
                      <label className={styles.formLabel}>
                        Modelagem da Camiseta na Coleção (Dimona Silk HD)
                      </label>
                      <select
                        value={garmentModel}
                        onChange={(e) => setGarmentModel(e.target.value)}
                        className={styles.formSelect}
                      >
                        <option value="T-Shirt Prime 180g (Pele de Pêssego)">
                          T-Shirt Prime 180g (Pele de Pêssego) — Custo R$ 67,90
                        </option>
                        <option value="Camiseta Oversized Heavy 220g">
                          Camiseta Oversized Heavy 220g — Custo R$ 101,90
                        </option>
                        <option value="Camiseta Estonada Vintage 30.1">
                          Camiseta Estonada Vintage 30.1 — Custo R$ 73,00
                        </option>
                        <option value="T-Shirt Quality 30.1 (165g)">
                          T-Shirt Quality 30.1 (165g) — Custo R$ 59,90
                        </option>
                      </select>
                    </div>

                    <div>
                      <label className={styles.formLabel}>Cor Homologada &amp; Tamanho</label>
                      <div className={styles.flexRowStart}>
                        <select
                          value={garmentColor}
                          onChange={(e) => setGarmentColor(e.target.value)}
                          className={styles.formSelect}
                        >
                          <option value="Preta">Preta</option>
                          <option value="Branca / Off-White">Branca / Off-White</option>
                          <option value="Cinza Chumbo">Cinza Chumbo</option>
                          <option value="Vinho">Vinho</option>
                        </select>
                        <select
                          value={garmentSize}
                          onChange={(e) => setGarmentSize(e.target.value)}
                          className={styles.formSelect}
                        >
                          <option value="P">P</option>
                          <option value="M">M</option>
                          <option value="G">G</option>
                          <option value="GG">GG</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className={styles.flexRowBetween}>
                    <div className={styles.flexRowStart}>
                      <button
                        type="button"
                        onClick={handleSaveWritingJsonAndSendToFlavio}
                        disabled={approvingFlow || !selectedArtwork}
                        className={styles.btnPrimary}
                      >
                        {approvingFlow
                          ? 'Salvando JSON de Escrita & Enviando ao Jurídico...'
                          : '✅ Gostei da Arte! Salvar JSON de Escrita & Enviar ao Flávio (Depto 01 · Blockchain)'}
                      </button>

                      <Link
                        href="/admin/marketing?open=fase2"
                        className={styles.btnSuccess}
                        title="Retornar diretamente para a Fase 2 (Publicação da Arte na Vitrine) no Depto 07 e continuar a jornada"
                      >
                        ★ Encerrar Criação &amp; Voltar para FASE 2 (Depto 07 · Publicar na Vitrine) ➔
                      </Link>

                      {wfState?.pilotPiece && (
                        <Link href="/admin/juridico" className={styles.btnSecondary}>
                          ⛓️ Abrir Bandeja do Jurídico (Depto 01 · Blockchain) ➔
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        {/* ABA 2: PROJETOS E COLEÇÕES (VITRINE ATIVA) */}
        {activeTab === 'collections' && (
          <div className={styles.moduleCard}>
            <div className={styles.flexRowBetween}>
              <div>
                <h2 className={styles.cardHeadingNoBorder}>
                  Gerenciador de Coleções &amp; Vitrine Oficial
                </h2>
                <p className={styles.moduleSubtitle}>
                  Acesse o painel completo de ordenação do grid de 3 colunas, slots vazios e publicação da coleção ativa na Home.
                </p>
              </div>
              <div className={styles.flexRowStart}>
                <button
                  type="button"
                  onClick={() => setShowCreateCol(!showCreateCol)}
                  className={styles.btnSecondary}
                >
                  {showCreateCol ? '✕ Fechar Formulário' : '+ Nova Coleção'}
                </button>
                <Link
                  href={
                    activeOrFirstColId
                      ? `/admin/grid-manager?collection=${activeOrFirstColId}`
                      : '/admin/grid-manager'
                  }
                  className={styles.btnPrimary}
                >
                  Abrir Grid Manager da Vitrine ↗
                </Link>
                <Link href="/" target="_blank" className={styles.btnSecondary}>
                  Ver Loja Pública ↗
                </Link>
              </div>
            </div>

            {showCreateCol && (
              <form
                onSubmit={handleCreateCollection}
                className={`${styles.innerCard} ${styles.flexColStack}`}
              >
                <h3 className={styles.decisionTitle}>+ Cadastrar Nova Coleção</h3>
                <div className={styles.autoGridSmall}>
                  <div>
                    <label className={styles.formLabel}>Nome da Coleção</label>
                    <input
                      type="text"
                      placeholder="Ex: Coleção Inverno 2026"
                      value={newColName}
                      onChange={(e) => setNewColName(e.target.value)}
                      required
                      className={styles.formInput}
                    />
                  </div>
                  <div>
                    <label className={styles.formLabel}>Ano</label>
                    <input
                      type="number"
                      value={newColYear}
                      onChange={(e) => setNewColYear(e.target.value)}
                      required
                      className={styles.formInput}
                    />
                  </div>
                  <div>
                    <label className={styles.formLabel}>Estação</label>
                    <select
                      value={newColSeason}
                      onChange={(e) => setNewColSeason(e.target.value)}
                      className={styles.formSelect}
                    >
                      <option value="Outono">Outono</option>
                      <option value="Inverno">Inverno</option>
                      <option value="Primavera">Primavera</option>
                      <option value="Verão">Verão</option>
                      <option value="Especial">Especial (Colab/Cápsula)</option>
                    </select>
                  </div>
                </div>
                <div>
                  <button type="submit" className={styles.btnPrimary}>
                    Gravar e Iniciar Coleção
                  </button>
                </div>
              </form>
            )}

            {loadingCols ? (
              <div className={styles.textMutedSmall}>Carregando coleções do catálogo...</div>
            ) : collections.length === 0 ? (
              <div className={styles.textMutedSmall}>
                Nenhuma coleção cadastrada. Clique em &quot;+ Nova Coleção&quot; para começar.
              </div>
            ) : (
              <div className={styles.autoGridCards}>
                {collections.map((col) => {
                  const isStoreActive =
                    col.isActiveStorefront || col.id === activeCollectionId;

                  return (
                    <div
                      key={col.id}
                      className={`${styles.innerCard} ${styles.flexColStack} ${
                        isStoreActive ? styles.innerCardSelected : ''
                      }`}
                    >
                      <div>
                        <div className={styles.flexRowBetween}>
                          <span className={styles.decisionTitle}>{col.name}</span>
                          {isStoreActive ? (
                            <span
                              className={`${styles.statusPill} ${styles.statusPillSuccess}`}
                            >
                              ★ Vitrine Ativa da Loja
                            </span>
                          ) : (
                            <span className={styles.statusPill}>
                              {col.season} · {col.year}
                            </span>
                          )}
                        </div>
                        <p className={styles.textBodySmall}>
                          {col.productsCount}{' '}
                          {col.productsCount === 1
                            ? 'produto cadastrado'
                            : 'produtos cadastrados'}{' '}
                          nesta coleção.
                        </p>
                      </div>

                      <div className={styles.flexColTight}>
                        <Link
                          href={`/admin/grid-manager?collection=${col.id}`}
                          className={styles.btnSecondary}
                        >
                          Editar Grid &amp; Produtos ↗
                        </Link>
                        {!isStoreActive && (
                          <button
                            type="button"
                            onClick={() => handleSetActiveStorefront(col.id)}
                            className={styles.btnPrimary}
                          >
                            ⚡ Definir como Vitrine Ativa
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ABA 3: BIBLIOTECA GERAL DE MÍDIAS (9 COLUNAS) */}
        {activeTab === 'media' && (
          <div className={styles.moduleCard}>
            <div className={styles.flexRowBetween}>
              <div>
                <h2 className={styles.cardHeadingNoBorder}>
                  Biblioteca Geral de Mídias (Grid Uniforme de 9 Colunas)
                </h2>
                <p className={styles.moduleSubtitle}>
                  Visualizador de imagens de alta resolução com Lightbox, ordenação e uploads vinculados à coleção ativa.
                </p>
              </div>
              <Link href="/admin/media" className={styles.btnPrimary}>
                Abrir Biblioteca em Tela Cheia ↗
              </Link>
            </div>

            <div className={`${styles.innerCard} ${styles.flexColStack}`}>
              <div className={styles.decisionTitle}>🖼️ Biblioteca Integrada Ativa</div>
              <p className={styles.textBodySmall}>
                Para fazer novos uploads, inspecionar fotos em tamanho original com a lupa ou organizar mídias por coleção, abra o visualizador dedicado.
              </p>
              <div>
                <Link href="/admin/media" className={styles.btnPrimary}>
                  Gerenciar Mídias da Coleção ↗
                </Link>
              </div>
            </div>
          </div>
        )}
      </main>

      {selectedAgentModal && (
        <AgentDossierModal
          agent={selectedAgentModal}
          onClose={() => setSelectedAgentModal(null)}
        />
      )}

      {/* MODAL LIGHTBOX DE AMPLIAÇÃO DA IMAGEM DE REFERÊNCIA */}
      {zoomedRefImage && (
        <div
          className={styles.modalBackdrop}
          onClick={() => setZoomedRefImage(null)}
        >
          <div
            className={styles.lightboxModalWindow}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeaderGlass}>
              <span>
                🔍 Inspeção Ampliada: {zoomedRefImage.title}
              </span>
              <button
                type="button"
                className={styles.modalCloseBtn}
                onClick={() => setZoomedRefImage(null)}
              >
                ✕
              </button>
            </div>

            <div className={styles.lightboxImageContainer}>
              <img
                src={zoomedRefImage.previewUrl}
                alt={zoomedRefImage.title}
                className={styles.lightboxImgLarge}
              />
            </div>

            <div className={styles.modalBody}>
              <div className={styles.flexRowBetween}>
                <div>
                  <div className={styles.decisionTitle}>{zoomedRefImage.title}</div>
                  <div className={styles.textMutedSmall}>
                    ID: <strong>{zoomedRefImage.id}</strong> · Formato:{' '}
                    <strong>{zoomedRefImage.type.toUpperCase()}</strong> · Autor:{' '}
                    <strong>{zoomedRefImage.author}</strong> · Licença:{' '}
                    <strong>{zoomedRefImage.license}</strong>
                  </div>
                </div>

                <div className={styles.flexRowStart}>
                  {selectedRefImage?.id === zoomedRefImage.id ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedRefImage(null);
                        setZoomedRefImage(null);
                      }}
                      className={styles.btnPrimary}
                    >
                      ✓ Selecionada (Clique p/ Desmarcar)
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedRefImage(zoomedRefImage);
                        setCustomRefUrlInput('');
                        setZoomedRefImage(null);
                      }}
                      className={styles.btnPrimary}
                    >
                      🎯 Selecionar como Imagem de Referência
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setZoomedRefImage(null)}
                    className={styles.btnSecondary}
                  >
                    Fechar
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL LIGHTBOX DE AMPLIAÇÃO DA NOVA OBRA AUTORAL GERADA */}
      {zoomedGeneratedUrl && (
        <div
          className={styles.modalBackdrop}
          onClick={() => setZoomedGeneratedUrl(null)}
        >
          <div
            className={styles.lightboxModalWindow}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeaderGlass}>
              <span>
                🎨 Inspeção em Alta Resolução · Obra Autoral AVA: {selectedArtwork?.title}
              </span>
              <button
                type="button"
                className={styles.modalCloseBtn}
                onClick={() => setZoomedGeneratedUrl(null)}
              >
                ✕
              </button>
            </div>

            <div className={styles.lightboxImageContainer}>
              <img
                src={zoomedGeneratedUrl}
                alt={selectedArtwork?.title || 'Obra Autoral AVA'}
                className={styles.lightboxImgLarge}
              />
            </div>

            <div className={styles.modalBody}>
              <div className={styles.flexRowBetween}>
                <div>
                  <div className={styles.decisionTitle}>
                    {selectedArtwork?.code} — {selectedArtwork?.title}
                  </div>
                  <div className={styles.textMutedSmall}>
                    Gabarito: <strong>{selectedArtwork?.master_print_dimona_url}</strong> · SHA-256:{' '}
                    <code>{selectedArtwork?.coa_hash_sha256?.slice(0, 24)}...</code>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setZoomedGeneratedUrl(null)}
                  className={styles.btnPrimary}
                >
                  Fechar Inspeção
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
