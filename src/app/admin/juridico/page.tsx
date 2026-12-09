'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import AdminHeader from '../AdminHeader';
import styles from '../admin-cockpit.module.css';
import { WorkflowPersistentState } from '@/lib/workflowState';
import type { CompanyDocumentsData } from '@/app/api/juridico/empresa/route';
import type {
  VaultFolder,
  VaultFileRecord,
  VaultCredentialView,
} from '@/lib/companyVault';

const CREDENTIAL_CATEGORIES = [
  'Redes Sociais',
  'E-mails',
  'Certificados & Fiscal',
  'Bancos & Gateways',
  'Infraestrutura & Domínio',
  'Fornecedores',
  'Outros',
] as const;

interface BlockchainArchiveEntry {
  id: string;
  label: string;
  fileName: string;
  sourceType: 'ATELIER_PILOT' | 'UPLOAD_ARQUIVO' | 'TEXTO_JSON';
  sha256: string;
  blockchainTxId: string;
  calendarUrl: string;
  otsFileName: string;
  otsBase64: string;
  otsSizeBytes: number;
  stampedAt: string;
  verifyUrl: string;
  imageUrl?: string;
  imageSha256?: string;
}

interface LexMessage {
  role: 'user' | 'model';
  text: string;
  timestamp: string;
  model?: string;
}

const COMPANY_DOC_GROUPS: {
  title: string;
  fields: { key: keyof CompanyDocumentsData; label: string; placeholder?: string }[];
}[] = [
  {
    title: 'Identificação Empresarial',
    fields: [
      { key: 'razaoSocial', label: 'Razão Social' },
      { key: 'nomeFantasia', label: 'Nome Fantasia' },
      { key: 'cnpj', label: 'CNPJ', placeholder: '00.000.000/0001-00' },
      { key: 'inscricaoEstadual', label: 'Inscrição Estadual (IE)' },
      { key: 'inscricaoMunicipal', label: 'Inscrição Municipal' },
      { key: 'regimeTributario', label: 'Regime Tributário' },
      { key: 'cnaePrincipal', label: 'CNAE Principal' },
      { key: 'cnaesSecundarios', label: 'CNAEs Secundários' },
      { key: 'nireDataAbertura', label: 'NIRE / Data de Abertura' },
    ],
  },
  {
    title: 'Endereço & Contato',
    fields: [
      { key: 'cep', label: 'CEP', placeholder: '29000-000' },
      { key: 'logradouro', label: 'Logradouro' },
      { key: 'numero', label: 'Número' },
      { key: 'complemento', label: 'Complemento' },
      { key: 'bairro', label: 'Bairro' },
      { key: 'cidadeUf', label: 'Cidade / UF' },
      { key: 'emailCorporativo', label: 'E-mail Corporativo / Integrações' },
      { key: 'telefoneWhatsapp', label: 'Telefone / WhatsApp Comercial' },
      { key: 'siteOficial', label: 'Site Oficial' },
    ],
  },
  {
    title: 'Representante Legal (Gateways & Marketplaces)',
    fields: [
      { key: 'socioAdminNome', label: 'Sócio Administrador (Nome Completo)' },
      { key: 'socioAdminCpf', label: 'CPF', placeholder: '000.000.000-00' },
      { key: 'socioAdminRgCnh', label: 'RG / CNH / CIN' },
      { key: 'socioAdminNascimento', label: 'Data de Nascimento', placeholder: 'DD/MM/AAAA' },
    ],
  },
  {
    title: 'Dados Bancários PJ & Fiscal',
    fields: [
      { key: 'bancoPj', label: 'Banco PJ' },
      { key: 'agenciaContaPj', label: 'Agência e Conta PJ' },
      { key: 'chavePixPj', label: 'Chave PIX PJ' },
      { key: 'certificadoA1Validade', label: 'Certificado e-CNPJ A1 (Validade)' },
      { key: 'protocoloInpi', label: 'Protocolo INPI (Marca)' },
    ],
  },
];

export default function JuridicoPage() {
  const [openBlockchain, setOpenBlockchain] = useState(false);
  const [openDrLex, setOpenDrLex] = useState(false);
  const [openCompanyDocs, setOpenCompanyDocs] = useState(false);

  const [companyDocs, setCompanyDocs] = useState<CompanyDocumentsData | null>(null);
  const [savingCompanyDocs, setSavingCompanyDocs] = useState(false);

  // Cofre Unificado (Arquivos em Subpastas + Senhas & Acessos — Trancado por Senha Mestra 15min)
  const [vaultHasMaster, setVaultHasMaster] = useState<boolean | null>(null);
  const [vaultUnlocked, setVaultUnlocked] = useState(false);
  const [vaultExpiresAt, setVaultExpiresAt] = useState<number>(0);
  const [vaultRemainingSec, setVaultRemainingSec] = useState<number>(0);
  const [vaultTotalFiles, setVaultTotalFiles] = useState<number>(0);
  const [vaultTotalCredentials, setVaultTotalCredentials] = useState<number>(0);
  const [vaultTab, setVaultTab] = useState<'files' | 'passwords'>('files');

  const [vaultPasswordInput, setVaultPasswordInput] = useState('');
  const [vaultPasswordConfirm, setVaultPasswordConfirm] = useState('');
  const [vaultAuthBusy, setVaultAuthBusy] = useState(false);
  const [showChangeMaster, setShowChangeMaster] = useState(false);
  const [currentMasterInput, setCurrentMasterInput] = useState('');
  const [newMasterInput, setNewMasterInput] = useState('');

  const [vaultFolders, setVaultFolders] = useState<VaultFolder[]>([]);
  const [vaultFiles, setVaultFiles] = useState<VaultFileRecord[]>([]);
  const [vaultCredentials, setVaultCredentials] = useState<VaultCredentialView[]>([]);
  const [activeVaultFolderId, setActiveVaultFolderId] = useState<string>('assinaturas');
  const [vaultTitle, setVaultTitle] = useState('');
  const [vaultFile, setVaultFile] = useState<File | null>(null);
  const [vaultUploading, setVaultUploading] = useState(false);
  const [showNewFolderInput, setShowNewFolderInput] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);
  const vaultFileInputRef = useRef<HTMLInputElement | null>(null);

  // Estado da Aba Senhas & Acessos
  const [credCategoryFilter, setCredCategoryFilter] = useState<string>('Todas');
  const [revealedCredIds, setRevealedCredIds] = useState<Record<string, boolean>>({});
  const [editingCredId, setEditingCredId] = useState<string | null>(null);
  const [credCategory, setCredCategory] = useState<string>(CREDENTIAL_CATEGORIES[0]);
  const [credService, setCredService] = useState('');
  const [credUsername, setCredUsername] = useState('');
  const [credPassword, setCredPassword] = useState('');
  const [credUrl, setCredUrl] = useState('');
  const [credNotes, setCredNotes] = useState('');
  const [savingCred, setSavingCred] = useState(false);

  // Estado Blockchain (Peça Piloto + Registrador Avulso + Histórico Real .ots)
  const [wfState, setWfState] = useState<WorkflowPersistentState | null>(null);
  const [blockchainRecords, setBlockchainRecords] = useState<BlockchainArchiveEntry[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [registeringPilot, setRegisteringPilot] = useState(false);

  const [docLabel, setDocLabel] = useState('');
  const [docText, setDocText] = useState('');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [stampingManual, setStampingManual] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Estado Dr. Lex (Desconectado por padrão para zero consumo ocioso de API)
  const [lexConnected, setLexConnected] = useState(false);
  const [lexConnecting, setLexConnecting] = useState(false);
  const [lexStatusNote, setLexStatusNote] = useState<string | null>(null);
  const [lexModelName, setLexModelName] = useState<string>('gemini-3.5-flash-lite');
  const [lexQuestion, setLexQuestion] = useState('');
  const [lexAttachmentName, setLexAttachmentName] = useState('');
  const [lexAttachmentText, setLexAttachmentText] = useState('');
  const [lexMessages, setLexMessages] = useState<LexMessage[]>([]);
  const [lexSending, setLexSending] = useState(false);
  const lexFileRef = useRef<HTMLInputElement | null>(null);

  const showToast = (msg: string, isErr = false) => {
    if (isErr) {
      setErrorMsg(msg);
      setTimeout(() => setErrorMsg(null), 7000);
    } else {
      setFeedback(msg);
      setTimeout(() => setFeedback(null), 7000);
    }
  };

  const lockVaultLocally = useCallback(() => {
    setVaultUnlocked(false);
    setVaultExpiresAt(0);
    setVaultRemainingSec(0);
    setVaultFiles([]);
    setVaultCredentials([]);
    setRevealedCredIds({});
    setShowChangeMaster(false);
  }, []);

  // Cronômetro regressivo de 15 minutos com auto-trava imediata
  useEffect(() => {
    if (!vaultUnlocked || !vaultExpiresAt) return;
    const tick = () => {
      const rem = Math.max(0, Math.floor((vaultExpiresAt - Date.now()) / 1000));
      setVaultRemainingSec(rem);
      if (rem <= 0) {
        lockVaultLocally();
        showToast('Cofre trancado automaticamente após 15 minutos de segurança.');
      }
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [vaultUnlocked, vaultExpiresAt, lockVaultLocally]);

  const fetchAllData = useCallback(async () => {
    try {
      const [wfRes, bcRes, docsRes, vaultRes] = await Promise.all([
        fetch('/api/admin/workflow', { cache: 'no-store' }),
        fetch('/api/juridico/blockchain', { cache: 'no-store' }),
        fetch('/api/juridico/empresa', { cache: 'no-store' }),
        fetch('/api/juridico/empresa/vault', { cache: 'no-store' }),
      ]);
      if (wfRes.ok) {
        const data = await wfRes.json();
        if (data.success && data.state) setWfState(data.state);
      }
      if (bcRes.ok) {
        const bcData = await bcRes.json();
        if (bcData.success && Array.isArray(bcData.records)) {
          setBlockchainRecords(bcData.records);
        }
      }
      if (docsRes.ok) {
        const dData = await docsRes.json();
        if (dData.success && dData.data) {
          setCompanyDocs(dData.data);
        }
      }
      if (vaultRes.ok) {
        const vData = await vaultRes.json();
        if (vData.success) {
          setVaultHasMaster(Boolean(vData.hasMasterPassword));
          if (vData.unlocked) {
            setVaultUnlocked(true);
            setVaultExpiresAt(Number(vData.expiresAt || 0));
            if (Array.isArray(vData.folders)) setVaultFolders(vData.folders);
            if (Array.isArray(vData.files)) {
              setVaultFiles(vData.files);
              setVaultTotalFiles(vData.files.length);
            }
            if (Array.isArray(vData.credentials)) {
              setVaultCredentials(vData.credentials);
              setVaultTotalCredentials(vData.credentials.length);
            }
          } else {
            setVaultUnlocked(false);
            setVaultExpiresAt(0);
            setVaultTotalFiles(Number(vData.totalFiles || 0));
            setVaultTotalCredentials(Number(vData.totalCredentials || 0));
          }
        }
      }
    } catch (err) {
      console.error('Erro ao carregar dados do Jurídico:', err);
    }
  }, []);

  const handleSaveCompanyDocs = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyDocs) return;
    setSavingCompanyDocs(true);
    try {
      const res = await fetch('/api/juridico/empresa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: companyDocs }),
      });
      const data = await res.json();
      if (data.success) {
        setCompanyDocs(data.data);
        showToast('Documentos da Empresa salvos.');
      } else {
        showToast(data.error || 'Erro ao salvar.', true);
      }
    } catch {
      showToast('Erro de conexão ao salvar Documentos da Empresa.', true);
    } finally {
      setSavingCompanyDocs(false);
    }
  };

  const handleSetupMasterPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (vaultPasswordInput.length < 6) {
      showToast('A Senha Mestra deve ter pelo menos 6 caracteres.', true);
      return;
    }
    if (vaultPasswordInput !== vaultPasswordConfirm) {
      showToast('A confirmação da Senha Mestra não confere.', true);
      return;
    }
    setVaultAuthBusy(true);
    try {
      const res = await fetch('/api/juridico/empresa/vault', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'SETUP_MASTER_PASSWORD', password: vaultPasswordInput }),
      });
      const data = await res.json();
      if (data.success && data.unlocked) {
        setVaultHasMaster(true);
        setVaultUnlocked(true);
        setVaultExpiresAt(Number(data.expiresAt || 0));
        if (Array.isArray(data.folders)) setVaultFolders(data.folders);
        if (Array.isArray(data.files)) {
          setVaultFiles(data.files);
          setVaultTotalFiles(data.files.length);
        }
        if (Array.isArray(data.credentials)) {
          setVaultCredentials(data.credentials);
          setVaultTotalCredentials(data.credentials.length);
        }
        setVaultPasswordInput('');
        setVaultPasswordConfirm('');
        showToast(data.message || 'Senha Mestra definida e Cofre destravado.');
      } else {
        showToast(data.error || 'Erro ao configurar Senha Mestra.', true);
      }
    } catch {
      showToast('Erro de conexão ao configurar Senha Mestra.', true);
    } finally {
      setVaultAuthBusy(false);
    }
  };

  const handleUnlockVault = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vaultPasswordInput) return;
    setVaultAuthBusy(true);
    try {
      const res = await fetch('/api/juridico/empresa/vault', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'UNLOCK', password: vaultPasswordInput }),
      });
      const data = await res.json();
      if (data.success && data.unlocked) {
        setVaultUnlocked(true);
        setVaultExpiresAt(Number(data.expiresAt || 0));
        if (Array.isArray(data.folders)) setVaultFolders(data.folders);
        if (Array.isArray(data.files)) {
          setVaultFiles(data.files);
          setVaultTotalFiles(data.files.length);
        }
        if (Array.isArray(data.credentials)) {
          setVaultCredentials(data.credentials);
          setVaultTotalCredentials(data.credentials.length);
        }
        setVaultPasswordInput('');
        showToast('Cofre destravado por 15 minutos.');
      } else {
        showToast(data.error || 'Senha Mestra incorreta.', true);
      }
    } catch {
      showToast('Erro de conexão ao destravar o Cofre.', true);
    } finally {
      setVaultAuthBusy(false);
    }
  };

  const handleLockVault = async () => {
    try {
      await fetch('/api/juridico/empresa/vault', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'LOCK' }),
      });
    } catch {
      // ignora erro de rede e tranca localmente
    }
    lockVaultLocally();
    showToast('Cofre trancado.');
  };

  const handleChangeMasterPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newMasterInput.length < 6) {
      showToast('A nova Senha Mestra deve ter pelo menos 6 caracteres.', true);
      return;
    }
    setVaultAuthBusy(true);
    try {
      const res = await fetch('/api/juridico/empresa/vault', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'CHANGE_MASTER_PASSWORD',
          currentPassword: currentMasterInput,
          newPassword: newMasterInput,
        }),
      });
      const data = await res.json();
      if (data.success) {
        if (data.expiresAt) setVaultExpiresAt(Number(data.expiresAt));
        setCurrentMasterInput('');
        setNewMasterInput('');
        setShowChangeMaster(false);
        showToast(data.message || 'Senha Mestra alterada.');
      } else {
        if (data.locked) lockVaultLocally();
        showToast(data.error || 'Erro ao alterar Senha Mestra.', true);
      }
    } catch {
      showToast('Erro de conexão ao alterar Senha Mestra.', true);
    } finally {
      setVaultAuthBusy(false);
    }
  };

  const handleUploadVaultFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vaultFile) {
      showToast('Selecione um arquivo para enviar ao Cofre.', true);
      return;
    }
    setVaultUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', vaultFile);
      fd.append('folderId', activeVaultFolderId);
      if (vaultTitle.trim()) fd.append('title', vaultTitle.trim());

      const res = await fetch('/api/juridico/empresa/vault', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (data.success) {
        if (Array.isArray(data.folders)) setVaultFolders(data.folders);
        if (Array.isArray(data.files)) {
          setVaultFiles(data.files);
          setVaultTotalFiles(data.files.length);
        }
        setVaultTitle('');
        setVaultFile(null);
        if (vaultFileInputRef.current) vaultFileInputRef.current.value = '';
        showToast(data.message || 'Documento salvo no Cofre.');
      } else {
        if (data.locked) lockVaultLocally();
        showToast(data.error || 'Erro ao enviar arquivo.', true);
      }
    } catch {
      showToast('Erro de conexão ao enviar arquivo ao Cofre.', true);
    } finally {
      setVaultUploading(false);
    }
  };

  const handleDeleteVaultFile = async (file: VaultFileRecord) => {
    if (!window.confirm(`Excluir "${file.title}" (${file.originalName}) do Cofre?`)) return;
    try {
      const res = await fetch(`/api/juridico/empresa/vault?id=${encodeURIComponent(file.id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success) {
        if (Array.isArray(data.folders)) setVaultFolders(data.folders);
        if (Array.isArray(data.files)) {
          setVaultFiles(data.files);
          setVaultTotalFiles(data.files.length);
        }
        showToast(data.message || 'Arquivo excluído.');
      } else {
        if (data.locked) lockVaultLocally();
        showToast(data.error || 'Erro ao excluir arquivo.', true);
      }
    } catch {
      showToast('Erro de conexão ao excluir arquivo.', true);
    }
  };

  const handleCreateVaultFolder = async () => {
    const trimmed = newFolderName.trim();
    if (trimmed.length < 2) {
      showToast('Informe um nome com pelo menos 2 caracteres para a subpasta.', true);
      return;
    }
    setCreatingFolder(true);
    try {
      const res = await fetch('/api/juridico/empresa/vault', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'CREATE_FOLDER', name: trimmed }),
      });
      const data = await res.json();
      if (data.success) {
        if (Array.isArray(data.folders)) setVaultFolders(data.folders);
        if (Array.isArray(data.files)) setVaultFiles(data.files);
        if (data.folder?.id) setActiveVaultFolderId(data.folder.id);
        setNewFolderName('');
        setShowNewFolderInput(false);
        showToast(data.message || 'Subpasta criada.');
      } else {
        if (data.locked) lockVaultLocally();
        showToast(data.error || 'Erro ao criar subpasta.', true);
      }
    } catch {
      showToast('Erro de conexão ao criar subpasta.', true);
    } finally {
      setCreatingFolder(false);
    }
  };

  const handleDeleteVaultFolder = async (folder: VaultFolder) => {
    if (!window.confirm(`Remover a subpasta vazia "${folder.name}"?`)) return;
    try {
      const res = await fetch('/api/juridico/empresa/vault', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'DELETE_FOLDER', folderId: folder.id }),
      });
      const data = await res.json();
      if (data.success) {
        if (Array.isArray(data.folders)) setVaultFolders(data.folders);
        if (Array.isArray(data.files)) setVaultFiles(data.files);
        setActiveVaultFolderId('assinaturas');
        showToast(data.message || 'Subpasta removida.');
      } else {
        if (data.locked) lockVaultLocally();
        showToast(data.error || 'Erro ao remover subpasta.', true);
      }
    } catch {
      showToast('Erro de conexão ao remover subpasta.', true);
    }
  };

  const resetCredentialForm = () => {
    setEditingCredId(null);
    setCredCategory(CREDENTIAL_CATEGORIES[0]);
    setCredService('');
    setCredUsername('');
    setCredPassword('');
    setCredUrl('');
    setCredNotes('');
  };

  const handleSaveCredential = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!credService.trim() || !credPassword.trim()) {
      showToast('Informe pelo menos o Serviço e a Senha.', true);
      return;
    }
    setSavingCred(true);
    try {
      const res = await fetch('/api/juridico/empresa/vault', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: editingCredId ? 'UPDATE_CREDENTIAL' : 'ADD_CREDENTIAL',
          id: editingCredId || undefined,
          category: credCategory,
          service: credService.trim(),
          username: credUsername.trim(),
          password: credPassword.trim(),
          url: credUrl.trim(),
          notes: credNotes.trim(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        if (Array.isArray(data.credentials)) {
          setVaultCredentials(data.credentials);
          setVaultTotalCredentials(data.credentials.length);
        }
        resetCredentialForm();
        showToast(data.message || 'Acesso salvo no Cofre.');
      } else {
        if (data.locked) lockVaultLocally();
        showToast(data.error || 'Erro ao salvar acesso.', true);
      }
    } catch {
      showToast('Erro de conexão ao salvar acesso.', true);
    } finally {
      setSavingCred(false);
    }
  };

  const handleEditCredential = (cred: VaultCredentialView) => {
    setEditingCredId(cred.id);
    setCredCategory(cred.category);
    setCredService(cred.service);
    setCredUsername(cred.username);
    setCredPassword(cred.password);
    setCredUrl(cred.url || '');
    setCredNotes(cred.notes || '');
  };

  const handleDeleteCredential = async (cred: VaultCredentialView) => {
    if (!window.confirm(`Remover o acesso "${cred.service}" do Cofre?`)) return;
    try {
      const res = await fetch('/api/juridico/empresa/vault', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'DELETE_CREDENTIAL', id: cred.id }),
      });
      const data = await res.json();
      if (data.success) {
        if (Array.isArray(data.credentials)) {
          setVaultCredentials(data.credentials);
          setVaultTotalCredentials(data.credentials.length);
        }
        if (editingCredId === cred.id) resetCredentialForm();
        showToast(data.message || 'Acesso removido.');
      } else {
        if (data.locked) lockVaultLocally();
        showToast(data.error || 'Erro ao remover acesso.', true);
      }
    } catch {
      showToast('Erro de conexão ao remover acesso.', true);
    }
  };

  const handleCopyField = async (value: string, label: string) => {
    if (!value.trim()) return;
    try {
      await navigator.clipboard.writeText(value);
      showToast(`${label} copiado.`);
    } catch {
      showToast('Não foi possível copiar.', true);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  // 1. Registrar Peça Piloto vinda do Atelier na Blockchain Real (OpenTimestamps Bitcoin)
  const handleRegisterPilotOnBlockchain = async () => {
    setRegisteringPilot(true);
    try {
      const res = await fetch('/api/admin/workflow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'REGISTER_ARTWORK_ON_BLOCKCHAIN' }),
      });
      const data = await res.json();
      if (data.success) {
        setWfState(data.state);
        showToast(data.message || 'Arte ancorada na Blockchain Bitcoin (OpenTimestamps)!');
        fetchAllData();
      } else {
        showToast(data.error || 'Erro ao registrar arte na Blockchain.', true);
      }
    } catch {
      showToast('Erro de conexão ao registrar arte na Blockchain.', true);
    } finally {
      setRegisteringPilot(false);
    }
  };

  // 2. Registrar Arquivo ou Texto/JSON Avulso na Blockchain Real (OpenTimestamps Bitcoin — R$ 0,00)
  const handleStampManualDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docFile && !docText.trim()) {
      showToast('Selecione um arquivo ou cole um texto/JSON para registrar na Blockchain.', true);
      return;
    }

    setStampingManual(true);
    try {
      let res: Response;
      if (docFile) {
        const fd = new FormData();
        fd.append('file', docFile);
        if (docLabel.trim()) fd.append('label', docLabel.trim());
        res = await fetch('/api/juridico/blockchain', { method: 'POST', body: fd });
      } else {
        res = await fetch('/api/juridico/blockchain', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            label: docLabel.trim() || 'Registro Autoral AVA',
            textContent: docText.trim(),
            sourceType: 'TEXTO_JSON',
          }),
        });
      }

      const data = await res.json();
      if (data.success) {
        if (Array.isArray(data.records)) setBlockchainRecords(data.records);
        setDocLabel('');
        setDocText('');
        setDocFile(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
        showToast(data.message || 'Registro ancorado na Blockchain Bitcoin!');
      } else {
        showToast(data.error || 'Falha ao ancorar na Blockchain.', true);
      }
    } catch {
      showToast('Erro de rede ao conectar ao OpenTimestamps Bitcoin.', true);
    } finally {
      setStampingManual(false);
    }
  };

  const handleDownloadOts = (record: BlockchainArchiveEntry) => {
    try {
      const binaryStr = atob(record.otsBase64);
      const bytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i++) {
        bytes[i] = binaryStr.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = record.otsFileName || `${record.fileName}.ots`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      showToast('Erro ao gerar download do arquivo .ots.', true);
    }
  };

  // 3. Conectar / Desconectar Dr. Lex (Gemini API — sob demanda para zero gasto ocioso)
  const handleToggleConnectLex = async () => {
    if (lexConnected) {
      setLexConnected(false);
      setLexStatusNote('Dr. Lex desconectado — zero consumo de API.');
      return;
    }

    setLexConnecting(true);
    setLexStatusNote(null);
    try {
      const res = await fetch('/api/dr-lex/chat', { cache: 'no-store' });
      const data = await res.json();
      if (data.success && data.configured) {
        setLexConnected(true);
        setLexModelName(data.model || 'gemini-2.5-flash');
        setLexStatusNote(`Conectado via ${data.provider} (${data.model}).`);
      } else {
        setLexConnected(false);
        setLexStatusNote(
          'Chave GEMINI_API_KEY não configurada no .env do servidor. Adicione GEMINI_API_KEY=... no .env e reinicie.'
        );
      }
    } catch {
      setLexStatusNote('Erro ao verificar status da API do Dr. Lex.');
    } finally {
      setLexConnecting(false);
    }
  };

  const handleLexAttachmentPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setLexAttachmentName(file.name);
      setLexAttachmentText(text.slice(0, 12000));
    } catch {
      showToast('Não foi possível ler o texto do arquivo selecionado.', true);
    }
  };

  const sendToDrLex = async (customText?: string) => {
    if (!lexConnected) {
      showToast('Clique em "Conectar" antes de enviar consultas ao Dr. Lex.', true);
      return;
    }
    const prompt = (customText ?? lexQuestion).trim();
    if (!prompt && !lexAttachmentText.trim()) return;

    const nowLabel = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const userDisplay = lexAttachmentName
      ? `[📎 ${lexAttachmentName}] ${prompt || 'Auditar documento anexado'}`
      : prompt;

    const historyForApi = lexMessages.map((m) => ({ role: m.role, text: m.text }));
    setLexMessages((prev) => [...prev, { role: 'user', text: userDisplay, timestamp: nowLabel }]);
    setLexQuestion('');
    setLexSending(true);

    try {
      const res = await fetch('/api/dr-lex/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: prompt,
          attachmentName: lexAttachmentName,
          attachmentText: lexAttachmentText,
          history: historyForApi,
        }),
      });
      const data = await res.json();
      const replyTime = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

      if (data.success && data.reply) {
        setLexMessages((prev) => [
          ...prev,
          { role: 'model', text: data.reply, timestamp: replyTime, model: data.model },
        ]);
        setLexAttachmentName('');
        setLexAttachmentText('');
        if (lexFileRef.current) lexFileRef.current.value = '';
      } else {
        setLexMessages((prev) => [
          ...prev,
          { role: 'model', text: `⚠️ ${data.error || 'Erro ao consultar Dr. Lex.'}`, timestamp: replyTime },
        ]);
      }
    } catch {
      showToast('Erro de rede ao consultar Dr. Lex.', true);
    } finally {
      setLexSending(false);
    }
  };

  const handleAskLexSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendToDrLex();
  };

  const pilot = wfState?.pilotPiece;

  return (
    <div className={styles.adminLayout}>
      <AdminHeader />

      <main className={styles.mainContainer}>
        <div className={styles.deptModuleHeader}>
          <h1 className={styles.moduleTitle}>Depto 01 · Jurídico</h1>
          <span className={styles.partnerOwnerBadge}>Titular: Flávio</span>
        </div>

        {feedback && (
          <div className={`${styles.alertBanner} ${styles.alertBannerSuccess}`}>
            {feedback}
          </div>
        )}
        {errorMsg && (
          <div className={`${styles.alertBanner} ${styles.alertBannerWarning}`}>
            {errorMsg}
          </div>
        )}

        {/* =================================================================== */}
        {/* CARD 1: REGISTRO BLOCKCHAIN (OPENTIMESTAMPS BITCOIN REAL — R$ 0,00) */}
        {/* =================================================================== */}
        <section className={styles.moduleCard}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenBlockchain(!openBlockchain)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>Registro Blockchain</h2>
            </div>
            <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setOpenBlockchain(!openBlockchain)}
                className={`${styles.accordionToggleBtn} ${
                  openBlockchain ? styles.accordionToggleBtnOpen : ''
                }`}
                aria-label={openBlockchain ? 'Recolher' : 'Expandir'}
                title={openBlockchain ? 'Recolher' : 'Expandir'}
              >
                {openBlockchain ? '▴' : '▾'}
              </button>
            </div>
          </div>

          {openBlockchain && (
            <div className={styles.accordionBody} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* BLOCO A: PEÇA PILOTO VINDA DO ATELIER */}
              {pilot && (
                <div
                  className={`${styles.innerCard} ${styles.flexColStack} ${
                    pilot.blockchainTxId ? styles.innerCardSuccess : styles.innerCardSelected
                  }`}
                >
                  <div className={styles.flexRowBetween}>
                    <div>
                      <div className={styles.decisionTitle}>
                        Fila do Atelier: {pilot.code} — {pilot.title}
                      </div>
                      <div className={styles.textBodySmall}>
                        Coleção: <strong>{pilot.collectionName}</strong> · MDV:{' '}
                        <strong>{pilot.mutatedKeysCount}/26 Chaves</strong>
                      </div>
                    </div>
                    <span className={styles.statusPill}>
                      {pilot.blockchainTxId ? `🔒 ${pilot.blockchainTxId}` : 'Aguardando Registro'}
                    </span>
                  </div>

                  <div className={styles.innerCardCompact}>
                    <div className={styles.kpiLabel}>Hash SHA-256 do JSON de 26 Chaves:</div>
                    <code style={{ wordBreak: 'break-all', fontSize: '11px' }}>{pilot.sha256}</code>
                    {pilot.otsReceipt && (
                      <div className={`${styles.textPrimaryBold} ${styles.textSuccess}`} style={{ marginTop: '4px' }}>
                        ✓ Certificado OpenTimestamps emitido: {pilot.otsReceipt} ({pilot.blockchainRegisteredAt})
                      </div>
                    )}
                  </div>

                  <div className={styles.flexRowStart}>
                    {pilot.status === 'APPROVED_PENDING_BLOCKCHAIN' ? (
                      <button
                        type="button"
                        onClick={handleRegisterPilotOnBlockchain}
                        disabled={registeringPilot}
                        className={styles.btnPrimary}
                      >
                        {registeringPilot
                          ? 'Ancorando na Blockchain Bitcoin...'
                          : 'Registrar Arte na Blockchain (OpenTimestamps · R$ 0,00)'}
                      </button>
                    ) : (
                      <Link href="/admin/financeiro" className={styles.btnSuccess}>
                        Avançar para Financeiro (Depto 02) ➔
                      </Link>
                    )}
                  </div>
                </div>
              )}

              {/* BLOCO B: REGISTRADOR AVULSO REAL (ARQUIVO OU TEXTO/JSON -> BITCOIN .OTS) */}
              <form
                onSubmit={handleStampManualDocument}
                className={styles.innerCard}
                style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}
              >
                <div className={styles.flexRowBetween}>
                  <div className={styles.decisionTitle}>
                    Ancorar Documento / Arte / JSON na Blockchain Bitcoin (OpenTimestamps · Gratuito)
                  </div>
                  <a
                    href="https://opentimestamps.org"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.btnSecondary}
                    style={{ textDecoration: 'none', fontSize: '11px' }}
                  >
                    Verificar em opentimestamps.org ↗
                  </a>
                </div>

                <input
                  type="text"
                  value={docLabel}
                  onChange={(e) => setDocLabel(e.target.value)}
                  placeholder="Título do registro (ex.: Contrato Social AVA, Estampa Op-Art 01, Ata de Reunião)..."
                  className={styles.inputField}
                />

                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <input
                    ref={fileInputRef}
                    type="file"
                    onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                    style={{ fontSize: '12px' }}
                  />
                  {docFile && (
                    <span className={styles.statusPill}>
                      📎 {docFile.name} ({Math.max(1, Math.round(docFile.size / 1024))} KB)
                    </span>
                  )}
                </div>

                {!docFile && (
                  <textarea
                    rows={3}
                    value={docText}
                    onChange={(e) => setDocText(e.target.value)}
                    onPaste={(e) => {
                      const pastedFile = e.clipboardData?.files?.[0];
                      if (pastedFile) {
                        e.preventDefault();
                        setDocFile(pastedFile);
                        if (!docLabel.trim()) {
                          setDocLabel(pastedFile.name || 'Imagem Colada');
                        }
                      }
                    }}
                    placeholder="Colar ou Selecionar arquivo: JSON, imagens, vetores, PDF, Texto, o qual deseja registrar"
                    className={styles.formTextarea}
                  />
                )}

                <div className={styles.flexRowStart}>
                  <button
                    type="submit"
                    disabled={stampingManual || (!docFile && !docText.trim())}
                    className={styles.btnPrimary}
                  >
                    {stampingManual
                      ? 'Salvando arquivo e ancorando na Blockchain...'
                      : 'Salvar Arquivo & Registrar na Blockchain'}
                  </button>
                </div>
              </form>

              {/* BLOCO C: HISTÓRICO DE CERTIFICADOS .OTS ANCORADOS */}
              <div className={styles.innerCard}>
                <div className={styles.flexRowBetween} style={{ marginBottom: '10px' }}>
                  <div className={styles.decisionTitle}>
                    Certificados Ancorados ({blockchainRecords.length})
                  </div>
                </div>

                {blockchainRecords.length === 0 ? (
                  <p className={styles.textBodySmall}>
                    Nenhum documento registrado ainda.
                  </p>
                ) : (
                  <div className={styles.tableWrapper} style={{ width: '100%' }}>
                    <table className={styles.table} style={{ width: '100%' }}>
                      <thead>
                        <tr>
                          <th>Data</th>
                          <th>Documento</th>
                          <th>SHA-256 / Protocolo</th>
                          <th>Calendário Bitcoin</th>
                          <th>Arquivos (Par Probatório)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {blockchainRecords.map((rec) => (
                          <tr key={rec.id}>
                            <td style={{ whiteSpace: 'nowrap', fontSize: '11px' }}>
                              {new Date(rec.stampedAt).toLocaleString('pt-BR', {
                                day: '2-digit',
                                month: '2-digit',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </td>
                            <td style={{ fontSize: '11.5px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                {rec.imageUrl && (
                                  <a
                                    href={rec.imageUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    title="Abrir imagem correspondente em nova aba"
                                  >
                                    <img
                                      src={rec.imageUrl}
                                      alt={rec.label}
                                      style={{
                                        width: '36px',
                                        height: '36px',
                                        objectFit: 'cover',
                                        borderRadius: '2px',
                                        border: '1px solid rgba(0,0,0,0.18)',
                                        background: '#FFF',
                                      }}
                                    />
                                  </a>
                                )}
                                <div>
                                  <strong>{rec.label}</strong>
                                  <div style={{ fontSize: '10.5px', color: '#6E6E73' }}>{rec.fileName}</div>
                                </div>
                              </div>
                            </td>
                            <td style={{ fontSize: '10.5px' }}>
                              <div>
                                <strong>{rec.blockchainTxId}</strong>
                              </div>
                              <code style={{ fontSize: '10px', color: '#424245' }}>
                                {rec.sha256.slice(0, 24)}...
                              </code>
                            </td>
                            <td style={{ fontSize: '11px' }}>
                              {rec.calendarUrl.replace(/^https?:\/\//, '').split('/')[0]}
                            </td>
                            <td style={{ whiteSpace: 'nowrap' }}>
                              <div style={{ display: 'flex', gap: '6px' }}>
                                {rec.imageUrl && (
                                  <a
                                    href={rec.imageUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    download
                                    className={styles.executiveHeaderBtn}
                                    style={{ textDecoration: 'none' }}
                                    title="Baixar / visualizar a imagem correspondente à prova SHA-256"
                                  >
                                    🖼️ Imagem
                                  </a>
                                )}
                                <a
                                  href={`/api/juridico/blockchain?downloadId=${encodeURIComponent(rec.id)}&type=original`}
                                  download={rec.fileName}
                                  className={styles.executiveHeaderBtn}
                                  style={{ textDecoration: 'none' }}
                                >
                                  ⬇ Original
                                </a>
                                <button
                                  type="button"
                                  onClick={() => handleDownloadOts(rec)}
                                  className={styles.executiveHeaderBtn}
                                >
                                  ⬇ .ots
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* =================================================================== */}
        {/* CARD 2: DR. LEX (GEMINI API REAL COM BOTÃO CONECTAR SOB DEMANDA)    */}
        {/* =================================================================== */}
        <section className={styles.moduleCard}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenDrLex(!openDrLex)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>Dr. Lex</h2>
            </div>
            <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setOpenDrLex(!openDrLex)}
                className={`${styles.accordionToggleBtn} ${
                  openDrLex ? styles.accordionToggleBtnOpen : ''
                }`}
                aria-label={openDrLex ? 'Recolher' : 'Expandir'}
                title={openDrLex ? 'Recolher' : 'Expandir'}
              >
                {openDrLex ? '▴' : '▾'}
              </button>
            </div>
          </div>

          {openDrLex && (
            <div className={styles.accordionBody} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {/* BARRA DE CONEXÃO SOB DEMANDA (ZERO GASTO OCIOSO DE API) */}
              <div className={`${styles.innerCardCompact} ${styles.flexRowBetween}`}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <span
                    className={`${styles.statusPill} ${
                      lexConnected ? styles.statusPillSuccess : ''
                    }`}
                  >
                    {lexConnected ? `🟢 Conectado · ${lexModelName}` : '⚪ Desconectado (0 consumo de API)'}
                  </span>
                  {lexStatusNote && (
                    <span style={{ fontSize: '11.5px', color: '#424245' }}>{lexStatusNote}</span>
                  )}
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  {lexMessages.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setLexMessages([])}
                      className={styles.btnSecondary}
                    >
                      Limpar Conversa
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleToggleConnectLex}
                    disabled={lexConnecting}
                    className={lexConnected ? styles.btnSecondary : styles.btnPrimary}
                  >
                    {lexConnecting ? 'Verificando...' : lexConnected ? 'Desconectar' : 'Conectar'}
                  </button>
                </div>
              </div>

              {lexConnected && (
                <>
                  {/* ATALHOS DE CONSULTA RÁPIDA */}
                  <div className={styles.flexRowStart} style={{ flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      disabled={lexSending}
                      onClick={() =>
                        sendToDrLex(
                          'Quais cláusulas essenciais devem constar no Contrato Social LTDA dos 4 sócios (Flávio, Armando, Gustavo e Tripoint) na JUCEES?'
                        )
                      }
                      className={styles.btnSecondary}
                    >
                      Contrato Social (4 Sócios)
                    </button>
                    <button
                      type="button"
                      disabled={lexSending}
                      onClick={() =>
                        sendToDrLex(
                          'Como configurar NCM 6109.10.00 e cClassTrib de IBS/CBS (LC 214/2025) no Bling ERP para a AVA no Simples Nacional?'
                        )
                      }
                      className={styles.btnSecondary}
                    >
                      Reforma Tributária (LC 214/2025)
                    </button>
                    <button
                      type="button"
                      disabled={lexSending}
                      onClick={() =>
                        sendToDrLex(
                          'Qual a validade jurídica do comprovante .ots do OpenTimestamps (Bitcoin) combinado com o registro no INPI para nossas estampas?'
                        )
                      }
                      className={styles.btnSecondary}
                    >
                      Validade Jurídica Blockchain + INPI
                    </button>
                  </div>

                  {/* HISTÓRICO DA CONVERSA MULTI-TURNOS */}
                  {lexMessages.length > 0 && (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px',
                        maxHeight: '420px',
                        overflowY: 'auto',
                        padding: '4px 0',
                      }}
                    >
                      {lexMessages.map((msg, i) => (
                        <div
                          key={i}
                          className={styles.innerCardCompact}
                          style={{
                            background: msg.role === 'user' ? '#FFFFFF' : '#F5F5F8',
                            borderLeft:
                              msg.role === 'model' ? '3px solid #1D1D1F' : '3px solid rgba(220, 38, 38, 0.55)',
                          }}
                        >
                          <div className={styles.flexRowBetween} style={{ marginBottom: '4px' }}>
                            <strong style={{ fontSize: '11.5px' }}>
                              {msg.role === 'user' ? 'Consulta' : `Dr. Lex${msg.model ? ` (${msg.model})` : ''}`}
                            </strong>
                            <span style={{ fontSize: '10.5px', color: '#6E6E73' }}>{msg.timestamp}</span>
                          </div>
                          <div style={{ fontSize: '12.5px', whiteSpace: 'pre-wrap', lineHeight: 1.55 }}>
                            {msg.text}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* COMPOSER COM ANEXO DE TEXTO/CONTRATO */}
                  <form onSubmit={handleAskLexSubmit} className={styles.flexColStack}>
                    <textarea
                      rows={3}
                      placeholder="Pergunte ao Dr. Lex sobre contratos, JUCEES, INPI, Reforma Tributária, CDC/LGPD ou cole uma cláusula para auditoria..."
                      value={lexQuestion}
                      onChange={(e) => setLexQuestion(e.target.value)}
                      className={styles.formTextarea}
                      disabled={lexSending}
                    />
                    <div className={styles.flexRowBetween} style={{ flexWrap: 'wrap', gap: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <input
                          ref={lexFileRef}
                          type="file"
                          accept=".txt,.md,.json,.csv,.html"
                          onChange={handleLexAttachmentPick}
                          style={{ fontSize: '11.5px' }}
                        />
                        {lexAttachmentName && (
                          <span className={styles.statusPill}>📎 {lexAttachmentName}</span>
                        )}
                      </div>
                      <button
                        type="submit"
                        disabled={lexSending || (!lexQuestion.trim() && !lexAttachmentText.trim())}
                        className={styles.btnPrimary}
                      >
                        {lexSending ? 'Dr. Lex analisando...' : 'Enviar Consulta'}
                      </button>
                    </div>
                  </form>
                </>
              )}
            </div>
          )}
        </section>

        {/* =================================================================== */}
        {/* CARD 3: DOCUMENTOS DA EMPRESA (DADOS PARA CADASTROS & INTEGRAÇÕES)  */}
        {/* =================================================================== */}
        <section className={styles.moduleCard}>
          <div
            className={styles.accordionHeaderBar}
            onClick={() => setOpenCompanyDocs(!openCompanyDocs)}
          >
            <div className={styles.accordionTitleGroup}>
              <h2 className={styles.cardHeadingNoBorder}>Documentos da Empresa</h2>
            </div>
            <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setOpenCompanyDocs(!openCompanyDocs)}
                className={`${styles.accordionToggleBtn} ${
                  openCompanyDocs ? styles.accordionToggleBtnOpen : ''
                }`}
                aria-label={openCompanyDocs ? 'Recolher' : 'Expandir'}
                title={openCompanyDocs ? 'Recolher' : 'Expandir'}
              >
                {openCompanyDocs ? '▴' : '▾'}
              </button>
            </div>
          </div>

          {openCompanyDocs && companyDocs && (
            <div
              className={styles.accordionBody}
              style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
            >
              <form
                onSubmit={handleSaveCompanyDocs}
                style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
              >
                {COMPANY_DOC_GROUPS.map((group) => (
                  <div
                    key={group.title}
                    className={styles.innerCard}
                    style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}
                  >
                    <div className={styles.decisionTitle}>{group.title}</div>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                        gap: '10px',
                      }}
                    >
                      {group.fields.map((field) => {
                        const val = String(companyDocs[field.key] || '');
                        return (
                          <div key={field.key} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <label className={styles.kpiLabel}>{field.label}</label>
                            <div style={{ display: 'flex', gap: '6px' }}>
                              <input
                                type="text"
                                value={val}
                                placeholder={field.placeholder || ''}
                                onChange={(e) =>
                                  setCompanyDocs((prev) =>
                                    prev ? { ...prev, [field.key]: e.target.value } : prev
                                  )
                                }
                                className={styles.inputField}
                                style={{ flex: 1, fontSize: '12px' }}
                              />
                              {val.trim() && (
                                <button
                                  type="button"
                                  onClick={() => handleCopyField(val, field.label)}
                                  className={styles.executiveHeaderBtn}
                                  style={{ padding: '4px 8px', fontSize: '10.5px' }}
                                  title={`Copiar ${field.label}`}
                                >
                                  Copiar
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}

                <div className={styles.flexRowBetween}>
                  <span style={{ fontSize: '11px', color: '#6E6E73' }}>
                    {companyDocs.updatedAt
                      ? `Última atualização: ${new Date(companyDocs.updatedAt).toLocaleString('pt-BR')}`
                      : ''}
                  </span>
                  <button type="submit" disabled={savingCompanyDocs} className={styles.btnPrimary}>
                    {savingCompanyDocs ? 'Salvando...' : 'Salvar Dados da Empresa'}
                  </button>
                </div>
              </form>

              {/* ================================================================= */}
              {/* COFRE UNIFICADO DA EMPRESA (ARQUIVOS + SENHAS · SENHA MESTRA 15M) */}
              {/* ================================================================= */}
              {(() => {
                const formatRemaining = (sec: number) => {
                  const m = Math.floor(sec / 60);
                  const s = sec % 60;
                  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
                };

                // ESTADO 1: PRIMEIRO ACESSO (CRIAR SENHA MESTRA)
                if (vaultHasMaster === false) {
                  return (
                    <form
                      onSubmit={handleSetupMasterPassword}
                      className={styles.innerCard}
                      style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}
                    >
                      <div className={styles.decisionTitle}>
                        🔒 Cofre da Empresa (Arquivos &amp; Senhas) — Definir Senha Mestra
                      </div>
                      <p className={styles.textBodySmall} style={{ margin: 0 }}>
                        Crie a <strong>Senha Mestra</strong> do Cofre para proteger os documentos privados e as senhas da empresa (Instagram, e-mail, Bling, e-CNPJ A1). O Cofre tranca automaticamente após 15 minutos.
                      </p>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                        <input
                          type="password"
                          value={vaultPasswordInput}
                          onChange={(e) => setVaultPasswordInput(e.target.value)}
                          placeholder="Nova Senha Mestra (mín. 6 caracteres)"
                          className={styles.inputField}
                          style={{ flex: 1, minWidth: '200px', fontSize: '12px' }}
                          autoComplete="new-password"
                        />
                        <input
                          type="password"
                          value={vaultPasswordConfirm}
                          onChange={(e) => setVaultPasswordConfirm(e.target.value)}
                          placeholder="Confirmar Senha Mestra"
                          className={styles.inputField}
                          style={{ flex: 1, minWidth: '200px', fontSize: '12px' }}
                          autoComplete="new-password"
                        />
                        <button
                          type="submit"
                          disabled={vaultAuthBusy || vaultPasswordInput.length < 6}
                          className={styles.btnPrimary}
                        >
                          {vaultAuthBusy ? 'Salvando...' : 'Definir Senha & Abrir Cofre'}
                        </button>
                      </div>
                    </form>
                  );
                }

                // ESTADO 2: COFRE TRANCADO
                if (!vaultUnlocked) {
                  return (
                    <form
                      onSubmit={handleUnlockVault}
                      className={styles.innerCard}
                      style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}
                    >
                      <div className={styles.flexRowBetween} style={{ flexWrap: 'wrap', gap: '8px' }}>
                        <div>
                          <div className={styles.decisionTitle}>
                            🔒 Cofre da Empresa Protegido (Arquivos &amp; Senhas)
                          </div>
                          <div style={{ fontSize: '11px', color: '#6E6E73', marginTop: '2px' }}>
                            {vaultTotalFiles} arquivo(s) e {vaultTotalCredentials} senha(s) protegidas · Auto-trava automática em 15 minutos.
                          </div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                        <input
                          type="password"
                          value={vaultPasswordInput}
                          onChange={(e) => setVaultPasswordInput(e.target.value)}
                          placeholder="Digite a Senha Mestra do Cofre..."
                          className={styles.inputField}
                          style={{ flex: 1, minWidth: '220px', maxWidth: '340px', fontSize: '12px' }}
                          autoComplete="current-password"
                        />
                        <button
                          type="submit"
                          disabled={vaultAuthBusy || !vaultPasswordInput}
                          className={styles.btnPrimary}
                        >
                          {vaultAuthBusy ? 'Verificando...' : '🔓 Destravar Cofre'}
                        </button>
                      </div>
                    </form>
                  );
                }

                // ESTADO 3: COFRE DESTRAVADO (ARQUIVOS EM SUBPASTAS + SENHAS & ACESSOS)
                const currentFolder =
                  vaultFolders.find((f) => f.id === activeVaultFolderId) || vaultFolders[0] || null;
                const activeFolderId = currentFolder?.id || activeVaultFolderId;
                const folderFiles = vaultFiles.filter((f) => f.folderId === activeFolderId);

                const filteredCredentials =
                  credCategoryFilter === 'Todas'
                    ? vaultCredentials
                    : vaultCredentials.filter((c) => c.category === credCategoryFilter);

                return (
                  <div
                    className={styles.innerCard}
                    style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
                  >
                    {/* CABEÇALHO DO COFRE DESTRAVADO + CRONÔMETRO + TRANCAR */}
                    <div className={styles.flexRowBetween} style={{ flexWrap: 'wrap', gap: '8px' }}>
                      <div>
                        <div className={styles.decisionTitle}>
                          🔓 Cofre da Empresa — Destravado
                        </div>
                        <div style={{ fontSize: '11px', color: '#6E6E73', marginTop: '2px' }}>
                          Auto-trava em <strong>{formatRemaining(vaultRemainingSec)}</strong> · Arquivos fora de <code>public/</code> e senhas cifradas em AES-256.
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() => setShowChangeMaster((prev) => !prev)}
                          className={styles.executiveHeaderBtn}
                        >
                          {showChangeMaster ? 'Fechar' : 'Alterar Senha Mestra'}
                        </button>
                        <button
                          type="button"
                          onClick={handleLockVault}
                          className={styles.executiveHeaderBtn}
                          style={{
                            background: 'rgba(220, 38, 38, 0.14)',
                            borderColor: 'rgba(220, 38, 38, 0.55)',
                            color: '#991B1B',
                            fontWeight: 600,
                          }}
                        >
                          🔒 Trancar Cofre
                        </button>
                      </div>
                    </div>

                    {/* FORMULÁRIO DISCRETO PARA ALTERAR SENHA MESTRA */}
                    {showChangeMaster && (
                      <form
                        onSubmit={handleChangeMasterPassword}
                        className={styles.innerCardCompact}
                        style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}
                      >
                        <input
                          type="password"
                          value={currentMasterInput}
                          onChange={(e) => setCurrentMasterInput(e.target.value)}
                          placeholder="Senha Mestra atual"
                          className={styles.inputField}
                          style={{ flex: 1, minWidth: '170px', fontSize: '12px' }}
                          autoComplete="current-password"
                        />
                        <input
                          type="password"
                          value={newMasterInput}
                          onChange={(e) => setNewMasterInput(e.target.value)}
                          placeholder="Nova Senha Mestra (mín. 6 caracteres)"
                          className={styles.inputField}
                          style={{ flex: 1, minWidth: '200px', fontSize: '12px' }}
                          autoComplete="new-password"
                        />
                        <button
                          type="submit"
                          disabled={vaultAuthBusy || !currentMasterInput || newMasterInput.length < 6}
                          className={styles.btnPrimary}
                        >
                          Salvar Nova Senha
                        </button>
                      </form>
                    )}

                    {/* ABAS PRINCIPAIS DO COFRE: ARQUIVOS | SENHAS & ACESSOS */}
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', borderBottom: '1px solid rgba(0,0,0,0.08)', paddingBottom: '10px' }}>
                      <button
                        type="button"
                        onClick={() => setVaultTab('files')}
                        className={styles.executiveHeaderBtn}
                        style={
                          vaultTab === 'files'
                            ? {
                                background: 'rgba(220, 38, 38, 0.14)',
                                borderColor: 'rgba(220, 38, 38, 0.55)',
                                color: '#991B1B',
                                fontWeight: 600,
                              }
                            : undefined
                        }
                      >
                        📁 Arquivos em Subpastas ({vaultFiles.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setVaultTab('passwords')}
                        className={styles.executiveHeaderBtn}
                        style={
                          vaultTab === 'passwords'
                            ? {
                                background: 'rgba(220, 38, 38, 0.14)',
                                borderColor: 'rgba(220, 38, 38, 0.55)',
                                color: '#991B1B',
                                fontWeight: 600,
                              }
                            : undefined
                        }
                      >
                        🔑 Senhas &amp; Acessos ({vaultCredentials.length})
                      </button>
                    </div>

                    {/* ==================== ABA 1: ARQUIVOS ==================== */}
                    {vaultTab === 'files' && (
                      <>
                        <div className={styles.flexRowBetween} style={{ flexWrap: 'wrap', gap: '8px' }}>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', flex: 1 }}>
                            {vaultFolders.map((folder) => {
                              const count = vaultFiles.filter((f) => f.folderId === folder.id).length;
                              const isActive = folder.id === activeFolderId;
                              return (
                                <button
                                  key={folder.id}
                                  type="button"
                                  onClick={() => setActiveVaultFolderId(folder.id)}
                                  className={styles.executiveHeaderBtn}
                                  style={
                                    isActive
                                      ? {
                                          background: 'rgba(220, 38, 38, 0.14)',
                                          borderColor: 'rgba(220, 38, 38, 0.55)',
                                          color: '#991B1B',
                                          fontWeight: 600,
                                        }
                                      : undefined
                                  }
                                  title={folder.description || folder.name}
                                >
                                  📁 {folder.name} ({count})
                                </button>
                              );
                            })}
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowNewFolderInput((prev) => !prev)}
                            className={styles.btnSecondary}
                            style={{ fontSize: '11px' }}
                          >
                            {showNewFolderInput ? 'Cancelar' : '+ Nova Subpasta'}
                          </button>
                        </div>

                        {showNewFolderInput && (
                          <div
                            className={styles.innerCardCompact}
                            style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}
                          >
                            <input
                              type="text"
                              value={newFolderName}
                              onChange={(e) => setNewFolderName(e.target.value)}
                              placeholder="Nome da nova subpasta (ex.: Contratos Fornecedores, Alvarás)..."
                              className={styles.inputField}
                              style={{ flex: 1, minWidth: '220px', fontSize: '12px' }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleCreateVaultFolder();
                                }
                              }}
                            />
                            <button
                              type="button"
                              onClick={handleCreateVaultFolder}
                              disabled={creatingFolder || newFolderName.trim().length < 2}
                              className={styles.btnPrimary}
                            >
                              {creatingFolder ? 'Criando...' : 'Criar Subpasta'}
                            </button>
                          </div>
                        )}

                        {currentFolder && (
                          <form
                            onSubmit={handleUploadVaultFile}
                            className={styles.innerCardCompact}
                            style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}
                          >
                            <div className={styles.flexRowBetween} style={{ flexWrap: 'wrap', gap: '6px' }}>
                              <div>
                                <strong style={{ fontSize: '12px' }}>📁 {currentFolder.name}</strong>
                                {currentFolder.description && (
                                  <span style={{ fontSize: '11px', color: '#6E6E73', marginLeft: '8px' }}>
                                    — {currentFolder.description}
                                  </span>
                                )}
                              </div>
                              {!currentFolder.isDefault && folderFiles.length === 0 && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteVaultFolder(currentFolder)}
                                  className={styles.executiveHeaderBtn}
                                  style={{ fontSize: '10.5px', color: '#991B1B' }}
                                >
                                  Excluir subpasta vazia
                                </button>
                              )}
                            </div>

                            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                              <input
                                type="text"
                                value={vaultTitle}
                                onChange={(e) => setVaultTitle(e.target.value)}
                                placeholder="Título do documento (ex.: Termo de Titularidade e-CNPJ A1 2026)..."
                                className={styles.inputField}
                                style={{ flex: 1, minWidth: '220px', fontSize: '12px' }}
                              />
                              <input
                                ref={vaultFileInputRef}
                                type="file"
                                accept=".pdf,.pfx,.p12,.cer,.crt,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx,.txt,.zip,.xml,.ots"
                                onChange={(e) => setVaultFile(e.target.files?.[0] || null)}
                                style={{ fontSize: '11.5px' }}
                              />
                              <button
                                type="submit"
                                disabled={vaultUploading || !vaultFile}
                                className={styles.btnPrimary}
                              >
                                {vaultUploading ? 'Enviando...' : 'Enviar p/ Pasta'}
                              </button>
                            </div>
                          </form>
                        )}

                        {folderFiles.length === 0 ? (
                          <p className={styles.textBodySmall} style={{ margin: 0 }}>
                            Nenhum arquivo nesta subpasta ainda. Selecione um PDF, certificado ou contrato acima para salvar aqui.
                          </p>
                        ) : (
                          <div className={styles.tableWrapper} style={{ width: '100%' }}>
                            <table className={styles.table} style={{ width: '100%' }}>
                              <thead>
                                <tr>
                                  <th>Documento</th>
                                  <th>Arquivo</th>
                                  <th>Tamanho</th>
                                  <th>Enviado em</th>
                                  <th>Ações</th>
                                </tr>
                              </thead>
                              <tbody>
                                {folderFiles.map((file) => (
                                  <tr key={file.id}>
                                    <td style={{ fontSize: '12px' }}>
                                      <strong>{file.title}</strong>
                                    </td>
                                    <td style={{ fontSize: '11px', color: '#424245' }}>
                                      {file.originalName}
                                    </td>
                                    <td style={{ fontSize: '11px', whiteSpace: 'nowrap' }}>
                                      {file.sizeBytes >= 1024 * 1024
                                        ? `${(file.sizeBytes / (1024 * 1024)).toFixed(2)} MB`
                                        : `${Math.max(1, Math.round(file.sizeBytes / 1024))} KB`}
                                    </td>
                                    <td style={{ fontSize: '11px', whiteSpace: 'nowrap' }}>
                                      {new Date(file.uploadedAt).toLocaleString('pt-BR', {
                                        day: '2-digit',
                                        month: '2-digit',
                                        year: '2-digit',
                                        hour: '2-digit',
                                        minute: '2-digit',
                                      })}
                                    </td>
                                    <td style={{ whiteSpace: 'nowrap' }}>
                                      <div style={{ display: 'flex', gap: '6px' }}>
                                        <a
                                          href={`/api/juridico/empresa/vault/${encodeURIComponent(file.id)}`}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className={styles.executiveHeaderBtn}
                                          style={{ textDecoration: 'none' }}
                                          title="Abrir documento em nova aba"
                                        >
                                          Abrir ↗
                                        </a>
                                        <a
                                          href={`/api/juridico/empresa/vault/${encodeURIComponent(file.id)}?download=1`}
                                          download={file.originalName}
                                          className={styles.executiveHeaderBtn}
                                          style={{ textDecoration: 'none' }}
                                          title="Fazer download do arquivo"
                                        >
                                          ⬇ Baixar
                                        </a>
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteVaultFile(file)}
                                          className={styles.executiveHeaderBtn}
                                          style={{ color: '#991B1B' }}
                                          title="Excluir arquivo do Cofre"
                                        >
                                          Excluir
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </>
                    )}

                    {/* ==================== ABA 2: SENHAS & ACESSOS ==================== */}
                    {vaultTab === 'passwords' && (
                      <>
                        {/* FILTRO POR CATEGORIA */}
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          {(['Todas', ...CREDENTIAL_CATEGORIES] as const).map((cat) => {
                            const count =
                              cat === 'Todas'
                                ? vaultCredentials.length
                                : vaultCredentials.filter((c) => c.category === cat).length;
                            const isActive = credCategoryFilter === cat;
                            return (
                              <button
                                key={cat}
                                type="button"
                                onClick={() => setCredCategoryFilter(cat)}
                                className={styles.executiveHeaderBtn}
                                style={
                                  isActive
                                    ? {
                                        background: 'rgba(220, 38, 38, 0.14)',
                                        borderColor: 'rgba(220, 38, 38, 0.55)',
                                        color: '#991B1B',
                                        fontWeight: 600,
                                      }
                                    : undefined
                                }
                              >
                                {cat} ({count})
                              </button>
                            );
                          })}
                        </div>

                        {/* FORMULÁRIO PARA CADASTRAR / EDITAR SENHA */}
                        <form
                          onSubmit={handleSaveCredential}
                          className={styles.innerCardCompact}
                          style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}
                        >
                          <div className={styles.flexRowBetween}>
                            <strong style={{ fontSize: '12px' }}>
                              {editingCredId ? '✏️ Editando Acesso' : '+ Adicionar Nova Senha / Acesso'}
                            </strong>
                            {editingCredId && (
                              <button
                                type="button"
                                onClick={resetCredentialForm}
                                className={styles.executiveHeaderBtn}
                              >
                                Cancelar Edição
                              </button>
                            )}
                          </div>

                          <div
                            style={{
                              display: 'grid',
                              gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
                              gap: '8px',
                            }}
                          >
                            <select
                              value={credCategory}
                              onChange={(e) => setCredCategory(e.target.value)}
                              className={styles.inputField}
                              style={{ fontSize: '12px' }}
                            >
                              {CREDENTIAL_CATEGORIES.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              value={credService}
                              onChange={(e) => setCredService(e.target.value)}
                              placeholder="Serviço (ex.: Instagram @avasemlimites, e-CNPJ A1)"
                              className={styles.inputField}
                              style={{ fontSize: '12px' }}
                            />
                            <input
                              type="text"
                              value={credUsername}
                              onChange={(e) => setCredUsername(e.target.value)}
                              placeholder="Login / E-mail / Usuário"
                              className={styles.inputField}
                              style={{ fontSize: '12px' }}
                            />
                            <input
                              type="text"
                              value={credPassword}
                              onChange={(e) => setCredPassword(e.target.value)}
                              placeholder="Senha / PIN do Certificado"
                              className={styles.inputField}
                              style={{ fontSize: '12px' }}
                            />
                            <input
                              type="text"
                              value={credUrl}
                              onChange={(e) => setCredUrl(e.target.value)}
                              placeholder="URL (opcional, ex.: https://instagram.com)"
                              className={styles.inputField}
                              style={{ fontSize: '12px' }}
                            />
                            <input
                              type="text"
                              value={credNotes}
                              onChange={(e) => setCredNotes(e.target.value)}
                              placeholder="Obs. / 2FA (ex.: SMS no celular do Gustavo)"
                              className={styles.inputField}
                              style={{ fontSize: '12px' }}
                            />
                          </div>

                          <div className={styles.flexRowStart}>
                            <button
                              type="submit"
                              disabled={savingCred || !credService.trim() || !credPassword.trim()}
                              className={styles.btnPrimary}
                            >
                              {savingCred
                                ? 'Salvando...'
                                : editingCredId
                                  ? 'Atualizar Acesso'
                                  : 'Salvar Acesso no Cofre'}
                            </button>
                          </div>
                        </form>

                        {/* TABELA DE SENHAS & ACESSOS */}
                        {filteredCredentials.length === 0 ? (
                          <p className={styles.textBodySmall} style={{ margin: 0 }}>
                            Nenhuma senha cadastrada nesta categoria ainda.
                          </p>
                        ) : (
                          <div className={styles.tableWrapper} style={{ width: '100%' }}>
                            <table className={styles.table} style={{ width: '100%' }}>
                              <thead>
                                <tr>
                                  <th>Serviço / Categoria</th>
                                  <th>Login / Usuário</th>
                                  <th>Senha</th>
                                  <th>Obs. / 2FA</th>
                                  <th>Ações</th>
                                </tr>
                              </thead>
                              <tbody>
                                {filteredCredentials.map((cred) => {
                                  const isRevealed = Boolean(revealedCredIds[cred.id]);
                                  return (
                                    <tr key={cred.id}>
                                      <td style={{ fontSize: '12px' }}>
                                        <div>
                                          <strong>{cred.service}</strong>
                                          {cred.url && (
                                            <a
                                              href={cred.url.startsWith('http') ? cred.url : `https://${cred.url}`}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              style={{ marginLeft: '6px', fontSize: '10.5px' }}
                                            >
                                              Abrir ↗
                                            </a>
                                          )}
                                        </div>
                                        <div style={{ fontSize: '10.5px', color: '#6E6E73' }}>
                                          {cred.category}
                                        </div>
                                      </td>
                                      <td style={{ fontSize: '11.5px' }}>
                                        {cred.username ? (
                                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                            <span>{cred.username}</span>
                                            <button
                                              type="button"
                                              onClick={() => handleCopyField(cred.username, `Login (${cred.service})`)}
                                              className={styles.executiveHeaderBtn}
                                              style={{ padding: '2px 6px', fontSize: '10px' }}
                                            >
                                              Copiar
                                            </button>
                                          </div>
                                        ) : (
                                          <span style={{ color: '#8E8E93' }}>—</span>
                                        )}
                                      </td>
                                      <td style={{ fontSize: '11.5px', whiteSpace: 'nowrap' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                          <code style={{ fontSize: '11.5px' }}>
                                            {isRevealed ? cred.password : '••••••••••'}
                                          </code>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setRevealedCredIds((prev) => ({
                                                ...prev,
                                                [cred.id]: !prev[cred.id],
                                              }))
                                            }
                                            className={styles.executiveHeaderBtn}
                                            style={{ padding: '2px 6px', fontSize: '10px' }}
                                          >
                                            {isRevealed ? 'Ocultar' : 'Mostrar'}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleCopyField(cred.password, `Senha (${cred.service})`)}
                                            className={styles.executiveHeaderBtn}
                                            style={{ padding: '2px 6px', fontSize: '10px' }}
                                          >
                                            Copiar
                                          </button>
                                        </div>
                                      </td>
                                      <td style={{ fontSize: '11px', color: '#424245', maxWidth: '220px' }}>
                                        {cred.notes || <span style={{ color: '#8E8E93' }}>—</span>}
                                      </td>
                                      <td style={{ whiteSpace: 'nowrap' }}>
                                        <div style={{ display: 'flex', gap: '6px' }}>
                                          <button
                                            type="button"
                                            onClick={() => handleEditCredential(cred)}
                                            className={styles.executiveHeaderBtn}
                                          >
                                            Editar
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleDeleteCredential(cred)}
                                            className={styles.executiveHeaderBtn}
                                            style={{ color: '#991B1B' }}
                                          >
                                            Excluir
                                          </button>
                                        </div>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })()}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
