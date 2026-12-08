import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

interface ShippingOption {
  service: string;
  carrier: string;
  price: number;
  daysMin: number;
  daysMax: number;
  source: 'DIMONA_API' | 'TABELA_REGIONAL_DIMONA';
}

// Tabela regional calibrada a partir da fábrica Dimona (Rio de Janeiro / RJ) + produção PoD (2-4 dias úteis)
const REGIONAL_SHIPPING_BY_UF: Record<
  string,
  { econPrice: number; econDays: [number, number]; expPrice: number; expDays: [number, number] }
> = {
  RJ: { econPrice: 14.9, econDays: [3, 5], expPrice: 22.9, expDays: [2, 4] },
  ES: { econPrice: 18.9, econDays: [4, 7], expPrice: 29.9, expDays: [3, 5] },
  SP: { econPrice: 18.9, econDays: [4, 7], expPrice: 28.9, expDays: [3, 5] },
  MG: { econPrice: 18.9, econDays: [4, 7], expPrice: 29.9, expDays: [3, 5] },
  PR: { econPrice: 22.9, econDays: [5, 8], expPrice: 36.9, expDays: [4, 6] },
  SC: { econPrice: 23.9, econDays: [5, 8], expPrice: 37.9, expDays: [4, 6] },
  RS: { econPrice: 25.9, econDays: [6, 9], expPrice: 41.9, expDays: [4, 7] },
  DF: { econPrice: 23.9, econDays: [5, 8], expPrice: 38.9, expDays: [4, 6] },
  GO: { econPrice: 24.9, econDays: [5, 9], expPrice: 39.9, expDays: [4, 6] },
  BA: { econPrice: 25.9, econDays: [6, 10], expPrice: 42.9, expDays: [4, 7] },
  PE: { econPrice: 28.9, econDays: [7, 11], expPrice: 46.9, expDays: [5, 8] },
  CE: { econPrice: 29.9, econDays: [7, 12], expPrice: 48.9, expDays: [5, 8] },
};

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawCep = String(body?.cep || '').replace(/\D/g, '');
    const quantity = Math.max(1, Number(body?.quantity) || 1);

    if (rawCep.length !== 8) {
      return NextResponse.json(
        { success: false, error: 'Informe um CEP válido com 8 dígitos.' },
        { status: 400 }
      );
    }

    // 1. Consulta ViaCEP para validar endereço e UF reais
    let city = '';
    let uf = '';
    try {
      const viaRes = await fetch(`https://viacep.com.br/ws/${rawCep}/json/`, {
        cache: 'no-store',
      });
      if (viaRes.ok) {
        const viaData = await viaRes.json();
        if (viaData?.erro) {
          return NextResponse.json(
            { success: false, error: 'CEP não encontrado. Verifique os números digitados.' },
            { status: 404 }
          );
        }
        city = String(viaData.localidade || '');
        uf = String(viaData.uf || '').toUpperCase();
      }
    } catch {
      // Fallback silencioso se ViaCEP oscilar
    }

    // 2. Tenta cotação em tempo real via API Dimona (quando disponível no endpoint)
    const dimonaKey = (process.env.DIMONA_API_KEY || '').trim();
    const dimonaBase = (process.env.DIMONA_API_URL || 'https://admin.camisadimona.com.br/api/v2').replace(
      /\/+$/,
      ''
    );

    if (dimonaKey) {
      try {
        const dimonaRes = await fetch(`${dimonaBase}/shipping`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'api-key': dimonaKey,
          },
          body: JSON.stringify({
            zipcode: rawCep,
            quantity,
          }),
          signal: AbortSignal.timeout(4000),
        });

        if (dimonaRes.ok) {
          const dimonaData = await dimonaRes.json();
          const rawOptions = Array.isArray(dimonaData)
            ? dimonaData
            : Array.isArray(dimonaData?.options)
              ? dimonaData.options
              : Array.isArray(dimonaData?.methods)
                ? dimonaData.methods
                : [];

          if (rawOptions.length > 0) {
            const mapped: ShippingOption[] = rawOptions
              .map((opt: any) => ({
                service: String(opt.name || opt.service || 'Entrega Dimona'),
                carrier: String(opt.carrier || 'Dimona Logística'),
                price: Number(opt.price || opt.value || 0),
                daysMin: Math.max(2, Number(opt.days_min || opt.deadline || 4)),
                daysMax: Math.max(4, Number(opt.days_max || (Number(opt.deadline || 5) + 2))),
                source: 'DIMONA_API' as const,
              }))
              .filter((o: ShippingOption) => o.price > 0);

            if (mapped.length > 0) {
              return NextResponse.json({
                success: true,
                cep: `${rawCep.slice(0, 5)}-${rawCep.slice(5)}`,
                destination: city && uf ? `${city} / ${uf}` : `CEP ${rawCep}`,
                options: mapped,
              });
            }
          }
        }
      } catch {
        // Segue automaticamente para a tabela regional Dimona (Origem RJ)
      }
    }

    // 3. Tabela Regional Dimona (Origem Fábrica RJ + 2-4 dias úteis de produção PoD)
    const reg = REGIONAL_SHIPPING_BY_UF[uf] || {
      econPrice: 31.9,
      econDays: [7, 13] as [number, number],
      expPrice: 52.9,
      expDays: [5, 9] as [number, number],
    };

    const extraWeightAddon = quantity > 1 ? (quantity - 1) * 3.5 : 0;

    const options: ShippingOption[] = [
      {
        service: 'Envio Econômico (J&T / PAC)',
        carrier: 'Dimona · Origem RJ',
        price: Number((reg.econPrice + extraWeightAddon).toFixed(2)),
        daysMin: reg.econDays[0],
        daysMax: reg.econDays[1],
        source: 'TABELA_REGIONAL_DIMONA',
      },
      {
        service: 'Envio Expresso (SEDEX / Jadlog)',
        carrier: 'Dimona · Origem RJ',
        price: Number((reg.expPrice + extraWeightAddon * 1.4).toFixed(2)),
        daysMin: reg.expDays[0],
        daysMax: reg.expDays[1],
        source: 'TABELA_REGIONAL_DIMONA',
      },
    ];

    return NextResponse.json({
      success: true,
      cep: `${rawCep.slice(0, 5)}-${rawCep.slice(5)}`,
      destination: city && uf ? `${city} / ${uf}` : `CEP ${rawCep}`,
      options,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro ao calcular frete.' },
      { status: 500 }
    );
  }
}
