import { prisma } from '@/lib/db';

const BLING_OAUTH_KEY = 'ava_bling_oauth_v3';
const BLING_API_BASE = 'https://api.bling.com.br/Api/v3';
const BLING_AUTH_BASE = 'https://www.bling.com.br/Api/v3/oauth';

export interface BlingStoredTokens {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_at: number; // timestamp ms
  scope?: string;
  connected_at: string;
  updated_at: string;
  company_name?: string;
  company_cnpj?: string;
}

export interface BlingConnectionStatus {
  envConfigured: boolean;
  connected: boolean;
  redirectUri: string;
  companyName: string | null;
  companyCnpj: string | null;
  connectedAt: string | null;
  expiresAt: string | null;
  tokenExpired: boolean;
}

export function getBlingEnvConfig() {
  const clientId = (process.env.BLING_CLIENT_ID || '').trim();
  const clientSecret = (process.env.BLING_CLIENT_SECRET || '').trim();
  const baseUrl = (process.env.NEXTAUTH_URL || 'http://localhost:3000').replace(/\/+$/, '');
  const redirectUri = (
    process.env.BLING_REDIRECT_URI || `${baseUrl}/api/bling/callback`
  ).trim();

  return {
    clientId,
    clientSecret,
    redirectUri,
    configured: Boolean(clientId && clientSecret),
  };
}

export function getBlingAuthUrl(state: string): string {
  const { clientId, redirectUri } = getBlingEnvConfig();
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    state,
    redirect_uri: redirectUri,
  });
  return `${BLING_AUTH_BASE}/authorize?${params.toString()}`;
}

export async function loadBlingTokens(): Promise<BlingStoredTokens | null> {
  const row = await prisma.siteSettings.findUnique({
    where: { config_key: BLING_OAUTH_KEY },
  });
  if (!row || !row.config_value || typeof row.config_value !== 'object') {
    return null;
  }
  const val = row.config_value as unknown as Partial<BlingStoredTokens>;
  if (!val.access_token || !val.refresh_token) return null;
  return val as BlingStoredTokens;
}

export async function saveBlingTokens(tokens: BlingStoredTokens): Promise<void> {
  await prisma.siteSettings.upsert({
    where: { config_key: BLING_OAUTH_KEY },
    update: { config_value: tokens as any },
    create: { config_key: BLING_OAUTH_KEY, config_value: tokens as any },
  });
}

export async function clearBlingTokens(): Promise<void> {
  await prisma.siteSettings.deleteMany({
    where: { config_key: BLING_OAUTH_KEY },
  });
}

function buildBasicAuthHeader(clientId: string, clientSecret: string): string {
  return `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`;
}

export async function exchangeBlingCodeForTokens(code: string): Promise<BlingStoredTokens> {
  const { clientId, clientSecret, redirectUri, configured } = getBlingEnvConfig();
  if (!configured) {
    throw new Error('BLING_CLIENT_ID e BLING_CLIENT_SECRET não configurados no .env.');
  }

  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri,
  });

  const res = await fetch(`${BLING_API_BASE}/oauth/token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: '1.0',
      Authorization: buildBasicAuthHeader(clientId, clientSecret),
    },
    body: body.toString(),
    cache: 'no-store',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.access_token) {
    const errMsg =
      data?.error?.description ||
      data?.error_description ||
      data?.error?.message ||
      `Falha ao trocar código OAuth (HTTP ${res.status}).`;
    throw new Error(errMsg);
  }

  const now = Date.now();
  const expiresInSec = Number(data.expires_in) || 21600;
  const stored: BlingStoredTokens = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    token_type: data.token_type || 'Bearer',
    expires_at: now + expiresInSec * 1000,
    scope: data.scope,
    connected_at: new Date(now).toISOString(),
    updated_at: new Date(now).toISOString(),
  };

  await saveBlingTokens(stored);
  return stored;
}

export async function refreshBlingTokens(current: BlingStoredTokens): Promise<BlingStoredTokens> {
  const { clientId, clientSecret, configured } = getBlingEnvConfig();
  if (!configured) {
    throw new Error('BLING_CLIENT_ID e BLING_CLIENT_SECRET não configurados no .env.');
  }

  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: current.refresh_token,
  });

  const res = await fetch(`${BLING_API_BASE}/oauth/token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: '1.0',
      Authorization: buildBasicAuthHeader(clientId, clientSecret),
    },
    body: body.toString(),
    cache: 'no-store',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.access_token) {
    const errMsg =
      data?.error?.description ||
      data?.error_description ||
      data?.error?.message ||
      `Falha ao renovar token Bling (HTTP ${res.status}). Reconecte no Depto 03 · TI.`;
    throw new Error(errMsg);
  }

  const now = Date.now();
  const expiresInSec = Number(data.expires_in) || 21600;
  const updated: BlingStoredTokens = {
    ...current,
    access_token: data.access_token,
    refresh_token: data.refresh_token || current.refresh_token,
    token_type: data.token_type || 'Bearer',
    expires_at: now + expiresInSec * 1000,
    scope: data.scope || current.scope,
    updated_at: new Date(now).toISOString(),
  };

  await saveBlingTokens(updated);
  return updated;
}

export async function ensureValidBlingToken(): Promise<BlingStoredTokens> {
  const tokens = await loadBlingTokens();
  if (!tokens) {
    throw new Error('Bling ainda não conectado. Autorize o OAuth 2.0 no Depto 03 · Arquitetura & TI.');
  }

  // Renova com margem de segurança de 5 minutos antes da expiração
  if (Date.now() >= tokens.expires_at - 5 * 60 * 1000) {
    return refreshBlingTokens(tokens);
  }

  return tokens;
}

export async function blingFetch(
  path: string,
  init: RequestInit = {}
): Promise<{ ok: boolean; status: number; data: any }> {
  let tokens = await ensureValidBlingToken();

  const doRequest = async (accessToken: string) => {
    const url = path.startsWith('http') ? path : `${BLING_API_BASE}${path}`;
    const res = await fetch(url, {
      ...init,
      headers: {
        Accept: 'application/json',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init.headers || {}),
        Authorization: `Bearer ${accessToken}`,
      },
      cache: 'no-store',
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  };

  let result = await doRequest(tokens.access_token);

  // Retry único renovando o token caso o Bling devolva 401
  if (result.status === 401) {
    tokens = await refreshBlingTokens(tokens);
    result = await doRequest(tokens.access_token);
  }

  return result;
}

export async function getBlingConnectionStatus(): Promise<BlingConnectionStatus> {
  const env = getBlingEnvConfig();
  const tokens = await loadBlingTokens();

  return {
    envConfigured: env.configured,
    connected: Boolean(tokens?.access_token),
    redirectUri: env.redirectUri,
    companyName: tokens?.company_name || null,
    companyCnpj: tokens?.company_cnpj || null,
    connectedAt: tokens?.connected_at || null,
    expiresAt: tokens?.expires_at ? new Date(tokens.expires_at).toISOString() : null,
    tokenExpired: tokens ? Date.now() >= tokens.expires_at : false,
  };
}

export async function testBlingConnection(): Promise<{
  success: boolean;
  companyName?: string;
  companyCnpj?: string;
  error?: string;
}> {
  try {
    const res = await blingFetch('/empresas/me/dados-basicos');
    if (!res.ok) {
      return {
        success: false,
        error:
          res.data?.error?.description ||
          res.data?.error?.message ||
          `Bling respondeu HTTP ${res.status}`,
      };
    }

    const company = res.data?.data || {};
    const companyName = company.nome || company.nomeFantasia || 'Conta Bling Conectada';
    const companyCnpj = company.cnpj || '';

    const current = await loadBlingTokens();
    if (current) {
      await saveBlingTokens({
        ...current,
        company_name: companyName,
        company_cnpj: companyCnpj,
        updated_at: new Date().toISOString(),
      });
    }

    return { success: true, companyName, companyCnpj };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro ao testar conexão com o Bling.' };
  }
}

export interface BlingNfeSummary {
  id: number;
  numero: string;
  serie: number;
  situacao: number;
  situacaoLabel: string;
  dataEmissao: string;
  contatoNome: string;
  valorNota: number;
  chaveAcesso?: string;
  linkDanfe?: string;
  linkXml?: string;
}

const NFE_SITUACAO_MAP: Record<number, string> = {
  1: 'Pendente (Rascunho)',
  2: 'Cancelada',
  3: 'Aguardando recibo',
  4: 'Rejeitada',
  5: 'Autorizada',
  6: 'Emitida DANFE',
  7: 'Registrada',
  8: 'Aguardando protocolo',
  9: 'Denegada',
  10: 'Consulta situação',
  11: 'Bloqueada',
};

export async function listBlingNfes(limit = 20): Promise<{
  success: boolean;
  items: BlingNfeSummary[];
  error?: string;
}> {
  try {
    const res = await blingFetch(`/nfe?limite=${Math.min(50, Math.max(1, limit))}`);
    if (!res.ok) {
      return {
        success: false,
        items: [],
        error:
          res.data?.error?.description ||
          res.data?.error?.message ||
          `Erro ao listar NF-es (HTTP ${res.status}).`,
      };
    }

    const rawList = Array.isArray(res.data?.data) ? res.data.data : [];
    const items: BlingNfeSummary[] = rawList.map((n: any) => ({
      id: Number(n.id),
      numero: String(n.numero || '—'),
      serie: Number(n.serie || 1),
      situacao: Number(n.situacao || 1),
      situacaoLabel: NFE_SITUACAO_MAP[Number(n.situacao || 1)] || `Situação ${n.situacao}`,
      dataEmissao: n.dataEmissao || '',
      contatoNome: n.contato?.nome || 'Cliente',
      valorNota: Number(n.valorNota || 0),
      chaveAcesso: n.chaveAcesso || undefined,
      linkDanfe: n.linkDanfe || n.linkPDF || undefined,
      linkXml: n.xml || undefined,
    }));

    // Na API v3 do Bling, GET /nfe (listagem) omite valorNota, linkDanfe e xml.
    // Buscamos GET /nfe/{id} apenas para as notas recentes que precisam desses campos (lotes de 2 para respeitar 3 req/s).
    const toEnrich = items.filter((it) => it.valorNota <= 0 || !it.linkDanfe).slice(0, 10);
    for (let i = 0; i < toEnrich.length; i += 2) {
      const batch = toEnrich.slice(i, i + 2);
      await Promise.all(
        batch.map(async (item) => {
          try {
            const detailRes = await blingFetch(`/nfe/${item.id}`);
            const d = detailRes.ok ? detailRes.data?.data : null;
            if (!d) return;
            const parsedValor = Number(d.valorNota ?? d.totais?.valorNota ?? 0);
            if (parsedValor > 0) item.valorNota = parsedValor;
            if (d.chaveAcesso) item.chaveAcesso = String(d.chaveAcesso);
            if (d.linkDanfe || d.linkPDF) item.linkDanfe = String(d.linkDanfe || d.linkPDF);
            if (d.xml) item.linkXml = String(d.xml);
          } catch {
            // Mantém o resumo caso o detalhe falhe
          }
        })
      );
    }

    return { success: true, items };
  } catch (err: any) {
    return { success: false, items: [], error: err?.message || 'Erro ao consultar NF-es no Bling.' };
  }
}

export interface CreateBlingNfeInput {
  customerName: string;
  customerDocument?: string; // CPF ou CNPJ somente dígitos
  customerEmail?: string;
  customerPhone?: string;
  address?: {
    street?: string;
    number?: string;
    neighborhood?: string;
    city?: string;
    uf?: string;
    cep?: string;
  };
  items: Array<{
    code: string;
    description: string;
    quantity: number;
    unitPrice: number;
    ncm?: string;
  }>;
  transmit?: boolean; // false = cria rascunho seguro no Bling; true = transmite SEFAZ
}

export async function createBlingNfe(input: CreateBlingNfeInput): Promise<{
  success: boolean;
  nfeId?: number;
  numero?: string;
  chaveAcesso?: string;
  linkDanfe?: string;
  transmitted?: boolean;
  message?: string;
  error?: string;
}> {
  try {
    const cleanDoc = (input.customerDocument || '').replace(/\D/g, '');
    const tipoPessoa = cleanDoc.length === 14 ? 'J' : 'F';

    const nfePayload: Record<string, any> = {
      tipo: 1, // 1 = Saída
      dataOperacao: new Date().toISOString().slice(0, 19).replace('T', ' '),
      finalidade: 1, // 1 = NF-e normal
      contato: {
        nome: input.customerName || 'Consumidor Final',
        tipoPessoa,
        ...(cleanDoc ? { numeroDocumento: cleanDoc } : {}),
        ...(input.customerEmail ? { email: input.customerEmail } : {}),
        ...(input.customerPhone ? { telefone: input.customerPhone } : {}),
        endereco: {
          endereco: input.address?.street || 'Rua Sete de Setembro',
          numero: input.address?.number || '474',
          bairro: input.address?.neighborhood || 'Centro',
          cep: (input.address?.cep || '29015000').replace(/\D/g, ''),
          municipio: input.address?.city || 'Vitória',
          uf: input.address?.uf || 'ES',
        },
      },
      itens: input.items.map((it) => ({
        codigo: it.code || 'AVA-POD',
        descricao: it.description || 'Camiseta Algodão AVA Sem Limites',
        unidade: 'UN',
        quantidade: Number(it.quantity) || 1,
        valor: Number(it.unitPrice) || 1,
        tipo: 'P',
        origem: 0, // Nacional
        classificacaoFiscal: (it.ncm || '6109.10.00').replace(/\D/g, ''),
      })),
    };

    const createRes = await blingFetch('/nfe', {
      method: 'POST',
      body: JSON.stringify(nfePayload),
    });

    if (!createRes.ok) {
      const fieldsErr = Array.isArray(createRes.data?.error?.fields)
        ? createRes.data.error.fields.map((f: any) => f.msg || f.element).join(' · ')
        : '';
      return {
        success: false,
        error:
          [createRes.data?.error?.description, fieldsErr].filter(Boolean).join(' — ') ||
          `Bling rejeitou a criação da NF-e (HTTP ${createRes.status}).`,
      };
    }

    const created = createRes.data?.data || {};
    const nfeId = Number(created.id);
    let numero = created.numero ? String(created.numero) : String(nfeId);
    let chaveAcesso: string | undefined = created.chaveAcesso;
    let linkDanfe: string | undefined = created.linkDanfe;
    let transmitted = false;

    if (input.transmit && nfeId) {
      const sendRes = await blingFetch(`/nfe/${nfeId}/enviar`, {
        method: 'POST',
      });
      if (!sendRes.ok) {
        return {
          success: false,
          nfeId,
          numero,
          transmitted: false,
          error:
            sendRes.data?.error?.description ||
            `Rascunho NF-e #${numero} criado no Bling, mas a transmissão SEFAZ retornou HTTP ${sendRes.status} (verifique o e-CNPJ A1 no Bling).`,
        };
      }
      transmitted = true;
      // Busca detalhes atualizados após envio
      const detailRes = await blingFetch(`/nfe/${nfeId}`);
      if (detailRes.ok && detailRes.data?.data) {
        numero = String(detailRes.data.data.numero || numero);
        chaveAcesso = detailRes.data.data.chaveAcesso || chaveAcesso;
        linkDanfe = detailRes.data.data.linkDanfe || linkDanfe;
      }
    }

    return {
      success: true,
      nfeId,
      numero,
      chaveAcesso,
      linkDanfe,
      transmitted,
      message: transmitted
        ? `NF-e #${numero} transmitida à SEFAZ via Bling!`
        : `Rascunho NF-e #${numero} criado com sucesso no Bling (pronto p/ transmitir quando o e-CNPJ A1 estiver instalado).`,
    };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro ao comunicar com o Bling ERP.' };
  }
}
