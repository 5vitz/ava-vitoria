'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import styles from './admin-cockpit.module.css';
import { BoardMessageItem } from './BoardroomPopup';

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
    // Silencioso caso o navegador bloqueie áudio sem interação prévia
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
                  title: newest.subject || 'Novo Anexo Arquivado',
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
              📥 Abrir Arquivados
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
          <div className={styles.flexRowBetween} style={{ marginBottom: '12px' }}>
            <div>
              <strong style={{ fontSize: '13px', color: '#1D1D1F', textTransform: 'uppercase' }}>
                📥 CAIXA POSTAL — ARQUIVADOS ({docs.length})
              </strong>
              <div style={{ fontSize: '11px', color: '#424245', marginTop: '2px' }}>
                Backup automático de todos os anexos enviados pela Sala de Reuniões entre os sócios.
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

          {docs.length === 0 ? (
            <div className={styles.innerCardCompact} style={{ textAlign: 'center' }}>
              <p className={styles.textBodySmall}>
                📭 Nenhum anexo arquivado ainda. Todo arquivo enviado pela Sala de Reuniões gera cópia automática aqui.
              </p>
            </div>
          ) : (
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Data / Hora</th>
                    <th>DE (Remetente)</th>
                    <th>PARA (Destinatário)</th>
                    <th>Assunto</th>
                    <th>Arquivo</th>
                    <th>Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {docs.map((doc) => {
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
                        <td style={{ fontWeight: 700, fontSize: '11.5px' }}>
                          {doc.author_name}
                        </td>
                        <td style={{ fontSize: '11px' }}>
                          {recs.includes('TODOS') ? 'TODOS (01 a 08)' : recs.join(' | ')}
                        </td>
                        <td style={{ fontSize: '11.5px' }}>
                          {getPriorityBadge(doc.subject || '')}
                          <strong>
                            {(doc.subject || '').replace(
                              /^\[(🔴 URGENTE|🟡 IMPORTANTE)\]\s*/i,
                              ''
                            )}
                          </strong>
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
                                    detail: { pautaTitle: doc.subject },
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
