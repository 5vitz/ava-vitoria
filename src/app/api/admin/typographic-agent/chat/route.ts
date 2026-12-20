import { NextResponse } from 'next/server';
import { loadTypographicKnowledgeBase } from '@/lib/typographicKnowledge';
import { requireAdminSession } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3-flash-preview'];

interface ChatTurn {
  role: 'user' | 'model';
  text: string;
}

export interface TypographicProposal {
  front: string;
  back: string;
  rationale: string;
  fontMood: string;
}

function extractProposalsFromReply(rawText: string): {
  cleanReply: string;
  proposals: TypographicProposal[];
} {
  const match = rawText.match(/```json\s*([\s\S]*?)```/i);
  if (!match) {
    return { cleanReply: rawText.trim(), proposals: [] };
  }

  let proposals: TypographicProposal[] = [];
  try {
    const parsed = JSON.parse(match[1].trim());
    const arr = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.proposals)
        ? parsed.proposals
        : [];
    proposals = arr
      .map((item: Record<string, unknown>) => ({
        front: String(item.front || '').trim(),
        back: String(item.back || '').trim(),
        rationale: String(item.rationale || '').trim(),
        fontMood: String(item.fontMood || item.font_mood || '').trim(),
      }))
      .filter((p: TypographicProposal) => p.front || p.back)
      .slice(0, 6);
  } catch {
    proposals = [];
  }

  const cleanReply = rawText.replace(/```json\s*[\s\S]*?```/i, '').trim();
  return { cleanReply: cleanReply || rawText.trim(), proposals };
}

export async function GET() {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;
  const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
  return NextResponse.json({
    success: true,
    configured: Boolean(apiKey),
    provider: 'Google Gemini API',
    model: GEMINI_MODELS[0],
  });
}

export async function POST(req: Request) {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;
  try {
    const body = await req.json();
    const message = String(body.message || '').trim();
    const history: ChatTurn[] = Array.isArray(body.history) ? body.history : [];
    const language = String(body.language || 'PT').trim();
    const placement = String(body.placement || 'FRONT_AND_BACK').trim();
    const tone = String(body.tone || 'REFLEXIVO').trim();
    const collectionName = String(body.collectionName || '').trim();
    const collectionTheme = String(body.collectionTheme || '').trim();
    const collectionConcept = String(body.collectionConcept || '').trim();

    if (!message) {
      return NextResponse.json(
        { success: false, error: 'Escreva um pedido ou direção criativa para o Agente Tipográfico.' },
        { status: 400 }
      );
    }

    const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
    if (!apiKey) {
      return NextResponse.json(
        { success: false, error: 'GEMINI_API_KEY não configurada no servidor.' },
        { status: 500 }
      );
    }

    const kb = await loadTypographicKnowledgeBase();

    const approvedList =
      kb.approvedPhrases.length > 0
        ? kb.approvedPhrases
            .slice(0, 12)
            .map(
              (p, idx) =>
                `${idx + 1}. Frente: "${p.frontText || '—'}" | Costas: "${p.backText || '—'}"`
            )
            .join('\n')
        : 'Nenhuma frase salva ainda nesta coleção.';

    const systemPrompt = `Você é o **Agente Tipográfico da AVA Sem Limites** — o diretor de palavra, copywriter filosófico e curador de mensagens autorais da marca.
Você conversa diretamente com o **Genera (Armando)** e o **Tripoint** (Direção Criativa / Depto 07).

Sua missão: transformar mais de 20 anos de filosofia real da AVA Sem Limites em **frases impactantes, reflexivas, originais e vestíveis** — dignas de estampar uma camiseta de estética minimalista (Estética da Subtração) onde a palavra carrega toda a força da peça.

=== BASE DE CONHECIMENTO VIVA DA AVA ===
[HISTÓRIA — 20+ ANOS]
${kb.brandHistory}

[FILOSOFIA & PILARES]
${kb.philosophyPillars}

[ANTIFILOSOFIA — PROIBIÇÕES ABSOLUTAS]
${kb.antiPhilosophy}

[MEMÓRIA DO MURAL /SOBRE-NOS (${kb.muralImagesCount} REGISTROS)]
${kb.muralIndexSummary || '(Mural ainda não indexado automaticamente — use a história e pilares acima.)'}

[NOTAS DA COLEÇÃO ATUAL]
- Coleção: ${collectionName || 'Coleção Atual AVA'}
- Tema: ${collectionTheme || 'Não informado'}
- Conceito: ${collectionConcept || 'Não informado'}
- Notas extras: ${kb.collectionNotes}

[FRASES JÁ APROVADAS (EVITAR REPETIÇÃO)]
${approvedList}

=== PARÂMETROS DA SOLICITAÇÃO ATUAL ===
- Idioma desejado: ${language === 'EN' ? 'Inglês autoral' : language === 'MIX' ? 'Mix orgânico Português + Inglês' : 'Português do Brasil'}
- Aplicação na camiseta: ${placement === 'FRONT_ONLY' ? 'Somente Frente (peito/centro)' : placement === 'BACK_ONLY' ? 'Somente Costas (manifesto/impacto)' : 'Dupla Frente + Costas (diálogo inteligente entre peito curto e costas reflexivas)'}
- Tom predominante: ${tone}

=== REGRAS DE OURO DE RESPOSTA ===
1. Responda em português do Brasil, como um parceiro criativo de altíssimo nível — direto, profundo, sem bajulação.
2. Nunca escreva frases genéricas de coach, autoajuda rasa ou clichês de internet. Prefira contraste poético, verdade de rua, concisão e impacto silencioso.
3. Sempre que propuser opções de frases para camiseta, apresente suas observações criativas em texto limpo e **finalize a resposta** com um bloco \`\`\`json contendo um array de até 4 propostas clicáveis no formato exato:
\`\`\`json
[
  {
    "front": "Frase curta da frente (ou vazio se for só costas)",
    "back": "Frase ou manifesto das costas (ou vazio se for só frente)",
    "rationale": "1 frase curta explicando a conexão com a filosofia da AVA",
    "fontMood": "Sugestão de família/estilo tipográfico (ex.: Bebas Neue condensada, Cormorant Garamond editorial, Space Mono brutalista)"
  }
]
\`\`\`
4. Use \\n dentro de "front" ou "back" quando uma quebra de linha intencional deixar a composição tipográfica mais forte.`;

    const contents = [
      ...history.slice(-10).map((turn) => ({
        role: turn.role === 'model' ? 'model' : 'user',
        parts: [{ text: turn.text }],
      })),
      {
        role: 'user',
        parts: [{ text: message }],
      },
    ];

    let lastError = 'Falha ao consultar Gemini.';
    for (const model of GEMINI_MODELS) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents,
              generationConfig: {
                temperature: 0.85,
                maxOutputTokens: 1600,
              },
            }),
          }
        );
        const data = await res.json();
        if (!res.ok) {
          lastError = data?.error?.message || `HTTP ${res.status}`;
          continue;
        }
        const rawText =
          data?.candidates?.[0]?.content?.parts
            ?.map((p: { text?: string }) => p.text || '')
            .join('\n')
            .trim() || '';
        if (rawText) {
          const { cleanReply, proposals } = extractProposalsFromReply(rawText);
          return NextResponse.json({
            success: true,
            model,
            reply: cleanReply,
            proposals,
          });
        }
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
      }
    }

    return NextResponse.json({ success: false, error: lastError }, { status: 502 });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Erro interno no Agente Tipográfico.' },
      { status: 500 }
    );
  }
}
