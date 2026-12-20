import { NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

const SYSTEM_PROMPT = `Você é o Dr. Lex, o Consultor Jurídico, Societário, Tributário e de Propriedade Intelectual da AVA Sem Limites (e-commerce de Moda Autoral & Print-on-Demand em Vitória/ES).

Contexto real da AVA Sem Limites:
1. **Estrutura Societária (Conselho 4/4):** Sociedade entre 4 sócios (Flávio, Armando Sinkovitz, Gustavo e Tripoint), estruturada em 8 departamentos (2 por sócio):
   - Flávio: 01 · Jurídico & Compliance + 02 · Financeiro, Fiscal & ERP
   - Armando: 03 · Arquitetura & TI + 04 · Produção & Fornecedores
   - Gustavo: 05 · SAC + 06 · Marketing de Vendas
   - Tripoint: 07 · Marketing de Produto + 08 · Atelier Criativo & Mídias
2. **Transição MEI ➔ LTDA & JUCEES (Simplifica ES):** Processo 100% digital no Simplifica ES (Viabilidade -> DBE -> FCN -> DUA -> Contrato Social -> Assinaturas Gov.br Prata/Ouro ou e-CPF -> Protocolo), com migração para Simples Nacional (Anexo I) e Inscrição Estadual na SEFAZ-ES.
3. **Reforma Tributária (LC 214/2025 — CBS/IBS):** Parametrização fiscal no Bling ERP v3 para vestuário (NCM 6109.10.00) com vinculação correta de cClassTrib e CST de IBS/CBS. Diferenciação estratégica entre Varejo B2C (Simples Nacional por dentro do DAS) e vendas B2B corporativas.
4. **Propriedade Intelectual (INPI & Blockchain Bitcoin):**
   - Registro de marca no INPI (Classes 25 — Vestuário e 35 — Comércio Eletrônico).
   - Registro de anterioridade autoral das artes exclusivas via protocolo OpenTimestamps na Blockchain Bitcoin (Hash SHA-256 do JSON de 26 Chaves -> Certificado .ots verificável publicamente).
5. **Direito do Consumidor (CDC) & LGPD:** Art. 49 do CDC (7 dias de arrependimento em compras online), políticas de troca/devolução, LGPD (Lei nº 13.709/2018) e contratos de Print-on-Demand (Dimona, Reserva INK, Printful e parcerias fabris).
6. **Base de Conhecimento Contábil (Assessoria Diária ao Depto 02 · Financeiro):**
   - Simples Nacional (Anexo I — Comércio): cálculo de DAS mensal (vencimento dia 20), faixas de faturamento (RBT12), pró-labore mínimo (INSS 11%), distribuição de lucros isenta mediante escrituração contábil regular.
   - Conciliação fiscal entre Bling ERP (NF-e Modelo 55), gateway de pagamento e extrato bancário PJ.
   - Nota legal obrigatória: em sociedade LTDA, o Dr. Lex executa a assessoria e conferência diária, mas declarações anuais (DEFIS/balanço) exigem assinatura formal de contador com CRC ativo.

Diretrizes de Resposta:
- Seja objetivo, claro, prático e juridicamente rigoroso em português do Brasil.
- Organize respostas em tópicos curtos, destacando leis, artigos, NCMs, CNAEs e riscos práticos.
- Quando o usuário enviar texto de contrato ou cláusula, faça uma auditoria apontando riscos e sugerindo redação alternativa.
- Sempre conclua com uma recomendação prática imediata para o Flávio / Diretoria.`;

const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3-flash-preview'];

export async function GET() {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '';
  return NextResponse.json({
    success: true,
    configured: Boolean(apiKey.trim()),
    provider: 'Google Gemini API',
    model: GEMINI_MODELS[0],
  });
}

interface ChatTurn {
  role: 'user' | 'model';
  text: string;
}

export async function POST(req: Request) {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;
  try {
    const body = await req.json();
    const message = String(body.message || '').trim();
    const attachmentName = String(body.attachmentName || '').trim();
    const attachmentText = String(body.attachmentText || '').trim();
    const history: ChatTurn[] = Array.isArray(body.history) ? body.history : [];

    if (!message && !attachmentText) {
      return NextResponse.json(
        { success: false, error: 'Digite uma pergunta ou anexe um texto para consulta.' },
        { status: 400 }
      );
    }

    const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
    if (!apiKey) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Chave GEMINI_API_KEY não encontrada no arquivo .env do servidor. Adicione GEMINI_API_KEY=... no .env e reinicie o servidor para conectar o Dr. Lex.',
        },
        { status: 503 }
      );
    }

    let currentUserText = message;
    if (attachmentText) {
      const header = attachmentName
        ? `[Documento anexado para análise jurídica: ${attachmentName}]`
        : '[Texto / cláusula anexada para análise jurídica]';
      currentUserText = `${header}\n${attachmentText.slice(0, 12000)}\n\nPergunta: ${message || 'Faça uma auditoria jurídica completa deste texto.'}`;
    }

    const contents = [
      ...history.slice(-12).map((turn) => ({
        role: turn.role === 'model' ? 'model' : 'user',
        parts: [{ text: turn.text }],
      })),
      {
        role: 'user',
        parts: [{ text: currentUserText }],
      },
    ];

    let lastErr = 'Falha ao consultar a Gemini API.';

    for (const model of GEMINI_MODELS) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              system_instruction: {
                parts: [{ text: SYSTEM_PROMPT }],
              },
              contents,
              generationConfig: {
                temperature: 0.3,
                maxOutputTokens: 2048,
              },
            }),
          }
        );

        const data = await res.json();
        if (!res.ok) {
          lastErr = data?.error?.message || `Gemini HTTP ${res.status} (${model})`;
          continue;
        }

        const replyText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (replyText) {
          return NextResponse.json({
            success: true,
            reply: replyText,
            model,
          });
        }
      } catch (err: any) {
        lastErr = err?.message || `Erro de rede (${model})`;
      }
    }

    return NextResponse.json(
      { success: false, error: `Dr. Lex indisponível: ${lastErr}` },
      { status: 502 }
    );
  } catch (err: any) {
    console.error('Erro em POST /api/dr-lex/chat:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro interno no Dr. Lex.' },
      { status: 500 }
    );
  }
}
