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

  // Passo 2 · Definição Primária (5 tipos)
  const [artType, setArtType] = useState<PrimaryArtType>('GEOMETRIC');
  const [artworkCode, setArtworkCode] = useState('OP01');
  const [artworkTitle, setArtworkTitle] = useState('Obra 01');

  // Passo 3 · Referência (Magnific Search + Upload Local)
  const [searchTerm, setSearchTerm] = useState('op art geometric monochrome');
  const [searchingRefs, setSearchingRefs] = useState(false);
  const [refResults, setRefResults] = useState<MagnificRefItem[]>([]);
  const [selectedRef, setSelectedRef] = useState<MagnificRefItem | null>(null);

  // Passo 4 & 5 · Prompt de Leitura x Prompt de Escrita (26 Chaves)
  const [decomposing, setDecomposing] = useState(false);
  const [readingMatrix, setReadingMatrix] = useState<WritingMatrix26 | null>(null);
  const [writingMatrix, setWritingMatrix] = useState<WritingMatrix26>({
    ...DEFAULT_MATRIX_JAZZ_3D,
  });
  const [disabledKeys, setDisabledKeys] = useState<Set<keyof WritingMatrix26>>(
    () => new Set(HUMAN_ANATOMY_KEYS)
  );
  const [openMatrixEditor, setOpenMatrixEditor] = useState(false);
  const [compiledPrompt, setCompiledPrompt] = useState('');
  const [promptDirty, setPromptDirty] = useState(false);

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

  // Passo 8 · Galeria / Grade persistida no PostgreSQL
  const [gridItems, setGridItems] = useState<ProductGridItem[]>([]);

  const loadGridItems = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/product-grid', { cache: 'no-store' });
      const data = await res.json();
      if (data.success && Array.isArray(data.items)) {
        setGridItems(data.items);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadGridItems();
  }, [loadGridItems]);

  // Recalcula o Prompt Compilado quando Matriz / Tipo de Arte / Chaves mudam
  const autoCompiledPrompt = useMemo(() => {
    return compilePromptFromMatrix26(writingMatrix, artworkTitle, {
      subjectCategory: artType,
      disabledKeys,
    });
  }, [writingMatrix, artworkTitle, artType, disabledKeys]);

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

  // Passo 3: Buscar imagens de referência via Magnific/Freepik
  const handleSearchReferences = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSearchingRefs(true);
    try {
      const res = await fetch(
        `/api/atelier/magnific?action=search&term=${encodeURIComponent(
          searchTerm.trim() || collectionTheme
        )}&limit=18`,
        { cache: 'no-store' }
      );
      const data = await res.json();
      if (data.success && Array.isArray(data.resources)) {
        setRefResults(data.resources);
      } else {
        onNotify?.(data.error || 'Nenhum resultado encontrado na busca.');
      }
    } catch {
      onNotify?.('Erro ao buscar referências.');
    } finally {
      setSearchingRefs(false);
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
        // Sobe como arte final já gerada + calcula SHA-256 real
        try {
          const res = await fetch('/api/admin/product-grid', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'UPLOAD_MEDIA',
              dataUrl,
              prefix: `art_${artworkCode}`,
            }),
          });
          const data = await res.json();
          if (data.success) {
            setGeneratedArtUrl(data.url);
            setArtSha256(data.sha256);
            setJuridicoStatus('PENDING');
            setStep6Status('Arte carregada em mídia pública HTTPS e SHA-256 calculado.');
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
      const apiCategory = artType === 'ABSTRACT' ? 'GEOMETRIC' : artType;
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
        setOpenMatrixEditor(true);
        onNotify?.('Prompt de Leitura gerado (26 Chaves MDV). Edite para criar o Prompt de Escrita.');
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
          }),
        });
        const upData = await upRes.json();
        if (upData.success) {
          setGeneratedArtUrl(upData.url);
          setArtSha256(upData.sha256);
          setJuridicoStatus('PENDING');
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

  // Passo 6c: Enviar SHA-256 + JSON de Escrita para o Depto 01 · Jurídico (OpenTimestamps Bitcoin)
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
          stampedAt: new Date().toISOString(),
        },
        null,
        2
      );

      const res = await fetch('/api/juridico/blockchain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentName: `AVA_${artworkCode}_${artworkTitle.replace(/\s+/g, '_')}_SHA256.json`,
          contentText: dossierPayload,
          originDepartment: 'Depto 07 · Marketing de Produto',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Erro ao enviar registro para o Jurídico.');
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
      setStep6Status('Enviado e ancorado no Depto 01 · Jurídico (OpenTimestamps Bitcoin).');
      onNotify?.('Arte + SHA-256 registrados na Blockchain do Depto 01 · Jurídico!');
      loadGridItems();
    } catch (err: any) {
      onNotify?.(err?.message || 'Erro ao enviar para o Jurídico.');
    } finally {
      setSendingJuridico(false);
    }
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
                Enviar Referência Local
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => handleLocalFileUpload(e, false)}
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
              <button
                type="submit"
                disabled={searchingRefs}
                className={styles.btnPrimary}
              >
                {searchingRefs ? 'Buscando...' : 'Buscar'}
              </button>
            </form>

            {refResults.length > 0 && (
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
              <button
                type="button"
                onClick={() => setOpenMatrixEditor(!openMatrixEditor)}
                className={styles.btnSecondary}
              >
                {openMatrixEditor ? 'Recolher 26 Chaves ▴' : 'Editar 26 Chaves ▾'}
              </button>
            </div>

            {openMatrixEditor && (
              <div className={studioStyles.matrixGrid}>
                {MATRIX_26_KEYS_METADATA.map((meta) => {
                  const isDisabled = disabledKeys.has(meta.key);
                  return (
                    <div
                      key={meta.key}
                      className={`${studioStyles.matrixKeyCard} ${
                        isDisabled ? studioStyles.matrixKeyCardDisabled : ''
                      }`}
                    >
                      <div className={studioStyles.matrixKeyTop}>
                        <span className={studioStyles.matrixKeyName}>
                          #{meta.number} · {meta.label}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleMatrixKey(meta.key)}
                          className={studioStyles.miniActionBtn}
                          style={{ flex: 'none', padding: '2px 8px' }}
                        >
                          {isDisabled ? 'Desligada' : 'Ligada'}
                        </button>
                      </div>
                      {readingMatrix && (
                        <div className={studioStyles.matrixReadText}>
                          <strong>Leitura:</strong> {readingMatrix[meta.key]}
                        </div>
                      )}
                      <textarea
                        rows={2}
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

            <div>
              <label className={styles.formLabel}>Prompt Compilado (Editável)</label>
              <textarea
                rows={4}
                value={compiledPrompt}
                onChange={(e) => {
                  setCompiledPrompt(e.target.value);
                  setPromptDirty(true);
                }}
                className={styles.formTextarea}
              />
            </div>
          </div>

          {/* PASSO 6 · GERAÇÃO DA ARTE (300 DPI DIMONA) + SHA-256 + JURÍDICO */}
          <div className={studioStyles.stepBlock}>
            <div className={studioStyles.stepHeader}>
              <h3 className={studioStyles.stepTitle}>
                6 - Geração da Arte (Padrão Dimona 300 DPI) &amp; SHA-256
              </h3>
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

                {artSha256 && (
                  <div>
                    <label className={styles.formLabel}>SHA-256 da Arte</label>
                    <div className={studioStyles.shaBox}>{artSha256}</div>
                  </div>
                )}

                {step6Status && <div className={studioStyles.stepMeta}>{step6Status}</div>}
              </div>
            </div>
          </div>

          {/* PASSO 7 · STUDIO DE MOCKUPS NATIVO AVA (RETÂNGULO VERMELHO A3 DIMONA) */}
          <DimonaMockupStudio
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

          {/* PASSO 8 · GALERIA / GRADE DE CARDS (SKU DIMONA + CÓD. AVA + LOOKBOOK + JSON) */}
          <ProductGridGallery
            items={gridItems}
            onItemsChange={setGridItems}
            onNotify={onNotify}
          />
        </div>
      )}
    </section>
  );
}
