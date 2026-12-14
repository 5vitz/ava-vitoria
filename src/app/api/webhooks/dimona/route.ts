import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function POST(request: Request) {
  try {
    const payload = await request.json();
    console.log('⚡ Webhook Dimona recebido em tempo real:', JSON.stringify(payload));

    const rawOrderId = String(payload.order_id || payload.external_id || '').trim();
    const dimonaId = String(payload.dimona_id || payload.id || '').trim();
    const orderId = dimonaId || rawOrderId;
    const newStatus = String(payload.status || payload.status_name || '').trim();
    const trackingUrl = String(payload.tracking_url || payload.trackingUrl || '').trim();
    const trackingCode = String(payload.tracking_code || payload.trackingCode || '').trim();
    const nowIso = new Date().toISOString();

    // 1. Se for o pedido oficial de amostras #755-460-927
    if (orderId && (orderId.includes('755-460-927') || orderId === '755-460-927' || orderId === '755460927')) {
      const setting = await prisma.siteSettings.findUnique({
        where: { config_key: 'dimona_samples_755460927' },
      });

      if (setting && setting.config_value) {
        const currentData = setting.config_value as any;
        const currentSamples = currentData.samples || [];

        const updatedSamples = currentSamples.map((s: any) => ({
          ...s,
          status: newStatus || s.status,
        }));

        await prisma.siteSettings.update({
          where: { config_key: 'dimona_samples_755460927' },
          data: {
            config_value: {
              ...currentData,
              samples: updatedSamples,
              dimonaOrder: {
                ...(currentData.dimonaOrder || {}),
                status: newStatus || currentData.dimonaOrder?.status,
                tracking_url: trackingUrl || currentData.dimonaOrder?.tracking_url,
                tracking_code: trackingCode || currentData.dimonaOrder?.tracking_code,
              },
              lastWebhookAt: nowIso,
            },
          },
        });
      }
    }

    // 2. Atualiza automaticamente pedidos reais na Esteira (Depto 04 / Depto 05) e em ava_order_meta_v1
    const normalizedCandidates = [rawOrderId, dimonaId]
      .filter(Boolean)
      .map((s) => s.toUpperCase());

    if (normalizedCandidates.length > 0) {
      const statusLower = newStatus.toLowerCase();
      const inferredStep =
        statusLower.includes('entreg') || statusLower.includes('deliver')
          ? '5_ENTREGUE'
          : trackingCode ||
              trackingUrl ||
              statusLower.includes('envi') ||
              statusLower.includes('ship') ||
              statusLower.includes('postad') ||
              statusLower.includes('transit')
            ? '4_ENVIADO'
            : statusLower.includes('prod') || statusLower.includes('estamp')
              ? '3_PRODUCAO_DIMONA'
              : null;

      let matchedInternalOrderId: string | null = null;

      try {
        const wfRow = await prisma.siteSettings.findUnique({
          where: { config_key: 'ava_corporate_workflow_v1' },
        });
        if (wfRow?.config_value && typeof wfRow.config_value === 'object') {
          const state = wfRow.config_value as any;
          const liveOrders: any[] = Array.isArray(state.liveOrders) ? state.liveOrders : [];
          let changed = false;

          state.liveOrders = liveOrders.map((o) => {
            const keys = [
              String(o.id || '').toUpperCase(),
              String(o.orderCode || '').toUpperCase(),
              String(o.dimonaOrderId || '').toUpperCase(),
              String(o.id || '').slice(0, 8).toUpperCase(),
            ].filter(Boolean);

            const isMatch = normalizedCandidates.some(
              (c) => keys.includes(c) || keys.some((k) => k && c.includes(k))
            );
            if (!isMatch) return o;

            changed = true;
            matchedInternalOrderId = String(o.id || '');
            return {
              ...o,
              dimonaOrderId: dimonaId || o.dimonaOrderId,
              dimonaStatus: newStatus || o.dimonaStatus,
              trackingCode: trackingCode || o.trackingCode,
              trackingUrl: trackingUrl || o.trackingUrl,
              productionStep: inferredStep || o.productionStep,
              lastTrackingUpdateAt: nowIso,
            };
          });

          if (changed) {
            await prisma.siteSettings.update({
              where: { config_key: 'ava_corporate_workflow_v1' },
              data: { config_value: state },
            });
          }
        }
      } catch (wfErr) {
        console.warn('[Webhook Dimona] Falha ao atualizar esteira:', wfErr);
      }

      // Persiste também em ava_order_meta_v1 para consulta instantânea em /rastreio
      try {
        const metaRow = await prisma.siteSettings.findUnique({
          where: { config_key: 'ava_order_meta_v1' },
        });
        if (metaRow?.config_value && typeof metaRow.config_value === 'object') {
          const map = { ...(metaRow.config_value as Record<string, any>) };
          const targetKey =
            (matchedInternalOrderId && map[matchedInternalOrderId] ? matchedInternalOrderId : null) ||
            Object.keys(map).find((k) => {
              const upper = k.toUpperCase();
              const shortCode = `AVA-${upper.slice(0, 8)}`;
              return normalizedCandidates.some(
                (c) => c === upper || c === shortCode || c === upper.slice(0, 8)
              );
            });

          if (targetKey && map[targetKey]) {
            map[targetKey] = {
              ...map[targetKey],
              tracking: {
                ...(map[targetKey].tracking || {}),
                dimonaOrderId: dimonaId || map[targetKey].tracking?.dimonaOrderId,
                status: newStatus || map[targetKey].tracking?.status,
                code: trackingCode || map[targetKey].tracking?.code,
                url: trackingUrl || map[targetKey].tracking?.url,
                productionStep: inferredStep || map[targetKey].tracking?.productionStep,
                updatedAt: nowIso,
              },
            };
            await prisma.siteSettings.update({
              where: { config_key: 'ava_order_meta_v1' },
              data: { config_value: map },
            });
          }
        }
      } catch (metaErr) {
        console.warn('[Webhook Dimona] Falha ao atualizar ava_order_meta_v1:', metaErr);
      }
    }

    // 3. Registra o evento de log histórico no PostgreSQL
    try {
      const logKey = `dimona_webhook_log_${Date.now()}`;
      await prisma.siteSettings.create({
        data: {
          config_key: logKey,
          config_value: {
            received_at: nowIso,
            payload,
          },
        },
      });
    } catch (logErr) {
      console.warn('Erro ao salvar log histórico do webhook:', logErr);
    }

    return NextResponse.json({
      success: true,
      message: 'Webhook da Dimona processado com sucesso!',
      orderId,
      status: newStatus,
    }, { status: 200 });
  } catch (error: any) {
    console.error('Erro ao processar Webhook Dimona:', error);
    return NextResponse.json({
      success: false,
      error: error.message,
    }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({
    status: 'online',
    endpoint: 'Webhook Oficial Dimona Dropsimples — AVA Sem Limites',
    methods: ['POST'],
    timestamp: new Date().toISOString(),
  });
}
