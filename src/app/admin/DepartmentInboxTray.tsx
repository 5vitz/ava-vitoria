'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import styles from './admin-cockpit.module.css';
import { BoardMessageItem } from './BoardroomPopup';

export type ArchiveFolderId =
  | 'TODAS'
  | 'PEDIDOS'
  | 'NFE'
  | 'RECIBOS'
  | 'ARTES'
  | 'JURIDICO'
  | 'GERAL';

export const ARCHIVE_FOLDERS: { id: Exclude<ArchiveFolderId, 'TODAS'>; label: string; icon: string }[] = [
  { id: 'PEDIDOS', label: 'Pedidos', icon: '📦' },
  { id: 'NFE', label: 'NF-e', icon: '🧾' },
  { id: 'RECIBOS', label: 'Recibos', icon: '💸' },
  { id: 'ARTES', label: 'Artes', icon: '🎨' },
  { id: 'JURIDICO', label: 'Jurídico', icon: '⚖️' },
  { id: 'GERAL', label: 'Geral', icon: '📁' },
];

export function detectArchiveFolder(
  fileName: string,
  subjectText: string,
  senderLabel: string
): Exclude<ArchiveFolderId, 'TODAS'> {
  const subj = (subjectText || '').toUpperCase();
  const explicitMatch = subj.match(/\[📁\s*(PEDIDOS|NFE|NF-E|RECIBOS|ARTES|JURIDICO|JURÍDICO|GERAL)\]/i);
  if (explicitMatch) {
    const token = explicitMatch[1].toUpperCase();
    if (token === 'PEDIDOS') return 'PEDIDOS';
    if (token === 'NFE' || token === 'NF-E') return 'NFE';
    if (token === 'RECIBOS') return 'RECIBOS';
    if (token === 'ARTES') return 'ARTES';
    if (token === 'JURIDICO' || token === 'JURÍDICO') return 'JURIDICO';
    return 'GERAL';
  }

  const combined = `${fileName || ''} ${subjectText || ''} ${senderLabel || ''}`.toLowerCase();
  if (combined.includes('nf-e') || combined.includes('nfe') || combined.includes('danfe') || combined.includes('fiscal') || combined.includes('.xml')) {
    return 'NFE';
  }
  if (combined.includes('recibo') || combined.includes('pix') || combined.includes('comprovante') || combined.includes('fatura') || combined.includes('boleto')) {
    return 'RECIBOS';
  }
  if (combined.includes('pedido') || combined.includes('amostra') || combined.includes('dimona') || combined.includes('romaneio') || combined.includes('rastreio')) {
    return 'PEDIDOS';
  }
  if (
    combined.includes('300dpi') ||
    combined.includes('estampa') ||
    combined.includes('matriz') ||
    combined.includes('mockup') ||
    combined.includes('atelier') ||
    /\.(png|jpg|jpeg|webp|psd|ai|svg)$/i.test(fileName || '')
  ) {
    return 'ARTES';
  }
  if (combined.includes('contrato') || combined.includes('jurídico') || combined.includes('juridico') || combined.includes('inpi') || combined.includes('.ots') || combined.includes('blockchain')) {
    return 'JURIDICO';
  }
  return 'GERAL';
}

function cleanSubjectDisplay(subjectText: string): string {
  return (subjectText || '')
    .replace(/^\[(🔴 URGENTE|🟡 IMPORTANTE)\]\s*/i, '')
    .replace(/\[📁\s*[^\]]+\]\s*/gi, '')
    .trim();
}

function playWhatsAppAlertChime(isUrgent: boolean) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = isUrgent ? [587.33, 880, 1174.66] : [523.25, 659.25];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isUrgent ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.11 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.24);
    });
  } catch {
    // Silencioso
  }
}

interface DepartmentInboxTrayProps {
  isOpen: boolean;
  onClose: () => void;
  onOpen?: () => void;
  onCountChange?: (count: number) => void;
}

export default function DepartmentInboxTray({
  isOpen,
  onClose,
  onOpen,
  onCountChange,
}: DepartmentInboxTrayProps) {
  const [docs, setDocs] = useState<BoardMessageItem[]>([]);
  const [activeFolder, setActiveFolder] = useState<ArchiveFolderId>('TODAS');
  const [seenIds, setSeenIds] = useState<string[]>([]);
  const [liveAlertToast, setLiveAlertToast] = useState<{
    title: string;
    sender: string;
    file: string;
    isUrgent: boolean;
  } | null>(null);
  const knownLatestIdRef = useRef<string | null>(null);

  const storageKey = 'ava_mailbox_seen_ARQUIVADOS';

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setSeenIds(parsed);
      }
    } catch {
      // Silencioso
    }
  }, []);

  const markAllAsRead = useCallback((items: BoardMessageItem[]) => {
    const allIds = items.map((d) => d.id);
    setSeenIds(allIds);
    try {
      localStorage.setItem(storageKey, JSON.stringify(allIds));
    } catch {
      // Silencioso
    }
  }, []);

  const fetchArchiveDocs = useCallback(
    async (triggerSoundOnNew = false) => {
      try {
        const res = await fetch('/api/admin/boardroom/messages?deptCode=ARQUIVADOS');
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.messages)) {
            const list: BoardMessageItem[] = data.messages;
            setDocs(list);
            onCountChange?.(list.length);

            if (list.length > 0) {
              const newest = list[0];
              if (
                triggerSoundOnNew &&
                knownLatestIdRef.current &&
                knownLatestIdRef.current !== newest.id
              ) {
                const isUrg =
                  newest.subject?.includes('URGENTE') || newest.subject?.includes('🔴');
                const isImp =
                  newest.subject?.includes('IMPORTANTE') || newest.subject?.includes('🟡');
                playWhatsAppAlertChime(Boolean(isUrg));
                setLiveAlertToast({
                  title: cleanSubjectDisplay(newest.subject || 'Novo Anexo Arquivado'),
                  sender: newest.author_name || 'Sócio',
                  file: newest.attachment_name || 'Documento',
                  isUrgent: Boolean(isUrg || isImp),
                });
                setTimeout(() => setLiveAlertToast(null), 9000);
              }
              knownLatestIdRef.current = newest.id;
            }
          }
        }
      } catch {
        // Silencioso
      }
    },
    [onCountChange]
  );

  useEffect(() => {
    fetchArchiveDocs(false);
    const handleSent = () => fetchArchiveDocs(true);
    window.addEventListener('ava:boardroom-doc-sent', handleSent);
    const poll = setInterval(() => fetchArchiveDocs(true), 25000);
    return () => {
      window.removeEventListener('ava:boardroom-doc-sent', handleSent);
      clearInterval(poll);
    };
  }, [fetchArchiveDocs]);

  useEffect(() => {
    if (isOpen && docs.length > 0) {
      markAllAsRead(docs);
    }
  }, [isOpen, docs, markAllAsRead]);

  const formatBytes = (bytes?: number | null) => {
    if (!bytes) return '';
    if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(1)} MB`;
    return `${(bytes / 1024).toFixed(1)} KB`;
  };

  const formatDate = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  const getPriorityBadge = (subjectText: string) => {
    if (subjectText.includes('URGENTE') || subjectText.includes('🔴')) {
      return (
        <span
          className={`${styles.statusPill} ${styles.statusPillDanger}`}
          style={{ marginRight: '6px' }}
        >
          🔴 URGENTE
        </span>
      );
    }
    if (subjectText.includes('IMPORTANTE') || subjectText.includes('🟡')) {
      return (
        <span
          className={`${styles.statusPill} ${styles.statusPillWarning}`}
          style={{ marginRight: '6px' }}
        >
          🟡 IMPORTANTE
        </span>
      );
    }
    return null;
  };

  if (!isOpen && !liveAlertToast) return null;

  const docsWithFolder = docs.map((d) => ({
    doc: d,
    folder: detectArchiveFolder(d.attachment_name || '', d.subject || '', d.author_name || ''),
  }));

  const filteredDocs =
    activeFolder === 'TODAS'
      ? docsWithFolder
      : docsWithFolder.filter((item) => item.folder === activeFolder);

  return (
    <div
      style={{
        width: '100%',
        marginTop: '12px',
        boxSizing: 'border-box',
      }}
    >
      {liveAlertToast && (
        <div
          className={`${styles.alertBanner} ${
            liveAlertToast.isUrgent ? styles.alertBannerWarning : styles.alertBannerSuccess
          }`}
          style={{
            marginBottom: isOpen ? '12px' : '0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <strong>
              {liveAlertToast.isUrgent ? '🚨 NOVO ANEXO URGENTE:' : '🟢 NOVO ANEXO ARQUIVADO:'}
            </strong>{' '}
            <strong>📎 {liveAlertToast.file}</strong> enviado por{' '}
            <strong>{liveAlertToast.sender}</strong> — Assunto:{' '}
            <em>&ldquo;{liveAlertToast.title}&rdquo;</em>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className={styles.btnPrimary}
              onClick={() => {
                onOpen?.();
                markAllAsRead(docs);
                setLiveAlertToast(null);
              }}
            >
              🗄️ Abrir Arquivados
            </button>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={() => setLiveAlertToast(null)}
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {isOpen && (
        <section className={styles.moduleCard} style={{ padding: '14px 20px' }}>
          <div className={styles.flexRowBetween} style={{ marginBottom: '10px' }}>
            <div>
              <strong style={{ fontSize: '13px', color: '#1D1D1F', textTransform: 'uppercase' }}>
                🗄️ ARQUIVADOS ({docs.length})
              </strong>
              <div style={{ fontSize: '11px', color: '#424245', marginTop: '2px' }}>
                Arquivo único organizado por pastas — sem duplicação de arquivos no servidor.
              </div>
            </div>

            <button
              type="button"
              className={styles.executiveHeaderBtn}
              onClick={onClose}
            >
              ✕ Fechar
            </button>
          </div>

          {/* 6 PASTAS OFICIAIS */}
          <div className={styles.tabStripContainer} style={{ marginBottom: '12px' }}>
            <button
              type="button"
              className={`${styles.tabBtn} ${activeFolder === 'TODAS' ? styles.tabBtnActive : ''}`}
              onClick={() => setActiveFolder('TODAS')}
            >
              🗄️ Todas ({docs.length})
            </button>
            {ARCHIVE_FOLDERS.map((f) => {
              const count = docsWithFolder.filter((i) => i.folder === f.id).length;
              return (
                <button
                  key={f.id}
                  type="button"
                  className={`${styles.tabBtn} ${activeFolder === f.id ? styles.tabBtnActive : ''}`}
                  onClick={() => setActiveFolder(f.id)}
                >
                  {f.icon} {f.label} ({count})
                </button>
              );
            })}
          </div>

          {filteredDocs.length === 0 ? (
            <div className={styles.innerCardCompact} style={{ textAlign: 'center' }}>
              <p className={styles.textBodySmall}>
                📭 Nenhum arquivo nesta pasta ainda.
              </p>
            </div>
          ) : (
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Data / Hora</th>
                    <th>Pasta</th>
                    <th>DE (Remetente)</th>
                    <th>PARA (Destinatário)</th>
                    <th>Assunto</th>
                    <th>Arquivo</th>
                    <th>Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDocs.map(({ doc, folder }) => {
                    const folderMeta = ARCHIVE_FOLDERS.find((f) => f.id === folder);
                    const recs = Array.isArray(doc.recipients) ? doc.recipients : ['TODOS'];
                    const isUnread = !seenIds.includes(doc.id);
                    return (
                      <tr
                        key={doc.id}
                        style={{
                          background: isUnread ? 'rgba(5, 150, 105, 0.08)' : undefined,
                        }}
                      >
                        <td style={{ whiteSpace: 'nowrap', fontSize: '11px' }}>
                          {formatDate(doc.created_at)}
                        </td>
                        <td style={{ whiteSpace: 'nowrap', fontSize: '11px' }}>
                          <span className={styles.statusPill}>
                            {folderMeta?.icon} {folderMeta?.label}
                          </span>
                        </td>
                        <td style={{ fontWeight: 700, fontSize: '11.5px' }}>
                          {doc.author_name}
                        </td>
                        <td style={{ fontSize: '11px' }}>
                          {recs.includes('TODOS') ? 'TODOS (01 a 08)' : recs.join(' | ')}
                        </td>
                        <td style={{ fontSize: '11.5px' }}>
                          {getPriorityBadge(doc.subject || '')}
                          <strong>{cleanSubjectDisplay(doc.subject || '')}</strong>
                          {doc.content ? (
                            <div style={{ color: '#424245', fontSize: '11px', marginTop: '2px' }}>
                              {doc.content}
                            </div>
                          ) : null}
                        </td>
                        <td style={{ fontWeight: 700, fontSize: '11.5px' }}>
                          📎 {doc.attachment_name}{' '}
                          {doc.attachment_size ? `(${formatBytes(doc.attachment_size)})` : ''}
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            {doc.attachment_url ? (
                              <a
                                href={doc.attachment_url}
                                target="_blank"
                                rel="noreferrer"
                                download={doc.attachment_name || true}
                                className={styles.executiveHeaderBtn}
                                style={{ textDecoration: 'none' }}
                              >
                                ⬇ Baixar
                              </a>
                            ) : null}
                            <button
                              type="button"
                              className={styles.executiveHeaderBtn}
                              onClick={() => {
                                window.dispatchEvent(
                                  new CustomEvent('ava:open-boardroom', {
                                    detail: { pautaTitle: cleanSubjectDisplay(doc.subject || '') },
                                  })
                                );
                              }}
                            >
                              💬 Ver na Sala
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
        </section>
      )}
    </div>
  );
}
