import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  createMercadoPagoPreference,
  getMercadoPagoConfig,
} from "@/lib/mercadopagoClient";

export const dynamic = "force-dynamic";

const ORDER_META_KEY = "ava_order_meta_v1";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      customerName,
      customerEmail,
      customerCpf,
      customerPhone,
      shippingCep,
      shippingStreet,
      shippingNumber,
      shippingNeighborhood,
      shippingCity,
      shippingUf,
      shippingOption,
      items,
    } = body;

    const shippingCost =
      shippingOption && Number(shippingOption.price) > 0
        ? Number(Number(shippingOption.price).toFixed(2))
        : 0;

    // 1. Validações básicas de entrada
    if (!customerName || typeof customerName !== "string" || customerName.trim().length === 0) {
      return NextResponse.json({ error: "Nome do cliente inválido." }, { status: 400 });
    }
    if (!customerEmail || typeof customerEmail !== "string" || !customerEmail.includes("@")) {
      return NextResponse.json({ error: "Email do cliente inválido." }, { status: 400 });
    }
    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "A sacola está vazia ou os itens são inválidos." }, { status: 400 });
    }

    for (const item of items) {
      if (
        !item.variantId ||
        typeof item.variantId !== "string" ||
        !item.quantity ||
        typeof item.quantity !== "number" ||
        item.quantity <= 0
      ) {
        return NextResponse.json(
          { error: "Item da sacola com dados ou quantidades inválidos." },
          { status: 400 }
        );
      }
    }

    // 2. Transação para criação do pedido (Print-on-Demand: sem trava artificial de estoque físico)
    const txResult = await prisma.$transaction(
      async (tx) => {
        const groupedItemsMap = new Map<string, number>();
        for (const item of items) {
          const qty = groupedItemsMap.get(item.variantId) || 0;
          groupedItemsMap.set(item.variantId, qty + item.quantity);
        }

        const sortedVariantIds = Array.from(groupedItemsMap.keys()).sort((a, b) =>
          a.localeCompare(b)
        );

        const orderItemsData: Array<{ variant_id: string; quantity: number; unit_price: number }> = [];
        const mpItems: Array<{
          id: string;
          title: string;
          description: string;
          quantity: number;
          unitPrice: number;
        }> = [];
        let totalAmount = 0;

        for (const variantId of sortedVariantIds) {
          const quantityOrdered = groupedItemsMap.get(variantId)!;

          const variant = await tx.stockVariant.findUnique({
            where: { id: variantId },
            include: {
              product: {
                select: { id: true, price: true, name: true, product_category: true },
              },
            },
          });

          if (!variant || !variant.product) {
            throw new Error(`Variante com ID ${variantId} não encontrada no catálogo.`);
          }

          const price = Number(variant.product.price);
          const subtotal = price * quantityOrdered;
          totalAmount += subtotal;

          orderItemsData.push({
            variant_id: variantId,
            quantity: quantityOrdered,
            unit_price: price,
          });

          mpItems.push({
            id: variant.id,
            title: `${variant.product.name} (${variant.color} · ${variant.size})`,
            description: `AVA Sem Limites — ${variant.product.name} · Cor ${variant.color} · Tam ${variant.size}`,
            quantity: quantityOrdered,
            unitPrice: price,
          });
        }

        const newOrder = await tx.order.create({
          data: {
            status: "pending",
            customer_name: customerName.trim(),
            customer_email: customerEmail.trim(),
            total_amount: Number((totalAmount + shippingCost).toFixed(2)),
            items: {
              create: orderItemsData,
            },
          },
        });

        return { order: newOrder, mpItems };
      },
      { timeout: 10000 }
    );

    const { order, mpItems } = txResult;

    // 3. Salva dados fiscais e de entrega (CPF, Telefone, Endereço, Frete) para uso automático na NF-e (Bling) e envio (Dimona)
    try {
      const existingRow = await prisma.siteSettings.findUnique({
        where: { config_key: ORDER_META_KEY },
      });
      const currentMap =
        existingRow?.config_value && typeof existingRow.config_value === "object"
          ? { ...(existingRow.config_value as Record<string, any>) }
          : {};

      currentMap[order.id] = {
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerCpf: (customerCpf || "").replace(/\D/g, ""),
        customerPhone: (customerPhone || "").replace(/\D/g, ""),
        shipping: shippingOption
          ? {
              service: String(shippingOption.service || "Padrão"),
              carrier: String(shippingOption.carrier || "Correios"),
              price: shippingCost,
            }
          : null,
        address: {
          cep: (shippingCep || "").replace(/\D/g, ""),
          street: (shippingStreet || "").trim(),
          number: (shippingNumber || "").trim(),
          neighborhood: (shippingNeighborhood || "").trim(),
          city: (shippingCity || "").trim(),
          uf: (shippingUf || "").trim().toUpperCase(),
        },
        createdAt: new Date().toISOString(),
      };

      await prisma.siteSettings.upsert({
        where: { config_key: ORDER_META_KEY },
        update: { config_value: currentMap as any },
        create: { config_key: ORDER_META_KEY, config_value: currentMap as any },
      });
    } catch {
      // Não bloqueia o checkout se falhar persistência auxiliar
    }

    // 4. Se o Mercado Pago estiver configurado, gera o Checkout Pro oficial (PIX + Cartão + Frete)
    const mpConfig = getMercadoPagoConfig();
    if (mpConfig.configured) {
      const pref = await createMercadoPagoPreference({
        orderId: order.id,
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerCpf,
        customerPhone,
        shippingCost,
        items: mpItems,
      });

      if (!pref.success || !pref.initPoint) {
        return NextResponse.json(
          {
            success: false,
            error:
              pref.error ||
              "Não foi possível iniciar o pagamento no Mercado Pago. Tente novamente.",
          },
          { status: 502 }
        );
      }

      return NextResponse.json({
        success: true,
        orderId: order.id,
        totalAmount: Number(order.total_amount),
        status: order.status,
        paymentProvider: "MERCADO_PAGO",
        checkoutUrl: pref.initPoint,
        preferenceId: pref.preferenceId,
      });
    }

    // Fallback seguro caso MERCADOPAGO_ACCESS_TOKEN ainda não esteja no .env
    return NextResponse.json({
      success: true,
      orderId: order.id,
      totalAmount: Number(order.total_amount),
      status: order.status,
      paymentProvider: "RESERVA_LOCAL",
      checkoutUrl: null,
    });
  } catch (error: any) {
    console.error("Erro ao realizar checkout:", error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || "Erro desconhecido ao processar o checkout.",
      },
      { status: 500 }
    );
  }
}
