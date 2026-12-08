'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import styles from '../admin-cockpit.module.css';
import type { ProductGridItem } from '@/lib/productGrid';
import type {
  InstagramPostRecord,
  IgPublishMode,
} from '@/app/api/atelier/instagram/route';

interface InstagramPublisherCardProps {
  onNotify?: (msg: string) => void;
}

function formatCountdown(targetIso: string, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((new Date(targetIso).getTime() - nowMs) / 1000));
  const m = Math.floor(diffSec / 60);
  const s = diffSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function InstagramPublisherCard({ onNotify }: InstagramPublisherCardProps) {
  const [openCard, setOpenCard] = useState(false);
  const [posts, setPosts] = useState<InstagramPostRecord[]>([]);
  const [metaConfigured, setMetaConfigured] = useState(false);
  const [gridItems, setGridItems] = useState<ProductGridItem[]>([]);
  const [savedArts, setSavedArts] = useState<
    Array<{
      filename: string;
      url: string;
      label: string;
      artworkCode: string;
      is300Dpi: boolean;
      createdAt: string;
    }>
  >([]);

  // Composer do Post
  const [selectedImageUrl, setSelectedImageUrl] = useState('');
  const [productLabel, setProductLabel] = useState('');
  const [caption, setCaption] = useState('');
  const [publishMode, setPublishMode] = useState<IgPublishMode>('SIMULATION');
  const [customDateTime, setCustomDateTime] = useState('');
  const [generatingCaption, setGeneratingCaption] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const fetchInstagramState = useCallback(async (silent = false) => {
    try {
      const res = await fetch('/api/atelier/instagram', { cache: 'no-store' });
      const data = await res.json();
      if (data.success) {
        setPosts(data.posts || []);
        setMetaConfigured(Boolean(data.metaConfigured));
        if (!silent && data.publishedCount > 0) {
          onNotify?.(
            `Agente Publicador disparou ${data.publishedCount} post(s) agendado(s) no Instagram!`
          );
        }
      }
    } catch {
      // ignore
    }
  }, [onNotify]);

  const fetchGridChoices = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/product-grid', { cache: 'no-store' });
      const data = await res.json();
      if (data.success) {
        if (Array.isArray(data.items)) setGridItems(data.items);
        if (Array.isArray(data.savedArts)) setSavedArts(data.savedArts);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchInstagramState(true);
    fetchGridChoices();
  }, [fetchInstagramState, fetchGridChoices]);

  // Agrupa 1 opção por cor vinda do Depto 07 para escolher facilmente a imagem do post
  const colorChoices = useMemo(() => {
    const map = new Map<string, ProductGridItem>();
    for (const it of gridItems) {
      const key = `${it.artworkCode}__${it.productModelId}__${it.colorCode}`;
      if (!map.has(key)) map.set(key, it);
    }
    return Array.from(map.values());
  }, [gridItems]);

  const hasScheduledPosts = posts.some((p) => p.status === 'AGENDADO');

  // Cronômetro ao vivo (1s) + verificação automática de disparo no segundo exato
  useEffect(() => {
    if (!hasScheduledPosts) return;
    const tick = setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      const anyDue = posts.some(
        (p) => p.status === 'AGENDADO' && new Date(p.scheduledFor).getTime() <= now
      );
      if (anyDue) {
        fetchInstagramState(false);
      }
    }, 1000);
    return () => clearInterval(tick);
  }, [hasScheduledPosts, posts, fetchInstagramState]);

  const handleGenerateCaption = async () => {
    setGeneratingCaption(true);
    try {
      const res = await fetch('/api/atelier/instagram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'GENERATE_CAPTION',
          productLabel: productLabel || 'Peça Autoral AVA Sem Limites',
        }),
      });
      const data = await res.json();
      if (data.success && data.caption) {
        setCaption(data.caption);
        onNotify?.('Legenda e hashtags sugeridas pela IA.');
      }
    } finally {
      setGeneratingCaption(false);
    }
  };

  const handleScheduleOrPublish = async (opts: {
    delayMinutes?: number;
    publishNow?: boolean;
  }) => {
    if (!selectedImageUrl) {
      onNotify?.('Escolha uma peça da coleção ou informe uma imagem antes de agendar.');
      return;
    }
    if (publishMode === 'LIVE_META_API' && !metaConfigured) {
      onNotify?.(
        'Para Publicação Real, adicione INSTAGRAM_BUSINESS_ACCOUNT_ID e INSTAGRAM_ACCESS_TOKEN no .env (use Modo Simulação para testar hoje).'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/atelier/instagram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'SCHEDULE_POST',
          imageUrl: selectedImageUrl,
          caption,
          productLabel: productLabel || 'Post AVA',
          mode: publishMode,
          delayMinutes: opts.delayMinutes || 0,
          scheduledFor: !opts.delayMinutes && !opts.publishNow ? customDateTime : undefined,
          publishNow: Boolean(opts.publishNow),
        }),
      });
      const data = await res.json();
      if (data.success) {
        setPosts(data.posts || []);
        setNowMs(Date.now());
        onNotify?.(data.message || 'Operação concluída pelo Agente.');
      } else {
        onNotify?.(data.error || 'Erro ao agendar/publicar post.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handlePublishPendingNow = async (id: string) => {
    const res = await fetch('/api/atelier/instagram', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'PUBLISH_NOW', id }),
    });
    const data = await res.json();
    if (data.success) {
      setPosts(data.posts || []);
      onNotify?.(data.message || 'Post publicado.');
    }
  };

  const handleDeletePost = async (id: string) => {
    const res = await fetch('/api/atelier/instagram', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'DELETE_POST', id }),
    });
    const data = await res.json();
    if (data.success) setPosts(data.posts || []);
  };

  const publishedFeedPosts = posts.filter(
    (p) => p.status === 'PUBLICADO_REAL' || p.status === 'PUBLICADO_SIMULACAO'
  );
  const scheduledPosts = posts.filter((p) => p.status === 'AGENDADO' || p.status === 'ERRO');

  return (
    <section className={styles.moduleCard}>
      <div
        className={styles.accordionHeaderBar}
        onClick={() => setOpenCard(!openCard)}
      >
        <div className={styles.accordionTitleGroup}>
          <h2 className={styles.cardHeadingNoBorder}>
            Instagram — Preview 3×3 &amp; Agente Publicador ({posts.length})
          </h2>
        </div>

        <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
          <span
            className={`${styles.statusPill} ${
              metaConfigured ? styles.statusPillSuccess : ''
            }`}
          >
            {metaConfigured ? 'Meta API: Conectada (@avasemlimites)' : 'Meta API: Aguardando Token (.env)'}
          </span>
          <button
            type="button"
            onClick={() => setOpenCard(!openCard)}
            className={`${styles.accordionToggleBtn} ${
              openCard ? styles.accordionToggleBtnOpen : ''
            }`}
            aria-label={openCard ? 'Recolher' : 'Expandir'}
          >
            {openCard ? '▴' : '▾'}
          </button>
        </div>
      </div>

      {openCard && (
        <div className={styles.accordionBody}>
          <div className={styles.moduleGrid2Cols}>
            {/* COLUNA ESQUERDA: COMPOSER & AGENDADOR DO AGENTE */}
            <div className={`${styles.innerCard} ${styles.flexColStack}`}>
              <div className={styles.decisionTitle}>Preparar Postagem &amp; Agendar Agente</div>

              <div>
                <label className={styles.formLabel}>
                  1. Escolher Arte ou Peça da Coleção (Depto 07)
                </label>
                <select
                  value={selectedImageUrl}
                  onChange={(e) => {
                    const url = e.target.value;
                    setSelectedImageUrl(url);
                    const foundArt = savedArts.find((a) => a.url === url);
                    if (foundArt) {
                      setProductLabel(
                        foundArt.label
                          ? `${foundArt.label} (${foundArt.artworkCode || 'ART'})`
                          : `Arte ${foundArt.artworkCode || 'AVA'}`
                      );
                      return;
                    }
                    const found = colorChoices.find(
                      (c) =>
                        c.lookbookUrl === url ||
                        c.vitrineMockupUrl === url ||
                        c.mockupFrontUrl === url ||
                        c.designFrontUrl === url
                    );
                    if (found) {
                      setProductLabel(`${found.artworkTitle} — ${found.productName} (${found.colorName})`);
                    }
                  }}
                  className={styles.formSelect}
                >
                  <option value="">
                    Selecione uma arte ou peça do Depto 07 ({savedArts.length + colorChoices.length} disponíveis)...
                  </option>
                  {savedArts.length > 0 && (
                    <optgroup label="Artes Criadas no Depto 07">
                      {savedArts.map((a) => (
                        <option key={a.filename} value={a.url}>
                          [Arte {a.is300Dpi ? '300 DPI' : 'Original'}] {a.label || 'Sem nome'} ({a.artworkCode || 'ART'})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {colorChoices.length > 0 && (
                    <optgroup label="Peças da Grade (Camisetas & Lookbooks)">
                      {colorChoices.map((c) => (
                        <React.Fragment key={`${c.artworkCode}-${c.productModelId}-${c.colorCode}`}>
                          {c.lookbookUrl && (
                            <option value={c.lookbookUrl}>
                              [Lookbook 9:16] {c.artworkTitle} · {c.productName} · {c.colorName}
                            </option>
                          )}
                          {c.vitrineMockupUrl && (
                            <option value={c.vitrineMockupUrl}>
                              [Vitrine Modelo] {c.artworkTitle} · {c.productName} · {c.colorName}
                            </option>
                          )}
                          <option value={c.mockupFrontUrl}>
                            [Mockup] {c.artworkTitle} · {c.productName} · {c.colorName}
                          </option>
                          <option value={c.designFrontUrl}>
                            [Arte Pura] {c.artworkTitle} · {c.colorName}
                          </option>
                        </React.Fragment>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>

              <div>
                <div className={styles.flexRowBetween} style={{ marginBottom: '4px' }}>
                  <label className={styles.formLabel} style={{ margin: 0 }}>
                    2. Legenda &amp; Hashtags
                  </label>
                  <button
                    type="button"
                    disabled={generatingCaption}
                    onClick={handleGenerateCaption}
                    className={styles.btnSecondary}
                    style={{ padding: '2px 8px', fontSize: '11px' }}
                  >
                    {generatingCaption ? 'Gerando...' : 'Sugerir Legenda (IA)'}
                  </button>
                </div>
                <textarea
                  rows={5}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Escreva a legenda ou clique em Sugerir Legenda (IA)..."
                  className={styles.formTextarea}
                />
              </div>

              {/* Chave de Segurança: Simulação vs Publicação Real */}
              <div>
                <label className={styles.formLabel}>3. Modo de Operação do Agente</label>
                <div className={styles.flexRowStart} style={{ gap: '6px' }}>
                  <button
                    type="button"
                    onClick={() => setPublishMode('SIMULATION')}
                    className={
                      publishMode === 'SIMULATION' ? styles.btnPrimary : styles.btnSecondary
                    }
                    style={{ padding: '4px 10px', fontSize: '11px' }}
                  >
                    Modo Simulação (Seguro · Preview)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPublishMode('LIVE_META_API')}
                    className={
                      publishMode === 'LIVE_META_API' ? styles.btnPrimary : styles.btnSecondary
                    }
                    style={{ padding: '4px 10px', fontSize: '11px' }}
                  >
                    Publicação Real (Meta Graph API)
                  </button>
                </div>
              </div>

              {/* Botões de Agendamento Rápido (+5 min) ou Horário Livre */}
              <div className={styles.flexRowStart} style={{ gap: '6px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  disabled={submitting || !selectedImageUrl}
                  onClick={() => handleScheduleOrPublish({ delayMinutes: 5 })}
                  className={styles.btnPrimary}
                >
                  Agendar +5 min (Agente)
                </button>
                <button
                  type="button"
                  disabled={submitting || !selectedImageUrl}
                  onClick={() => handleScheduleOrPublish({ publishNow: true })}
                  className={styles.btnSecondary}
                >
                  Publicar Agora
                </button>
              </div>

              <div className={styles.flexRowStart} style={{ gap: '6px' }}>
                <input
                  type="datetime-local"
                  value={customDateTime}
                  onChange={(e) => setCustomDateTime(e.target.value)}
                  className={styles.formInput}
                  style={{ flex: 1 }}
                />
                <button
                  type="button"
                  disabled={submitting || !selectedImageUrl || !customDateTime}
                  onClick={() => handleScheduleOrPublish({})}
                  className={styles.btnSecondary}
                >
                  Agendar Data/Hora
                </button>
              </div>
            </div>

            {/* COLUNA DIREITA: PREVIEW REAL DO PERFIL @avasemlimites (GRID 3×3) */}
            <div className={`${styles.innerCard} ${styles.flexColStack}`}>
              <div className={styles.flexRowBetween}>
                <div>
                  <div className={styles.decisionTitle}>@avasemlimites</div>
                  <div className={styles.textMutedSmall}>
                    Preview do Feed 3×3 · AVA Sem Limites
                  </div>
                </div>
                <span className={styles.statusPill}>
                  {publishedFeedPosts.length} publicado(s) · {scheduledPosts.length} agendado(s)
                </span>
              </div>

              {/* Prévia do Post em preparo */}
              {selectedImageUrl && (
                <div
                  style={{
                    display: 'flex',
                    gap: '10px',
                    padding: '8px',
                    background: '#FFFFFF',
                    border: '1px solid rgba(0,0,0,0.14)',
                    borderRadius: '3px',
                  }}
                >
                  <img
                    src={selectedImageUrl}
                    alt="Prévia do Post"
                    style={{
                      width: '72px',
                      height: '90px',
                      objectFit: 'cover',
                      borderRadius: '2px',
                      background: '#FEFCF5',
                      flexShrink: 0,
                    }}
                  />
                  <div style={{ fontSize: '11.5px', lineHeight: 1.4, overflow: 'hidden' }}>
                    <strong>Prévia da Postagem Atual</strong>
                    <div
                      style={{
                        color: '#52525B',
                        whiteSpace: 'pre-wrap',
                        maxHeight: '64px',
                        overflow: 'hidden',
                        marginTop: '3px',
                      }}
                    >
                      {caption || 'Sem legenda ainda...'}
                    </div>
                  </div>
                </div>
              )}

              {/* Grid 3×3 Simulado do Instagram */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: '4px',
                  background: '#FFFFFF',
                  padding: '6px',
                  border: '1px solid rgba(0,0,0,0.14)',
                  borderRadius: '3px',
                }}
              >
                {Array.from({ length: 9 }).map((_, idx) => {
                  const post = publishedFeedPosts[idx];
                  return (
                    <div
                      key={idx}
                      style={{
                        aspectRatio: '4 / 5',
                        background: '#F5F5F8',
                        border: '1px solid rgba(0,0,0,0.08)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        position: 'relative',
                        overflow: 'hidden',
                      }}
                    >
                      {post ? (
                        <>
                          <img
                            src={post.imageUrl}
                            alt={post.productLabel}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                          <span
                            style={{
                              position: 'absolute',
                              bottom: '3px',
                              right: '3px',
                              fontSize: '9px',
                              padding: '1px 4px',
                              borderRadius: '2px',
                              background:
                                post.status === 'PUBLICADO_REAL'
                                  ? 'rgba(16, 185, 129, 0.9)'
                                  : 'rgba(29, 29, 31, 0.78)',
                              color: '#FFFFFF',
                            }}
                          >
                            {post.status === 'PUBLICADO_REAL' ? 'IG ✓' : 'Sim'}
                          </span>
                        </>
                      ) : (
                        <span style={{ fontSize: '10px', color: '#A1A1AA' }}>Slot {idx + 1}</span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Fila de Agendados com Contagem Regressiva ao Vivo */}
              {scheduledPosts.length > 0 && (
                <div className={styles.flexColStack} style={{ gap: '6px' }}>
                  <span className={styles.formLabel}>Fila Agendada do Agente</span>
                  {scheduledPosts.map((p) => (
                    <div
                      key={p.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        padding: '6px 8px',
                        background: '#FFFFFF',
                        border: '1px solid rgba(0,0,0,0.14)',
                        borderRadius: '3px',
                        fontSize: '11.5px',
                      }}
                    >
                      <div>
                        <strong>{p.productLabel}</strong>
                        <div className={styles.textMutedSmall}>
                          {p.status === 'ERRO'
                            ? `Erro: ${p.errorMessage}`
                            : `Dispara em ${formatCountdown(p.scheduledFor, nowMs)} (${
                                p.mode === 'LIVE_META_API' ? 'Real Meta API' : 'Simulação'
                              })`}
                        </div>
                      </div>
                      <div className={styles.flexRowStart} style={{ gap: '4px' }}>
                        <button
                          type="button"
                          onClick={() => handlePublishPendingNow(p.id)}
                          className={styles.btnSecondary}
                          style={{ padding: '2px 7px', fontSize: '10.5px' }}
                        >
                          Disparar Já
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePost(p.id)}
                          className={styles.btnSecondary}
                          style={{ padding: '2px 7px', fontSize: '10.5px' }}
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
