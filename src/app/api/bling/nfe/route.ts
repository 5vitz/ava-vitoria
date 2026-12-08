import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import {
  createBlingNfe,
  getBlingConnectionStatus,
  listBlingNfes,
} from '@/lib/blingClient';

export const dynamic = 'force-dynamic';

const WORKFLOW_SETTINGS_KEY = 'ava_corporate_workflow_v1';

export async function GET() {
  try {
    const status = await getBlingConnectionStatus();
    if (!status.connected) {
      return NextResponse.json({
        success: true,
        connected: false,
        status,
        items: [],
      });
    }

    const nfeRes = await listBlingNfes(20);
    return NextResponse.json({
      success: nfeRes.success,
      connected: true,
      status,
      items: nfeRes.items,
      error: nfeRes.error,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro ao consultar NF-es do Bling.' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      orderId,
      customerName,
      customerDocument,
      customerEmail,
      customerPhone,
      address,
      items,
      transmit = false,
    } = body;

    if (!customerName || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Informe nome do cliente e ao menos 1 item para gerar a NF-e.' },
        { status: 400 }
      );
    }

    const result = await createBlingNfe({
      customerName,
      customerDocument,
      customerEmail,
      customerPhone,
      address,
      items,
      transmit: Boolean(transmit),
    });

    // Se veio de um pedido da esteira e a NF-e foi criada/emitida, vincula o número da NF-e no pedido
    if (orderId && (result.success || result.nfeId)) {
      try {
        const wfRow = await prisma.siteSettings.findUnique({
          where: { config_key: WORKFLOW_SETTINGS_KEY },
        });
        if (wfRow && wfRow.config_value && typeof wfRow.config_value === 'object') {
          const state = wfRow.config_value as any;
          if (Array.isArray(state.liveOrders)) {
            state.liveOrders = state.liveOrders.map((ord: any) => {
              if (ord.id !== orderId) return ord;
              return {
                ...ord,
                nfeNumber: result.numero || ord.nfeNumber,
                nfeStatus: result.transmitted ? 'AUTORIZADA_BLING' : 'RASCUNHO_BLING',
                nfeChave: result.chaveAcesso || ord.nfeChave,
                nfeDanfeUrl: result.linkDanfe || ord.nfeDanfeUrl,
              };
            });
            await prisma.siteSettings.update({
              where: { config_key: WORKFLOW_SETTINGS_KEY },
              data: { config_value: state },
            });
          }
        }
      } catch {
        // Não bloqueia retorno da NF-e se falhar sincronização secundária
      }
    }

    return NextResponse.json(result, { status: result.success ? 200 : 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro ao gerar NF-e no Bling.' },
      { status: 500 }
    );
  }
}
