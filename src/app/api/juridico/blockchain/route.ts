import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { prisma } from '@/lib/db';
import { computeSha256Hex, stampSha256OnBitcoin } from '@/lib/opentimestamps';
import { requireAdminSession } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

const BLOCKCHAIN_RECORDS_KEY = 'ava_juridico_blockchain_records_v1';
const VAULT_DIR = path.join(process.cwd(), 'public', 'uploads', 'blockchain_vault');
const MAX_DB_INLINE_BYTES = 2 * 1024 * 1024; // Até 2 MB guarda também inline no PostgreSQL

export interface BlockchainArchiveEntry {
  id: string;
  label: string;
  fileName: string;
  originalMime: string;
  originalSizeBytes: number;
  originalStoredPath?: string;
  originalBase64?: string;
  imageUrl?: string;
  imageSha256?: string;
  sourceType: 'ATELIER_PILOT' | 'UPLOAD_ARQUIVO' | 'TEXTO_JSON';
  sha256: string;
  blockchainTxId: string;
  calendarUrl: string;
  otsFileName: string;
  otsBase64: string;
  otsSizeBytes: number;
  stampedAt: string;
  verifyUrl: string;
}

async function loadRecords(): Promise<BlockchainArchiveEntry[]> {
  const row = await prisma.siteSettings.findUnique({
    where: { config_key: BLOCKCHAIN_RECORDS_KEY },
  });
  if (!row || !Array.isArray(row.config_value)) return [];
  return row.config_value as unknown as BlockchainArchiveEntry[];
}

async function saveRecords(records: BlockchainArchiveEntry[]): Promise<void> {
  await prisma.siteSettings.upsert({
    where: { config_key: BLOCKCHAIN_RECORDS_KEY },
    update: { config_value: records as any },
    create: { config_key: BLOCKCHAIN_RECORDS_KEY, config_value: records as any },
  });
}

function stripHeavyInlineForList(records: BlockchainArchiveEntry[]) {
  return records.map(({ originalBase64, ...rest }) => ({
    ...rest,
    hasOriginalStored: Boolean(originalBase64 || rest.originalStoredPath),
  }));
}

export async function GET(req: Request) {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;
  try {
    const { searchParams } = new URL(req.url);
    const downloadId = searchParams.get('downloadId');
    const type = searchParams.get('type') || 'ots';

    const records = await loadRecords();

    if (downloadId) {
      const rec = records.find((r) => r.id === downloadId);
      if (!rec) {
        return NextResponse.json({ success: false, error: 'Registro não encontrado.' }, { status: 404 });
      }

      if (type === 'original') {
        let fileBuf: Buffer | null = null;
        if (rec.originalBase64) {
          fileBuf = Buffer.from(rec.originalBase64, 'base64');
        } else if (rec.originalStoredPath && fs.existsSync(rec.originalStoredPath)) {
          fileBuf = fs.readFileSync(rec.originalStoredPath);
        }
        if (!fileBuf) {
          return NextResponse.json(
            { success: false, error: 'Arquivo original não disponível para este registro antigo.' },
            { status: 404 }
          );
        }
        return new NextResponse(new Uint8Array(fileBuf), {
          status: 200,
          headers: {
            'Content-Type': rec.originalMime || 'application/octet-stream',
            'Content-Disposition': `attachment; filename="${rec.fileName}"`,
          },
        });
      }

      const otsBuf = Buffer.from(rec.otsBase64, 'base64');
      return new NextResponse(new Uint8Array(otsBuf), {
        status: 200,
        headers: {
          'Content-Type': 'application/octet-stream',
          'Content-Disposition': `attachment; filename="${rec.otsFileName}"`,
        },
      });
    }

    return NextResponse.json({ success: true, records: stripHeavyInlineForList(records) });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro ao carregar registros Blockchain.' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;
  try {
    const contentType = req.headers.get('content-type') || '';
    let label = '';
    let fileName = '';
    let originalMime = 'application/octet-stream';
    let originalBuffer: Buffer | null = null;
    let sourceType: BlockchainArchiveEntry['sourceType'] = 'TEXTO_JSON';
    let sha256Hex = '';
    let imageUrl: string | undefined;
    let imageSha256: string | undefined;

    if (contentType.includes('multipart/form-data')) {
      const form = await req.formData();
      const file = form.get('file') as File | null;
      label = String(form.get('label') || '').trim();

      if (!file) {
        return NextResponse.json(
          { success: false, error: 'Nenhum arquivo enviado para registro.' },
          { status: 400 }
        );
      }

      originalBuffer = Buffer.from(await file.arrayBuffer());
      fileName = (file.name || 'documento.bin').replace(/[^a-zA-Z0-9._-]+/g, '_');
      originalMime = file.type || 'application/octet-stream';
      if (!label) label = file.name || fileName;
      sourceType = 'UPLOAD_ARQUIVO';
      sha256Hex = computeSha256Hex(originalBuffer);
    } else {
      const body = await req.json();
      const rawText = String(body.textContent || '').trim();
      const precomputedSha = String(body.sha256 || '').trim();
      if (typeof body.imageUrl === 'string' && body.imageUrl.trim()) {
        imageUrl = body.imageUrl.trim();
      }
      if (typeof body.imageSha256 === 'string' && /^[a-f0-9]{64}$/i.test(body.imageSha256.trim())) {
        imageSha256 = body.imageSha256.trim().toLowerCase();
      }
      label = String(body.label || 'Documento AVA Sem Limites').trim();
      const safeBase = label.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 60) || 'documento';
      const isJsonLike = rawText.startsWith('{') || rawText.startsWith('[');
      fileName = String(body.fileName || `${safeBase}.${isJsonLike ? 'json' : 'txt'}`);
      originalMime = isJsonLike ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8';
      sourceType = body.sourceType === 'ATELIER_PILOT' ? 'ATELIER_PILOT' : 'TEXTO_JSON';

      if (rawText) {
        originalBuffer = Buffer.from(rawText, 'utf-8');
        sha256Hex = computeSha256Hex(originalBuffer);
      } else if (precomputedSha && /^[a-f0-9]{64}$/i.test(precomputedSha)) {
        sha256Hex = precomputedSha.toLowerCase();
      } else {
        return NextResponse.json(
          { success: false, error: 'Envie um arquivo, texto/JSON ou hash SHA-256 válido.' },
          { status: 400 }
        );
      }
    }

    // 1. Ancorar SHA-256 na Blockchain Bitcoin (OpenTimestamps)
    const ots = await stampSha256OnBitcoin(sha256Hex);
    const id = `ots-${Date.now()}`;
    const otsFileName = fileName.endsWith('.ots') ? fileName : `${fileName}.ots`;

    // 2. Gravar o arquivo original bit-a-bit no cofre em disco + inline no BD (se <= 2 MB)
    let originalStoredPath: string | undefined;
    let originalBase64: string | undefined;
    const originalSizeBytes = originalBuffer ? originalBuffer.length : 0;

    if (originalBuffer) {
      try {
        if (!fs.existsSync(VAULT_DIR)) {
          fs.mkdirSync(VAULT_DIR, { recursive: true });
        }
        const diskPath = path.join(VAULT_DIR, `${id}_${fileName}`);
        fs.writeFileSync(diskPath, originalBuffer);
        originalStoredPath = diskPath;
      } catch {
        // Fallback para armazenamento inline no PostgreSQL
      }

      if (originalBuffer.length <= MAX_DB_INLINE_BYTES) {
        originalBase64 = originalBuffer.toString('base64');
      }
    }

    const newRecord: BlockchainArchiveEntry = {
      id,
      label,
      fileName,
      originalMime,
      originalSizeBytes,
      originalStoredPath,
      originalBase64,
      imageUrl,
      imageSha256,
      sourceType,
      sha256: ots.sha256,
      blockchainTxId: ots.blockchainTxId,
      calendarUrl: ots.calendarUrl,
      otsFileName,
      otsBase64: ots.otsBase64,
      otsSizeBytes: ots.otsSizeBytes,
      stampedAt: ots.stampedAt,
      verifyUrl: ots.verifyUrl,
    };

    const existing = await loadRecords();
    const updated = [newRecord, ...existing].slice(0, 100);
    await saveRecords(updated);

    return NextResponse.json({
      success: true,
      message: `Arquivo original salvo e hash SHA-256 ancorado na Blockchain Bitcoin (${new URL(ots.calendarUrl).hostname})!`,
      record: { ...newRecord, originalBase64: undefined, hasOriginalStored: Boolean(originalBuffer) },
      records: stripHeavyInlineForList(updated),
    });
  } catch (err: any) {
    console.error('Erro em POST /api/juridico/blockchain:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro ao registrar na Blockchain.' },
      { status: 500 }
    );
  }
}
