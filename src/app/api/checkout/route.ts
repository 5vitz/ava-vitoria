import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { customerName, customerEmail, items } = body;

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

    // Validar formato de cada item na sacola
    for (const item of items) {
      if (!item.variantId || typeof item.variantId !== "string" || !item.quantity || typeof item.quantity !== "number" || item.quantity <= 0) {
        return NextResponse.json({ error: "Item da sacola com dados ou quantidades inválidos." }, { status: 400 });
      }
    }

    // 2. Transação para reserva de estoque e criação do pedido
    const order = await prisma.$transaction(async (tx) => {
      // Evitar duplicidade nos itens enviados e agrupar quantidades se houver
      const groupedItemsMap = new Map<string, number>();
      for (const item of items) {
        const qty = groupedItemsMap.get(item.variantId) || 0;
        groupedItemsMap.set(item.variantId, qty + item.quantity);
      }

      // Ordenar os IDs das variantes de forma alfanumérica para garantir ordem consistente de bloqueio e evitar deadlocks
      const sortedVariantIds = Array.from(groupedItemsMap.keys()).sort((a, b) => a.localeCompare(b));

      const orderItemsData = [];
      let totalAmount = 0;

      for (const variantId of sortedVariantIds) {
        const quantityOrdered = groupedItemsMap.get(variantId)!;

        // Print-on-Demand (Sob Demanda): valida a existência da variante sem travar por estoque físico manual
        const variant = await tx.stockVariant.findUnique({
          where: { id: variantId },
          include: {
            product: {
              select: { price: true, name: true },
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
      }

      // Criar o pedido (Order) e itens de pedido (OrderItem) no banco
      const newOrder = await tx.order.create({
        data: {
          status: "pending",
          customer_name: customerName,
          customer_email: customerEmail,
          total_amount: totalAmount,
          items: {
            create: orderItemsData
          }
        }
      });

      return newOrder;
    }, {
      timeout: 10000, // Timeout de 10 segundos
    });

    return NextResponse.json({
      success: true,
      orderId: order.id,
      totalAmount: Number(order.total_amount),
      status: order.status
    });

  } catch (error: any) {
    console.error("Erro ao realizar checkout:", error);
    return NextResponse.json({
      success: false,
      error: error.message || "Erro desconhecido ao processar o checkout."
    }, { status: 500 });
  }
}
