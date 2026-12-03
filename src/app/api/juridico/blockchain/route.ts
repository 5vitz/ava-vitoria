import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { computeSha256Hex, stampSha256OnBitcoin } from '@/lib/opentimestamps';

export const dynamic = 'force-dynamic';

const BLOCKCHAIN_RECORDS_KEY = 'ava_juridico_blockchain_records_v1';

export interface BlockchainArchiveEntry {
  id: string;
  label: string;
  fileName: string;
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

export async function GET() {
  try {
    const records = await loadRecords();
    return NextResponse.json({ success: true, records });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro ao carregar registros Blockchain.' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const contentType = req.headers.get('content-type') || '';
    let label = '';
    let fileName = '';
    let sourceType: BlockchainArchiveEntry['sourceType'] = 'TEXTO_JSON';
    let sha256Hex = '';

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

      const buf = Buffer.from(await file.arrayBuffer());
      fileName = file.name || 'documento.bin';
      if (!label) label = fileName;
      sourceType = 'UPLOAD_ARQUIVO';
      sha256Hex = computeSha256Hex(buf);
    } else {
      const body = await req.json();
      const rawText = String(body.textContent || '').trim();
      const precomputedSha = String(body.sha256 || '').trim();
      label = String(body.label || 'Documento AVA Sem Limites').trim();
      fileName = String(body.fileName || `${label.replace(/[^a-zA-Z0-9_-]+/g, '_')}.json`);
      sourceType = body.sourceType === 'ATELIER_PILOT' ? 'ATELIER_PILOT' : 'TEXTO_JSON';

      if (precomputedSha && /^[a-f0-9]{64}$/i.test(precomputedSha)) {
        sha256Hex = precomputedSha.toLowerCase();
      } else if (rawText) {
        sha256Hex = computeSha256Hex(rawText);
      } else {
        return NextResponse.json(
          { success: false, error: 'Envie um arquivo, texto/JSON ou hash SHA-256 válido.' },
          { status: 400 }
        );
      }
    }

    const ots = await stampSha256OnBitcoin(sha256Hex);
    const otsFileName = fileName.endsWith('.ots') ? fileName : `${fileName}.ots`;

    const newRecord: BlockchainArchiveEntry = {
      id: `ots-${Date.now()}`,
      label,
      fileName,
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
      message: `Hash SHA-256 ancorado na Blockchain Bitcoin via OpenTimestamps (${new URL(ots.calendarUrl).hostname})! Arquivo ${otsFileName} pronto para download.`,
      record: newRecord,
      records: updated,
    });
  } catch (err: any) {
    console.error('Erro em POST /api/juridico/blockchain:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro ao registrar na Blockchain.' },
      { status: 500 }
    );
  }
}
