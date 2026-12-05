import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { prisma } from '@/lib/db';
import { ProductGridItem } from '@/lib/productGrid';

export const dynamic = 'force-dynamic';

const PRODUCT_GRID_KEY = 'ava_collection_product_grid_v1';
const MEDIA_DIR = path.join(process.cwd(), 'data', 'media-uploads');

function ensureMediaDir() {
  if (!fs.existsSync(MEDIA_DIR)) {
    fs.mkdirSync(MEDIA_DIR, { recursive: true });
  }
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

export async function GET() {
  try {
    const items = await readGridItems();

    // Lista artes geradas/salvas fisicamente em data/media-uploads/ (mais recentes primeiro)
    const savedArts: Array<{
      filename: string;
      url: string;
      sha256: string;
      createdAt: string;
    }> = [];

    if (fs.existsSync(MEDIA_DIR)) {
      const files = fs
        .readdirSync(MEDIA_DIR)
        .filter((f) => /^(art|art300dpi)_.*\.(png|jpg|jpeg|webp)$/i.test(f));

      const withStats = files
        .map((filename) => {
          const full = path.join(MEDIA_DIR, filename);
          const stat = fs.statSync(full);
          return { filename, full, mtimeMs: stat.mtimeMs };
        })
        .sort((a, b) => b.mtimeMs - a.mtimeMs)
        .slice(0, 20);

      for (const f of withStats) {
        const buf = fs.readFileSync(f.full);
        const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
        savedArts.push({
          filename: f.filename,
          url: `/api/media/${f.filename}`,
          sha256,
          createdAt: new Date(f.mtimeMs).toISOString(),
        });
      }
    }

    return NextResponse.json({ success: true, items, savedArts });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro ao carregar Grade de Produtos.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = String(body?.action || '');

    // 1. Salvar PNG/JPG/WebP no disco persistente e devolver URL pública HTTPS + SHA-256
    if (action === 'UPLOAD_MEDIA') {
      const dataUrl = String(body?.dataUrl || '');
      const prefix = String(body?.prefix || 'ava')
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '')
        .slice(0, 32);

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

      ensureMediaDir();
      const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
      const shortHash = sha256.slice(0, 10);
      const filename = `${prefix || 'ava'}_${Date.now()}_${shortHash}.${ext}`;
      fs.writeFileSync(path.join(MEDIA_DIR, filename), buffer);

      return NextResponse.json({
        success: true,
        url: `/api/media/${filename}`,
        filename,
        sha256,
        bytes: buffer.length,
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
        byAvaCode.set(item.avaCode, {
          ...existing,
          ...item,
          id: existing?.id || item.id || `grid-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          createdAt: existing?.createdAt || item.createdAt || now,
          updatedAt: now,
        });
      }

      const updated = Array.from(byAvaCode.values()).sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
      await saveGridItems(updated);

      return NextResponse.json({
        success: true,
        items: updated,
        addedCount: incoming.length,
        message: `${incoming.length} variação(ões) gravada(s) na Grade da Coleção.`,
      });
    }

    // 3. Vincular Lookbook 9:16 gerado via Magnific
    if (action === 'UPDATE_ITEM_LOOKBOOK') {
      const { avaCode, artworkCode, productModelId, colorCode, lookbookUrl } = body;
      if (!lookbookUrl) {
        return NextResponse.json({ success: false, error: 'lookbookUrl obrigatório.' }, { status: 400 });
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
          return { ...it, lookbookUrl, updatedAt: now };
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
      const payload = {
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

      const key = 'ava_writing_prompts_v1';
      const existingRow = await prisma.siteSettings.findUnique({ where: { config_key: key } });
      const map =
        existingRow?.config_value && typeof existingRow.config_value === 'object'
          ? { ...(existingRow.config_value as Record<string, any>) }
          : {};
      map[artworkCode] = { ...payload, sha256 };

      await prisma.siteSettings.upsert({
        where: { config_key: key },
        update: { config_value: map as any },
        create: { config_key: key, config_value: map as any },
      });

      return NextResponse.json({
        success: true,
        sha256,
        savedAt: payload.savedAt,
        message: `Prompt de Escrita (${artworkCode}) salvo no banco de dados.`,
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
