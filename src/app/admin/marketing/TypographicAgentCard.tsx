'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import styles from '../admin-cockpit.module.css';
import studioStyles from './marketing-studio.module.css';
import StudioPhaseActionBar from './studio/StudioPhaseActionBar';
import { AVA_CURATED_FONTS, type CustomFontItem } from '@/lib/avaFonts';
import type { TypographicKnowledgeBase } from '@/lib/typographicKnowledge';
import type { TypographicProposal } from '@/app/api/admin/typographic-agent/chat/route';
import type { IncomingTypoArtPayload } from './ProductBuilderCard';

interface TypographicAgentCardProps {
  collectionName: string;
  collectionTheme: string;
  collectionConcept: string;
  hasActiveStudioArt: boolean;
  onSendToStudio: (payload: IncomingTypoArtPayload) => void;
  onNotify?: (msg: string) => void;
  embedded?: boolean;
}

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  proposals?: TypographicProposal[];
}

interface SideTypographyConfig {
  text: string;
  fontFamily: string;
  fontWeight: '400' | '600' | '700';
  align: 'left' | 'center' | 'right';
  uppercase: boolean;
  lineHeight: number;
  letterSpacing: number;
  inkColor: '#111111' | '#ECE6D6' | '#FFFFFF';
}

const DEFAULT_FRONT_CONFIG: SideTypographyConfig = {
  text: '',
  fontFamily: 'Space Grotesk',
  fontWeight: '700',
  align: 'center',
  uppercase: true,
  lineHeight: 1.15,
  letterSpacing: 4,
  inkColor: '#111111',
};

const DEFAULT_BACK_CONFIG: SideTypographyConfig = {
  text: '',
  fontFamily: 'Space Grotesk',
  fontWeight: '700',
  align: 'center',
  uppercase: true,
  lineHeight: 1.18,
  letterSpacing: 2,
  inkColor: '#111111',
};

const QUICK_PROMPTS = [
  {
    label: '4 Duplas Frente + Costas (DNA AVA)',
    text: 'Crie 4 propostas autorais de duplas Frente (síntese curta no peito) + Costas (reflexão densa) profundamente conectadas aos 20+ anos de filosofia da AVA Sem Limites.',
  },
  {
    label: 'Frases Curtas de Impacto (Peito)',
    text: 'Sugira 4 frases curtas de altíssimo impacto (máximo 4 palavras) para estampar no peito, sem clichês, com estética da subtração.',
  },
  {
    label: 'Manifesto de Costas (Rua & Tempo)',
    text: 'Escreva 3 propostas de manifesto minimalista para as costas sobre o tempo vivido, rua, comunidade e permanência — no espírito real de Vitória e da AVA.',
  },
  {
    label: 'Mix Autoral PT / EN (Linha Good Goes On)',
    text: 'Traga 4 propostas em inglês autoral ou mix PT/EN com a mesma força filosófica e elegância de "AVA Good Goes On".',
  },
];

// Desenha texto com suporte universal a letterSpacing em Canvas 2D
function drawLineWithTracking(
  ctx: CanvasRenderingContext2D,
  line: string,
  centerX: number,
  y: number,
  align: 'left' | 'center' | 'right',
  trackingPx: number,
  boxLeft: number,
  boxRight: number
) {
  if (!line) return;
  const chars = Array.from(line);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalWidth =
    widths.reduce((acc, w) => acc + w, 0) + Math.max(0, chars.length - 1) * trackingPx;

  let startX = centerX - totalWidth / 2;
  if (align === 'left') startX = boxLeft;
  if (align === 'right') startX = boxRight - totalWidth;

  let cursorX = startX;
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], cursorX, y);
    cursorX += widths[i] + trackingPx;
  }
}

// Renderiza o texto em PNG transparente 300 DPI com Auto-Trim cirúrgico
async function renderTypographyToTrimmedPng(cfg: SideTypographyConfig): Promise<string | null> {
  const raw = cfg.text.trim();
  if (!raw) return null;

  const displayText = cfg.uppercase ? raw.toUpperCase() : raw;
  const lines = displayText
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l, idx, arr) => l.length > 0 || (idx > 0 && idx < arr.length - 1));

  if (lines.length === 0) return null;

  const fontSize = 180; // Alta definição para impressão A3 300 DPI
  const fontSpec = `${cfg.fontWeight} ${fontSize}px "${cfg.fontFamily}", sans-serif`;

  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.load(fontSpec, displayText);
      await document.fonts.ready;
    } catch {
      // prossegue com fallback caso a fonte demore
    }
  }

  const trackingPx = cfg.letterSpacing * 3.2;
  const lineStep = Math.round(fontSize * cfg.lineHeight);

  // Medição precisa da largura máxima
  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  if (!mCtx) return null;
  mCtx.font = fontSpec;

  let maxLineW = 200;
  for (const line of lines) {
    const chars = Array.from(line);
    const w =
      chars.reduce((acc, ch) => acc + mCtx.measureText(ch).width, 0) +
      Math.max(0, chars.length - 1) * trackingPx;
    if (w > maxLineW) maxLineW = w;
  }

  const padX = 120;
  const padY = 120;
  const canvasW = Math.min(3400, Math.max(600, Math.ceil(maxLineW + padX * 2)));
  const canvasH = Math.min(4600, Math.max(400, Math.ceil(lines.length * lineStep + padY * 2)));

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvasW, canvasH);
  ctx.font = fontSpec;
  ctx.fillStyle = cfg.inkColor;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';

  const boxLeft = padX;
  const boxRight = canvasW - padX;
  const centerX = canvasW / 2;

  lines.forEach((line, idx) => {
    const y = padY + idx * lineStep;
    drawLineWithTracking(ctx, line, centerX, y, cfg.align, trackingPx, boxLeft, boxRight);
  });

  // Auto-trim no bounding box real dos pixels opacos
  const imgData = ctx.getImageData(0, 0, canvasW, canvasH);
  const d = imgData.data;
  let minX = canvasW;
  let minY = canvasH;
  let maxX = 0;
  let maxY = 0;

  for (let y = 0; y < canvasH; y++) {
    const rowOffset = y * canvasW;
    for (let x = 0; x < canvasW; x++) {
      if (d[(rowOffset + x) * 4 + 3] > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) {
    return canvas.toDataURL('image/png');
  }

  const margin = 16;
  const sx = Math.max(0, minX - margin);
  const sy = Math.max(0, minY - margin);
  const sw = Math.min(canvasW - sx, maxX - minX + 1 + margin * 2);
  const sh = Math.min(canvasH - sy, maxY - minY + 1 + margin * 2);

  const trimmed = document.createElement('canvas');
  trimmed.width = sw;
  trimmed.height = sh;
  const tCtx = trimmed.getContext('2d');
  if (!tCtx) return canvas.toDataURL('image/png');

  tCtx.clearRect(0, 0, sw, sh);
  tCtx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
  return trimmed.toDataURL('image/png');
}

export default function TypographicAgentCard({
  collectionName,
  collectionTheme,
  collectionConcept,
  hasActiveStudioArt,
  onSendToStudio,
  onNotify,
  embedded = false,
}: TypographicAgentCardProps) {
  // Card retrátil quando standalone; sempre aberto quando integrado no fluxo único
  const [openCard, setOpenCard] = useState(Boolean(embedded));

  // Sub-painel retrátil da Base de Conhecimento Viva
  const [openKb, setOpenKb] = useState(false);
  const [kb, setKb] = useState<TypographicKnowledgeBase | null>(null);
  const [savingKb, setSavingKb] = useState(false);
  const [indexingMural, setIndexingMural] = useState(false);

  // Parâmetros & Chat do Agente Tipográfico
  const [language, setLanguage] = useState<'PT' | 'EN' | 'MIX'>('PT');
  const [placementMode, setPlacementMode] = useState<'FRONT_AND_BACK' | 'FRONT_ONLY' | 'BACK_ONLY'>(
    'FRONT_AND_BACK'
  );
  const [tone, setTone] = useState<'REFLEXIVO' | 'URBANO' | 'MANIFESTO' | 'POETICO'>('REFLEXIVO');
  const [chatInput, setChatInput] = useState('');
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [sendingChat, setSendingChat] = useState(false);

  // Compositor Tipográfico (Frente e Costas independentes) + Fontes
  const [editorSide, setEditorSide] = useState<'front' | 'back'>('front');
  const [frontCfg, setFrontCfg] = useState<SideTypographyConfig>(DEFAULT_FRONT_CONFIG);
  const [backCfg, setBackCfg] = useState<SideTypographyConfig>(DEFAULT_BACK_CONFIG);
  const [customFonts, setCustomFonts] = useState<CustomFontItem[]>([]);
  const [installingFont, setInstallingFont] = useState(false);
  const [materializing, setMaterializing] = useState(false);
  const [localStatus, setLocalStatus] = useState<string | null>(null);
  const [selectedSavedPhraseId, setSelectedSavedPhraseId] = useState<string>('');
  const [fontDropdownOpen, setFontDropdownOpen] = useState(false);
  const [hoveredFont, setHoveredFont] = useState<string | null>(null);
  const [fontSearch, setFontSearch] = useState('');
  const fontDropdownRef = useRef<HTMLDivElement | null>(null);

  const formatSavedPhraseLabel = (frontText: string, backText: string) => {
    const cleanF = frontText.replace(/\s+/g, ' ').trim();
    const cleanB = backText.replace(/\s+/g, ' ').trim();
    const clip = (txt: string, max: number) => (txt.length > max ? `${txt.slice(0, max)}…` : txt);
    if (cleanF && cleanB) {
      return `${clip(cleanF, 28)} / ${clip(cleanB, 28)} (F+C)`;
    }
    if (cleanF) return `${clip(cleanF, 48)} (Frente)`;
    return `${clip(cleanB, 48)} (Costas)`;
  };

  const handleLoadSavedPhrase = (phraseId: string) => {
    setSelectedSavedPhraseId(phraseId);
    const found = kb?.approvedPhrases.find((p) => p.id === phraseId);
    if (!found) return;
    setFrontCfg((prev) => ({ ...prev, text: found.frontText || '' }));
    setBackCfg((prev) => ({ ...prev, text: found.backText || '' }));
    setEditorSide(found.frontText ? 'front' : 'back');
    setLocalStatus('Frase recuperada do Caderno e carregada no Compositor.');
  };

  const handleDeleteSavedPhrase = async () => {
    if (!selectedSavedPhraseId) return;
    try {
      const res = await fetch('/api/admin/typographic-agent/knowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'DELETE_PHRASE', id: selectedSavedPhraseId }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setKb(data.knowledge);
        setSelectedSavedPhraseId('');
        setLocalStatus('Frase removida do Caderno.');
        onNotify?.('Frase removida do Caderno no PostgreSQL.');
      }
    } catch {
      setLocalStatus('Erro ao excluir frase do Caderno.');
    }
  };

  const handleSaveCurrentToNotebook = async () => {
    const f = frontCfg.text.trim();
    const b = backCfg.text.trim();
    if (!f && !b) return;
    try {
      const res = await fetch('/api/admin/typographic-agent/knowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'APPROVE_PHRASE',
          frontText: f,
          backText: b,
          rationale: 'Salva diretamente do Compositor Tipográfico',
          collectionName,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setKb(data.knowledge);
        if (data.entry?.id) setSelectedSavedPhraseId(data.entry.id);
        setLocalStatus('Frase atual salva na lista de Recuperação!');
        onNotify?.('Frase salva no Caderno de Recuperação!');
      }
    } catch {
      setLocalStatus('Erro ao salvar frase no Caderno.');
    }
  };

  const loadedFontsRef = useRef<Set<string>>(new Set(['Exotc350']));
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeCfg = editorSide === 'front' ? frontCfg : backCfg;
  const effectivePreviewFont = hoveredFont || activeCfg.fontFamily;
  const updateActiveCfg = (patch: Partial<SideTypographyConfig>) => {
    if (editorSide === 'front') {
      setFrontCfg((prev) => ({ ...prev, ...patch }));
    } else {
      setBackCfg((prev) => ({ ...prev, ...patch }));
    }
  };

  const allFontsList = useMemo(() => {
    const customNames = customFonts.map((f) => f.name);
    return Array.from(new Set(['Exotc350', ...customNames, ...AVA_CURATED_FONTS]));
  }, [customFonts]);

  const injectCustomFontFaces = useCallback((list: CustomFontItem[]) => {
    const styleId = 'ava-custom-fonts-live';
    let el = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!el) {
      el = document.createElement('style');
      el.id = styleId;
      document.head.appendChild(el);
    }
    el.textContent = list
      .map(
        (f) =>
          `@font-face { font-family: "${f.name.replace(/"/g, '')}"; src: url("${f.url}") format("${f.format || 'truetype'}"); font-display: swap; }`
      )
      .join('\n');
    list.forEach((f) => loadedFontsRef.current.add(f.name));
  }, []);

  const ensureGoogleFontLoaded = useCallback((fontName: string) => {
    if (!fontName || loadedFontsRef.current.has(fontName)) return;
    loadedFontsRef.current.add(fontName);
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?family=${fontName.replace(/ /g, '+')}:wght@400;600;700&display=swap`;
    document.head.appendChild(link);
  }, []);

  // Carrega Base de Conhecimento e Fontes Customizadas ao abrir o card pela 1ª vez
  useEffect(() => {
    if (!openCard) return;

    if (!kb) {
      fetch('/api/admin/typographic-agent/knowledge', { cache: 'no-store' })
        .then((r) => r.json())
        .then((d) => {
          if (d?.success && d.knowledge) setKb(d.knowledge);
        })
        .catch(() => {});
    }

    fetch('/api/fonts', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (d?.success && Array.isArray(d.fonts)) {
          setCustomFonts(d.fonts);
          injectCustomFontFaces(d.fonts);
        }
      })
      .catch(() => {});
  }, [openCard, kb, injectCustomFontFaces]);

  useEffect(() => {
    ensureGoogleFontLoaded(frontCfg.fontFamily);
    ensureGoogleFontLoaded(backCfg.fontFamily);
    if (hoveredFont) ensureGoogleFontLoaded(hoveredFont);
  }, [frontCfg.fontFamily, backCfg.fontFamily, hoveredFont, ensureGoogleFontLoaded]);

  // Fecha o dropdown de fontes ao clicar fora ou pressionar ESC
  useEffect(() => {
    if (!fontDropdownOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (fontDropdownRef.current && !fontDropdownRef.current.contains(e.target as Node)) {
        setFontDropdownOpen(false);
        setHoveredFont(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFontDropdownOpen(false);
        setHoveredFont(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [fontDropdownOpen]);

  // Atualiza Preview Ao Vivo no Canvas do lado ativo (incluindo prévia instantânea no hover da lista de fontes)
  useEffect(() => {
    if (!openCard) return;
    let cancelled = false;

    const previewCfg: SideTypographyConfig = hoveredFont
      ? { ...activeCfg, fontFamily: hoveredFont }
      : activeCfg;

    const paint = async () => {
      const canvas = previewCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      if (!previewCfg.text.trim()) {
        ctx.fillStyle = '#6E6E73';
        ctx.font = '500 14px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          `Digite ou aplique uma frase para ${editorSide === 'front' ? 'FRENTE' : 'COSTAS'}`,
          w / 2,
          h / 2
        );
        return;
      }

      const dataUrl = await renderTypographyToTrimmedPng(previewCfg);
      if (cancelled || !dataUrl) return;

      const img = new Image();
      img.onload = () => {
        if (cancelled) return;
        ctx.clearRect(0, 0, w, h);
        const pad = 24;
        const maxW = w - pad * 2;
        const maxH = h - pad * 2;
        const scale = Math.min(maxW / img.width, maxH / img.height, 1);
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        ctx.drawImage(img, (w - drawW) / 2, (h - drawH) / 2, drawW, drawH);
      };
      img.src = dataUrl;
    };

    const timer = setTimeout(() => {
      void paint();
    }, hoveredFont ? 55 : 110);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [openCard, activeCfg, hoveredFont, editorSide]);

  const handleSaveKb = async () => {
    if (!kb) return;
    setSavingKb(true);
    setLocalStatus(null);
    try {
      const res = await fetch('/api/admin/typographic-agent/knowledge', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(kb),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setKb(data.knowledge);
        const msg = 'Base de Conhecimento da AVA salva no PostgreSQL!';
        setLocalStatus(msg);
        onNotify?.(msg);
      } else {
        setLocalStatus(data.error || 'Erro ao salvar Base de Conhecimento.');
      }
    } catch {
      setLocalStatus('Erro de rede ao salvar Base de Conhecimento.');
    } finally {
      setSavingKb(false);
    }
  };

  const handleIndexMural = async () => {
    setIndexingMural(true);
    setLocalStatus('Lendo as 32 fotos reais do Mural /sobre-nos via Gemini Vision (leitura única)...');
    try {
      const res = await fetch('/api/admin/typographic-agent/knowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'INDEX_MURAL' }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setKb(data.knowledge);
        const msg = `Mural /sobre-nos indexado com sucesso (${data.indexedCount} registros gravados na Base Viva)!`;
        setLocalStatus(msg);
        onNotify?.(msg);
      } else {
        setLocalStatus(data.error || 'Falha ao indexar o Mural /sobre-nos.');
      }
    } catch {
      setLocalStatus('Erro de conexão ao indexar o Mural.');
    } finally {
      setIndexingMural(false);
    }
  };

  const handleSendChat = async (overrideMessage?: string) => {
    const msgToSend = (overrideMessage ?? chatInput).trim();
    if (!msgToSend || sendingChat) return;

    const nextHistory: ChatMessage[] = [...chatHistory, { role: 'user', text: msgToSend }];
    setChatHistory(nextHistory);
    if (!overrideMessage) setChatInput('');
    setSendingChat(true);
    setLocalStatus(null);

    try {
      const res = await fetch('/api/admin/typographic-agent/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: msgToSend,
          history: chatHistory.map((m) => ({ role: m.role, text: m.text })),
          language,
          placement: placementMode,
          tone,
          collectionName,
          collectionTheme,
          collectionConcept,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setChatHistory((prev) => [
          ...prev,
          {
            role: 'model',
            text: data.reply || '',
            proposals: Array.isArray(data.proposals) ? data.proposals : [],
          },
        ]);
      } else {
        setChatHistory((prev) => [
          ...prev,
          { role: 'model', text: `Erro: ${data.error || 'Falha ao consultar o Agente Tipográfico.'}` },
        ]);
      }
    } catch {
      setChatHistory((prev) => [
        ...prev,
        { role: 'model', text: 'Erro de conexão ao consultar o Agente Tipográfico.' },
      ]);
    } finally {
      setSendingChat(false);
    }
  };

  const handleApproveProposal = async (p: TypographicProposal) => {
    try {
      const res = await fetch('/api/admin/typographic-agent/knowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'APPROVE_PHRASE',
          frontText: p.front,
          backText: p.back,
          rationale: p.rationale,
          collectionName,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setKb(data.knowledge);
        onNotify?.('Frase arquivada no Caderno de Aprovadas da coleção!');
      }
    } catch {
      // silencioso
    }
  };

  const handleInstallCustomFont = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setInstallingFont(true);
    setLocalStatus(null);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/fonts', { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setLocalStatus(data.error || 'Erro ao instalar fonte.');
        return;
      }
      if (Array.isArray(data.fonts)) {
        setCustomFonts(data.fonts);
        injectCustomFontFaces(data.fonts);
      }
      if (data.font?.name) {
        updateActiveCfg({ fontFamily: data.font.name });
        const msg = `Fonte "${data.font.name}" instalada e aplicada!`;
        setLocalStatus(msg);
        onNotify?.(msg);
      }
    } catch {
      setLocalStatus('Erro de rede ao subir fonte customizada.');
    } finally {
      setInstallingFont(false);
    }
  };

  const handleSendToMockup = async (mode: 'replace' | 'overlay') => {
    const hasFront = Boolean(frontCfg.text.trim());
    const hasBack = Boolean(backCfg.text.trim());
    if (!hasFront && !hasBack) {
      setLocalStatus('Escreva ou aplique ao menos uma frase (Frente ou Costas) antes de enviar.');
      return;
    }

    setMaterializing(true);
    setLocalStatus('Materializando frase(s) em PNG transparente 300 DPI + SHA-256...');

    try {
      let frontImageUrl: string | undefined;
      let backImageUrl: string | undefined;
      let mainSha256 = '';

      const baseSlug = (frontCfg.text.trim() || backCfg.text.trim()).slice(0, 28);

      if (hasFront) {
        const pngData = await renderTypographyToTrimmedPng(frontCfg);
        if (!pngData) throw new Error('Falha ao renderizar frase da Frente.');
        const res = await fetch('/api/admin/typographic-agent/render-save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dataUrl: pngData, side: 'front', slug: baseSlug }),
        });
        const saved = await res.json();
        if (!res.ok || !saved.success) {
          throw new Error(saved.error || 'Falha ao salvar PNG da Frente.');
        }
        frontImageUrl = saved.imageUrl;
        mainSha256 = saved.sha256;
      }

      if (hasBack) {
        const pngData = await renderTypographyToTrimmedPng(backCfg);
        if (!pngData) throw new Error('Falha ao renderizar frase das Costas.');
        const res = await fetch('/api/admin/typographic-agent/render-save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dataUrl: pngData, side: 'back', slug: baseSlug }),
        });
        const saved = await res.json();
        if (!res.ok || !saved.success) {
          throw new Error(saved.error || 'Falha ao salvar PNG das Costas.');
        }
        backImageUrl = saved.imageUrl;
        if (!mainSha256) mainSha256 = saved.sha256;
      }

      const cleanTitle = (frontCfg.text.trim() || backCfg.text.trim())
        .replace(/\s+/g, ' ')
        .slice(0, 42);

      onSendToStudio({
        id: `typo_${Date.now()}`,
        mode,
        title: cleanTitle || 'Frase Autoral AVA',
        frontImageUrl,
        backImageUrl,
        sha256: mainSha256,
      });

      const msg =
        mode === 'replace'
          ? 'Frase 300 DPI enviada ao Palco do Mockup como Nova Obra Tipográfica!'
          : 'Frase 300 DPI sobreposta na Obra Ativa do Mockup (Frase + Imagem)!';
      setLocalStatus(msg);
      onNotify?.(msg);
    } catch (err) {
      setLocalStatus(err instanceof Error ? err.message : 'Erro ao materializar frase.');
    } finally {
      setMaterializing(false);
    }
  };

  const isExpanded = embedded || openCard;

  return (
    <section className={embedded ? undefined : styles.moduleCard}>
      {!embedded && (
        <div
          className={styles.accordionHeaderBar}
          onClick={() => setOpenCard((v) => !v)}
        >
          <div className={styles.accordionTitleGroup}>
            <h2 className={styles.cardHeadingNoBorder}>
              TIPOGRAFIA - Agente Tipográfico, Filosofia AVA &amp; Fontes
            </h2>
          </div>

          <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setOpenCard((v) => !v)}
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
      )}

      {isExpanded && (
        <div className={embedded ? undefined : styles.accordionBody} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* 1. SUB-PAINEL RETRÁTIL · BASE DE CONHECIMENTO VIVA DA AVA */}
          <div
            style={{
              border: '1px solid rgba(0, 0, 0, 0.12)',
              borderRadius: '4px',
              background: '#F5F5F8',
              overflow: 'hidden',
            }}
          >
            <button
              type="button"
              onClick={() => setOpenKb((v) => !v)}
              className={styles.flexRowBetween}
              style={{
                width: '100%',
                padding: '10px 14px',
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.04em', color: '#1D1D1F' }}>
                  BASE DE CONHECIMENTO VIVA DA AVA (20+ ANOS &amp; MURAL /SOBRE-NOS)
                </span>
                <span
                  style={{
                    fontSize: '10.5px',
                    padding: '2px 8px',
                    borderRadius: '3px',
                    background: kb?.muralIndexedAt ? 'rgba(22, 163, 74, 0.12)' : 'rgba(0, 0, 0, 0.06)',
                    color: kb?.muralIndexedAt ? '#166534' : '#55555B',
                    fontWeight: 600,
                  }}
                >
                  {kb?.muralIndexedAt
                    ? `Mural Indexado (${kb.muralImagesCount} fotos)`
                    : 'Mural pronto para indexação única'}
                </span>
              </div>
              <span style={{ fontSize: '11px', color: '#55555B', fontWeight: 600 }}>
                {openKb ? 'Recolher ▲' : 'Editar Base ▼'}
              </span>
            </button>

            {openKb && kb && (
              <div
                style={{
                  padding: '12px 14px 14px',
                  borderTop: '1px solid rgba(0, 0, 0, 0.08)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div className={styles.flexRowBetween} style={{ flexWrap: 'wrap', gap: '8px' }}>
                  <span className={styles.textMutedSmall}>
                    Alimente ou expanda a filosofia da marca para cada nova coleção. A indexação das 32 fotos do Mural roda uma única vez sob demanda.
                  </span>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      disabled={indexingMural}
                      onClick={handleIndexMural}
                      className={styles.btnSecondary}
                      style={{ fontSize: '11px', padding: '5px 10px' }}
                    >
                      {indexingMural
                        ? 'Indexando 32 fotos...'
                        : kb.muralIndexedAt
                          ? 'Reindexar Mural (/sobre-nos)'
                          : 'Indexar 32 Fotos do Mural (/sobre-nos)'}
                    </button>
                    <button
                      type="button"
                      disabled={savingKb}
                      onClick={handleSaveKb}
                      className={styles.btnPrimary}
                      style={{ fontSize: '11px', padding: '5px 12px' }}
                    >
                      {savingKb ? 'Salvando...' : 'Salvar Base'}
                    </button>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '10px' }}>
                  <div>
                    <label className={styles.formLabel}>História &amp; Raiz (20+ anos)</label>
                    <textarea
                      rows={4}
                      value={kb.brandHistory}
                      onChange={(e) => setKb({ ...kb, brandHistory: e.target.value })}
                      className={styles.formInput}
                      style={{ width: '100%', resize: 'vertical', fontSize: '12px' }}
                    />
                  </div>
                  <div>
                    <label className={styles.formLabel}>Filosofia &amp; Pilares</label>
                    <textarea
                      rows={4}
                      value={kb.philosophyPillars}
                      onChange={(e) => setKb({ ...kb, philosophyPillars: e.target.value })}
                      className={styles.formInput}
                      style={{ width: '100%', resize: 'vertical', fontSize: '12px' }}
                    />
                  </div>
                  <div>
                    <label className={styles.formLabel}>Antifilosofia (O que a AVA NUNCA diria)</label>
                    <textarea
                      rows={4}
                      value={kb.antiPhilosophy}
                      onChange={(e) => setKb({ ...kb, antiPhilosophy: e.target.value })}
                      className={styles.formInput}
                      style={{ width: '100%', resize: 'vertical', fontSize: '12px' }}
                    />
                  </div>
                  <div>
                    <label className={styles.formLabel}>Notas da Coleção Atual (Expansível)</label>
                    <textarea
                      rows={4}
                      value={kb.collectionNotes}
                      onChange={(e) => setKb({ ...kb, collectionNotes: e.target.value })}
                      className={styles.formInput}
                      style={{ width: '100%', resize: 'vertical', fontSize: '12px' }}
                    />
                  </div>
                </div>

                {kb.muralIndexSummary && (
                  <div>
                    <label className={styles.formLabel}>
                      Memória Visual Extraída do Mural (/sobre-nos)
                    </label>
                    <textarea
                      rows={5}
                      value={kb.muralIndexSummary}
                      onChange={(e) => setKb({ ...kb, muralIndexSummary: e.target.value })}
                      className={styles.formInput}
                      style={{ width: '100%', resize: 'vertical', fontSize: '11.5px', background: '#FFFFFF' }}
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 2. MESA CRIATIVA COM O AGENTE TIPOGRÁFICO */}
          <div
            style={{
              border: '1px solid rgba(0, 0, 0, 0.12)',
              borderRadius: '4px',
              background: '#F5F5F8',
              padding: '14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}
          >
            <div className={styles.flexRowBetween} style={{ flexWrap: 'wrap', gap: '8px' }}>
              <span style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.04em', color: '#1D1D1F' }}>
                1 · MESA CRIATIVA — AGENTE TIPOGRÁFICO (SOB DEMANDA)
              </span>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as 'PT' | 'EN' | 'MIX')}
                  className={styles.formInput}
                  style={{ fontSize: '11px', padding: '4px 8px', width: 'auto' }}
                  title="Idioma das frases"
                >
                  <option value="PT">Idioma: Português</option>
                  <option value="EN">Idioma: Inglês</option>
                  <option value="MIX">Idioma: Mix PT / EN</option>
                </select>
                <select
                  value={placementMode}
                  onChange={(e) =>
                    setPlacementMode(e.target.value as 'FRONT_AND_BACK' | 'FRONT_ONLY' | 'BACK_ONLY')
                  }
                  className={styles.formInput}
                  style={{ fontSize: '11px', padding: '4px 8px', width: 'auto' }}
                  title="Aplicação na camiseta"
                >
                  <option value="FRONT_AND_BACK">Aplicação: Frente + Costas</option>
                  <option value="FRONT_ONLY">Aplicação: Só Frente</option>
                  <option value="BACK_ONLY">Aplicação: Só Costas</option>
                </select>
                <select
                  value={tone}
                  onChange={(e) =>
                    setTone(e.target.value as 'REFLEXIVO' | 'URBANO' | 'MANIFESTO' | 'POETICO')
                  }
                  className={styles.formInput}
                  style={{ fontSize: '11px', padding: '4px 8px', width: 'auto' }}
                  title="Tom de voz"
                >
                  <option value="REFLEXIVO">Tom: Reflexivo</option>
                  <option value="URBANO">Tom: Direto / Urbano</option>
                  <option value="MANIFESTO">Tom: Manifesto</option>
                  <option value="POETICO">Tom: Poético / Sutil</option>
                </select>
                {chatHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setChatHistory([])}
                    className={styles.btnSecondary}
                    style={{ fontSize: '11px', padding: '4px 8px' }}
                  >
                    Limpar Chat
                  </button>
                )}
              </div>
            </div>

            {/* Atalhos rápidos */}
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {QUICK_PROMPTS.map((qp) => (
                <button
                  key={qp.label}
                  type="button"
                  disabled={sendingChat}
                  onClick={() => handleSendChat(qp.text)}
                  className={styles.btnSecondary}
                  style={{ fontSize: '11px', padding: '4px 9px' }}
                >
                  {qp.label}
                </button>
              ))}
            </div>

            {/* Histórico de conversa + propostas clicáveis */}
            {chatHistory.length > 0 && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  maxHeight: '340px',
                  overflowY: 'auto',
                  padding: '8px',
                  background: '#FFFFFF',
                  border: '1px solid rgba(0, 0, 0, 0.08)',
                  borderRadius: '4px',
                }}
              >
                {chatHistory.map((turn, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: '8px 10px',
                      borderRadius: '4px',
                      background: turn.role === 'user' ? 'rgba(0, 0, 0, 0.04)' : '#FAFAFC',
                      border:
                        turn.role === 'user'
                          ? '1px solid rgba(0, 0, 0, 0.08)'
                          : '1px solid rgba(0, 0, 0, 0.1)',
                    }}
                  >
                    <div style={{ fontSize: '10.5px', fontWeight: 700, color: '#55555B', marginBottom: '4px' }}>
                      {turn.role === 'user' ? 'GENERA / TRIPOINT' : 'AGENTE TIPOGRÁFICO AVA'}
                    </div>
                    <div style={{ fontSize: '12px', lineHeight: 1.48, whiteSpace: 'pre-wrap', color: '#1D1D1F' }}>
                      {turn.text}
                    </div>

                    {turn.proposals && turn.proposals.length > 0 && (
                      <div
                        style={{
                          marginTop: '10px',
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                          gap: '8px',
                        }}
                      >
                        {turn.proposals.map((p, pIdx) => (
                          <div
                            key={pIdx}
                            style={{
                              border: '1px solid rgba(0, 0, 0, 0.14)',
                              borderRadius: '4px',
                              padding: '9px 10px',
                              background: '#FFFFFF',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '6px',
                            }}
                          >
                            {p.front && (
                              <div>
                                <div style={{ fontSize: '10px', fontWeight: 700, color: '#6E6E73' }}>FRENTE</div>
                                <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#111111', whiteSpace: 'pre-wrap' }}>
                                  {p.front}
                                </div>
                              </div>
                            )}
                            {p.back && (
                              <div>
                                <div style={{ fontSize: '10px', fontWeight: 700, color: '#6E6E73' }}>COSTAS</div>
                                <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#111111', whiteSpace: 'pre-wrap' }}>
                                  {p.back}
                                </div>
                              </div>
                            )}
                            {p.rationale && (
                              <div style={{ fontSize: '11px', color: '#4B5563', lineHeight: 1.35 }}>
                                {p.rationale}
                              </div>
                            )}
                            {p.fontMood && (
                              <div style={{ fontSize: '10.5px', color: '#6E6E73', fontStyle: 'italic' }}>
                                Sugestão tipográfica: {p.fontMood}
                              </div>
                            )}
                            <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginTop: '2px' }}>
                              {p.front && p.back && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setFrontCfg((prev) => ({ ...prev, text: p.front }));
                                    setBackCfg((prev) => ({ ...prev, text: p.back }));
                                    setEditorSide('front');
                                    setLocalStatus('Dupla Frente + Costas carregada no Compositor abaixo.');
                                  }}
                                  className={styles.btnPrimary}
                                  style={{ fontSize: '10.5px', padding: '3px 8px' }}
                                >
                                  Usar Frente + Costas
                                </button>
                              )}
                              {p.front && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setFrontCfg((prev) => ({ ...prev, text: p.front }));
                                    setEditorSide('front');
                                  }}
                                  className={styles.btnSecondary}
                                  style={{ fontSize: '10.5px', padding: '3px 8px' }}
                                >
                                  Só Frente
                                </button>
                              )}
                              {p.back && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setBackCfg((prev) => ({ ...prev, text: p.back }));
                                    setEditorSide('back');
                                  }}
                                  className={styles.btnSecondary}
                                  style={{ fontSize: '10.5px', padding: '3px 8px' }}
                                >
                                  Só Costas
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleApproveProposal(p)}
                                className={styles.btnSecondary}
                                style={{ fontSize: '10.5px', padding: '3px 8px' }}
                                title="Registra no Caderno de Frases Aprovadas da Base de Conhecimento"
                              >
                                Salvar no Caderno
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Input do Chat */}
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSendChat();
                  }
                }}
                placeholder="Ex: Quero uma frase sobre amizade e permanência que funcione no peito e dialogue com as costas..."
                className={styles.formInput}
                style={{ flex: 1, fontSize: '12px' }}
              />
              <button
                type="button"
                disabled={sendingChat || !chatInput.trim()}
                onClick={() => void handleSendChat()}
                className={styles.btnPrimary}
                style={{ whiteSpace: 'nowrap', fontSize: '12px', padding: '6px 14px' }}
              >
                {sendingChat ? 'Criando...' : 'Consultar Agente'}
              </button>
            </div>
          </div>

          {/* 3. COMPOSITOR TIPOGRÁFICO, FONTES & PONTE PARA O MOCKUP */}
          <div
            style={{
              border: '1px solid rgba(0, 0, 0, 0.12)',
              borderRadius: '4px',
              background: '#F5F5F8',
              padding: '14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div className={styles.flexRowBetween} style={{ flexWrap: 'wrap', gap: '8px' }}>
              <span style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.04em', color: '#1D1D1F' }}>
                2 · COMPOSITOR TIPOGRÁFICO &amp; FONTES (PNG 300 DPI ➔ PALCO DO MOCKUP)
              </span>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  type="button"
                  onClick={() => setEditorSide('front')}
                  style={{
                    padding: '5px 12px',
                    fontSize: '11px',
                    fontWeight: 700,
                    borderRadius: '3px',
                    cursor: 'pointer',
                    border:
                      editorSide === 'front'
                        ? '1px solid rgba(220, 38, 38, 0.55)'
                        : '1px solid rgba(0, 0, 0, 0.18)',
                    background: editorSide === 'front' ? 'rgba(220, 38, 38, 0.14)' : '#FFFFFF',
                    color: editorSide === 'front' ? '#991B1B' : '#1D1D1F',
                  }}
                >
                  FRENTE {frontCfg.text.trim() ? '●' : ''}
                </button>
                <button
                  type="button"
                  onClick={() => setEditorSide('back')}
                  style={{
                    padding: '5px 12px',
                    fontSize: '11px',
                    fontWeight: 700,
                    borderRadius: '3px',
                    cursor: 'pointer',
                    border:
                      editorSide === 'back'
                        ? '1px solid rgba(220, 38, 38, 0.55)'
                        : '1px solid rgba(0, 0, 0, 0.18)',
                    background: editorSide === 'back' ? 'rgba(220, 38, 38, 0.14)' : '#FFFFFF',
                    color: editorSide === 'back' ? '#991B1B' : '#1D1D1F',
                  }}
                >
                  COSTAS {backCfg.text.trim() ? '●' : ''}
                </button>
              </div>
            </div>

            {/* Faixa de Recuperação de Frases Salvas (identificação automática pelo início da frase) */}
            <div
              style={{
                display: 'flex',
                gap: '8px',
                flexWrap: 'wrap',
                alignItems: 'center',
                padding: '8px 10px',
                background: '#FFFFFF',
                border: '1px solid rgba(0, 0, 0, 0.1)',
                borderRadius: '4px',
              }}
            >
              <span style={{ fontSize: '11px', fontWeight: 700, color: '#55555B', whiteSpace: 'nowrap' }}>
                Recuperar Frase Salva ({kb?.approvedPhrases.length || 0}):
              </span>
              <select
                value={selectedSavedPhraseId}
                onChange={(e) => handleLoadSavedPhrase(e.target.value)}
                className={styles.formInput}
                style={{ flex: 1, minWidth: '220px', fontSize: '11.5px', padding: '5px 8px' }}
              >
                <option value="">
                  {kb && kb.approvedPhrases.length > 0
                    ? 'Selecione uma frase salva pelo início...'
                    : 'Nenhuma frase salva no Caderno ainda'}
                </option>
                {(kb?.approvedPhrases || []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {formatSavedPhraseLabel(p.frontText, p.backText)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!frontCfg.text.trim() && !backCfg.text.trim()}
                onClick={() => void handleSaveCurrentToNotebook()}
                className={styles.btnSecondary}
                style={{ fontSize: '11px', padding: '5px 10px', whiteSpace: 'nowrap' }}
                title="Salva a frase atual do Compositor na lista de Recuperação"
              >
                + Salvar Frase Atual
              </button>
              {selectedSavedPhraseId && (
                <button
                  type="button"
                  onClick={() => void handleDeleteSavedPhrase()}
                  className={styles.btnSecondary}
                  style={{ fontSize: '11px', padding: '5px 10px', color: '#991B1B' }}
                  title="Remove a frase selecionada do Caderno"
                >
                  Excluir
                </button>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '14px' }}>
              {/* Coluna Esquerda: Texto + Seletor/Upload de Fontes + Controles */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div>
                  <label className={styles.formLabel}>
                    Frase Aprovada — {editorSide === 'front' ? 'FRENTE' : 'COSTAS'} (Enter para quebra de linha)
                  </label>
                  <textarea
                    rows={3}
                    value={activeCfg.text}
                    onChange={(e) => updateActiveCfg({ text: e.target.value })}
                    placeholder={
                      editorSide === 'front'
                        ? 'Ex: AVA\nSEM LIMITES'
                        : 'Ex: QUEM CAMINHA COM VERDADE\nNÃO PRECISA CORRER'
                    }
                    className={styles.formInput}
                    style={{ width: '100%', resize: 'vertical', fontSize: '13px', fontWeight: 600 }}
                  />
                </div>

                {/* Seletor de Fontes com Live Hover Preview + Upload de Nova Fonte */}
                <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
                  <div ref={fontDropdownRef} style={{ flex: 1, minWidth: '180px', position: 'relative' }}>
                    <label className={styles.formLabel}>
                      Fonte ({allFontsList.length} disponíveis · passe o mouse para testar ao vivo)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setFontDropdownOpen((prev) => {
                          if (prev) setHoveredFont(null);
                          return !prev;
                        });
                      }}
                      className={styles.formInput}
                      style={{
                        width: '100%',
                        fontSize: '12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        cursor: 'pointer',
                        textAlign: 'left',
                        background: '#FFFFFF',
                      }}
                    >
                      <span
                        style={{
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          fontWeight: 600,
                          color: hoveredFont ? '#991B1B' : '#1D1D1F',
                        }}
                      >
                        {hoveredFont ? `${hoveredFont} (prévia)` : activeCfg.fontFamily}
                      </span>
                      <span style={{ fontSize: '10px', color: '#52525B', flexShrink: 0 }}>
                        {fontDropdownOpen ? '▴' : '▾'}
                      </span>
                    </button>

                    {fontDropdownOpen && (
                      <div
                        onMouseLeave={() => setHoveredFont(null)}
                        style={{
                          position: 'absolute',
                          top: 'calc(100% + 4px)',
                          left: 0,
                          right: 0,
                          zIndex: 80,
                          background: '#FFFFFF',
                          border: '1px solid rgba(0,0,0,0.20)',
                          borderRadius: '4px',
                          boxShadow: '0 10px 26px rgba(0,0,0,0.16)',
                          display: 'flex',
                          flexDirection: 'column',
                        }}
                      >
                        <div style={{ padding: '6px', borderBottom: '1px solid rgba(0,0,0,0.08)' }}>
                          <input
                            type="text"
                            value={fontSearch}
                            onChange={(e) => setFontSearch(e.target.value)}
                            placeholder="Filtrar fonte..."
                            className={styles.formInput}
                            style={{ width: '100%', fontSize: '11.5px', padding: '4px 8px' }}
                            autoFocus
                          />
                        </div>
                        <div
                          style={{
                            maxHeight: '240px',
                            overflowY: 'auto',
                            padding: '4px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '2px',
                          }}
                        >
                          {allFontsList
                            .filter((f) =>
                              fontSearch.trim()
                                ? f.toLowerCase().includes(fontSearch.trim().toLowerCase())
                                : true
                            )
                            .map((f) => {
                              const isSelected = activeCfg.fontFamily === f;
                              const isHovered = hoveredFont === f;
                              return (
                                <button
                                  key={f}
                                  type="button"
                                  onMouseEnter={() => {
                                    ensureGoogleFontLoaded(f);
                                    setHoveredFont(f);
                                  }}
                                  onFocus={() => {
                                    ensureGoogleFontLoaded(f);
                                    setHoveredFont(f);
                                  }}
                                  onClick={() => {
                                    updateActiveCfg({ fontFamily: f });
                                    setHoveredFont(null);
                                    setFontDropdownOpen(false);
                                    setFontSearch('');
                                  }}
                                  style={{
                                    width: '100%',
                                    textAlign: 'left',
                                    padding: '6px 9px',
                                    borderRadius: '3px',
                                    border: isSelected
                                      ? '1px solid rgba(220, 38, 38, 0.50)'
                                      : '1px solid transparent',
                                    background: isHovered
                                      ? 'rgba(220, 38, 38, 0.12)'
                                      : isSelected
                                        ? 'rgba(220, 38, 38, 0.06)'
                                        : 'transparent',
                                    color: isSelected || isHovered ? '#991B1B' : '#1D1D1F',
                                    fontSize: '12px',
                                    fontWeight: isSelected || isHovered ? 700 : 500,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                  }}
                                >
                                  <span>{f}</span>
                                  {isSelected && (
                                    <span style={{ fontSize: '10px', opacity: 0.85 }}>Ativa</span>
                                  )}
                                </button>
                              );
                            })}
                        </div>
                      </div>
                    )}
                  </div>
                  <label
                    className={styles.btnSecondary}
                    style={{
                      fontSize: '11px',
                      padding: '7px 10px',
                      cursor: installingFont ? 'wait' : 'pointer',
                      whiteSpace: 'nowrap',
                      display: 'inline-block',
                    }}
                    title="Instala uma nova fonte (.ttf, .otf, .woff2) no catálogo oficial da AVA"
                  >
                    {installingFont ? 'Instalando...' : '+ Subir Fonte'}
                    <input
                      type="file"
                      accept=".ttf,.otf,.woff,.woff2"
                      onChange={handleInstallCustomFont}
                      disabled={installingFont}
                      style={{ display: 'none' }}
                    />
                  </label>
                </div>

                {/* Alinhamento, Peso, Caixa Alta, Cor */}
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <select
                    value={activeCfg.align}
                    onChange={(e) => updateActiveCfg({ align: e.target.value as 'left' | 'center' | 'right' })}
                    className={styles.formInput}
                    style={{ width: 'auto', fontSize: '11.5px', padding: '5px 8px' }}
                  >
                    <option value="left">Alinhamento: Esquerda</option>
                    <option value="center">Alinhamento: Centro</option>
                    <option value="right">Alinhamento: Direita</option>
                  </select>

                  <select
                    value={activeCfg.fontWeight}
                    onChange={(e) => updateActiveCfg({ fontWeight: e.target.value as '400' | '600' | '700' })}
                    className={styles.formInput}
                    style={{ width: 'auto', fontSize: '11.5px', padding: '5px 8px' }}
                  >
                    <option value="400">Peso: Regular (400)</option>
                    <option value="600">Peso: SemiBold (600)</option>
                    <option value="700">Peso: Bold (700)</option>
                  </select>

                  <select
                    value={activeCfg.inkColor}
                    onChange={(e) =>
                      updateActiveCfg({ inkColor: e.target.value as '#111111' | '#ECE6D6' | '#FFFFFF' })
                    }
                    className={styles.formInput}
                    style={{ width: 'auto', fontSize: '11.5px', padding: '5px 8px' }}
                  >
                    <option value="#111111">Tinta: Preto (#111)</option>
                    <option value="#ECE6D6">Tinta: Off-White Marfim</option>
                    <option value="#FFFFFF">Tinta: Branco Puro</option>
                  </select>

                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={activeCfg.uppercase}
                      onChange={(e) => updateActiveCfg({ uppercase: e.target.checked })}
                    />
                    CAIXA ALTA
                  </label>
                </div>

                {/* Sliders: Entrelinha & Espaçamento (Tracking) */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label className={styles.formLabel}>
                      Entrelinha: {activeCfg.lineHeight.toFixed(2)}
                    </label>
                    <input
                      type="range"
                      min={0.9}
                      max={1.8}
                      step={0.05}
                      value={activeCfg.lineHeight}
                      onChange={(e) => updateActiveCfg({ lineHeight: Number(e.target.value) })}
                      style={{ width: '100%' }}
                    />
                  </div>
                  <div>
                    <label className={styles.formLabel}>
                      Espaçamento (Tracking): {activeCfg.letterSpacing}
                    </label>
                    <input
                      type="range"
                      min={-2}
                      max={16}
                      step={1}
                      value={activeCfg.letterSpacing}
                      onChange={(e) => updateActiveCfg({ letterSpacing: Number(e.target.value) })}
                      style={{ width: '100%' }}
                    />
                  </div>
                </div>
              </div>

              {/* Coluna Direita: Preview Ao Vivo sobre Fundo Xadrez Transparente */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div className={styles.flexRowBetween}>
                  <span className={styles.formLabel} style={{ margin: 0 }}>
                    PRÉVIA AO VIVO ({effectivePreviewFont} · {editorSide === 'front' ? 'FRENTE' : 'COSTAS'})
                  </span>
                </div>
                <div
                  style={{
                    border: '1px solid rgba(0, 0, 0, 0.16)',
                    borderRadius: '4px',
                    backgroundColor: activeCfg.inkColor === '#111111' ? '#EAEAEF' : '#232327',
                    backgroundImage:
                      activeCfg.inkColor === '#111111'
                        ? 'linear-gradient(45deg, rgba(0,0,0,0.05) 25%, transparent 25%), linear-gradient(-45deg, rgba(0,0,0,0.05) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(0,0,0,0.05) 75%), linear-gradient(-45deg, transparent 75%, rgba(0,0,0,0.05) 75%)'
                        : 'linear-gradient(45deg, rgba(255,255,255,0.06) 25%, transparent 25%), linear-gradient(-45deg, rgba(255,255,255,0.06) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(255,255,255,0.06) 75%), linear-gradient(-45deg, transparent 75%, rgba(255,255,255,0.06) 75%)',
                    backgroundSize: '18px 18px',
                    backgroundPosition: '0 0, 0 9px, 9px -9px, -9px 0px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: '210px',
                  }}
                >
                  <canvas
                    ref={previewCanvasRef}
                    width={520}
                    height={220}
                    style={{ width: '100%', height: 'auto', maxHeight: '220px', display: 'block' }}
                  />
                </div>
                <span className={styles.textMutedSmall}>
                  Ao enviar para o Mockup, a frase vira PNG transparente 300 DPI com SHA-256 e herda arraste, redimensionamento, cor no espectro 0°–360°, Logo AVA e A3 Dimona.
                </span>
              </div>
            </div>

            {/* Barra Padronizada de Ações da Fase (Posição fixa igual nas 3 interfaces) */}
            <StudioPhaseActionBar
              phaseLabel="Fase 1 · Arte Inicial"
              centerSlot={
                <>
                  <button
                    type="button"
                    disabled={
                      materializing || !hasActiveStudioArt || (!frontCfg.text.trim() && !backCfg.text.trim())
                    }
                    onClick={() => void handleSendToMockup('overlay')}
                    className={styles.btnSecondary}
                    title={
                      hasActiveStudioArt
                        ? 'Combina esta frase com a imagem que já está ativa no Palco'
                        : 'Carregue uma Arte Inicial primeiro para combinar Frase + Imagem'
                    }
                  >
                    Sobrepor no Palco (Frase + Imagem)
                  </button>
                  {(frontCfg.text.trim() || backCfg.text.trim()) && (
                    <button
                      type="button"
                      onClick={() => {
                        setFrontCfg((p) => ({ ...p, text: '' }));
                        setBackCfg((p) => ({ ...p, text: '' }));
                      }}
                      className={styles.btnSecondary}
                    >
                      Limpar Frases
                    </button>
                  )}
                </>
              }
              primaryAction={{
                label: materializing ? 'Materializando 300 DPI...' : 'Enviar p/ Palco ➔',
                onClick: () => void handleSendToMockup('replace'),
                disabled: materializing || (!frontCfg.text.trim() && !backCfg.text.trim()),
                title: 'Renderiza esta frase em PNG transparente 300 DPI como Arte Inicial e envia para o Palco',
              }}
            />

            {localStatus && <div className={studioStyles.stepMeta}>{localStatus}</div>}
          </div>
        </div>
      )}
    </section>
  );
}
