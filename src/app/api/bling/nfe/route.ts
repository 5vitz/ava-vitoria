import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import {
  createBlingNfe,
  getBlingConnectionStatus,
  listBlingNfes,
} from '@/lib/blingClient';
import { requireAdminSession } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

const WORKFLOW_SETTINGS_KEY = 'ava_corporate_workflow_v1';

export async function GET() {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;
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
  const authErr = await requireAdminSession();
  if (authErr) return authErr;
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

    // Se veio de um pedido real do checkout, puxa automaticamente CPF, telefone e endereço salvos em ava_order_meta_v1
    let resolvedDoc = customerDocument;
    let resolvedEmail = customerEmail;
    let resolvedPhone = customerPhone;
    let resolvedAddress = address;

    if (orderId) {
      try {
        const metaRow = await prisma.siteSettings.findUnique({
          where: { config_key: 'ava_order_meta_v1' },
        });
        const metaMap =
          metaRow?.config_value && typeof metaRow.config_value === 'object'
            ? (metaRow.config_value as Record<string, any>)
            : null;
        const orderMeta = metaMap?.[orderId];
        if (orderMeta) {
          resolvedDoc = resolvedDoc || orderMeta.customerCpf;
          resolvedEmail = resolvedEmail || orderMeta.customerEmail;
          resolvedPhone = resolvedPhone || orderMeta.customerPhone;
          resolvedAddress = resolvedAddress || orderMeta.address;
        }
      } catch {
        // Silencioso
      }
    }

    const result = await createBlingNfe({
      customerName,
      customerDocument: resolvedDoc,
      customerEmail: resolvedEmail,
      customerPhone: resolvedPhone,
      address: resolvedAddress,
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
