import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getMercadoPagoPayment } from "@/lib/mercadopagoClient";

export const dynamic = "force-dynamic";

const WORKFLOW_SETTINGS_KEY = "ava_corporate_workflow_v1";

export async function GET() {
  return NextResponse.json({
    success: true,
    webhook: "mercado_pago_ava_sem_limites",
    status: "active",
  });
}

export async function POST(req: Request) {
  try {
    const url = new URL(req.url);
    const body = await req.json().catch(() => ({}));

    const topic =
      body?.type ||
      body?.topic ||
      url.searchParams.get("type") ||
      url.searchParams.get("topic") ||
      "";

    const paymentId =
      body?.data?.id ||
      url.searchParams.get("data.id") ||
      url.searchParams.get("id") ||
      "";

    // Ignora notificações que não sejam de pagamento (ex: merchant_order) retornando 200
    if (topic && topic !== "payment") {
      return NextResponse.json({ received: true, ignored: topic });
    }

    if (!paymentId) {
      return NextResponse.json({ received: true, warning: "paymentId ausente" });
    }

    // Validação anti-fraude consultando o pagamento diretamente na API oficial do Mercado Pago
    const mpRes = await getMercadoPagoPayment(String(paymentId));
    if (!mpRes.success || !mpRes.payment) {
      console.error("[Webhook MP] Falha ao consultar pagamento:", mpRes.error);
      return NextResponse.json({ received: true, error: mpRes.error }, { status: 200 });
    }

    const payment = mpRes.payment;
    const orderId = payment.externalReference;
    if (!orderId) {
      return NextResponse.json({ received: true, warning: "external_reference ausente" });
    }

    const mappedStatus =
      payment.status === "approved"
        ? "paid"
        : payment.status === "rejected" || payment.status === "cancelled"
        ? "cancelled"
        : "pending";

    // Atualiza o pedido no banco relacional
    const updatedOrder = await prisma.order.update({
      where: { id: orderId },
      data: {
        status: mappedStatus,
        payment_id: payment.id,
      },
      include: {
        items: {
          include: {
            variant: {
              include: {
                product: true,
              },
            },
          },
        },
      },
    });

    // Quando o pagamento é APROVADO, injeta automaticamente o pedido na Esteira (1_AGUARDANDO_NFE)
    // para o Flávio emitir a NF-e no Bling (Depto 02) e liberar a produção na Dimona (Depto 04)
    if (mappedStatus === "paid") {
      try {
        const wfRow = await prisma.siteSettings.findUnique({
          where: { config_key: WORKFLOW_SETTINGS_KEY },
        });
        if (wfRow && wfRow.config_value && typeof wfRow.config_value === "object") {
          const state = wfRow.config_value as any;
          const liveOrders: any[] = Array.isArray(state.liveOrders) ? state.liveOrders : [];
          const alreadyExists = liveOrders.some(
            (o) => o.id === updatedOrder.id || o.paymentId === payment.id
          );

          if (!alreadyExists) {
            const firstItem = updatedOrder.items[0];
            const totalQty = updatedOrder.items.reduce((acc, it) => acc + it.quantity, 0);
            const shortCode = `AVA-${updatedOrder.id.slice(0, 8).toUpperCase()}`;

            const newPipelineOrder = {
              id: updatedOrder.id,
              orderCode: shortCode,
              paymentId: payment.id,
              paymentMethod: payment.paymentMethodId || "mercado_pago",
              customerName: updatedOrder.customer_name,
              customerEmail: updatedOrder.customer_email,
              productTitle: firstItem?.variant?.product?.name || "Peça AVA Sem Limites",
              garmentModel: firstItem?.variant?.product?.product_category || "Camiseta Algodão",
              color: firstItem?.variant?.color || "Padrão",
              size: firstItem?.variant?.size || "M",
              qty: totalQty || 1,
              salePrice: Number(updatedOrder.total_amount),
              productionStep: "1_AGUARDANDO_NFE",
              createdAt: new Date().toISOString(),
            };

            state.liveOrders = [newPipelineOrder, ...liveOrders];
            await prisma.siteSettings.update({
              where: { config_key: WORKFLOW_SETTINGS_KEY },
              data: { config_value: state },
            });
          }
        }
      } catch (wfErr) {
        console.error("[Webhook MP] Erro ao injetar pedido na esteira:", wfErr);
      }
    }

    return NextResponse.json({
      received: true,
      orderId,
      paymentId: payment.id,
      status: mappedStatus,
    });
  } catch (err: any) {
    console.error("[Webhook MP] Erro inesperado:", err);
    return NextResponse.json({ received: true, error: err?.message }, { status: 200 });
  }
}
