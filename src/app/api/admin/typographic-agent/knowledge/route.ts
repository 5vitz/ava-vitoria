import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import {
  loadTypographicKnowledgeBase,
  saveTypographicKnowledgeBase,
  type ApprovedPhraseEntry,
} from '@/lib/typographicKnowledge';
import { requireAdminSession } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

const GEMINI_VISION_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3-flash-preview'];

async function callGeminiVisionBatch(
  apiKey: string,
  images: Array<{ label: string; mimeType: string; base64: string }>
): Promise<string> {
  const parts: Array<Record<string, unknown>> = [
    {
      text: `Você está analisando registros históricos reais do Mural "/sobre-nos" da marca AVA Sem Limites (Vitória-ES, mais de 20 anos de história nas ruas, música, skate, arte independente e comunidade).
Observe cuidadosamente este lote de imagens (${images.map((i) => i.label).join(', ')}).
Extraia de forma objetiva e rica em português do Brasil:
1. Frases, palavras, cartazes, tipografias ou estampas antigas visíveis nas imagens (se houver).
2. Cenas, atmosferas, elementos culturais (skate, música, rua, praia, amizade, eventos, Vitória/ES).
3. Sentimentos, símbolos e códigos de comportamento que revelam a filosofia real da AVA.
Responda em tópicos concisos e densos, sem inventar o que não está visível.`,
    },
  ];

  for (const img of images) {
    parts.push({
      inlineData: {
        mimeType: img.mimeType,
        data: img.base64,
      },
    });
  }

  let lastError = 'Falha ao consultar Gemini Vision';
  for (const model of GEMINI_VISION_MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts }],
            generationConfig: { temperature: 0.35, maxOutputTokens: 900 },
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        lastError = data?.error?.message || `HTTP ${res.status}`;
        continue;
      }
      const text =
        data?.candidates?.[0]?.content?.parts
          ?.map((p: { text?: string }) => p.text || '')
          .join('\n')
          .trim() || '';
      if (text) return text;
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }
  throw new Error(lastError);
}

async function consolidateMuralSummaries(apiKey: string, batchNotes: string[]): Promise<string> {
  const prompt = `Abaixo estão anotações visuais extraídas dos registros históricos do Mural "/sobre-nos" da marca AVA Sem Limites (Vitória-ES, 20+ anos).
Consolide tudo em um Dossiê Vivo de Memória da Marca (máximo 450 palavras, em português do Brasil), organizado em:
- **Memórias & Cenas Reais do Mural**
- **Vocabulário, Frases & Estética Histórica Detectada**
- **DNA Emocional & Filosófico para Inspirar Frases da Nova Era**

Anotações dos lotes:
${batchNotes.map((n, i) => `### Lote ${i + 1}\n${n}`).join('\n\n')}`;

  for (const model of GEMINI_VISION_MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.4, maxOutputTokens: 1100 },
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) continue;
      const text =
        data?.candidates?.[0]?.content?.parts
          ?.map((p: { text?: string }) => p.text || '')
          .join('\n')
          .trim() || '';
      if (text) return text;
    } catch {
      // tenta próximo modelo
    }
  }
  return batchNotes.join('\n\n');
}

export async function GET() {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;
  const kb = await loadTypographicKnowledgeBase();
  return NextResponse.json({ success: true, knowledge: kb });
}

export async function PUT(req: Request) {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;
  try {
    const body = await req.json();
    const updated = await saveTypographicKnowledgeBase({
      brandHistory: typeof body.brandHistory === 'string' ? body.brandHistory : undefined,
      philosophyPillars: typeof body.philosophyPillars === 'string' ? body.philosophyPillars : undefined,
      antiPhilosophy: typeof body.antiPhilosophy === 'string' ? body.antiPhilosophy : undefined,
      muralIndexSummary: typeof body.muralIndexSummary === 'string' ? body.muralIndexSummary : undefined,
      collectionNotes: typeof body.collectionNotes === 'string' ? body.collectionNotes : undefined,
      approvedPhrases: Array.isArray(body.approvedPhrases)
        ? (body.approvedPhrases as ApprovedPhraseEntry[])
        : undefined,
    });
    return NextResponse.json({ success: true, knowledge: updated });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Erro ao salvar Base de Conhecimento.' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;
  try {
    const body = await req.json();
    if (body?.action === 'APPROVE_PHRASE') {
      const current = await loadTypographicKnowledgeBase();
      const entry: ApprovedPhraseEntry = {
        id: `phrase_${Date.now()}`,
        frontText: String(body.frontText || '').trim(),
        backText: String(body.backText || '').trim(),
        rationale: String(body.rationale || '').trim(),
        collectionName: String(body.collectionName || 'Coleção Atual').trim(),
        createdAt: new Date().toISOString(),
      };
      const updated = await saveTypographicKnowledgeBase({
        approvedPhrases: [entry, ...current.approvedPhrases],
      });
      return NextResponse.json({ success: true, knowledge: updated, entry });
    }

    if (body?.action === 'DELETE_PHRASE') {
      const phraseId = String(body.id || '').trim();
      const current = await loadTypographicKnowledgeBase();
      const updated = await saveTypographicKnowledgeBase({
        approvedPhrases: current.approvedPhrases.filter((p) => p.id !== phraseId),
      });
      return NextResponse.json({ success: true, knowledge: updated });
    }

    if (body?.action !== 'INDEX_MURAL') {
      return NextResponse.json({ success: false, error: 'Ação inválida.' }, { status: 400 });
    }

    const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
    if (!apiKey) {
      return NextResponse.json(
        { success: false, error: 'GEMINI_API_KEY não configurada no servidor.' },
        { status: 500 }
      );
    }

    const muralDir = path.join(process.cwd(), 'public', 'imagens', 'mural');
    const files: Array<{ label: string; fullPath: string }> = [];
    for (let i = 1; i <= 32; i++) {
      const candidate = path.join(muralDir, `mural_${i}.png`);
      if (fs.existsSync(candidate)) {
        files.push({ label: `mural_${i}.png`, fullPath: candidate });
      }
    }

    if (files.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Nenhuma imagem encontrada em public/imagens/mural/.' },
        { status: 404 }
      );
    }

    // Processa em 4 lotes de 8 imagens para manter payload enxuto e estável
    const batchSize = 8;
    const batchNotes: string[] = [];
    for (let start = 0; start < files.length; start += batchSize) {
      const slice = files.slice(start, start + batchSize);
      const encoded = slice.map((item) => {
        const buf = fs.readFileSync(item.fullPath);
        const isPng =
          buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
        return {
          label: item.label,
          mimeType: isPng ? 'image/png' : 'image/jpeg',
          base64: buf.toString('base64'),
        };
      });
      const summary = await callGeminiVisionBatch(apiKey, encoded);
      batchNotes.push(summary);
    }

    const consolidated = await consolidateMuralSummaries(apiKey, batchNotes);
    const updated = await saveTypographicKnowledgeBase({
      muralIndexSummary: consolidated,
      muralIndexedAt: new Date().toISOString(),
      muralImagesCount: files.length,
    });

    return NextResponse.json({
      success: true,
      indexedCount: files.length,
      knowledge: updated,
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Erro ao indexar Mural /sobre-nos.' },
      { status: 500 }
    );
  }
}
