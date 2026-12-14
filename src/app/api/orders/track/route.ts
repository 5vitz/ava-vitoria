import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

const ORDER_META_KEY = 'ava_order_meta_v1';
const WORKFLOW_SETTINGS_KEY = 'ava_corporate_workflow_v1';

function buildCorreiosFallbackUrl(trackingCode: string): string {
  const clean = trackingCode.trim().toUpperCase();
  return `https://rastreamento.correios.com.br/app/index.php?objetos=${encodeURIComponent(clean)}`;
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const cleanCpf = String(body?.cpf || '').replace(/\D/g, '');
    const rawCode = String(body?.orderCode || '').trim().toUpperCase().replace(/^#/, '');

    if (cleanCpf.length !== 11 || rawCode.length < 4) {
      return NextResponse.json(
        {
          success: false,
          error: 'Informe um CPF válido (11 dígitos) e o número do pedido.',
        },
        { status: 400 }
      );
    }

    const codeWithoutPrefix = rawCode.replace(/^AVA-/, '');

    const [metaRow, wfRow] = await Promise.all([
      prisma.siteSettings.findUnique({ where: { config_key: ORDER_META_KEY } }),
      prisma.siteSettings.findUnique({ where: { config_key: WORKFLOW_SETTINGS_KEY } }),
    ]);

    const metaMap: Record<string, any> =
      metaRow?.config_value && typeof metaRow.config_value === 'object'
        ? (metaRow.config_value as Record<string, any>)
        : {};

    // Localiza a chave do pedido onde CPF E Número do Pedido combinam (LGPD)
    let matchedOrderId: string | null = null;
    for (const [orderId, meta] of Object.entries(metaMap)) {
      const storedCpf = String(meta?.customerCpf || '').replace(/\D/g, '');
      if (storedCpf !== cleanCpf) continue;

      const idUpper = orderId.toUpperCase();
      const shortCode = `AVA-${idUpper.slice(0, 8)}`;
      const shortPrefix = idUpper.slice(0, 8);

      if (
        rawCode === idUpper ||
        rawCode === shortCode ||
        codeWithoutPrefix === shortPrefix ||
        idUpper.startsWith(codeWithoutPrefix)
      ) {
        matchedOrderId = orderId;
        break;
      }
    }

    if (!matchedOrderId) {
      return NextResponse.json(
        {
          success: false,
          error: 'Pedido não encontrado para este CPF e número informados. Confira os dados e tente novamente.',
        },
        { status: 404 }
      );
    }

    const dbOrder = await prisma.order.findUnique({
      where: { id: matchedOrderId },
      include: {
        items: {
          include: {
            variant: {
              include: {
                product: { select: { name: true } },
              },
            },
          },
        },
      },
    });

    if (!dbOrder) {
      return NextResponse.json(
        {
          success: false,
          error: 'Pedido não encontrado para este CPF e número informados.',
        },
        { status: 404 }
      );
    }

    const orderMeta = metaMap[matchedOrderId] || {};
    const liveOrders: any[] =
      wfRow?.config_value &&
      typeof wfRow.config_value === 'object' &&
      Array.isArray((wfRow.config_value as any).liveOrders)
        ? (wfRow.config_value as any).liveOrders
        : [];

    const wfOrder = liveOrders.find(
      (o) => String(o.id || '').toUpperCase() === matchedOrderId!.toUpperCase()
    );

    const trackingCode = String(
      wfOrder?.trackingCode || orderMeta?.tracking?.code || ''
    ).trim();
    const rawTrackingUrl = String(
      wfOrder?.trackingUrl || orderMeta?.tracking?.url || ''
    ).trim();
    const trackingUrl = rawTrackingUrl || (trackingCode ? buildCorreiosFallbackUrl(trackingCode) : '');

    const productionStep = String(
      wfOrder?.productionStep || orderMeta?.tracking?.productionStep || ''
    ).toUpperCase();
    const dimonaStatus = String(
      wfOrder?.dimonaStatus || orderMeta?.tracking?.status || ''
    ).trim();

    let stepIndex = 1;
    let stageLabel = 'Aguardando confirmação de pagamento';

    if (dbOrder.status === 'cancelled') {
      stepIndex = 0;
      stageLabel = 'Pedido cancelado';
    } else if (productionStep.startsWith('5_') || dimonaStatus.toLowerCase().includes('entreg')) {
      stepIndex = 4;
      stageLabel = 'Entregue';
    } else if (
      trackingCode ||
      trackingUrl ||
      productionStep.startsWith('4_') ||
      dimonaStatus.toLowerCase().includes('envi')
    ) {
      stepIndex = 3;
      stageLabel = 'Pedido enviado — em trânsito';
    } else if (
      productionStep.startsWith('2_') ||
      productionStep.startsWith('3_') ||
      dbOrder.status === 'paid'
    ) {
      stepIndex = 2;
      stageLabel =
        productionStep.startsWith('3_')
          ? 'Em produção sob demanda (estampagem)'
          : 'Pagamento aprovado — preparando produção';
    }

    const shortCode = `AVA-${dbOrder.id.slice(0, 8).toUpperCase()}`;
    const city = String(orderMeta?.address?.city || '').trim();
    const uf = String(orderMeta?.address?.uf || '').trim();

    return NextResponse.json({
      success: true,
      order: {
        orderCode: shortCode,
        createdAt: dbOrder.created_at.toISOString(),
        paymentStatus: dbOrder.status,
        stepIndex,
        stageLabel,
        dimonaStatus: dimonaStatus || null,
        shippingService: orderMeta?.shipping?.service || 'SEDEX / PAC',
        shippingCarrier: orderMeta?.shipping?.carrier || 'Correios',
        destinationCityUf: city && uf ? `${city} / ${uf}` : null,
        trackingCode: trackingCode || null,
        trackingUrl: trackingUrl || null,
        lastTrackingUpdateAt:
          wfOrder?.lastTrackingUpdateAt || orderMeta?.tracking?.updatedAt || null,
        items: dbOrder.items.map((it) => ({
          name: it.variant?.product?.name || 'Peça AVA Sem Limites',
          color: it.variant?.color || '',
          size: it.variant?.size || '',
          quantity: it.quantity,
        })),
      },
    });
  } catch (err: any) {
    console.error('[API /api/orders/track] Erro:', err);
    return NextResponse.json(
      { success: false, error: 'Erro ao consultar rastreamento. Tente novamente em instantes.' },
      { status: 500 }
    );
  }
}
