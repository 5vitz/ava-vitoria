import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

const SAC_KB_KEY = 'ava_sac_knowledge_base_v1';
const SAC_TICKETS_KEY = 'ava_sac_tickets_v1';

export type SacClassification =
  | 'INFO'
  | 'TROCA_DEFEITO'
  | 'TROCA_INSATISFACAO'
  | 'DEVOLUCAO';

export type SacRoutingTarget =
  | 'EVA_IA'
  | 'FORNECEDOR_DIMONA'
  | 'SAC_GUSTAVO'
  | 'FINANCEIRO_ESTORNO';

export interface SacTicketRecord {
  id: string;
  orderNumber: string;
  clientName: string;
  classification: SacClassification;
  routingTarget: SacRoutingTarget;
  reasonSummary: string;
  marketingReasonTag: string; // Dado analítico para o Depto 06 · Marketing de Vendas ("Por que trocou/devolveu?")
  photoDataUrl?: string | null;
  status:
    | 'ABERTO'
    | 'ENVIADO_FORNECEDOR'
    | 'VALE_TROCA_EMITIDO'
    | 'ENCAMINHADO_FINANCEIRO'
    | 'RESOLVIDO';
  createdAt: string;
  updatedAt: string;
}

const DEFAULT_SAC_KNOWLEDGE_BASE = `BASE DE CONHECIMENTO OFICIAL — AVA SEM LIMITES (ATENDIMENTO AO CLIENTE · EVA)

1. PRODUTOS, MALHAS & TABELA DE MEDIDAS (FORNECEDOR DIMONA):
- Dimona Oversized (Heavy 220g): 100% algodão penteado 20.1, modelagem ampla/streetwear, estampa Silk HD toque suave. Tamanhos: P, M, G, GG, XGG.
- Estonada Prime Vintage (170g): 100% algodão 30.1 lavagem estonada, toque macio e visual autoral. Tamanhos: P, M, G, GG, XGG.
- Dimona Prime (180g Pele de Pêssego): 100% algodão lixado, caimento estruturado. Tamanhos: P, M, G, GG, XGG.
- Cores disponíveis variam por modelo: Preto, Branco, Off-White, Chumbo Estonado, Areia, Verde Musgo, Azul Marinho, Bordô.
- Dica de tamanho: na Oversized a modelagem é mais larga; para caimento mais justo, considerar 1 tamanho menor.

2. PRAZOS E ENTREGAS:
- Produção sob demanda (Print-on-Demand) em 2 a 4 dias úteis + prazo dos Correios/transportadora escolhido no checkout.
- Rastreamento enviado automaticamente por e-mail/WhatsApp assim que o pedido é coletado.

3. TROCA POR DEFEITO DE FÁBRICA / AVARIA:
- Prazo: comunicar em até 7 dias corridos após o recebimento (ou garantia legal de 30 dias para defeito oculto).
- Obrigatório: solicitar ao cliente FOTO NÍTIDA do defeito + número do pedido.
- Fluxo: a Eva coleta a foto e a descrição e encaminha o protocolo diretamente para o Fornecedor (Dimona). Após análise em até 24h úteis, a fábrica informa se enviará código gratuito de logística reversa ou se fará a reposição direta sem necessidade de devolução.

4. TROCA POR INSATISFAÇÃO (TAMANHO OU COR):
- Prazo: até 7 dias corridos após o recebimento, peça sem uso e com etiqueta.
- Fluxo: encaminhado para o responsável do SAC (Gustavo — Depto 05) para combinar Vale-Troca ou reenvio. Registrar sempre o motivo (ex.: tamanho ficou grande/pequeno, cor diferente do esperado).

5. DEVOLUÇÃO COM ESTORNO DE VALOR (ART. 49 CDC):
- Direito de arrependimento garantido por lei em até 7 dias corridos após a entrega.
- Pedir educadamente o motivo da devolução ("Por que decidiu devolver?") para melhoria contínua das coleções e confirmar que a peça está sem uso. Se alegar defeito, pedir foto.
- Fluxo: após confirmação da devolução, o estorno do valor é processado pelo Depto 02 · Financeiro (Flávio) via Pix ou estorno no cartão.`;

async function readKnowledgeBase(): Promise<string> {
  try {
    const row = await prisma.siteSettings.findUnique({ where: { config_key: SAC_KB_KEY } });
    if (row?.config_value && typeof (row.config_value as any).text === 'string') {
      return (row.config_value as any).text;
    }
    return DEFAULT_SAC_KNOWLEDGE_BASE;
  } catch {
    return DEFAULT_SAC_KNOWLEDGE_BASE;
  }
}

async function readTickets(): Promise<SacTicketRecord[]> {
  try {
    const row = await prisma.siteSettings.findUnique({ where: { config_key: SAC_TICKETS_KEY } });
    if (row?.config_value && Array.isArray(row.config_value)) {
      return row.config_value as unknown as SacTicketRecord[];
    }
    return [];
  } catch {
    return [];
  }
}

async function saveTickets(tickets: SacTicketRecord[]): Promise<void> {
  await prisma.siteSettings.upsert({
    where: { config_key: SAC_TICKETS_KEY },
    update: { config_value: tickets as any },
    create: { config_key: SAC_TICKETS_KEY, config_value: tickets as any },
  });
}

async function callGeminiEva(params: {
  knowledgeBase: string;
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  hasPhoto: boolean;
  orderNumber?: string;
}): Promise<{
  reply: string;
  classification: SacClassification;
  routingTarget: SacRoutingTarget;
  needsPhoto: boolean;
  shouldOpenTicket: boolean;
  reasonSummary: string;
  marketingReasonTag: string;
}> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY não configurada no servidor.');
  }

  const systemPrompt = `Você é a **Eva**, Atendente IA oficial do Atendimento ao Cliente da grife **AVA Sem Limites** ("Eva da AVA").
Fale sempre em português do Brasil, de forma cordial, elegante, objetiva e resolutiva.

Use estritamente esta Base de Conhecimento da empresa:
---
${params.knowledgeBase}
---

REGRAS DO AGENTE DISCRIMINADOR (CLASSIFICAÇÃO OBRIGATÓRIA):
Analise a mensagem do cliente e classifique em EXATAMENTE UMA das 4 categorias:
1. "INFO" -> Dúvidas sobre tamanhos, cores, malhas, prazos, rastreio. routingTarget = "EVA_IA". Você mesma resolve 100%.
2. "TROCA_DEFEITO" -> Troca por defeito de fábrica, estampa manchada/torta, rasgo, costura solta, avaria. routingTarget = "FORNECEDOR_DIMONA".
   - Se hasPhoto = false, peça educadamente uma foto nítida do defeito + número do pedido (needsPhoto = true, shouldOpenTicket = false).
   - Se hasPhoto = true, confirme o recebimento da foto, informe que o protocolo de garantia foi aberto para o Fornecedor e que em até 24h úteis informará se será necessário postar a peça com logística reversa gratuita ou se o reenvio será direto (needsPhoto = false, shouldOpenTicket = true).
3. "TROCA_INSATISFACAO" -> Cliente quer trocar por insatisfação com tamanho ou cor. routingTarget = "SAC_GUSTAVO".
   - Pergunte/registre o motivo exato (ex.: "Tamanho ficou grande") e informe que encaminhou a ocorrência para o Gustavo (responsável pelo SAC) concluir a troca/vale-troca (shouldOpenTicket = true).
4. "DEVOLUCAO" -> Cliente quer devolver o produto e receber estorno do valor. routingTarget = "FINANCEIRO_ESTORNO".
   - Respeite o Art. 49 do CDC (7 dias). Pergunte educadamente o motivo da devolução para melhoria contínua e informe que, após o retorno da peça, o estorno será processado pelo Financeiro (shouldOpenTicket = true).

INFORMAÇÃO ADICIONAL DA MENSAGEM ATUAL:
- Foto anexada nesta mensagem: ${params.hasPhoto ? 'SIM' : 'NÃO'}
- Nº Pedido informado: ${params.orderNumber || 'Não informado'}

RESPONDA APENAS EM JSON VÁLIDO (sem markdown, sem crases):
{
  "reply": "Resposta cordial e clara da Eva para o cliente",
  "classification": "INFO | TROCA_DEFEITO | TROCA_INSATISFACAO | DEVOLUCAO",
  "routingTarget": "EVA_IA | FORNECEDOR_DIMONA | SAC_GUSTAVO | FINANCEIRO_ESTORNO",
  "needsPhoto": false,
  "shouldOpenTicket": false,
  "reasonSummary": "Resumo curto de 1 linha da queixa do cliente",
  "marketingReasonTag": "Tag curta do motivo p/ Marketing de Vendas (ex: Dúvida Tamanho, Defeito Estampa, Tamanho Grande, Cor Diferente, Arrependimento, Prazo)"
}`;

  const contents = params.messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  const models = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3-flash-preview'];
  let lastError = 'Falha ao consultar Gemini.';

  for (const model of models) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: {
              temperature: 0.35,
              responseMimeType: 'application/json',
            },
          }),
        }
      );

      if (!res.ok) {
        lastError = `Gemini ${model} retornou HTTP ${res.status}`;
        continue;
      }

      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const cleanJson = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      const parsed = JSON.parse(cleanJson);

      return {
        reply: String(parsed.reply || 'Olá! Como posso ajudar você hoje?'),
        classification: (['INFO', 'TROCA_DEFEITO', 'TROCA_INSATISFACAO', 'DEVOLUCAO'].includes(
          parsed.classification
        )
          ? parsed.classification
          : 'INFO') as SacClassification,
        routingTarget: ([
          'EVA_IA',
          'FORNECEDOR_DIMONA',
          'SAC_GUSTAVO',
          'FINANCEIRO_ESTORNO',
        ].includes(parsed.routingTarget)
          ? parsed.routingTarget
          : 'EVA_IA') as SacRoutingTarget,
        needsPhoto: Boolean(parsed.needsPhoto),
        shouldOpenTicket: Boolean(parsed.shouldOpenTicket),
        reasonSummary: String(parsed.reasonSummary || ''),
        marketingReasonTag: String(parsed.marketingReasonTag || 'Geral'),
      };
    } catch (err: any) {
      lastError = err?.message || lastError;
    }
  }

  throw new Error(lastError);
}

export async function GET() {
  try {
    const [knowledgeBase, tickets] = await Promise.all([readKnowledgeBase(), readTickets()]);
    return NextResponse.json({ success: true, knowledgeBase, tickets });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro ao carregar dados do SAC.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = String(body?.action || '');

    if (action === 'SAVE_KNOWLEDGE_BASE') {
      const text = String(body?.text || '').trim();
      if (!text) {
        return NextResponse.json(
          { success: false, error: 'A Base de Conhecimento não pode ficar vazia.' },
          { status: 400 }
        );
      }
      await prisma.siteSettings.upsert({
        where: { config_key: SAC_KB_KEY },
        update: { config_value: { text, updatedAt: new Date().toISOString() } as any },
        create: { config_key: SAC_KB_KEY, config_value: { text, updatedAt: new Date().toISOString() } as any },
      });
      return NextResponse.json({
        success: true,
        message: 'Base de Conhecimento da Eva salva com sucesso.',
      });
    }

    if (action === 'CHAT_EVA') {
      const messages = Array.isArray(body?.messages) ? body.messages : [];
      const orderNumber = String(body?.orderNumber || '').trim();
      const clientName = String(body?.clientName || 'Cliente').trim();
      const photoDataUrl =
        typeof body?.photoDataUrl === 'string' && body.photoDataUrl.startsWith('data:image/')
          ? body.photoDataUrl
          : null;

      const kb = await readKnowledgeBase();
      const aiResult = await callGeminiEva({
        knowledgeBase: kb,
        messages,
        hasPhoto: Boolean(photoDataUrl),
        orderNumber,
      });

      let createdTicket: SacTicketRecord | null = null;
      let tickets = await readTickets();

      if (aiResult.shouldOpenTicket && aiResult.classification !== 'INFO') {
        const now = new Date().toISOString();
        createdTicket = {
          id: `SAC-${Date.now().toString().slice(-6)}`,
          orderNumber: orderNumber || 'A informar',
          clientName: clientName || 'Cliente',
          classification: aiResult.classification,
          routingTarget: aiResult.routingTarget,
          reasonSummary: aiResult.reasonSummary || 'Ocorrência aberta pela Eva (Atendimento IA).',
          marketingReasonTag: aiResult.marketingReasonTag || 'Outros',
          photoDataUrl,
          status: 'ABERTO',
          createdAt: now,
          updatedAt: now,
        };
        tickets = [createdTicket, ...tickets];
        await saveTickets(tickets);
      }

      return NextResponse.json({
        success: true,
        ...aiResult,
        createdTicket,
        tickets,
      });
    }

    if (action === 'UPDATE_TICKET_STATUS') {
      const id = String(body?.id || '');
      const status = body?.status as SacTicketRecord['status'];
      const current = await readTickets();
      const now = new Date().toISOString();
      const updated = current.map((t) => (t.id === id ? { ...t, status, updatedAt: now } : t));
      await saveTickets(updated);
      return NextResponse.json({
        success: true,
        tickets: updated,
        message: `Ocorrência ${id} atualizada para ${status}.`,
      });
    }

    if (action === 'DELETE_TICKET') {
      const id = String(body?.id || '');
      const current = await readTickets();
      const updated = current.filter((t) => t.id !== id);
      await saveTickets(updated);
      return NextResponse.json({ success: true, tickets: updated });
    }

    return NextResponse.json({ success: false, error: 'Ação desconhecida.' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro ao processar Atendimento IA (Eva).' },
      { status: 500 }
    );
  }
}
