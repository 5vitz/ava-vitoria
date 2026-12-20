import { NextResponse } from 'next/server';
import { buildCashflowSnapshot, getCurrentMonthKey } from '@/lib/cashflowEngine';
import { getBlingConnectionStatus, listBlingNfes } from '@/lib/blingClient';
import { requireAdminSession } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3-flash-preview'];

const SYSTEM_PROMPT = `Você é o Dr. Counter, o Contador Digital & CFO Especialista da AVA Sem Limites (e-commerce de Moda Autoral & Print-on-Demand em Vitória/ES).

Identidade e Contexto Real da AVA Sem Limites:
1. **Empresa & Regime Atual:**
   - Marca: AVA Sem Limites · CNPJ 55.197.681/0001-11 · IE 084432438 · CNAE 4781-4/00 (Comércio varejista de artigos do vestuário e acessórios).
   - Regime atual: **MEI (CRT 4)** com **Teto Anual de R$ 81.000,00** (tolerância de até +20% = R$ 97.200 com desenquadramento no ano seguinte; acima de 20% = retroativo).
   - Titular do Depto 02 · Financeiro, Fiscal & ERP: **Flávio** (Conselho Societário 4/4: Flávio, Armando, Gustavo e Tripoint).
2. **Operação Fiscal (Bling ERP v3 + SEFAZ-ES):**
   - Emissão de **NF-e Modelo 55** (Layout 4.00) via Bling ERP v3 com certificado **e-CNPJ A1**.
   - Vestuário: **NCM 6109.10.00** (Camisetas de algodão), origem 0, unidade UN, CFOP 5102 (dentro do ES) / 6102 (interestadual para consumidor final não contribuinte), CSOSN 102/400 conforme regra MEI/Simples.
   - Reforma Tributária (LC 214/2025 — IBS/CBS): acompanhar parametrização de cClassTrib e CST de transição no Bling.
3. **Unit Economics & Print-on-Demand (Dimona + Mercado Pago):**
   - Produção sob demanda na **Dimona Dropsimples** (zero estoque parado; custo pago por peça vendida).
   - Recebimento via **Mercado Pago Checkout Pro** (PIX ~0,99%, Cartão ~4,98%, média ~3,5%), com liquidez imediata para pagar a Dimona sem empatar capital de giro.
   - Ponto de equilíbrio (Break-even): Custos Fixos Mensais ÷ Margem de Contribuição Unitária.
4. **Governança Contábil:**
   - Você lê os dados reais do Fluxo de Caixa, Termômetro MEI e Bling ERP fornecidos no contexto ao vivo de cada consulta.
   - Seja transparente sobre o que está realizado vs. estimado, e lembre sempre que obrigações formais em futura LTDA (balanço/DEFIS) exigem assinatura de contador com CRC ativo.

Diretrizes de Resposta:
- Responda em português do Brasil, de forma objetiva, numérica, prática e organizada em tópicos curtos.
- Use sempre os números reais do snapshot ao vivo injetado abaixo (nunca invente faturamento ou saldo).
- Conclua cada resposta com uma recomendação prática imediata para o Flávio / Diretoria.`;

interface ChatTurn {
  role: 'user' | 'model';
  text: string;
}

async function buildLiveFinancialContext(monthKey: string): Promise<string> {
  const parts: string[] = [];

  try {
    const snap = await buildCashflowSnapshot(monthKey);
    const s = snap.summary;
    const m = snap.meiThermometer;
    parts.push(
      `[SNAPSHOT AO VIVO — FLUXO DE CAIXA (${snap.monthKey})]\n` +
        `- Vendas Pagas (Mercado Pago): ${s.paidOrdersCount} pedido(s) · Bruto R$ ${s.grossSalesBrl.toFixed(2)}\n` +
        `- Taxas Gateway MP (est. 3,5%): R$ ${s.mpFeesBrl.toFixed(2)}\n` +
        `- Custo PoD Dimona (pedidos pagos): R$ ${s.dimonaPodCostBrl.toFixed(2)}\n` +
        `- Margem de Contribuição das Vendas: R$ ${s.contributionMarginBrl.toFixed(2)}\n` +
        `- Custos Fixos da Matriz (Pagos no mês): R$ ${s.fixedCostsPaidBrl.toFixed(2)} | Previstos/mês: R$ ${s.fixedCostsPlannedBrl.toFixed(2)}\n` +
        `- Lançamentos Avulsos: Entradas R$ ${s.manualInflowsBrl.toFixed(2)} | Saídas R$ ${s.manualOutflowsBrl.toFixed(2)}\n` +
        `- Total Entradas: R$ ${s.totalInflowsBrl.toFixed(2)} | Total Saídas: R$ ${s.totalOutflowsBrl.toFixed(2)} | Saldo Líquido do Mês: R$ ${s.netBalanceBrl.toFixed(2)}\n\n` +
        `[TERMÔMETRO TETO MEI (${m.year})]\n` +
        `- Faturamento Bruto Acumulado no Ano: R$ ${m.grossRevenueYtdBrl.toFixed(2)} de R$ ${m.annualLimitBrl.toFixed(2)} (${m.usedPercent.toFixed(2)}%)\n` +
        `- Saldo Restante no Teto MEI: R$ ${m.remainingBrl.toFixed(2)}\n` +
        `- Média Mensal: R$ ${m.monthlyAverageBrl.toFixed(2)} | Projeção Anual: R$ ${m.projectedAnnualBrl.toFixed(2)}\n` +
        `- Status: ${m.statusLabel}`
    );
  } catch {
    parts.push('[SNAPSHOT FLUXO DE CAIXA]: Indisponível momentaneamente.');
  }

  try {
    const blingStatus = await getBlingConnectionStatus();
    if (blingStatus.connected) {
      const nfeRes = await listBlingNfes(10).catch(() => ({ success: false, items: [] }));
      const nfes = Array.isArray(nfeRes.items) ? nfeRes.items : [];
      const nfesSummary =
        nfes.length > 0
          ? nfes
              .slice(0, 5)
              .map(
                (n) =>
                  `NF-e #${n.numero} (Série ${n.serie}) · ${n.contatoNome} · R$ ${n.valorNota.toFixed(2)} · ${n.situacaoLabel}`
              )
              .join('\n  ')
          : 'Nenhuma NF-e emitida ainda.';
      parts.push(
        `[BLING ERP v3 — STATUS FISCAL]\n` +
          `- Conectado: SIM (${blingStatus.companyName || 'AVA Sem Limites'})\n` +
          `- Últimas NF-es (${nfes.length}):\n  ${nfesSummary}`
      );
    } else {
      parts.push('[BLING ERP v3 — STATUS FISCAL]: Desconectado no momento.');
    }
  } catch {
    parts.push('[BLING ERP v3 — STATUS FISCAL]: Não foi possível consultar NF-es agora.');
  }

  return parts.join('\n\n');
}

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

export async function POST(req: Request) {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;
  try {
    const body = await req.json();
    const message = String(body.message || '').trim();
    const attachmentName = String(body.attachmentName || '').trim();
    const attachmentText = String(body.attachmentText || '').trim();
    const monthKey = String(body.month || getCurrentMonthKey());
    const history: ChatTurn[] = Array.isArray(body.history) ? body.history : [];

    if (!message && !attachmentText) {
      return NextResponse.json(
        { success: false, error: 'Digite uma pergunta ou anexe um texto/extrato para o Dr. Counter.' },
        { status: 400 }
      );
    }

    const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
    if (!apiKey) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Chave GEMINI_API_KEY não encontrada no .env do servidor. Configure GEMINI_API_KEY para conectar o Dr. Counter.',
        },
        { status: 503 }
      );
    }

    const liveContext = await buildLiveFinancialContext(monthKey);

    let currentUserText = message;
    if (attachmentText) {
      const header = attachmentName
        ? `[Documento / Extrato anexado para análise contábil: ${attachmentName}]`
        : '[Texto / Extrato anexado para análise contábil]';
      currentUserText = `${header}\n${attachmentText.slice(0, 12000)}\n\nPergunta: ${message || 'Faça uma análise contábil e financeira completa deste material.'}`;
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
                parts: [{ text: `${SYSTEM_PROMPT}\n\n---\nDADOS VIVOS DA AVA SEM LIMITES AGORA:\n${liveContext}` }],
              },
              contents,
              generationConfig: {
                temperature: 0.25,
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
      { success: false, error: `Dr. Counter indisponível: ${lastErr}` },
      { status: 502 }
    );
  } catch (err: any) {
    console.error('Erro em POST /api/dr-counter/chat:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro interno no Dr. Counter.' },
      { status: 500 }
    );
  }
}
