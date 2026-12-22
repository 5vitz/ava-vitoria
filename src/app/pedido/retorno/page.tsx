import React from "react";
import Link from "next/link";
import CartClearOnReturn from "./CartClearOnReturn";

export const dynamic = "force-dynamic";

function firstParam(value?: string | string[]): string {
  const raw = Array.isArray(value) ? value[0] : value;
  const cleaned = (raw || "").trim();
  return cleaned.toLowerCase() === "null" || cleaned.toLowerCase() === "undefined" ? "" : cleaned;
}

export default async function PedidoRetornoPage({
  searchParams,
}: {
  searchParams: Promise<{
    result?: string | string[];
    status?: string | string[];
    collection_status?: string | string[];
    orderId?: string | string[];
    external_reference?: string | string[];
    payment_id?: string | string[];
  }>;
}) {
  const params = await searchParams;
  // O Mercado Pago pode enviar ?status= duplicado (array) ou "null" ao clicar em "Voltar à loja"
  const mpStatus = (
    firstParam(params.collection_status) ||
    firstParam(params.status) ||
    ""
  ).toLowerCase();
  const explicitResult = firstParam(params.result).toLowerCase();
  const status = mpStatus || explicitResult || "cancelled";
  const orderId = firstParam(params.orderId) || firstParam(params.external_reference);
  const paymentId = firstParam(params.payment_id);

  const isApproved = status === "approved";
  const isFailure =
    status === "failure" ||
    status === "rejected" ||
    status === "cancelled" ||
    status === "canceled";

  const title = isApproved
    ? "Pedido Confirmado"
    : isFailure
    ? "Pagamento não concluído"
    : "Aguardando Confirmação";

  const subtitle = isApproved
    ? "Seu pagamento foi aprovado pelo Mercado Pago. Sua peça já entrou na esteira fiscal e de estamparia sob demanda da AVA Sem Limites."
    : isFailure
    ? "O pagamento não foi finalizado ou você optou por voltar à loja. Nenhuma cobrança foi realizada e sua sacola foi preservada — você pode adicionar mais peças ou finalizar quando quiser."
    : "Recebemos seu pedido e estamos aguardando a confirmação do pagamento (PIX / boleto). Assim que compensar, iniciaremos a produção automaticamente.";

  return (
    <main
      style={{
        minHeight: "82vh",
        background: "#FEFCF5",
        color: "#111111",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "48px 20px",
      }}
    >
      <CartClearOnReturn shouldClear={!isFailure} />
      <div
        style={{
          maxWidth: "540px",
          width: "100%",
          border: "1px solid #111111",
          background: "#FFFFFF",
          padding: "40px 32px",
          display: "flex",
          flexDirection: "column",
          gap: "18px",
        }}
      >
        <div
          style={{
            fontSize: "11px",
            letterSpacing: "0.18em",
            textTransform: "uppercase",
            color: isApproved ? "#15803D" : isFailure ? "#B91C1C" : "#92400E",
            fontWeight: 600,
          }}
        >
          AVA SEM LIMITES · {isApproved ? "PAGAMENTO APROVADO" : isFailure ? "NÃO CONCLUÍDO" : "PENDENTE"}
        </div>

        <h1
          style={{
            margin: 0,
            fontSize: "28px",
            fontWeight: 400,
            letterSpacing: "-0.01em",
          }}
        >
          {title}
        </h1>

        <p style={{ margin: 0, fontSize: "14px", lineHeight: 1.6, color: "#424245" }}>
          {subtitle}
        </p>

        {(orderId || paymentId) && (
          <div
            style={{
              padding: "14px 16px",
              background: "#FEFCF5",
              border: "1px solid rgba(0, 0, 0, 0.14)",
              display: "flex",
              flexDirection: "column",
              gap: "6px",
              fontSize: "12px",
            }}
          >
            {orderId && (
              <div>
                <span style={{ color: "#6E6E73" }}>Código do Pedido: </span>
                <strong>AVA-{orderId.slice(0, 8).toUpperCase()}</strong>
              </div>
            )}
            {paymentId && (
              <div>
                <span style={{ color: "#6E6E73" }}>Transação Mercado Pago: </span>
                <strong>#{paymentId}</strong>
              </div>
            )}
          </div>
        )}

        <div style={{ display: "flex", gap: "12px", marginTop: "8px", flexWrap: "wrap" }}>
          <Link
            href="/"
            style={{
              display: "inline-block",
              padding: "12px 24px",
              background: "#111111",
              color: "#FEFCF5",
              textDecoration: "none",
              fontSize: "12px",
              letterSpacing: "0.12em",
              textTransform: "uppercase",
            }}
          >
            Voltar para a Vitrine
          </Link>
        </div>
      </div>
    </main>
  );
}
