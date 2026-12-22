const MP_API_BASE = 'https://api.mercadopago.com';

export function getMercadoPagoConfig() {
  const accessToken = (process.env.MERCADOPAGO_ACCESS_TOKEN || '').trim();
  const publicBaseUrl = (
    process.env.NEXTAUTH_URL || 'https://avasemlimites.com.br'
  ).replace(/\/+$/, '');

  return {
    accessToken,
    publicBaseUrl,
    configured: Boolean(accessToken),
    isSandbox: accessToken.startsWith('TEST-'),
  };
}

export interface MercadoPagoPreferenceItem {
  id: string;
  title: string;
  description?: string;
  quantity: number;
  unitPrice: number;
}

export interface CreateMercadoPagoPreferenceInput {
  orderId: string;
  customerName: string;
  customerEmail: string;
  customerCpf?: string;
  customerPhone?: string;
  shippingCost?: number;
  items: MercadoPagoPreferenceItem[];
}

export async function createMercadoPagoPreference(
  input: CreateMercadoPagoPreferenceInput
): Promise<{
  success: boolean;
  preferenceId?: string;
  initPoint?: string;
  sandboxInitPoint?: string;
  error?: string;
}> {
  const { accessToken, publicBaseUrl, configured, isSandbox } = getMercadoPagoConfig();
  if (!configured) {
    return {
      success: false,
      error: 'MERCADOPAGO_ACCESS_TOKEN não configurado no ambiente.',
    };
  }

  const cleanCpf = (input.customerCpf || '').replace(/\D/g, '');
  const cleanPhone = (input.customerPhone || '').replace(/\D/g, '');
  const nameParts = input.customerName.trim().split(/\s+/);
  const firstName = nameParts[0] || input.customerName;
  const lastName = nameParts.slice(1).join(' ') || undefined;
  const shippingCost = Number(input.shippingCost || 0);

  const payload: Record<string, any> = {
    external_reference: input.orderId,
    statement_descriptor: 'AVA SEM LIMITES',
    items: input.items.map((it) => ({
      id: it.id,
      title: it.title,
      description: it.description || it.title,
      quantity: Number(it.quantity) || 1,
      currency_id: 'BRL',
      unit_price: Number(Number(it.unitPrice).toFixed(2)),
    })),
    ...(shippingCost > 0
      ? {
          shipments: {
            cost: Number(shippingCost.toFixed(2)),
            mode: 'not_specified',
          },
        }
      : {}),
    payer: {
      name: firstName,
      ...(lastName ? { surname: lastName } : {}),
      email: input.customerEmail,
      ...(cleanCpf.length === 11
        ? { identification: { type: 'CPF', number: cleanCpf } }
        : cleanCpf.length === 14
        ? { identification: { type: 'CNPJ', number: cleanCpf } }
        : {}),
      ...(cleanPhone.length >= 10
        ? {
            phone: {
              area_code: cleanPhone.slice(0, 2),
              number: cleanPhone.slice(2),
            },
          }
        : {}),
    },
    back_urls: {
      success: `${publicBaseUrl}/pedido/retorno?result=approved&orderId=${encodeURIComponent(input.orderId)}`,
      pending: `${publicBaseUrl}/pedido/retorno?result=pending&orderId=${encodeURIComponent(input.orderId)}`,
      failure: `${publicBaseUrl}/pedido/retorno?result=cancelled&orderId=${encodeURIComponent(input.orderId)}`,
    },
    auto_return: 'approved',
    notification_url: `${publicBaseUrl}/api/webhooks/mercadopago`,
  };

  try {
    const res = await fetch(`${MP_API_BASE}/checkout/preferences`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      cache: 'no-store',
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.id) {
      return {
        success: false,
        error:
          data?.message ||
          data?.error ||
          `Mercado Pago recusou a criação do checkout (HTTP ${res.status}).`,
      };
    }

    return {
      success: true,
      preferenceId: String(data.id),
      initPoint: isSandbox ? data.sandbox_init_point || data.init_point : data.init_point,
      sandboxInitPoint: data.sandbox_init_point,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Erro de comunicação com o Mercado Pago.',
    };
  }
}

export async function getMercadoPagoPayment(paymentId: string): Promise<{
  success: boolean;
  payment?: {
    id: string;
    status: string;
    statusDetail?: string;
    externalReference?: string;
    transactionAmount: number;
    paymentMethodId?: string;
    paymentTypeId?: string;
    payerEmail?: string;
  };
  error?: string;
}> {
  const { accessToken, configured } = getMercadoPagoConfig();
  if (!configured) {
    return { success: false, error: 'MERCADOPAGO_ACCESS_TOKEN não configurado.' };
  }

  try {
    const res = await fetch(`${MP_API_BASE}/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: 'no-store',
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.id) {
      return {
        success: false,
        error: data?.message || `Pagamento não encontrado no Mercado Pago (HTTP ${res.status}).`,
      };
    }

    return {
      success: true,
      payment: {
        id: String(data.id),
        status: String(data.status || 'pending'),
        statusDetail: data.status_detail ? String(data.status_detail) : undefined,
        externalReference: data.external_reference ? String(data.external_reference) : undefined,
        transactionAmount: Number(data.transaction_amount || 0),
        paymentMethodId: data.payment_method_id ? String(data.payment_method_id) : undefined,
        paymentTypeId: data.payment_type_id ? String(data.payment_type_id) : undefined,
        payerEmail: data.payer?.email ? String(data.payer.email) : undefined,
      },
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Erro ao consultar pagamento no Mercado Pago.',
    };
  }
}
