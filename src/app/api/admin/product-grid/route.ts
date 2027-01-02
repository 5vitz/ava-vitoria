import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { prisma } from '@/lib/db';
import {
  ProductGridItem,
  CollectionMediaFolderEntry,
  DEFAULT_PRICE_MARKUP_MULTIPLIER,
  calculateAutoRetailPriceBrl,
} from '@/lib/productGrid';
import type { StudioLayersBySide } from '@/lib/studio/layerTypes';
import { requireAdminSession } from '@/lib/adminAuth';
import {
  uploadMediaToStorage,
  deleteMediaFromStorage,
  purgeStoreMediaFromR2,
  guessContentTypeFromFilename,
} from '@/lib/storage';

export const dynamic = 'force-dynamic';

const PRODUCT_GRID_KEY = 'ava_collection_product_grid_v1';
const SAVED_ARTS_META_KEY = 'ava_saved_arts_meta_v1';
const SAVED_MOCKUPS_KEY = 'ava_studio_saved_mockups_v1';
const WRITING_PROMPTS_KEY = 'ava_writing_prompts_v1';
const ARTWORK_CODE_SEQ_KEY = 'ava_artwork_code_seq_v1';
const MEDIA_LIBRARY_KEY = 'ava_collection_media_library_v1';
const MEDIA_DIR = path.join(process.cwd(), 'data', 'media-uploads');

function buildMediaLibraryEntriesFromGrid(items: ProductGridItem[]): CollectionMediaFolderEntry[] {
  const byArtKey = new Map<string, ProductGridItem[]>();
  for (const it of items) {
    const col = (it.collectionName || 'Coleção Ativa').trim();
    const code = (it.artworkCode || 'A001').trim().toUpperCase();
    const k = `${col}::${code}`;
    const arr = byArtKey.get(k) || [];
    arr.push(it);
    byArtKey.set(k, arr);
  }

  const entries: CollectionMediaFolderEntry[] = [];
  for (const [, group] of byArtKey) {
    const first = group[0];
    const collectionName = (first.collectionName || 'Coleção Ativa').trim();
    const artworkCode = (first.artworkCode || 'A001').trim().toUpperCase();
    const artworkTitle = (first.artworkTitle || artworkCode).trim();

    const prodAssets: CollectionMediaFolderEntry['subfolders']['producao']['assets'] = [];
    const vitrineAssets: CollectionMediaFolderEntry['subfolders']['vitrine']['assets'] = [];
    const atelierAssets: CollectionMediaFolderEntry['subfolders']['atelier']['assets'] = [];
    const seenUrls = new Set<string>();
    const pushUnique = <T extends { url: string }>(bucket: 'P' | 'V' | 'A', arr: T[], entry: T) => {
      const k = `${bucket}:${entry.url}`;
      if (!entry.url || seenUrls.has(k)) return;
      seenUrls.add(k);
      arr.push(entry);
    };

    const colorsMap = new Map<string, { code: string; name: string; hex: string }>();
    const sizesSet = new Set<string>();

    for (const it of group) {
      if (!colorsMap.has(it.colorCode)) {
        colorsMap.set(it.colorCode, { code: it.colorCode, name: it.colorName, hex: it.colorHex });
      }
      sizesSet.add(it.size);

      // Apenas links (referências URL) — zero duplicação física em disco
      if (it.designFrontUrl) {
        pushUnique('P', prodAssets, { label: 'Arte A3 300 DPI (Frente)', url: it.designFrontUrl, colorName: it.colorName, side: 'front' });
      }
      if (it.designBackUrl) {
        pushUnique('P', prodAssets, { label: 'Arte A3 300 DPI (Costas)', url: it.designBackUrl, colorName: it.colorName, side: 'back' });
      }
      if (it.mockupFront3x4Url) {
        pushUnique('P', prodAssets, { label: 'Mockup Técnico (Frente)', url: it.mockupFront3x4Url, colorName: it.colorName, side: 'front' });
        pushUnique('V', vitrineAssets, { label: 'Biblioteca Técnico 3:4 (Frente)', url: it.mockupFront3x4Url, colorName: it.colorName, format: '3:4' });
      }
      if (it.mockupFrontUrl) {
        if (!it.mockupFront3x4Url) {
          pushUnique('P', prodAssets, { label: 'Mockup Técnico (Frente)', url: it.mockupFrontUrl, colorName: it.colorName, side: 'front' });
          pushUnique('V', vitrineAssets, { label: 'Biblioteca Técnico 9:16 (Frente)', url: it.mockupFrontUrl, colorName: it.colorName, format: '9:16' });
        }
        pushUnique('A', atelierAssets, { label: 'Atelier Técnico 9:16 (Frente)', url: it.mockupFrontUrl, colorName: it.colorName, side: 'front' });
      }
      if (it.mockupBack3x4Url) {
        pushUnique('P', prodAssets, { label: 'Mockup Técnico (Costas)', url: it.mockupBack3x4Url, colorName: it.colorName, side: 'back' });
        pushUnique('V', vitrineAssets, { label: 'Biblioteca Técnico 3:4 (Costas)', url: it.mockupBack3x4Url, colorName: it.colorName, format: '3:4' });
      }
      if (it.mockupBackUrl) {
        if (!it.mockupBack3x4Url) {
          pushUnique('P', prodAssets, { label: 'Mockup Técnico (Costas)', url: it.mockupBackUrl, colorName: it.colorName, side: 'back' });
          pushUnique('V', vitrineAssets, { label: 'Biblioteca Técnico 9:16 (Costas)', url: it.mockupBackUrl, colorName: it.colorName, format: '9:16' });
        }
        pushUnique('A', atelierAssets, { label: 'Atelier Técnico 9:16 (Costas)', url: it.mockupBackUrl, colorName: it.colorName, side: 'back' });
      }
      if (it.mockupFront1x1Url) {
        pushUnique('V', vitrineAssets, { label: 'Compra Técnico 1:1 (Frente)', url: it.mockupFront1x1Url, colorName: it.colorName, format: '1:1' });
      }
      if (it.mockupBack1x1Url) {
        pushUnique('V', vitrineAssets, { label: 'Compra Técnico 1:1 (Costas)', url: it.mockupBack1x1Url, colorName: it.colorName, format: '1:1' });
      }
      if (it.artisticFront3x4Url) {
        pushUnique('V', vitrineAssets, { label: 'Biblioteca Artístico 3:4 (Frente)', url: it.artisticFront3x4Url, colorName: it.colorName, format: '3:4' });
      }
      if (it.artisticFront9x16Url) {
        if (!it.artisticFront3x4Url) {
          pushUnique('V', vitrineAssets, { label: 'Biblioteca Artístico 9:16 (Frente)', url: it.artisticFront9x16Url, colorName: it.colorName, format: '9:16' });
        }
        pushUnique('A', atelierAssets, { label: 'Atelier Artístico 9:16 (Frente)', url: it.artisticFront9x16Url, colorName: it.colorName, side: 'front' });
      }
      if (it.artisticFront1x1Url) {
        pushUnique('V', vitrineAssets, { label: 'Compra Artístico 1:1 (Frente)', url: it.artisticFront1x1Url, colorName: it.colorName, format: '1:1' });
      }
      if (it.artisticBack3x4Url) {
        pushUnique('V', vitrineAssets, { label: 'Biblioteca Artístico 3:4 (Costas)', url: it.artisticBack3x4Url, colorName: it.colorName, format: '3:4' });
      }
      if (it.artisticBack9x16Url) {
        if (!it.artisticBack3x4Url) {
          pushUnique('V', vitrineAssets, { label: 'Biblioteca Artístico 9:16 (Costas)', url: it.artisticBack9x16Url, colorName: it.colorName, format: '9:16' });
        }
        pushUnique('A', atelierAssets, { label: 'Atelier Artístico 9:16 (Costas)', url: it.artisticBack9x16Url, colorName: it.colorName, side: 'back' });
      }
      if (it.artisticBack1x1Url) {
        pushUnique('V', vitrineAssets, { label: 'Compra Artístico 1:1 (Costas)', url: it.artisticBack1x1Url, colorName: it.colorName, format: '1:1' });
      }
      if (it.quadro1x1Url) {
        pushUnique('V', vitrineAssets, { label: 'Visão Quadro A3 (1:1)', url: it.quadro1x1Url, colorName: it.colorName, format: '1:1' });
      }
      if (it.lookbookUrl) {
        pushUnique('V', vitrineAssets, { label: 'Lookbook 9:16', url: it.lookbookUrl, colorName: it.colorName, format: '9:16' });
        pushUnique('A', atelierAssets, { label: 'Lookbook Editorial', url: it.lookbookUrl, colorName: it.colorName });
      }
    }

    const unitCostBrl = Number(first.unitCostBrl) || 55;
    const suggestedPriceBrl =
      typeof first.suggestedPriceBrl === 'number' && first.suggestedPriceBrl > 0
        ? first.suggestedPriceBrl
        : calculateAutoRetailPriceBrl(unitCostBrl, DEFAULT_PRICE_MARKUP_MULTIPLIER);

    entries.push({
      id: `media-${artworkCode}`,
      collectionName,
      artworkCode,
      artworkTitle,
      folderName: `${artworkCode} · ${artworkTitle}`,
      updatedAt: first.updatedAt || new Date().toISOString(),
      subfolders: {
        producao: {
          label: 'Produção (Dimona)',
          assets: prodAssets,
          skus: group.map((it) => ({
            avaCode: it.avaCode,
            dimonaSkuId: it.dimonaSkuId,
            colorName: it.colorName,
            size: it.size,
            unitCostBrl: Number(it.unitCostBrl) || unitCostBrl,
          })),
        },
        vitrine: {
          label: 'Biblioteca',
          cardData: {
            name: artworkTitle,
            artworkCode,
            unitCostBrl,
            suggestedPriceBrl,
            markupMultiplier: DEFAULT_PRICE_MARKUP_MULTIPLIER,
            colors: Array.from(colorsMap.values()),
            sizes: Array.from(sizesSet),
            dimonaSkus: group.map((it) => ({
              colorName: it.colorName,
              size: it.size,
              dimonaSkuId: it.dimonaSkuId,
              avaCode: it.avaCode,
            })),
          },
          assets: vitrineAssets,
        },
        atelier: {
          label: 'Atelier (Mídias)',
          assets: atelierAssets,
        },
      },
    });
  }

  return entries;
}

export interface ArtworkIdentityRecord {
  code: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

interface ArtworkCodeSequenceState {
  nextSeq: number;
  registry: Record<string, ArtworkIdentityRecord>;
}

function normalizeArtworkNameKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

function formatArtworkCode(seq: number): string {
  return `A${String(Math.max(1, seq)).padStart(3, '0')}`;
}

async function readArtworkSequenceState(): Promise<ArtworkCodeSequenceState> {
  let nextSeq = 1;
  let registry: Record<string, ArtworkIdentityRecord> = {};
  try {
    const [seqRow, mockupsRow, artsMetaRow] = await Promise.all([
      prisma.siteSettings.findUnique({ where: { config_key: ARTWORK_CODE_SEQ_KEY } }),
      prisma.siteSettings.findUnique({ where: { config_key: SAVED_MOCKUPS_KEY } }),
      prisma.siteSettings.findUnique({ where: { config_key: SAVED_ARTS_META_KEY } }),
    ]);

    if (seqRow?.config_value && typeof seqRow.config_value === 'object') {
      const val = seqRow.config_value as unknown as Partial<ArtworkCodeSequenceState>;
      if (typeof val.nextSeq === 'number' && val.nextSeq >= 1) nextSeq = val.nextSeq;
      if (val.registry && typeof val.registry === 'object') registry = val.registry;
    }

    const extractSeq = (code: unknown): number => {
      const m = String(code || '').trim().toUpperCase().match(/^A(\d+)$/);
      return m ? parseInt(m[1], 10) : 0;
    };

    let maxUsed = 0;
    for (const rec of Object.values(registry)) {
      maxUsed = Math.max(maxUsed, extractSeq(rec?.code));
    }
    if (Array.isArray(mockupsRow?.config_value)) {
      for (const mk of mockupsRow.config_value as Array<Record<string, unknown>>) {
        maxUsed = Math.max(maxUsed, extractSeq(mk?.artworkCode));
      }
    }
    if (artsMetaRow?.config_value && typeof artsMetaRow.config_value === 'object') {
      for (const meta of Object.values(artsMetaRow.config_value as Record<string, SavedArtMeta>)) {
        maxUsed = Math.max(maxUsed, extractSeq(meta?.artworkCode));
      }
    }
    if (maxUsed >= nextSeq) {
      nextSeq = maxUsed + 1;
    }
  } catch {}
  return { nextSeq, registry };
}

async function writeArtworkSequenceState(state: ArtworkCodeSequenceState): Promise<void> {
  await prisma.siteSettings.upsert({
    where: { config_key: ARTWORK_CODE_SEQ_KEY },
    update: { config_value: state as any },
    create: { config_key: ARTWORK_CODE_SEQ_KEY, config_value: state as any },
  });
}

export interface SavedWritingPrompt {
  artworkCode: string;
  artworkTitle: string;
  artType: string;
  writingMatrix: Record<string, any>;
  disabledKeys: string[];
  customKeys: Array<{ id: string; label: string; value: string; enabled: boolean }>;
  compiledPrompt: string;
  savedAt: string;
  sha256?: string;
}

const MAX_ACTIVE_SAVED_ARTS = 10;
const MAX_ACTIVE_SAVED_MOCKUPS = 10;

interface SavedArtMeta {
  label?: string;
  artworkCode?: string;
  updatedAt?: string;
  archived?: boolean;
  r2Url?: string;
}

export interface SavedAppliedMockup {
  id: string;
  name: string;
  artworkId: string;
  artworkCode: string;
  artworkTitle: string;
  artworkImageUrl: string;
  supplierId: string;
  modelId: string;
  modelLabel: string;
  previewColorCode: string;
  previewColorName: string;
  selectedColorCodes: string[];
  selectedSizes: string[];
  activeSide: 'front' | 'back';
  placement: {
    front: { xPercent: number; yPercent: number; scalePercent: number; enabled: boolean };
    back: { xPercent: number; yPercent: number; scalePercent: number; enabled: boolean };
  };
  logoLayers: {
    front: { src: string; xPercent: number; yPercent: number; scalePercent: number; autoContrast: boolean; colorTint?: null | 'WHITE' | 'BLACK' | number } | null;
    back: { src: string; xPercent: number; yPercent: number; scalePercent: number; autoContrast: boolean; colorTint?: null | 'WHITE' | 'BLACK' | number } | null;
  };
  extraLayers?: StudioLayersBySide;
  baseLayerIndexBySide?: { front: number; back: number };
  editorialModelId?: string;
  artVariantMode: 'AUTO' | 'LIGHT_BG' | 'DARK_BG' | 'SPECIAL';
  artColorTint?: null | 'WHITE' | 'BLACK' | number;
  artOpacity?: number;
  artEdgeFrameCm?: number;
  artEdgeFeather?: number;
  removeLightBg: boolean;
  invertDarkBgArt: boolean;
  previewThumbUrl?: string;
  stage?: 'intermediate' | 'final' | 'applied';
  savedAt: string;
}

async function readSavedMockups(): Promise<SavedAppliedMockup[]> {
  try {
    const row = await prisma.siteSettings.findUnique({
      where: { config_key: SAVED_MOCKUPS_KEY },
    });
    if (Array.isArray(row?.config_value)) {
      return row.config_value as unknown as SavedAppliedMockup[];
    }
    return [];
  } catch {
    return [];
  }
}

async function writeSavedMockups(list: SavedAppliedMockup[]): Promise<void> {
  await prisma.siteSettings.upsert({
    where: { config_key: SAVED_MOCKUPS_KEY },
    update: { config_value: list as any },
    create: { config_key: SAVED_MOCKUPS_KEY, config_value: list as any },
  });
}

function ensureMediaDir() {
  if (!fs.existsSync(MEDIA_DIR)) {
    fs.mkdirSync(MEDIA_DIR, { recursive: true });
  }
}

async function readSavedArtsMeta(): Promise<Record<string, SavedArtMeta>> {
  try {
    const row = await prisma.siteSettings.findUnique({
      where: { config_key: SAVED_ARTS_META_KEY },
    });
    if (row?.config_value && typeof row.config_value === 'object' && !Array.isArray(row.config_value)) {
      return row.config_value as Record<string, SavedArtMeta>;
    }
    return {};
  } catch {
    return {};
  }
}

async function writeSavedArtsMeta(next: Record<string, SavedArtMeta>): Promise<void> {
  await prisma.siteSettings.upsert({
    where: { config_key: SAVED_ARTS_META_KEY },
    update: { config_value: next as any },
    create: { config_key: SAVED_ARTS_META_KEY, config_value: next as any },
  });
}

async function saveSavedArtMetaEntry(filename: string, meta: SavedArtMeta): Promise<Record<string, SavedArtMeta>> {
  const current = await readSavedArtsMeta();
  const next = {
    ...current,
    [filename]: {
      ...current[filename],
      ...meta,
      updatedAt: new Date().toISOString(),
    },
  };
  await writeSavedArtsMeta(next);
  return next;
}

function listRawActiveArtFiles(metaMap: Record<string, SavedArtMeta>) {
  if (!fs.existsSync(MEDIA_DIR)) return [];
  const files = fs
    .readdirSync(MEDIA_DIR)
    .filter((f) => /^(art|art300dpi)_.*\.(png|jpg|jpeg|webp)$/i.test(f))
    .filter((f) => !metaMap[f]?.archived);

  return files
    .map((filename) => {
      const full = path.join(MEDIA_DIR, filename);
      const stat = fs.statSync(full);
      return { filename, full, mtimeMs: stat.mtimeMs, size: stat.size };
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs);
}

// Quando a lista ultrapassar 10 artes ativas, envia automaticamente as mais antigas para Arquivados > Artes
async function rotateOverflowSavedArtsToArchive(
  metaMap: Record<string, SavedArtMeta>
): Promise<Record<string, SavedArtMeta>> {
  const activeFiles = listRawActiveArtFiles(metaMap);
  if (activeFiles.length <= MAX_ACTIVE_SAVED_ARTS) return metaMap;

  const overflow = activeFiles.slice(MAX_ACTIVE_SAVED_ARTS);
  const nextMeta = { ...metaMap };

  for (const f of overflow) {
    const meta = nextMeta[f.filename] || {};
    const codeMatch = f.filename.match(/^art(?:300dpi)?_([a-z0-9]+)_/i);
    const code = (meta.artworkCode || (codeMatch ? codeMatch[1] : 'ART')).toUpperCase();
    const label = (meta.label || `Arte ${code}`).trim();
    const ext = path.extname(f.filename) || '.png';
    const niceFileName = `${code}_${label.replace(/[^a-zA-Z0-9_-]+/g, '_')}${ext}`;

    nextMeta[f.filename] = {
      ...meta,
      archived: true,
      updatedAt: new Date().toISOString(),
    };

    try {
      await prisma.boardChatMessage.create({
        data: {
          pauta_id: 'rotacao-artes-depto07',
          author_username: 'tripoint',
          author_name: 'Tripoint — Depto 07 · Marketing de Produto',
          subject: `[📁 ARTES] ${label} (${code}) — Arquivada automaticamente (limite 10)`,
          content: `Arte "${label}" (${code}) movida automaticamente da lista "Recuperar Arte Salva" para a Central de Arquivos > Artes ao atingir o limite de ${MAX_ACTIVE_SAVED_ARTS} itens ativos.`,
          recipients: ['TODOS'],
          copy_sender: true,
          attachment_name: niceFileName,
          attachment_url: `/api/media/${encodeURIComponent(f.filename)}`,
          attachment_size: f.size,
          attachment_mime: ext === '.jpg' ? 'image/jpeg' : ext === '.webp' ? 'image/webp' : 'image/png',
          is_system_porteiro: false,
        },
      });
    } catch {
      // Não interrompe a rotação se falhar log no banco
    }
  }

  await writeSavedArtsMeta(nextMeta);
  return nextMeta;
}

function listSavedArtsFromDisk(metaMap: Record<string, SavedArtMeta>) {
  const savedArts: Array<{
    filename: string;
    url: string;
    sha256: string;
    createdAt: string;
    label: string;
    artworkCode: string;
    is300Dpi: boolean;
  }> = [];

  const withStats = listRawActiveArtFiles(metaMap).slice(0, MAX_ACTIVE_SAVED_ARTS);

  for (const f of withStats) {
    const buf = fs.readFileSync(f.full);
    const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
    const meta = metaMap[f.filename];
    const is300Dpi = f.filename.startsWith('art300dpi_');
    const codeMatch = f.filename.match(/^art(?:300dpi)?_([a-z0-9]+)_/i);
    const fallbackCode = codeMatch ? codeMatch[1].toUpperCase() : 'ART';
    savedArts.push({
      filename: f.filename,
      url: meta?.r2Url || `/api/media/${f.filename}`,
      sha256,
      createdAt: new Date(f.mtimeMs).toISOString(),
      label: (meta?.label || '').trim(),
      artworkCode: (meta?.artworkCode || fallbackCode).trim().toUpperCase(),
      is300Dpi,
    });
  }
  return savedArts;
}

async function readGridItems(): Promise<ProductGridItem[]> {
  try {
    const row = await prisma.siteSettings.findUnique({
      where: { config_key: PRODUCT_GRID_KEY },
    });
    if (row?.config_value && Array.isArray(row.config_value)) {
      return row.config_value as unknown as ProductGridItem[];
    }
    return [];
  } catch {
    return [];
  }
}

async function saveGridItems(items: ProductGridItem[]): Promise<void> {
  await prisma.siteSettings.upsert({
    where: { config_key: PRODUCT_GRID_KEY },
    update: { config_value: items as any },
    create: { config_key: PRODUCT_GRID_KEY, config_value: items as any },
  });
}

async function readWritingPromptsMap(): Promise<Record<string, SavedWritingPrompt>> {
  try {
    const row = await prisma.siteSettings.findUnique({
      where: { config_key: WRITING_PROMPTS_KEY },
    });
    if (row?.config_value && typeof row.config_value === 'object' && !Array.isArray(row.config_value)) {
      return row.config_value as unknown as Record<string, SavedWritingPrompt>;
    }
    return {};
  } catch {
    return {};
  }
}

function listSavedWritingPrompts(map: Record<string, SavedWritingPrompt>): SavedWritingPrompt[] {
  return Object.values(map)
    .filter((p) => p && typeof p === 'object' && typeof p.artworkCode === 'string')
    .sort((a, b) => new Date(b.savedAt || 0).getTime() - new Date(a.savedAt || 0).getTime());
}

export async function GET() {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;
  try {
    const items = await readGridItems();
    const rawMetaMap = await readSavedArtsMeta();
    const metaMap = await rotateOverflowSavedArtsToArchive(rawMetaMap);
    const savedArts = listSavedArtsFromDisk(metaMap);
    const savedMockups = await readSavedMockups();
    const promptsMap = await readWritingPromptsMap();
    const savedPrompts = listSavedWritingPrompts(promptsMap);
    const seqState = await readArtworkSequenceState();
    const nextArtworkCode = formatArtworkCode(seqState.nextSeq);
    const artworkRegistry = Object.values(seqState.registry).sort(
      (a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime()
    );

    return NextResponse.json({
      success: true,
      items,
      savedArts,
      savedMockups,
      savedPrompts,
      nextArtworkCode,
      artworkRegistry,
      mediaLibrary: buildMediaLibraryEntriesFromGrid(items),
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro ao carregar Grade de Produtos.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;
  try {
    const body = await req.json();
    const action = String(body?.action || '');

    // 0. Reservar / validar / renomear Identidade Única da Arte (só incrementa +1 quando existe arte real!)
    if (action === 'RESERVE_ARTWORK_IDENTITY') {
      const rawName = String(body?.name || '').trim();
      const overwrite = Boolean(body?.overwrite);
      const checkOnly = Boolean(body?.checkOnly);
      const renameOnly = Boolean(body?.renameOnly);
      const currentCode = typeof body?.currentCode === 'string' ? body.currentCode.trim().toUpperCase() : '';
      if (!rawName || rawName.length < 2) {
        return NextResponse.json(
          { success: false, error: 'Informe um Nome válido para a Arte (mínimo 2 caracteres).' },
          { status: 400 }
        );
      }

      const key = normalizeArtworkNameKey(rawName);
      const state = await readArtworkSequenceState();
      const existingByName = state.registry[key];
      const now = new Date().toISOString();

      // Se já existe OUTRA arte com esse mesmo nome (código diferente) e não confirmou overwrite
      if (existingByName && existingByName.code !== currentCode && !overwrite) {
        return NextResponse.json({
          success: false,
          duplicate: true,
          existingCode: existingByName.code,
          existingName: existingByName.name,
          nextArtworkCode: formatArtworkCode(state.nextSeq),
          message: `Já existe uma arte chamada "${existingByName.name}" (${existingByName.code}).`,
        });
      }

      // Modo Renomear explícito: NUNCA incrementa state.nextSeq! Mantém o mesmo código e propaga em cascata para 100% do ecossistema.
      if (renameOnly) {
        const targetCode = currentCode || existingByName?.code || formatArtworkCode(state.nextSeq);
        const normTarget = targetCode.toUpperCase();
        const oldEntryKey = Object.keys(state.registry).find(
          (k) => state.registry[k]?.code?.toUpperCase() === normTarget
        );
        const previousName = oldEntryKey ? state.registry[oldEntryKey]?.name : undefined;
        if (oldEntryKey) {
          const oldRec = state.registry[oldEntryKey];
          if (oldEntryKey !== key) delete state.registry[oldEntryKey];
          state.registry[key] = { ...oldRec, name: rawName, updatedAt: now };
          await writeArtworkSequenceState(state);
        } else {
          state.registry[key] = {
            code: normTarget,
            name: rawName,
            createdAt: now,
            updatedAt: now,
          };
          await writeArtworkSequenceState(state);
        }

        // 1) Cascata nos Prompts de Escrita
        try {
          const promptsMap = { ...(await readWritingPromptsMap()) };
          if (promptsMap[normTarget]) {
            promptsMap[normTarget] = {
              ...promptsMap[normTarget],
              artworkTitle: rawName,
            };
            await prisma.siteSettings.upsert({
              where: { config_key: WRITING_PROMPTS_KEY },
              update: { config_value: promptsMap as any },
              create: { config_key: WRITING_PROMPTS_KEY, config_value: promptsMap as any },
            });
          }
        } catch {}

        // 2) Cascata nas Artes Iniciais (ava_saved_arts_meta_v1)
        try {
          const metaRow = await prisma.siteSettings.findUnique({
            where: { config_key: SAVED_ARTS_META_KEY },
          });
          if (metaRow?.config_value && typeof metaRow.config_value === 'object') {
            const metaMap = { ...(metaRow.config_value as Record<string, SavedArtMeta>) };
            let metaChanged = false;
            for (const fname of Object.keys(metaMap)) {
              if ((metaMap[fname]?.artworkCode || '').toUpperCase() === normTarget) {
                metaMap[fname] = { ...metaMap[fname], label: rawName, updatedAt: now };
                metaChanged = true;
              }
            }
            if (metaChanged) {
              await prisma.siteSettings.upsert({
                where: { config_key: SAVED_ARTS_META_KEY },
                update: { config_value: metaMap as any },
                create: { config_key: SAVED_ARTS_META_KEY, config_value: metaMap as any },
              });
            }
          }
        } catch {}

        // 3) Cascata nas Artes Intermediárias e Artes Finais do Palco (ava_studio_saved_mockups_v1)
        let updatedSavedMockups = await readSavedMockups();
        try {
          let mockChanged = false;
          updatedSavedMockups = updatedSavedMockups.map((m) => {
            if ((m.artworkCode || '').toUpperCase() !== normTarget) return m;
            mockChanged = true;
            const suffix = m.previewColorName ? ` · ${m.previewColorName}` : '';
            return {
              ...m,
              artworkTitle: rawName,
              name: `${rawName}${suffix}`,
            };
          });
          if (mockChanged) {
            await writeSavedMockups(updatedSavedMockups);
          }
        } catch {}

        // 4) Cascata na Grade de Produtos (ava_collection_product_grid_v1)
        let updatedGridItems: ProductGridItem[] = [];
        try {
          const gridRow = await prisma.siteSettings.findUnique({
            where: { config_key: PRODUCT_GRID_KEY },
          });
          if (Array.isArray(gridRow?.config_value)) {
            const list = gridRow.config_value as unknown as ProductGridItem[];
            let gridChanged = false;
            updatedGridItems = list.map((it) => {
              if ((it.artworkCode || '').toUpperCase() !== normTarget) return it;
              gridChanged = true;
              return { ...it, artworkTitle: rawName, updatedAt: now };
            });
            if (gridChanged) {
              await prisma.siteSettings.upsert({
                where: { config_key: PRODUCT_GRID_KEY },
                update: { config_value: updatedGridItems as any },
                create: { config_key: PRODUCT_GRID_KEY, config_value: updatedGridItems as any },
              });
            }
          }
        } catch {}

        // 5) Cascata na Vitrine Pública (tabela Product do Prisma, caso já publicada)
        try {
          if (previousName && previousName.toLowerCase() !== rawName.toLowerCase()) {
            await prisma.product.updateMany({
              where: {
                OR: [
                  { name: { equals: previousName, mode: 'insensitive' } },
                  { name: { startsWith: `${normTarget} `, mode: 'insensitive' } },
                ],
              },
              data: { name: rawName },
            });
          }
        } catch {}

        // 6) Cascata na Biblioteca de Mídias por Coleção (se já catalogada)
        try {
          const libRow = await prisma.siteSettings.findUnique({
            where: { config_key: 'ava_collection_media_library_v1' },
          });
          if (Array.isArray(libRow?.config_value)) {
            const entries = libRow.config_value as Array<Record<string, any>>;
            let libChanged = false;
            const nextEntries = entries.map((e) => {
              if (String(e.artworkCode || '').toUpperCase() !== normTarget) return e;
              libChanged = true;
              return {
                ...e,
                artworkTitle: rawName,
                folderName: `${normTarget} · ${rawName}`,
                updatedAt: now,
              };
            });
            if (libChanged) {
              await prisma.siteSettings.upsert({
                where: { config_key: 'ava_collection_media_library_v1' },
                update: { config_value: nextEntries as any },
                create: { config_key: 'ava_collection_media_library_v1', config_value: nextEntries as any },
              });
            }
          }
        } catch {}

        return NextResponse.json({
          success: true,
          renamed: true,
          code: normTarget,
          name: rawName,
          nextArtworkCode: formatArtworkCode(state.nextSeq),
          artworkRegistry: Object.values(state.registry),
          savedMockups: updatedSavedMockups,
          items: updatedGridItems,
        });
      }

      // Modo checkOnly (quando ainda não há imagem gerada/importada): apenas valida unicidade sem queimar o contador!
      if (checkOnly) {
        return NextResponse.json({
          success: true,
          checkedOnly: true,
          code: existingByName?.code || currentCode || formatArtworkCode(state.nextSeq),
          name: rawName,
          nextArtworkCode: formatArtworkCode(state.nextSeq),
        });
      }

      // Rename da arte atual (ex.: Águia -> Gaivota mantendo o mesmo código A001 sem queimar A002!)
      if (currentCode) {
        const oldEntryKey = Object.keys(state.registry).find(
          (k) => state.registry[k]?.code === currentCode
        );
        if (oldEntryKey) {
          const oldRec = state.registry[oldEntryKey];
          if (oldEntryKey !== key) delete state.registry[oldEntryKey];
          state.registry[key] = { ...oldRec, name: rawName, updatedAt: now };
          await writeArtworkSequenceState(state);
          return NextResponse.json({
            success: true,
            overwritten: true,
            code: currentCode,
            name: rawName,
            nextArtworkCode: formatArtworkCode(state.nextSeq),
            artworkRegistry: Object.values(state.registry),
          });
        }
      }

      if (existingByName && overwrite) {
        const updatedRecord: ArtworkIdentityRecord = {
          ...existingByName,
          name: rawName,
          updatedAt: now,
        };
        state.registry[key] = updatedRecord;
        await writeArtworkSequenceState(state);
        return NextResponse.json({
          success: true,
          overwritten: true,
          code: existingByName.code,
          name: rawName,
          nextArtworkCode: formatArtworkCode(state.nextSeq),
          artworkRegistry: Object.values(state.registry),
        });
      }

      const assignedCode = formatArtworkCode(state.nextSeq);
      const record: ArtworkIdentityRecord = {
        code: assignedCode,
        name: rawName,
        createdAt: now,
        updatedAt: now,
      };
      state.registry[key] = record;
      state.nextSeq += 1;
      await writeArtworkSequenceState(state);

      return NextResponse.json({
        success: true,
        overwritten: false,
        code: assignedCode,
        name: rawName,
        nextArtworkCode: formatArtworkCode(state.nextSeq),
        artworkRegistry: Object.values(state.registry),
      });
    }

    // 1. Salvar PNG/JPG/WebP no disco persistente e devolver URL pública HTTPS + SHA-256
    if (action === 'UPLOAD_MEDIA') {
      const dataUrl = String(body?.dataUrl || '');
      const prefix = String(body?.prefix || 'ava')
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '')
        .slice(0, 32);
      const label = typeof body?.label === 'string' ? body.label.trim() : '';
      const artworkCode = typeof body?.artworkCode === 'string' ? body.artworkCode.trim().toUpperCase() : '';

      let buffer: Buffer;
      let ext = 'png';

      if (dataUrl.startsWith('data:image/')) {
        const match = dataUrl.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
        if (!match) {
          return NextResponse.json({ success: false, error: 'Formato dataUrl inválido.' }, { status: 400 });
        }
        const mimeSub = match[1].toLowerCase();
        ext = mimeSub === 'jpeg' ? 'jpg' : mimeSub === 'webp' ? 'webp' : 'png';
        buffer = Buffer.from(match[2], 'base64');
      } else if (dataUrl.startsWith('http://') || dataUrl.startsWith('https://')) {
        const fetched = await fetch(dataUrl);
        if (!fetched.ok) {
          return NextResponse.json({ success: false, error: 'Falha ao baixar imagem remota.' }, { status: 400 });
        }
        const arr = await fetched.arrayBuffer();
        buffer = Buffer.from(arr);
        const ct = fetched.headers.get('content-type') || '';
        if (ct.includes('jpeg')) ext = 'jpg';
        else if (ct.includes('webp')) ext = 'webp';
      } else {
        return NextResponse.json({ success: false, error: 'Informe dataUrl ou URL válida.' }, { status: 400 });
      }

      const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
      const shortHash = sha256.slice(0, 10);
      const filename = `${prefix || 'ava'}_${Date.now()}_${shortHash}.${ext}`;
      const isInitialArt = /^(art|art300dpi)_/i.test(filename);
      const explicitFolder =
        typeof body?.folder === 'string'
          ? body.folder
              .trim()
              .replace(/^\/+|\/+$/g, '')
              .replace(/[^a-zA-Z0-9/_-]/g, '')
          : '';
      const r2Folder =
        explicitFolder ||
        (/^(art|art300dpi|typo)_/i.test(filename)
          ? '01-inicial'
          : /^(intermediaria)_/i.test(filename)
            ? '02-intermediaria'
            : /^(blockchain|factory|final)_/i.test(filename)
              ? '03-final'
              : /^(aplicada)_/i.test(filename)
                ? '04-aplicada'
                : /^(design|mock|mockup|artistic|quadro|lookbook)_/i.test(filename)
                  ? '05-grade'
                  : 'studio');

      const uploaded = await uploadMediaToStorage({
        storeId: 'ava',
        folder: r2Folder,
        filename,
        buffer,
        contentType: guessContentTypeFromFilename(filename),
        visibility: 'public',
        keepLocalCopy: isInitialArt,
      });

      let metaMap = await readSavedArtsMeta();
      if (label || artworkCode || (isInitialArt && uploaded.storage === 'r2')) {
        metaMap = await saveSavedArtMetaEntry(filename, {
          ...(label ? { label } : {}),
          ...(artworkCode ? { artworkCode } : {}),
          ...(uploaded.storage === 'r2' ? { r2Url: uploaded.url } : {}),
        });
      }
      if (isInitialArt) {
        await rotateOverflowSavedArtsToArchive(metaMap);
      }

      return NextResponse.json({
        success: true,
        url: uploaded.url,
        storage: uploaded.storage,
        folder: r2Folder,
        filename,
        sha256,
        bytes: buffer.length,
      });
    }

    // 1B. Nomear / Renomear uma Arte Salva para aparecer legível na lista de recuperação
    if (action === 'RENAME_SAVED_ART') {
      const filename = String(body?.filename || '').trim();
      const label = String(body?.label || '').trim();
      const artworkCode = String(body?.artworkCode || '').trim().toUpperCase();
      if (!filename || !label) {
        return NextResponse.json(
          { success: false, error: 'Informe o arquivo e o Nome da Arte.' },
          { status: 400 }
        );
      }
      const nextMeta = await saveSavedArtMetaEntry(filename, { label, artworkCode });
      const savedArts = listSavedArtsFromDisk(nextMeta);
      return NextResponse.json({
        success: true,
        savedArts,
        message: `Arte salva como "${label}${artworkCode ? ` (${artworkCode})` : ''}".`,
      });
    }

    // 1C. Excluir uma Arte Salva da lista Recuperar Arte Salva (disco + metadados)
    if (action === 'DELETE_SAVED_ART') {
      const rawFilename = String(body?.filename || '').trim();
      const safeName = path.basename(rawFilename);
      if (!safeName || safeName.includes('..') || !/^(art|art300dpi)_/i.test(safeName)) {
        return NextResponse.json(
          { success: false, error: 'Arquivo de arte inválido para exclusão.' },
          { status: 400 }
        );
      }
      const fullPath = path.join(MEDIA_DIR, safeName);
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
      const currentMeta = await readSavedArtsMeta();
      const targetMeta = currentMeta[safeName];
      if (targetMeta?.r2Url) {
        await deleteMediaFromStorage(targetMeta.r2Url);
      }
      delete currentMeta[safeName];
      await writeSavedArtsMeta(currentMeta);
      const savedArts = listSavedArtsFromDisk(currentMeta);
      return NextResponse.json({
        success: true,
        savedArts,
        message: 'Arte excluída da lista de imagens recuperadas.',
      });
    }

    // 2. Inserir / atualizar lote de itens da Grade (Modelo × Cor × Tamanho)
    if (action === 'UPSERT_GRID_ITEMS') {
      const incoming = Array.isArray(body?.items) ? (body.items as ProductGridItem[]) : [];
      if (incoming.length === 0) {
        return NextResponse.json({ success: false, error: 'Nenhum item informado.' }, { status: 400 });
      }

      const current = await readGridItems();
      const byAvaCode = new Map<string, ProductGridItem>();
      for (const it of current) {
        byAvaCode.set(it.avaCode, it);
      }

      const now = new Date().toISOString();
      for (const item of incoming) {
        const existing = byAvaCode.get(item.avaCode);
        const unitCost = Number(item.unitCostBrl || existing?.unitCostBrl || 55);
        const suggestedPriceBrl =
          typeof item.suggestedPriceBrl === 'number' && item.suggestedPriceBrl > 0
            ? item.suggestedPriceBrl
            : calculateAutoRetailPriceBrl(unitCost, DEFAULT_PRICE_MARKUP_MULTIPLIER);
        byAvaCode.set(item.avaCode, {
          ...existing,
          ...item,
          unitCostBrl: unitCost,
          suggestedPriceBrl,
          id: existing?.id || item.id || `grid-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          createdAt: existing?.createdAt || item.createdAt || now,
          updatedAt: now,
        });
      }

      const updated = Array.from(byAvaCode.values()).sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
      await saveGridItems(updated);

      // Cataloga automaticamente as subpastas de links (Produção · Vitrine · Atelier) na Biblioteca de Mídias da Coleção
      const mediaLibrary = buildMediaLibraryEntriesFromGrid(updated);
      try {
        await prisma.siteSettings.upsert({
          where: { config_key: MEDIA_LIBRARY_KEY },
          update: { config_value: mediaLibrary as any },
          create: { config_key: MEDIA_LIBRARY_KEY, config_value: mediaLibrary as any },
        });
      } catch {}

      return NextResponse.json({
        success: true,
        items: updated,
        mediaLibrary,
        addedCount: incoming.length,
        message: `${incoming.length} variação(ões) gravada(s) na Grade e catalogadas nas subpastas da Coleção (Produção · Vitrine · Atelier).`,
      });
    }

    // 3. Vincular Lookbook (importado ou gerado via Studio IA) em todos os tamanhos da mesma cor
    if (action === 'UPDATE_ITEM_LOOKBOOK') {
      const { avaCode, artworkCode, productModelId, colorCode, lookbookUrl, lookbook1x1Url } = body;
      if (!lookbookUrl && !lookbook1x1Url) {
        return NextResponse.json({ success: false, error: 'Informe a imagem do Lookbook.' }, { status: 400 });
      }
      const current = await readGridItems();
      const now = new Date().toISOString();
      const updated = current.map((it) => {
        const matchSameColor =
          artworkCode &&
          productModelId &&
          colorCode &&
          it.artworkCode === artworkCode &&
          it.productModelId === productModelId &&
          it.colorCode === colorCode;
        if (it.avaCode === avaCode || matchSameColor) {
          return {
            ...it,
            ...(lookbookUrl ? { lookbookUrl } : {}),
            ...(lookbook1x1Url ? { lookbook1x1Url } : {}),
            updatedAt: now,
          };
        }
        return it;
      });
      await saveGridItems(updated);
      return NextResponse.json({ success: true, items: updated });
    }

    // 3B. Vincular Mockup de Vitrine / Instagram (Modelo vestindo com dobras reais) a todos os tamanhos da mesma cor
    if (action === 'UPDATE_ITEM_VITRINE_MOCKUP') {
      const { avaCode, artworkCode, productModelId, colorCode, vitrineMockupUrl } = body;
      if (!vitrineMockupUrl) {
        return NextResponse.json({ success: false, error: 'vitrineMockupUrl obrigatório.' }, { status: 400 });
      }
      const current = await readGridItems();
      const now = new Date().toISOString();
      const updated = current.map((it) => {
        const matchSameColor =
          artworkCode &&
          productModelId &&
          colorCode &&
          it.artworkCode === artworkCode &&
          it.productModelId === productModelId &&
          it.colorCode === colorCode;
        if (it.avaCode === avaCode || matchSameColor) {
          return { ...it, vitrineMockupUrl, updatedAt: now };
        }
        return it;
      });
      await saveGridItems(updated);
      return NextResponse.json({ success: true, items: updated });
    }

    // 3C. Publicar / Despublicar grupo de cor na Vitrine Oficial (/) pelo Depto 08
    if (action === 'UPDATE_STOREFRONT_PUBLISH') {
      const { artworkCode, productModelId, colorCode, publishedInStorefront, storefrontCoverMode } = body;
      const current = await readGridItems();
      const now = new Date().toISOString();
      const updated = current.map((it) => {
        if (
          it.artworkCode === artworkCode &&
          it.productModelId === productModelId &&
          it.colorCode === colorCode
        ) {
          return {
            ...it,
            publishedInStorefront: Boolean(publishedInStorefront),
            storefrontCoverMode: storefrontCoverMode || it.storefrontCoverMode || 'lookbook',
            updatedAt: now,
          };
        }
        return it;
      });
      await saveGridItems(updated);
      return NextResponse.json({ success: true, items: updated });
    }

    // 4. Marcar arte como enviada ao Jurídico (Depto 01)
    if (action === 'MARK_JURIDICO_SENT') {
      const { artworkCode, sha256Hash } = body;
      const current = await readGridItems();
      const now = new Date().toISOString();
      const updated = current.map((it) => {
        if (
          (artworkCode && it.artworkCode === artworkCode) ||
          (sha256Hash && it.sha256Hash === sha256Hash)
        ) {
          return { ...it, juridicoStatus: 'SENT' as const, updatedAt: now };
        }
        return it;
      });
      await saveGridItems(updated);
      return NextResponse.json({ success: true, items: updated });
    }

    // 5. Excluir 1 item (tamanho) da Grade
    if (action === 'DELETE_ITEM') {
      const id = String(body?.id || '');
      const current = await readGridItems();
      const updated = current.filter((it) => it.id !== id);
      await saveGridItems(updated);
      return NextResponse.json({ success: true, items: updated });
    }

    // 5B. Excluir todos os tamanhos de uma cor (Card completo)
    if (action === 'DELETE_COLOR_GROUP') {
      const { artworkCode, productModelId, colorCode } = body;
      const current = await readGridItems();
      const updated = current.filter(
        (it) =>
          !(
            it.artworkCode === artworkCode &&
            it.productModelId === productModelId &&
            it.colorCode === colorCode
          )
      );
      await saveGridItems(updated);
      return NextResponse.json({ success: true, items: updated });
    }

    // 6. Salvar Prompt de Escrita (chaves editadas + chaves extras + prompt compilado) no PostgreSQL
    if (action === 'SAVE_WRITING_PROMPT') {
      const artworkCode = String(body?.artworkCode || 'OP01').trim().toUpperCase();
      const payload: SavedWritingPrompt = {
        artworkCode,
        artworkTitle: String(body?.artworkTitle || ''),
        artType: String(body?.artType || 'GEOMETRIC'),
        writingMatrix: body?.writingMatrix || {},
        disabledKeys: Array.isArray(body?.disabledKeys) ? body.disabledKeys : [],
        customKeys: Array.isArray(body?.customKeys) ? body.customKeys : [],
        compiledPrompt: String(body?.compiledPrompt || ''),
        savedAt: new Date().toISOString(),
      };
      const promptJsonStr = JSON.stringify(payload);
      const sha256 = crypto.createHash('sha256').update(promptJsonStr).digest('hex');

      const map = { ...(await readWritingPromptsMap()) };
      map[artworkCode] = { ...payload, sha256 };

      await prisma.siteSettings.upsert({
        where: { config_key: WRITING_PROMPTS_KEY },
        update: { config_value: map as any },
        create: { config_key: WRITING_PROMPTS_KEY, config_value: map as any },
      });

      const savedPrompts = listSavedWritingPrompts(map);

      return NextResponse.json({
        success: true,
        sha256,
        savedAt: payload.savedAt,
        savedPrompts,
        message: `Prompt de Escrita (${artworkCode}) salvo no banco de dados.`,
      });
    }

    // 6B. Excluir um Prompt de Escrita salvo
    if (action === 'DELETE_WRITING_PROMPT') {
      const artworkCode = String(body?.artworkCode || '').trim().toUpperCase();
      if (!artworkCode) {
        return NextResponse.json(
          { success: false, error: 'Informe o código do Prompt de Escrita para excluir.' },
          { status: 400 }
        );
      }
      const map = { ...(await readWritingPromptsMap()) };
      delete map[artworkCode];

      await prisma.siteSettings.upsert({
        where: { config_key: WRITING_PROMPTS_KEY },
        update: { config_value: map as any },
        create: { config_key: WRITING_PROMPTS_KEY, config_value: map as any },
      });

      const savedPrompts = listSavedWritingPrompts(map);

      return NextResponse.json({
        success: true,
        savedPrompts,
        message: `Prompt de Escrita (${artworkCode}) excluído.`,
      });
    }

    // 7. Salvar Arte Aplicada (Camisa completa do AvaMockupStudio — limite 10 ativas + auto-arquivamento)
    if (action === 'SAVE_APPLIED_MOCKUP') {
      const preset = body?.preset;
      if (!preset || typeof preset !== 'object') {
        return NextResponse.json({ success: false, error: 'Dados da Arte Aplicada inválidos.' }, { status: 400 });
      }

      const stage: 'intermediate' | 'final' | 'applied' =
        preset.stage === 'intermediate'
          ? 'intermediate'
          : preset.stage === 'applied'
            ? 'applied'
            : 'final';

      let previewThumbUrl: string | undefined =
        typeof preset.previewThumbUrl === 'string' ? preset.previewThumbUrl : undefined;

      const thumbDataUrl = typeof body?.previewThumbDataUrl === 'string' ? body.previewThumbDataUrl : '';
      if (thumbDataUrl.startsWith('data:image/')) {
        const match = thumbDataUrl.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
        if (match) {
          const buf = Buffer.from(match[2], 'base64');
          const shortHash = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 10);
          const codeSlug = String(preset.artworkCode || 'AVA')
            .toLowerCase()
            .replace(/[^a-z0-9_-]/g, '')
            .slice(0, 16);
          const stageFolder =
            stage === 'intermediate'
              ? '02-intermediaria'
              : stage === 'applied'
                ? '04-aplicada'
                : '03-final';
          const stagePrefix =
            stage === 'intermediate'
              ? 'intermediaria'
              : stage === 'applied'
                ? 'aplicada'
                : 'final';
          const filename = `${stagePrefix}_${codeSlug}_${Date.now()}_${shortHash}.png`;
          const uploadedThumb = await uploadMediaToStorage({
            storeId: 'ava',
            folder: stageFolder,
            filename,
            buffer: buf,
            contentType: 'image/png',
            visibility: 'public',
          });
          previewThumbUrl = uploadedThumb.url;
        }
      }

      const now = new Date().toISOString();
      const newEntry: SavedAppliedMockup = {
        id: String(preset.id || `mockup-${stage}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`),
        name: String(preset.name || `${preset.artworkTitle || 'Camisa'} · ${preset.previewColorName || ''}`).trim().slice(0, 100),
        artworkId: String(preset.artworkId || ''),
        artworkCode: String(preset.artworkCode || 'OP01'),
        artworkTitle: String(preset.artworkTitle || 'Arte AVA'),
        artworkImageUrl: String(preset.artworkImageUrl || ''),
        supplierId: String(preset.supplierId || 'dimona_a3'),
        modelId: String(preset.modelId || 'estonada_prime_tshirt'),
        modelLabel: String(preset.modelLabel || 'Estonada Prime'),
        previewColorCode: String(preset.previewColorCode || 'PRT'),
        previewColorName: String(preset.previewColorName || 'Preto'),
        selectedColorCodes: Array.isArray(preset.selectedColorCodes) ? preset.selectedColorCodes : ['PRT'],
        selectedSizes: Array.isArray(preset.selectedSizes) ? preset.selectedSizes : ['P', 'M', 'G', 'GG'],
        activeSide: preset.activeSide === 'back' ? 'back' : 'front',
        placement: preset.placement,
        logoLayers: preset.logoLayers || { front: null, back: null },
        extraLayers:
          preset.extraLayers && typeof preset.extraLayers === 'object'
            ? {
                front: Array.isArray(preset.extraLayers.front) ? preset.extraLayers.front : [],
                back: Array.isArray(preset.extraLayers.back) ? preset.extraLayers.back : [],
              }
            : { front: [], back: [] },
        baseLayerIndexBySide:
          preset.baseLayerIndexBySide && typeof preset.baseLayerIndexBySide === 'object'
            ? {
                front: Math.max(0, Number(preset.baseLayerIndexBySide.front) || 0),
                back: Math.max(0, Number(preset.baseLayerIndexBySide.back) || 0),
              }
            : { front: 0, back: 0 },
        editorialModelId: typeof preset.editorialModelId === 'string' ? preset.editorialModelId : undefined,
        artVariantMode: preset.artVariantMode || 'AUTO',
        artColorTint: preset.artColorTint ?? null,
        artOpacity: typeof preset.artOpacity === 'number' ? Math.max(5, Math.min(100, preset.artOpacity)) : 100,
        artEdgeFrameCm: typeof preset.artEdgeFrameCm === 'number' ? Math.max(0, Math.min(4, preset.artEdgeFrameCm)) : 0,
        artEdgeFeather: typeof preset.artEdgeFeather === 'number' ? Math.max(0, Math.min(100, preset.artEdgeFeather)) : 0,
        removeLightBg: Boolean(preset.removeLightBg),
        invertDarkBgArt: Boolean(preset.invertDarkBgArt),
        previewThumbUrl,
        stage,
        savedAt: now,
      };

      const current = await readSavedMockups();
      const normStage = (m: SavedAppliedMockup): 'intermediate' | 'final' =>
        m.stage === 'intermediate' ? 'intermediate' : 'final';

      // Separa por fase (até 10 Intermediárias + até 10 Finais) sem uma empurrar a outra.
      // Em Intermediárias, cada Obra (artworkCode) mantém 1 único rascunho atualizado in-place (Auto-Save sem duplicatas).
      const replacedIntermediates =
        stage === 'intermediate' && newEntry.artworkCode
          ? current.filter(
              (m) =>
                normStage(m) === 'intermediate' &&
                m.id !== newEntry.id &&
                (m.artworkCode || '').toUpperCase() === newEntry.artworkCode.toUpperCase()
            )
          : [];
      for (const oldRep of replacedIntermediates) {
        if (oldRep.previewThumbUrl && oldRep.previewThumbUrl !== newEntry.previewThumbUrl) {
          await deleteMediaFromStorage(oldRep.previewThumbUrl);
        }
      }

      const sameStage = current.filter(
        (m) =>
          normStage(m) === stage &&
          m.id !== newEntry.id &&
          m.name.toLowerCase() !== newEntry.name.toLowerCase() &&
          !(
            stage === 'intermediate' &&
            newEntry.artworkCode &&
            (m.artworkCode || '').toUpperCase() === newEntry.artworkCode.toUpperCase()
          )
      );
      const otherStage = current.filter((m) => normStage(m) !== stage);

      const mergedSameStage = [newEntry, ...sameStage];
      let archivedCount = 0;
      const activeSameStage = mergedSameStage.slice(0, MAX_ACTIVE_SAVED_MOCKUPS);
      const overflow = mergedSameStage.slice(MAX_ACTIVE_SAVED_MOCKUPS);
      const activeList = [...activeSameStage, ...otherStage];

      for (const oldMock of overflow) {
        archivedCount++;
        try {
          await prisma.boardChatMessage.create({
            data: {
              pauta_id: 'rotacao-artes-depto07',
              author_username: 'tripoint',
              author_name: 'Tripoint — Depto 07 · Marketing de Produto',
              subject: `[📁 ARTES] Camisa Aplicada: ${oldMock.name} (${oldMock.artworkCode}) — Arquivada (limite 10)`,
              content: `Camisa aplicada "${oldMock.name}" (${oldMock.modelLabel} · ${oldMock.previewColorName}) arquivada automaticamente ao atingir o limite de ${MAX_ACTIVE_SAVED_MOCKUPS} camisas ativas no Studio.`,
              recipients: ['TODOS'],
              copy_sender: true,
              attachment_name: oldMock.previewThumbUrl ? `${oldMock.artworkCode}_${oldMock.previewColorCode}.png` : undefined,
              attachment_url: oldMock.previewThumbUrl || undefined,
              attachment_mime: oldMock.previewThumbUrl ? 'image/png' : undefined,
              is_system_porteiro: false,
            },
          });
        } catch (archErr) {
          console.warn('[SAVE_APPLIED_MOCKUP] Aviso ao arquivar camisa excedente:', archErr);
        }
      }

      await writeSavedMockups(activeList);

      const stageLabel = stage === 'intermediate' ? 'Arte Intermediária' : 'Arte Final';
      return NextResponse.json({
        success: true,
        savedMockup: newEntry,
        savedMockups: activeList,
        archivedCount,
        message:
          archivedCount > 0
            ? `${stageLabel} "${newEntry.name}" salva (${activeSameStage.length}/${MAX_ACTIVE_SAVED_MOCKUPS}). ${archivedCount} mais antiga enviada para Central de Arquivos > Artes.`
            : `${stageLabel} "${newEntry.name}" salva (${activeSameStage.length}/${MAX_ACTIVE_SAVED_MOCKUPS}).`,
      });
    }

    // 8. Excluir Arte Aplicada da lista do Studio
    if (action === 'DELETE_APPLIED_MOCKUP') {
      const id = String(body?.id || '').trim();
      const current = await readSavedMockups();
      const target = current.find((m) => m.id === id);
      const next = current.filter((m) => m.id !== id);
      if (target?.previewThumbUrl) {
        await deleteMediaFromStorage(target.previewThumbUrl);
      }
      await writeSavedMockups(next);
      return NextResponse.json({
        success: true,
        savedMockups: next,
        message: target ? `Camisa "${target.name}" excluída.` : 'Camisa excluída.',
      });
    }

    // 9. Excluir Pasta Automática da Biblioteca de Mídias (e limpar links R2 vinculados)
    if (action === 'DELETE_MEDIA_LIBRARY_FOLDER') {
      const folderId = String(body?.folderId || '').trim();
      if (!folderId) {
        return NextResponse.json({ success: false, error: 'folderId obrigatório.' }, { status: 400 });
      }
      const row = await prisma.siteSettings.findUnique({
        where: { config_key: MEDIA_LIBRARY_KEY },
      });
      const current: CollectionMediaFolderEntry[] = Array.isArray(row?.config_value)
        ? (row.config_value as unknown as CollectionMediaFolderEntry[])
        : [];
      const target = current.find((f) => f.id === folderId);
      const next = current.filter((f) => f.id !== folderId);

      if (target) {
        const urls = new Set<string>([
          ...(target.subfolders.atelier.assets || []).map((a) => a.url),
          ...(target.subfolders.vitrine.assets || []).map((a) => a.url),
          ...(target.subfolders.producao.assets || []).map((a) => a.url),
        ]);
        for (const u of urls) {
          await deleteMediaFromStorage(u);
        }
      }

      await prisma.siteSettings.upsert({
        where: { config_key: MEDIA_LIBRARY_KEY },
        update: { config_value: next as any },
        create: { config_key: MEDIA_LIBRARY_KEY, config_value: next as any },
      });

      return NextResponse.json({
        success: true,
        folders: next,
        message: target ? `Pasta "${target.folderName}" excluída da Biblioteca.` : 'Pasta excluída.',
      });
    }

    // 9B. Excluir 1 imagem individual dentro de uma subpasta da Biblioteca de Mídias
    if (action === 'DELETE_MEDIA_LIBRARY_ASSET') {
      const folderId = String(body?.folderId || '').trim();
      const subtab = String(body?.subtab || '').trim() as 'atelier' | 'vitrine' | 'producao';
      const assetUrl = String(body?.assetUrl || '').trim();
      if (!folderId || !assetUrl || !['atelier', 'vitrine', 'producao'].includes(subtab)) {
        return NextResponse.json({ success: false, error: 'Parâmetros inválidos para exclusão.' }, { status: 400 });
      }

      const row = await prisma.siteSettings.findUnique({
        where: { config_key: MEDIA_LIBRARY_KEY },
      });
      const current: CollectionMediaFolderEntry[] = Array.isArray(row?.config_value)
        ? (row.config_value as unknown as CollectionMediaFolderEntry[])
        : [];

      const next = current.map((f) => {
        if (f.id !== folderId) return f;
        return {
          ...f,
          subfolders: {
            ...f.subfolders,
            [subtab]: {
              ...f.subfolders[subtab],
              assets: (f.subfolders[subtab].assets || []).filter((a: any) => a.url !== assetUrl),
            },
          },
        };
      });

      // Só apaga do Cloudflare R2 se nenhuma outra subpasta/pasta ainda referenciar essa mesma URL
      const stillReferenced = next.some(
        (f) =>
          (f.subfolders.atelier.assets || []).some((a) => a.url === assetUrl) ||
          (f.subfolders.vitrine.assets || []).some((a) => a.url === assetUrl) ||
          (f.subfolders.producao.assets || []).some((a) => a.url === assetUrl)
      );
      if (!stillReferenced) {
        await deleteMediaFromStorage(assetUrl);
      }

      await prisma.siteSettings.upsert({
        where: { config_key: MEDIA_LIBRARY_KEY },
        update: { config_value: next as any },
        create: { config_key: MEDIA_LIBRARY_KEY, config_value: next as any },
      });

      return NextResponse.json({
        success: true,
        folders: next,
        message: 'Imagem excluída da subpasta.',
      });
    }

    // 10. Limpar toda a Grade Técnica (SKUs + Pastas espelho + arquivos R2 vinculados)
    if (action === 'CLEAR_GRID_ITEMS') {
      const current = await readGridItems();
      const urls = new Set<string>();
      for (const it of current) {
        for (const u of [
          it.designFrontUrl,
          it.designBackUrl,
          it.mockupFrontUrl,
          it.mockupBackUrl,
          it.mockupFront1x1Url,
          it.mockupBack1x1Url,
          it.artisticFront9x16Url,
          it.artisticFront1x1Url,
          it.artisticBack9x16Url,
          it.artisticBack1x1Url,
          it.quadro1x1Url,
          it.vitrineMockupUrl,
          it.lookbookUrl,
          it.lookbook1x1Url,
        ]) {
          if (u) urls.add(u);
        }
      }
      for (const u of urls) {
        await deleteMediaFromStorage(u);
      }

      await prisma.siteSettings.upsert({
        where: { config_key: PRODUCT_GRID_KEY },
        update: { config_value: [] as any },
        create: { config_key: PRODUCT_GRID_KEY, config_value: [] as any },
      });
      await prisma.siteSettings.upsert({
        where: { config_key: MEDIA_LIBRARY_KEY },
        update: { config_value: [] as any },
        create: { config_key: MEDIA_LIBRARY_KEY, config_value: [] as any },
      });

      return NextResponse.json({
        success: true,
        items: [],
        message: `Grade limpa (${current.length} SKUs removidos).`,
      });
    }

    // 11. Zerar Coleção Selecionada OU Zerar Tudo (Todas as Coleções + Studio + Cloudflare R2 -> A001)
    if (action === 'RESET_ALL_STUDIO') {
      const targetCollectionId =
        typeof body?.collectionId === 'string' && body.collectionId.trim() && body.collectionId !== 'Todos'
          ? body.collectionId.trim()
          : null;
      const targetCollectionName =
        typeof body?.collectionName === 'string' ? body.collectionName.trim() : '';

      const unlinkAssetLocalFile = (fileUrl: string) => {
        const candidates: string[] = [];
        if (fileUrl.startsWith('/api/media/')) {
          const name = path.basename(decodeURIComponent(fileUrl.slice('/api/media/'.length)));
          candidates.push(path.join(MEDIA_DIR, name));
          candidates.push(path.join(process.cwd(), 'public', 'uploads', name));
        } else if (fileUrl.startsWith('/uploads/')) {
          const name = path.basename(decodeURIComponent(fileUrl.slice('/uploads/'.length)));
          candidates.push(path.join(process.cwd(), 'public', 'uploads', name));
          candidates.push(path.join(MEDIA_DIR, name));
        }
        for (const p of candidates) {
          try {
            if (fs.existsSync(p)) fs.unlinkSync(p);
          } catch {
            // ignora arquivo já removido
          }
        }
      };

      // MODO 1: Zerar apenas a Coleção selecionada
      if (targetCollectionId) {
        const colAssets = await prisma.mediaAsset.findMany({
          where: { collection_id: targetCollectionId },
        });
        for (const asset of colAssets) {
          unlinkAssetLocalFile(asset.file_url);
          await deleteMediaFromStorage(asset.file_url);
        }
        const deletedMedia = await prisma.mediaAsset.deleteMany({
          where: { collection_id: targetCollectionId },
        });

        // Remove também pastas espelho e SKUs da Grade que pertençam a essa coleção
        const targetNorm = targetCollectionName.toLowerCase();
        const mediaLibRow = await prisma.siteSettings.findUnique({
          where: { config_key: MEDIA_LIBRARY_KEY },
        });
        const currentFolders: CollectionMediaFolderEntry[] = Array.isArray(mediaLibRow?.config_value)
          ? (mediaLibRow.config_value as unknown as CollectionMediaFolderEntry[])
          : [];
        const remainingFolders = targetNorm
          ? currentFolders.filter((f) => (f.collectionName || '').trim().toLowerCase() !== targetNorm)
          : currentFolders;

        if (remainingFolders.length !== currentFolders.length) {
          const removedFolders = currentFolders.filter(
            (f) => (f.collectionName || '').trim().toLowerCase() === targetNorm
          );
          for (const rf of removedFolders) {
            for (const a of [
              ...(rf.subfolders.atelier.assets || []),
              ...(rf.subfolders.vitrine.assets || []),
              ...(rf.subfolders.producao.assets || []),
            ]) {
              if (a.url) await deleteMediaFromStorage(a.url);
            }
          }
          await prisma.siteSettings.upsert({
            where: { config_key: MEDIA_LIBRARY_KEY },
            update: { config_value: remainingFolders as any },
            create: { config_key: MEDIA_LIBRARY_KEY, config_value: remainingFolders as any },
          });

          const currentGrid = await readGridItems();
          const remainingGrid = currentGrid.filter(
            (it) => (it.collectionName || '').trim().toLowerCase() !== targetNorm
          );
          await prisma.siteSettings.upsert({
            where: { config_key: PRODUCT_GRID_KEY },
            update: { config_value: remainingGrid as any },
            create: { config_key: PRODUCT_GRID_KEY, config_value: remainingGrid as any },
          });
        }

        return NextResponse.json({
          success: true,
          scope: 'collection',
          deletedAssetsCount: deletedMedia.count,
          folders: remainingFolders,
          message: `Coleção "${targetCollectionName || targetCollectionId}" zerada (${deletedMedia.count} mídia(s) removida(s)).`,
        });
      }

      // MODO 2: "Todas as Coleções" — Zera APENAS Grades + Biblioteca de Mídias + R2 (05-grade / 04-grade)
      // PRESERVA 100% intactas as Artes da Bandeja do Studio (01-inicial, 02-intermediaria, 03-final, 04-aplicada), Prompts e Códigos (A00X)!
      const allAssets = await prisma.mediaAsset.findMany();
      for (const asset of allAssets) {
        unlinkAssetLocalFile(asset.file_url);
        await deleteMediaFromStorage(asset.file_url);
      }
      const deletedAllMedia = await prisma.mediaAsset.deleteMany({});

      const r2Grade5 = await purgeStoreMediaFromR2('ava', '05-grade');
      const r2Grade4Legacy = await purgeStoreMediaFromR2('ava', '04-grade');
      const r2PublicDeleted = r2Grade5.publicDeleted + r2Grade4Legacy.publicDeleted;
      const r2PrivateDeleted = r2Grade5.privateDeleted + r2Grade4Legacy.privateDeleted;

      let localRemoved = 0;
      if (fs.existsSync(MEDIA_DIR)) {
        for (const entry of fs.readdirSync(MEDIA_DIR, { withFileTypes: true })) {
          const full = path.join(MEDIA_DIR, entry.name);
          if (entry.isDirectory()) {
            continue;
          }
          // Remove apenas arquivos de Grade/Mockups gerados, preservando artes da bandeja (art/applied/typo)
          if (/^(mock|artistic|design|quadro|lookbook|grid)/i.test(entry.name)) {
            try {
              fs.unlinkSync(full);
              localRemoved++;
            } catch {
              // ignora arquivo em uso
            }
          }
        }
      }

      const resets: Array<[string, any]> = [
        [PRODUCT_GRID_KEY, []],
        [MEDIA_LIBRARY_KEY, []],
      ];
      for (const [key, val] of resets) {
        await prisma.siteSettings.upsert({
          where: { config_key: key },
          update: { config_value: val },
          create: { config_key: key, config_value: val },
        });
      }

      return NextResponse.json({
        success: true,
        scope: 'all',
        deletedAssetsCount: deletedAllMedia.count,
        r2PublicDeleted,
        r2PrivateDeleted,
        localRemoved,
        folders: [],
        message: `Grades e Biblioteca zeradas! (${deletedAllMedia.count} mídia(s), ${r2PublicDeleted + r2PrivateDeleted} no R2). Artes da Bandeja do Studio preservadas.`,
      });
    }

    // 12. Enviar Pasta da Grade diretamente para a Vitrine (Cria ou Atualiza Card completo com Bolinhas de Cores)
    if (action === 'PUBLISH_FOLDER_TO_VITRINE') {
      const folderId = String(body?.folderId || '').trim();
      const style: 'artistic' | 'technical' =
        body?.style === 'technical' ? 'technical' : 'artistic';
      const requestedCollectionId =
        typeof body?.collectionId === 'string' && body.collectionId.trim() && body.collectionId !== 'Todos'
          ? body.collectionId.trim()
          : null;

      if (!folderId) {
        return NextResponse.json({ success: false, error: 'folderId é obrigatório.' }, { status: 400 });
      }

      const libRow = await prisma.siteSettings.findUnique({
        where: { config_key: MEDIA_LIBRARY_KEY },
      });
      const folders: CollectionMediaFolderEntry[] = Array.isArray(libRow?.config_value)
        ? (libRow.config_value as unknown as CollectionMediaFolderEntry[])
        : [];
      const folder = folders.find((f) => f.id === folderId);
      if (!folder) {
        return NextResponse.json({ success: false, error: 'Pasta da Grade não encontrada.' }, { status: 404 });
      }

      const cardData = folder.subfolders.vitrine.cardData;
      const vitrineAssets = folder.subfolders.vitrine.assets || [];
      const producaoAssets = folder.subfolders.producao.assets || [];

      // Resolve a coleção de destino no PostgreSQL
      let targetCollectionId = requestedCollectionId;
      if (!targetCollectionId) {
        const allCols = await prisma.collection.findMany({ orderBy: { created_at: 'desc' } });
        const byName = allCols.find(
          (c) => c.name.trim().toLowerCase() === (folder.collectionName || '').trim().toLowerCase()
        );
        if (byName) {
          targetCollectionId = byName.id;
        } else {
          const activeRow = await prisma.siteSettings.findUnique({
            where: { config_key: 'active_collection' },
          });
          targetCollectionId = (activeRow?.config_value as any)?.collection_id || allCols[0]?.id || null;
        }
      }

      const preferTechnical = style === 'technical';
      const orderedUrls: string[] = [];
      const pushUrl = (u?: string) => {
        if (!u) return;
        const clean = u.trim();
        if (clean && !orderedUrls.includes(clean)) orderedUrls.push(clean);
      };

      const sameStyle = vitrineAssets.filter((a) => {
        const low = a.url.toLowerCase();
        if (low.includes('quadro_')) return false;
        return preferTechnical ? low.includes('mock_') : low.includes('artistic_');
      });
      const otherStyle = vitrineAssets.filter((a) => {
        const low = a.url.toLowerCase();
        if (low.includes('quadro_')) return false;
        return preferTechnical ? low.includes('artistic_') : low.includes('mock_');
      });
      const quadroAssets = vitrineAssets.filter((a) => a.url.toLowerCase().includes('quadro_'));

      // Ordenação: 1) Frente/Costas 3:4 (ou 9:16 em grades antigas) do estilo escolhido; 2) 1:1 do estilo escolhido; 3) 1:1 do outro estilo; 4) Quadro A3
      const sameStyle3x4 = sameStyle.filter((x) => x.format === '3:4');
      const sameStyleCard = sameStyle3x4.length > 0 ? sameStyle3x4 : sameStyle.filter((x) => x.format === '9:16');
      for (const a of sameStyleCard) pushUrl(a.url);
      for (const a of sameStyle.filter((x) => x.format === '1:1')) pushUrl(a.url);
      for (const a of otherStyle.filter((x) => x.format === '1:1')) pushUrl(a.url);
      for (const a of quadroAssets) pushUrl(a.url);

      const designFront = producaoAssets.find((a) => a.label.includes('Arte A3') && a.side === 'front')?.url;
      const designBack = producaoAssets.find((a) => a.label.includes('Arte A3') && a.side === 'back')?.url;

      const artName = (cardData.name || folder.artworkTitle || folder.artworkCode).trim();
      const artCode = (cardData.artworkCode || folder.artworkCode).trim().toUpperCase();
      const slugBase = artName
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'produto-ava';

      // Procura se já existe um card na coleção para esta Arte (por sku_master ou nome)
      const existingProducts = await prisma.product.findMany({
        where: targetCollectionId ? { collection_id: targetCollectionId } : {},
        select: { id: true, name: true, slug: true, sku_master: true },
      });
      const existing = existingProducts.find(
        (p) =>
          (p.sku_master && p.sku_master.trim().toUpperCase() === artCode) ||
          p.name.trim().toLowerCase() === artName.toLowerCase()
      );

      let productId: string;
      let productSlug: string;

      if (existing) {
        const updated = await prisma.product.update({
          where: { id: existing.id },
          data: {
            name: artName,
            sku_master: artCode,
            price: cardData.suggestedPriceBrl,
            cost_price: cardData.unitCostBrl,
            cost_baseline: cardData.unitCostBrl,
            is_price_indexed: true,
            is_active: true,
            ...(designFront ? { print_file_front_url: designFront } : {}),
            print_file_back_url: designBack || null,
          },
        });
        productId = updated.id;
        productSlug = updated.slug;
      } else {
        const lastProd = await prisma.product.findFirst({
          where: targetCollectionId ? { collection_id: targetCollectionId } : {},
          orderBy: { display_order: 'desc' },
          select: { display_order: true },
        });
        let candidateSlug = `${slugBase}-${artCode.toLowerCase()}`;
        const slugCollision = await prisma.product.findUnique({ where: { slug: candidateSlug } });
        if (slugCollision) {
          candidateSlug = `${candidateSlug}-${Date.now().toString().slice(-4)}`;
        }
        const created = await prisma.product.create({
          data: {
            name: artName,
            slug: candidateSlug,
            sku_master: artCode,
            price: cardData.suggestedPriceBrl,
            cost_price: cardData.unitCostBrl,
            cost_baseline: cardData.unitCostBrl,
            is_price_indexed: true,
            is_active: true,
            card_type: 1,
            display_order: (lastProd?.display_order ?? -1) + 1,
            collection_id: targetCollectionId,
            product_category: 'CAMISETA_ESTONADA',
            supplier_provider: 'DIMONA',
            ...(designFront ? { print_file_front_url: designFront } : {}),
            print_file_back_url: designBack || null,
          },
        });
        productId = created.id;
        productSlug = created.slug;
      }

      // Substitui imagens pela galeria ordenada da Grade
      await prisma.productImage.deleteMany({ where: { product_id: productId } });
      if (orderedUrls.length > 0) {
        await prisma.productImage.createMany({
          data: orderedUrls.map((u, idx) => ({
            product_id: productId,
            image_url: u,
            display_order: idx,
          })),
        });
      }

      // Sincroniza StockVariant exclusivamente com as cores × tamanhos selecionadas na Grade
      const selectedColors = (cardData.colors || []).map((c) => c.name).filter(Boolean);
      const selectedSizes = (cardData.sizes || []).filter(Boolean);
      if (selectedColors.length > 0 && selectedSizes.length > 0) {
        const validKeys = new Set<string>();
        for (const color of selectedColors) {
          for (const size of selectedSizes) {
            validKeys.add(`${size}::${color}`);
            await prisma.stockVariant.upsert({
              where: { product_id_size_color: { product_id: productId, size, color } },
              update: { quantity: 99 },
              create: { product_id: productId, size, color, quantity: 99 },
            });
          }
        }
        const existingVars = await prisma.stockVariant.findMany({
          where: { product_id: productId },
          include: { _count: { select: { order_items: true } } },
        });
        for (const v of existingVars) {
          if (!validKeys.has(`${v.size}::${v.color}`) && v._count.order_items === 0) {
            await prisma.stockVariant.delete({ where: { id: v.id } });
          }
        }
      }

      revalidatePath('/');
      revalidatePath(`/produtos/${productSlug}`);
      revalidatePath('/admin/grid-manager');

      return NextResponse.json({
        success: true,
        action: existing ? 'updated' : 'created',
        productId,
        productSlug,
        colorsCount: selectedColors.length,
        imagesCount: orderedUrls.length,
        message: existing
          ? `Card "${artName}" (${artCode}) atualizado na Vitrine com ${selectedColors.length} cor(es) (${preferTechnical ? 'Técnico' : 'Artístico'})!`
          : `Card "${artName}" (${artCode}) criado na Vitrine com ${selectedColors.length} cor(es) (${preferTechnical ? 'Técnico' : 'Artístico'})!`,
      });
    }

    return NextResponse.json({ success: false, error: 'Ação desconhecida.' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro ao processar Grade de Produtos.' },
      { status: 500 }
    );
  }
}
