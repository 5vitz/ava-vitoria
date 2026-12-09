import path from 'path';
import crypto from 'crypto';
import { prisma } from '@/lib/db';

export const COMPANY_VAULT_KEY = 'ava_company_vault_v1';
export const COMPANY_VAULT_DIR = path.join(process.cwd(), 'data', 'company-docs');
export const VAULT_UNLOCK_COOKIE = 'ava_company_vault_unlock';
export const VAULT_UNLOCK_TTL_MS = 15 * 60 * 1000; // 15 minutos

export interface VaultFolder {
  id: string;
  name: string;
  description?: string;
  isDefault?: boolean;
  createdAt: string;
}

export interface VaultFileRecord {
  id: string;
  folderId: string;
  title: string;
  originalName: string;
  storedName: string;
  sizeBytes: number;
  mimeType: string;
  uploadedAt: string;
  uploadedBy: string;
}

export interface VaultCredentialStored {
  id: string;
  category: string;
  service: string;
  username: string;
  passwordEncrypted: string;
  url?: string;
  notes?: string;
  updatedAt: string;
  updatedBy: string;
}

export interface VaultCredentialView {
  id: string;
  category: string;
  service: string;
  username: string;
  password: string;
  url?: string;
  notes?: string;
  updatedAt: string;
  updatedBy: string;
}

export interface CompanyVaultState {
  masterPasswordHash?: string;
  folders: VaultFolder[];
  files: VaultFileRecord[];
  credentials: VaultCredentialStored[];
}

export const CREDENTIAL_CATEGORIES = [
  'Redes Sociais',
  'E-mails',
  'Certificados & Fiscal',
  'Bancos & Gateways',
  'Infraestrutura & Domínio',
  'Fornecedores',
  'Outros',
] as const;

export const DEFAULT_VAULT_FOLDERS: VaultFolder[] = [
  {
    id: 'cnpj',
    name: 'CNPJ & Contrato Social',
    description: 'Cartão CNPJ, CCMEI, Contrato Social, Alterações, JUCEES',
    isDefault: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'assinaturas',
    name: 'Assinaturas & Certificados',
    description: 'Certificado e-CNPJ A1 (.pfx), Termo de Titularidade (.pdf), Procurações',
    isDefault: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'inpi',
    name: 'INPI & Propriedade',
    description: 'Protocolo INPI, Registro de Marca, Certidões Autorais',
    isDefault: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'fiscal',
    name: 'Fiscal & Contábil',
    description: 'Inscrição Estadual, DAS/MEI, Alvarás, Balanços',
    isDefault: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'bancario',
    name: 'Bancário & Gateways',
    description: 'Comprovantes PJ, Mercado Pago, Bling, Contratos de Fornecedores',
    isDefault: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'outros',
    name: 'Outros Documentos',
    description: 'Demais documentos corporativos',
    isDefault: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

// ============================================================================
// CRIPTOGRAFIA AES-256-GCM + SENHA MESTRA SCRYPT + COOKIE DE 15 MINUTOS
// ============================================================================

function getServerVaultSecret(): string {
  return (
    process.env.VAULT_ENCRYPTION_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    'ava-vitoria-vault-fallback-secret-local'
  );
}

function deriveAesKey(): Buffer {
  return crypto.scryptSync(getServerVaultSecret(), 'ava-company-vault-aes-salt-v1', 32);
}

export function encryptVaultSecret(plainText: string): string {
  const key = deriveAesKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('base64')}:${authTag.toString('base64')}:${encrypted.toString('base64')}`;
}

export function decryptVaultSecret(payload: string): string {
  if (!payload || !payload.includes(':')) return '';
  try {
    const [ivB64, tagB64, dataB64] = payload.split(':');
    const key = deriveAesKey();
    const iv = Buffer.from(ivB64, 'base64');
    const authTag = Buffer.from(tagB64, 'base64');
    const encrypted = Buffer.from(dataB64, 'base64');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    return '[Erro ao descriptografar]';
  }
}

export function hashMasterPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyMasterPassword(password: string, storedHash?: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function createVaultUnlockToken(userKey: string): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + VAULT_UNLOCK_TTL_MS;
  const payload = `${userKey}|${expiresAt}`;
  const sig = crypto
    .createHmac('sha256', getServerVaultSecret())
    .update(payload)
    .digest('hex');
  return {
    token: Buffer.from(`${payload}|${sig}`, 'utf8').toString('base64url'),
    expiresAt,
  };
}

export function verifyVaultUnlockToken(
  token: string | undefined,
  expectedUserKey: string
): { valid: boolean; expiresAt: number } {
  if (!token) return { valid: false, expiresAt: 0 };
  try {
    const decoded = Buffer.from(token, 'base64url').toString('utf8');
    const parts = decoded.split('|');
    if (parts.length !== 3) return { valid: false, expiresAt: 0 };
    const [userKey, expStr, sig] = parts;
    const expiresAt = Number(expStr);
    if (!userKey || userKey !== expectedUserKey || !Number.isFinite(expiresAt)) {
      return { valid: false, expiresAt: 0 };
    }
    if (Date.now() >= expiresAt) {
      return { valid: false, expiresAt: 0 };
    }
    const expectedSig = crypto
      .createHmac('sha256', getServerVaultSecret())
      .update(`${userKey}|${expStr}`)
      .digest('hex');
    const sigBuf = Buffer.from(sig, 'hex');
    const expBuf = Buffer.from(expectedSig, 'hex');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return { valid: false, expiresAt: 0 };
    }
    return { valid: true, expiresAt };
  } catch {
    return { valid: false, expiresAt: 0 };
  }
}

export function toCredentialViews(stored: VaultCredentialStored[]): VaultCredentialView[] {
  return stored.map((c) => ({
    id: c.id,
    category: c.category,
    service: c.service,
    username: c.username,
    password: decryptVaultSecret(c.passwordEncrypted),
    url: c.url,
    notes: c.notes,
    updatedAt: c.updatedAt,
    updatedBy: c.updatedBy,
  }));
}

// ============================================================================
// UTILITÁRIOS DE PASTAS, ARQUIVOS E PERSISTÊNCIA NO POSTGRESQL
// ============================================================================

export function slugifyFolderId(name: string): string {
  const normalized = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return normalized || `pasta-${Date.now()}`;
}

export function sanitizeFileName(rawName: string): string {
  const base = path.basename(rawName || 'documento');
  const clean = base
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 120);
  return clean || 'documento.bin';
}

export async function loadCompanyVault(): Promise<CompanyVaultState> {
  const row = await prisma.siteSettings.findUnique({
    where: { config_key: COMPANY_VAULT_KEY },
  });

  if (!row?.config_value) {
    return {
      masterPasswordHash: undefined,
      folders: [...DEFAULT_VAULT_FOLDERS],
      files: [],
      credentials: [],
    };
  }

  const parsed = row.config_value as unknown as Partial<CompanyVaultState>;
  const existingFolders = Array.isArray(parsed.folders) ? parsed.folders : [];

  const mergedFolders: VaultFolder[] = [
    ...DEFAULT_VAULT_FOLDERS.map((def) => existingFolders.find((f) => f.id === def.id) || def),
    ...existingFolders.filter((f) => !DEFAULT_VAULT_FOLDERS.some((d) => d.id === f.id)),
  ];

  return {
    masterPasswordHash:
      typeof parsed.masterPasswordHash === 'string' && parsed.masterPasswordHash.includes(':')
        ? parsed.masterPasswordHash
        : undefined,
    folders: mergedFolders.length > 0 ? mergedFolders : [...DEFAULT_VAULT_FOLDERS],
    files: Array.isArray(parsed.files) ? parsed.files : [],
    credentials: Array.isArray(parsed.credentials) ? parsed.credentials : [],
  };
}

export async function saveCompanyVault(state: CompanyVaultState): Promise<void> {
  await prisma.siteSettings.upsert({
    where: { config_key: COMPANY_VAULT_KEY },
    update: { config_value: state as any },
    create: { config_key: COMPANY_VAULT_KEY, config_value: state as any },
  });
}
