import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdminSession } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

const COMPANY_DOCS_KEY = 'ava_company_documents_v1';

export interface CompanyDocumentsData {
  razaoSocial: string;
  nomeFantasia: string;
  cnpj: string;
  inscricaoEstadual: string;
  inscricaoMunicipal: string;
  regimeTributario: string;
  cnaePrincipal: string;
  cnaesSecundarios: string;
  nireDataAbertura: string;
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidadeUf: string;
  emailCorporativo: string;
  telefoneWhatsapp: string;
  siteOficial: string;
  socioAdminNome: string;
  socioAdminCpf: string;
  socioAdminRgCnh: string;
  socioAdminNascimento: string;
  bancoPj: string;
  agenciaContaPj: string;
  chavePixPj: string;
  certificadoA1Validade: string;
  protocoloInpi: string;
  updatedAt?: string;
}

export const DEFAULT_COMPANY_DOCS: CompanyDocumentsData = {
  razaoSocial: '',
  nomeFantasia: 'AVA Sem Limites',
  cnpj: '',
  inscricaoEstadual: '',
  inscricaoMunicipal: '',
  regimeTributario: 'Simples Nacional · CRT 1',
  cnaePrincipal: '4781-4/00 — Comércio varejista de artigos do vestuário',
  cnaesSecundarios: '4790-3/00 · 7410-2/02',
  nireDataAbertura: '',
  cep: '',
  logradouro: '',
  numero: '',
  complemento: '',
  bairro: '',
  cidadeUf: 'Vitória / ES',
  emailCorporativo: '',
  telefoneWhatsapp: '',
  siteOficial: 'https://avasemlimites.com.br',
  socioAdminNome: '',
  socioAdminCpf: '',
  socioAdminRgCnh: '',
  socioAdminNascimento: '',
  bancoPj: '',
  agenciaContaPj: '',
  chavePixPj: '',
  certificadoA1Validade: '',
  protocoloInpi: '',
};

export async function GET() {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;
  try {
    const row = await prisma.siteSettings.findUnique({
      where: { config_key: COMPANY_DOCS_KEY },
    });
    const data: CompanyDocumentsData = row?.config_value
      ? { ...DEFAULT_COMPANY_DOCS, ...(row.config_value as unknown as Partial<CompanyDocumentsData>) }
      : DEFAULT_COMPANY_DOCS;

    return NextResponse.json({ success: true, data });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro ao carregar Documentos da Empresa.' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;
  try {
    const body = await req.json();
    const payload: CompanyDocumentsData = {
      ...DEFAULT_COMPANY_DOCS,
      ...(body.data || body),
      updatedAt: new Date().toISOString(),
    };

    await prisma.siteSettings.upsert({
      where: { config_key: COMPANY_DOCS_KEY },
      update: { config_value: payload as any },
      create: { config_key: COMPANY_DOCS_KEY, config_value: payload as any },
    });

    return NextResponse.json({
      success: true,
      message: 'Documentos da Empresa salvos com sucesso.',
      data: payload,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro ao salvar Documentos da Empresa.' },
      { status: 500 }
    );
  }
}
