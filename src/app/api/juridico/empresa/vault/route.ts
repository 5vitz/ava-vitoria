import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  COMPANY_VAULT_DIR,
  VAULT_UNLOCK_COOKIE,
  VAULT_UNLOCK_TTL_MS,
  loadCompanyVault,
  saveCompanyVault,
  sanitizeFileName,
  slugifyFolderId,
  hashMasterPassword,
  verifyMasterPassword,
  createVaultUnlockToken,
  verifyVaultUnlockToken,
  encryptVaultSecret,
  toCredentialViews,
  VaultFileRecord,
  VaultFolder,
  VaultCredentialStored,
} from '@/lib/companyVault';

export const dynamic = 'force-dynamic';

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

async function getAdminUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return null;
  const userKey = String((session.user as any)?.email || (session.user as any)?.name || 'admin');
  const displayName = String((session.user as any)?.name || (session.user as any)?.email || 'Sócio AVA');
  return { userKey, displayName };
}

function attachUnlockCookie(res: NextResponse, token: string) {
  res.cookies.set(VAULT_UNLOCK_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: Math.floor(VAULT_UNLOCK_TTL_MS / 1000),
    path: '/api/juridico/empresa/vault',
  });
}

function clearUnlockCookie(res: NextResponse) {
  res.cookies.set(VAULT_UNLOCK_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 0,
    path: '/api/juridico/empresa/vault',
  });
}

export async function GET(req: NextRequest) {
  try {
    const admin = await getAdminUser();
    if (!admin) {
      return NextResponse.json({ success: false, error: 'Não autorizado.' }, { status: 401 });
    }

    const vault = await loadCompanyVault();
    const hasMasterPassword = Boolean(vault.masterPasswordHash);
    const cookieToken = req.cookies.get(VAULT_UNLOCK_COOKIE)?.value;
    const unlockCheck = hasMasterPassword
      ? verifyVaultUnlockToken(cookieToken, admin.userKey)
      : { valid: false, expiresAt: 0 };

    if (!unlockCheck.valid) {
      return NextResponse.json({
        success: true,
        hasMasterPassword,
        unlocked: false,
        totalFiles: vault.files.length,
        totalCredentials: vault.credentials.length,
      });
    }

    return NextResponse.json({
      success: true,
      hasMasterPassword: true,
      unlocked: true,
      expiresAt: unlockCheck.expiresAt,
      folders: vault.folders,
      files: vault.files,
      credentials: toCredentialViews(vault.credentials),
    });
  } catch (err: any) {
    console.error('[COMPANY VAULT GET] Erro:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro ao carregar Cofre de Documentos.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await getAdminUser();
    if (!admin) {
      return NextResponse.json({ success: false, error: 'Não autorizado.' }, { status: 401 });
    }

    const contentType = req.headers.get('content-type') || '';
    const vault = await loadCompanyVault();
    const cookieToken = req.cookies.get(VAULT_UNLOCK_COOKIE)?.value;
    const unlockCheck = vault.masterPasswordHash
      ? verifyVaultUnlockToken(cookieToken, admin.userKey)
      : { valid: false, expiresAt: 0 };

    // A) Upload de arquivo (multipart/form-data) — exige cofre destravado
    if (contentType.includes('multipart/form-data')) {
      if (!unlockCheck.valid) {
        return NextResponse.json(
          { success: false, locked: true, error: 'Cofre trancado. Destrave com a Senha Mestra para enviar arquivos.' },
          { status: 403 }
        );
      }

      const formData = await req.formData();
      const file = formData.get('file');
      const folderIdRaw = String(formData.get('folderId') || 'outros').trim();
      const titleRaw = String(formData.get('title') || '').trim();

      if (!(file instanceof File) || file.size === 0) {
        return NextResponse.json(
          { success: false, error: 'Selecione um arquivo válido para enviar.' },
          { status: 400 }
        );
      }

      if (file.size > MAX_FILE_SIZE_BYTES) {
        return NextResponse.json(
          { success: false, error: 'Arquivo excede o limite de 25 MB.' },
          { status: 400 }
        );
      }

      const targetFolder = vault.folders.find((f) => f.id === folderIdRaw);
      if (!targetFolder) {
        return NextResponse.json(
          { success: false, error: 'Subpasta selecionada não encontrada.' },
          { status: 400 }
        );
      }

      const safeFolder = path.basename(targetFolder.id);
      const safeFile = sanitizeFileName(file.name);
      const storedName = `${Date.now()}_${safeFile}`;
      const folderPath = path.join(COMPANY_VAULT_DIR, safeFolder);

      fs.mkdirSync(folderPath, { recursive: true });
      const buffer = Buffer.from(await file.arrayBuffer());
      fs.writeFileSync(path.join(folderPath, storedName), buffer);

      const newRecord: VaultFileRecord = {
        id: crypto.randomUUID(),
        folderId: targetFolder.id,
        title: titleRaw || file.name.replace(/\.[^.]+$/, ''),
        originalName: file.name,
        storedName,
        sizeBytes: buffer.length,
        mimeType: file.type || 'application/octet-stream',
        uploadedAt: new Date().toISOString(),
        uploadedBy: admin.displayName,
      };

      const nextState = {
        ...vault,
        files: [newRecord, ...vault.files],
      };
      await saveCompanyVault(nextState);

      return NextResponse.json({
        success: true,
        message: `Arquivo "${newRecord.title}" salvo na pasta "${targetFolder.name}".`,
        file: newRecord,
        folders: nextState.folders,
        files: nextState.files,
        credentials: toCredentialViews(nextState.credentials),
      });
    }

    // B) Ações JSON (Trava / Senha Mestra / Subpastas / Senhas & Acessos)
    const body = await req.json();
    const action = String(body?.action || '').trim();

    // 1. Definir Senha Mestra pela 1ª vez
    if (action === 'SETUP_MASTER_PASSWORD') {
      if (vault.masterPasswordHash) {
        return NextResponse.json(
          { success: false, error: 'O Cofre já possui uma Senha Mestra configurada.' },
          { status: 400 }
        );
      }
      const password = String(body?.password || '');
      if (password.length < 6) {
        return NextResponse.json(
          { success: false, error: 'A Senha Mestra deve ter pelo menos 6 caracteres.' },
          { status: 400 }
        );
      }

      const nextState = {
        ...vault,
        masterPasswordHash: hashMasterPassword(password),
      };
      await saveCompanyVault(nextState);

      const { token, expiresAt } = createVaultUnlockToken(admin.userKey);
      const res = NextResponse.json({
        success: true,
        message: 'Senha Mestra criada e Cofre destravado por 15 minutos.',
        hasMasterPassword: true,
        unlocked: true,
        expiresAt,
        folders: nextState.folders,
        files: nextState.files,
        credentials: toCredentialViews(nextState.credentials),
      });
      attachUnlockCookie(res, token);
      return res;
    }

    // 2. Destravar Cofre
    if (action === 'UNLOCK') {
      if (!vault.masterPasswordHash) {
        return NextResponse.json(
          { success: false, error: 'Defina uma Senha Mestra primeiro.' },
          { status: 400 }
        );
      }
      const password = String(body?.password || '');
      if (!verifyMasterPassword(password, vault.masterPasswordHash)) {
        return NextResponse.json(
          { success: false, error: 'Senha Mestra incorreta.' },
          { status: 403 }
        );
      }

      const { token, expiresAt } = createVaultUnlockToken(admin.userKey);
      const res = NextResponse.json({
        success: true,
        message: 'Cofre destravado por 15 minutos.',
        hasMasterPassword: true,
        unlocked: true,
        expiresAt,
        folders: vault.folders,
        files: vault.files,
        credentials: toCredentialViews(vault.credentials),
      });
      attachUnlockCookie(res, token);
      return res;
    }

    // 3. Trancar Cofre imediatamente
    if (action === 'LOCK') {
      const res = NextResponse.json({
        success: true,
        message: 'Cofre trancado.',
        unlocked: false,
      });
      clearUnlockCookie(res);
      return res;
    }

    // Todas as ações abaixo exigem o Cofre destravado
    if (!unlockCheck.valid) {
      return NextResponse.json(
        { success: false, locked: true, error: 'Cofre trancado. Destrave com a Senha Mestra.' },
        { status: 403 }
      );
    }

    // 4. Alterar Senha Mestra
    if (action === 'CHANGE_MASTER_PASSWORD') {
      const currentPassword = String(body?.currentPassword || '');
      const newPassword = String(body?.newPassword || '');
      if (!verifyMasterPassword(currentPassword, vault.masterPasswordHash)) {
        return NextResponse.json(
          { success: false, error: 'Senha Mestra atual incorreta.' },
          { status: 403 }
        );
      }
      if (newPassword.length < 6) {
        return NextResponse.json(
          { success: false, error: 'A nova Senha Mestra deve ter pelo menos 6 caracteres.' },
          { status: 400 }
        );
      }

      const nextState = {
        ...vault,
        masterPasswordHash: hashMasterPassword(newPassword),
      };
      await saveCompanyVault(nextState);

      const { token, expiresAt } = createVaultUnlockToken(admin.userKey);
      const res = NextResponse.json({
        success: true,
        message: 'Senha Mestra atualizada com sucesso.',
        expiresAt,
      });
      attachUnlockCookie(res, token);
      return res;
    }

    // 5. Criar Subpasta
    if (action === 'CREATE_FOLDER') {
      const name = String(body?.name || '').trim();
      const description = String(body?.description || '').trim();
      if (name.length < 2) {
        return NextResponse.json(
          { success: false, error: 'Informe um nome com pelo menos 2 caracteres para a subpasta.' },
          { status: 400 }
        );
      }

      let id = slugifyFolderId(name);
      if (vault.folders.some((f) => f.id === id)) {
        id = `${id}-${Date.now().toString().slice(-4)}`;
      }

      const newFolder: VaultFolder = {
        id,
        name: name.slice(0, 60),
        description: description.slice(0, 140) || undefined,
        isDefault: false,
        createdAt: new Date().toISOString(),
      };

      const nextState = {
        ...vault,
        folders: [...vault.folders, newFolder],
      };
      await saveCompanyVault(nextState);

      return NextResponse.json({
        success: true,
        message: `Subpasta "${newFolder.name}" criada.`,
        folder: newFolder,
        folders: nextState.folders,
        files: nextState.files,
      });
    }

    // 6. Excluir Subpasta Customizada Vazia
    if (action === 'DELETE_FOLDER') {
      const folderId = String(body?.folderId || '').trim();
      const target = vault.folders.find((f) => f.id === folderId);
      if (!target) {
        return NextResponse.json({ success: false, error: 'Subpasta não encontrada.' }, { status: 404 });
      }
      if (target.isDefault) {
        return NextResponse.json(
          { success: false, error: 'Subpastas padrão não podem ser removidas.' },
          { status: 400 }
        );
      }
      if (vault.files.some((f) => f.folderId === folderId)) {
        return NextResponse.json(
          { success: false, error: 'Esvazie os arquivos da subpasta antes de excluí-la.' },
          { status: 400 }
        );
      }

      const nextState = {
        ...vault,
        folders: vault.folders.filter((f) => f.id !== folderId),
      };
      await saveCompanyVault(nextState);

      return NextResponse.json({
        success: true,
        message: `Subpasta "${target.name}" removida.`,
        folders: nextState.folders,
        files: nextState.files,
      });
    }

    // 7. Adicionar ou Atualizar Credencial (Senha & Acesso)
    if (action === 'ADD_CREDENTIAL' || action === 'UPDATE_CREDENTIAL') {
      const category = String(body?.category || 'Outros').trim().slice(0, 60);
      const service = String(body?.service || '').trim().slice(0, 100);
      const username = String(body?.username || '').trim().slice(0, 160);
      const password = String(body?.password || '').trim();
      const url = String(body?.url || '').trim().slice(0, 300) || undefined;
      const notes = String(body?.notes || '').trim().slice(0, 400) || undefined;

      if (!service || !password) {
        return NextResponse.json(
          { success: false, error: 'Informe pelo menos o Serviço e a Senha.' },
          { status: 400 }
        );
      }

      let nextCredentials: VaultCredentialStored[];
      if (action === 'UPDATE_CREDENTIAL' && body?.id) {
        const id = String(body.id);
        nextCredentials = vault.credentials.map((c) =>
          c.id === id
            ? {
                ...c,
                category,
                service,
                username,
                passwordEncrypted: encryptVaultSecret(password),
                url,
                notes,
                updatedAt: new Date().toISOString(),
                updatedBy: admin.displayName,
              }
            : c
        );
      } else {
        const newCred: VaultCredentialStored = {
          id: crypto.randomUUID(),
          category,
          service,
          username,
          passwordEncrypted: encryptVaultSecret(password),
          url,
          notes,
          updatedAt: new Date().toISOString(),
          updatedBy: admin.displayName,
        };
        nextCredentials = [newCred, ...vault.credentials];
      }

      const nextState = {
        ...vault,
        credentials: nextCredentials,
      };
      await saveCompanyVault(nextState);

      return NextResponse.json({
        success: true,
        message:
          action === 'UPDATE_CREDENTIAL'
            ? `Acesso "${service}" atualizado com criptografia AES-256.`
            : `Acesso "${service}" salvo no Cofre com criptografia AES-256.`,
        credentials: toCredentialViews(nextState.credentials),
      });
    }

    // 8. Excluir Credencial
    if (action === 'DELETE_CREDENTIAL') {
      const id = String(body?.id || '').trim();
      const target = vault.credentials.find((c) => c.id === id);
      if (!target) {
        return NextResponse.json({ success: false, error: 'Acesso não encontrado.' }, { status: 404 });
      }
      const nextState = {
        ...vault,
        credentials: vault.credentials.filter((c) => c.id !== id),
      };
      await saveCompanyVault(nextState);

      return NextResponse.json({
        success: true,
        message: `Acesso "${target.service}" removido do Cofre.`,
        credentials: toCredentialViews(nextState.credentials),
      });
    }

    return NextResponse.json({ success: false, error: 'Ação inválida.' }, { status: 400 });
  } catch (err: any) {
    console.error('[COMPANY VAULT POST] Erro:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro ao processar operação no Cofre.' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const admin = await getAdminUser();
    if (!admin) {
      return NextResponse.json({ success: false, error: 'Não autorizado.' }, { status: 401 });
    }

    const vault = await loadCompanyVault();
    const cookieToken = req.cookies.get(VAULT_UNLOCK_COOKIE)?.value;
    const unlockCheck = vault.masterPasswordHash
      ? verifyVaultUnlockToken(cookieToken, admin.userKey)
      : { valid: false, expiresAt: 0 };

    if (!unlockCheck.valid) {
      return NextResponse.json(
        { success: false, locked: true, error: 'Cofre trancado. Destrave com a Senha Mestra.' },
        { status: 403 }
      );
    }

    const fileId = req.nextUrl.searchParams.get('id')?.trim();
    if (!fileId) {
      return NextResponse.json({ success: false, error: 'ID do arquivo ausente.' }, { status: 400 });
    }

    const target = vault.files.find((f) => f.id === fileId);
    if (!target) {
      return NextResponse.json({ success: false, error: 'Arquivo não encontrado.' }, { status: 404 });
    }

    const safeFolder = path.basename(target.folderId);
    const safeFile = path.basename(target.storedName);
    const diskPath = path.join(COMPANY_VAULT_DIR, safeFolder, safeFile);

    if (fs.existsSync(diskPath)) {
      try {
        fs.unlinkSync(diskPath);
      } catch (unlinkErr) {
        console.warn('[COMPANY VAULT DELETE] Aviso ao remover arquivo do disco:', unlinkErr);
      }
    }

    const nextState = {
      ...vault,
      files: vault.files.filter((f) => f.id !== fileId),
    };
    await saveCompanyVault(nextState);

    return NextResponse.json({
      success: true,
      message: `Arquivo "${target.title}" removido.`,
      folders: nextState.folders,
      files: nextState.files,
    });
  } catch (err: any) {
    console.error('[COMPANY VAULT DELETE] Erro:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro ao excluir arquivo do Cofre.' },
      { status: 500 }
    );
  }
}
