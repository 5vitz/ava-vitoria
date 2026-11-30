'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { usePathname } from 'next/navigation';
import styles from './admin-cockpit.module.css';
import { BoardMessageItem, DEPARTMENTS_ROUTING } from './BoardroomPopup';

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

export default function DepartmentInboxTray() {
  const pathname = usePathname();
  const [docs, setDocs] = useState<BoardMessageItem[]>([]);
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [seenIds, setSeenIds] = useState<string[]>([]);
  const [liveAlertToast, setLiveAlertToast] = useState<{
    title: string;
    sender: string;
    file: string;
    isUrgent: boolean;
  } | null>(null);
  const knownLatestIdRef = useRef<string | null>(null);

  // Identifica se estamos em um dos 8 Departamentos ou na Diretoria
  const matchedDept = DEPARTMENTS_ROUTING.find(
    (d) => pathname === d.path || pathname.startsWith(d.path + '/')
  );
  const isDiretoria =
    pathname === '/admin/diretoria' ||
    pathname.startsWith('/admin/diretoria/') ||
    pathname === '/admin';

  const activeDeptCode = matchedDept ? matchedDept.code : isDiretoria ? 'DIRETORIA' : null;
  const activeDeptTitle = matchedDept
    ? `${matchedDept.deptName} (Titular: ${matchedDept.partnerName})`
    : pathname === '/admin'
    ? 'Painel Central · Caixa Postal Geral (Todos os Departamentos)'
    : 'Diretoria Executiva (Conselho 4/4)';

  const storageKey = activeDeptCode ? `ava_mailbox_seen_${activeDeptCode}` : null;

  useEffect(() => {
    if (!storageKey) return;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setSeenIds(parsed);
      }
    } catch {
      // Silencioso
    }
  }, [storageKey]);

  const markAllAsRead = useCallback(
    (items: BoardMessageItem[]) => {
      if (!storageKey) return;
      const allIds = items.map((d) => d.id);
      setSeenIds(allIds);
      try {
        localStorage.setItem(storageKey, JSON.stringify(allIds));
      } catch {
        // Silencioso
      }
    },
    [storageKey]
  );

  const fetchDeptDocs = useCallback(
    async (triggerSoundOnNew = false) => {
      if (!activeDeptCode) return;
      try {
        const res = await fetch(
          `/api/admin/boardroom/messages?deptCode=${encodeURIComponent(activeDeptCode)}`
        );
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.messages)) {
            const list: BoardMessageItem[] = data.messages;
            setDocs(list);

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
                  title: newest.subject || 'Novo Anexo Recebido',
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
    [activeDeptCode]
  );

  useEffect(() => {
    fetchDeptDocs(false);
    const handleSent = () => fetchDeptDocs(true);
    window.addEventListener('ava:boardroom-doc-sent', handleSent);
    const poll = setInterval(() => fetchDeptDocs(true), 25000);
    return () => {
      window.removeEventListener('ava:boardroom-doc-sent', handleSent);
      clearInterval(poll);
    };
  }, [fetchDeptDocs]);

  if (!activeDeptCode) return null;

  const unreadDocs = docs.filter((d) => !seenIds.includes(d.id));
  const unreadCount = unreadDocs.length;
  const hasUrgentUnread = unreadDocs.some(
    (d) =>
      d.subject?.includes('URGENTE') ||
      d.subject?.includes('🔴') ||
      d.subject?.includes('IMPORTANTE')
  );

  const handleToggleMailbox = () => {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);
    if (nextOpen && unreadCount > 0) {
      markAllAsRead(docs);
    }
  };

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

  return (
    <div
      style={{
        width: '100%',
        marginTop: 'var(--admin-container-gap, 24px)',
        boxSizing: 'border-box',
      }}
    >
      {liveAlertToast && (
        <div
          className={`${styles.alertBanner} ${
            liveAlertToast.isUrgent ? styles.alertBannerWarning : styles.alertBannerSuccess
          }`}
          style={{
            marginBottom: '12px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <strong>
              {liveAlertToast.isUrgent ? '🚨 ALERTA DE CAIXA POSTAL:' : '🟢 NOVA MENSAGEM / ANEXO:'}
            </strong>{' '}
            Chegou <strong>📎 {liveAlertToast.file}</strong> enviado por{' '}
            <strong>{liveAlertToast.sender}</strong> — Assunto:{' '}
            <em>&ldquo;{liveAlertToast.title}&rdquo;</em>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className={styles.btnPrimary}
              onClick={() => {
                setIsOpen(true);
                markAllAsRead(docs);
                setLiveAlertToast(null);
              }}
            >
              📬 Abrir Anexo Agora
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

      <section
        className={styles.moduleCard}
        style={{
          padding: '10px 20px',
          border:
            unreadCount > 0
              ? hasUrgentUnread
                ? '1.5px solid rgba(220, 38, 38, 0.75)'
                : '1.5px solid rgba(5, 150, 105, 0.75)'
              : undefined,
        }}
      >
        <div
          className={styles.accordionHeaderBar}
          onClick={handleToggleMailbox}
          style={{ cursor: 'pointer' }}
        >
          <div className={styles.accordionTitleGroup}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {unreadCount > 0 ? (
                <span
                  className={`${styles.statusPill} ${
                    hasUrgentUnread ? styles.statusPillDanger : styles.statusPillSuccess
                  }`}
                >
                  {hasUrgentUnread ? '🔴' : '🟢'} 🔔 {unreadCount}{' '}
                  {unreadCount === 1 ? 'NOVA MENSAGEM / ANEXO!' : 'NOVAS MENSAGENS / ANEXOS!'}
                </span>
              ) : docs.length > 0 ? (
                <span className={`${styles.statusPill} ${styles.statusPillInfo}`}>
                  📬 {docs.length} {docs.length === 1 ? 'Anexo Arquivado' : 'Anexos Arquivados'}
                </span>
              ) : (
                <span className={styles.statusPill}>📬 Caixa Postal Limpa (0 Anexos)</span>
              )}

              <strong style={{ fontSize: '12.5px', color: '#1D1D1F' }}>
                CAIXA POSTAL DO DEPARTAMENTO · {activeDeptTitle}
              </strong>
            </div>
          </div>

          <div className={styles.accordionRightGroup}>
            {docs.length > 0 ? (
              <span style={{ fontSize: '11px', color: '#424245' }}>
                Último recebido: <strong>📎 {docs[0]?.attachment_name}</strong> (DE:{' '}
                {docs[0]?.author_name})
              </span>
            ) : (
              <span style={{ fontSize: '11px', color: '#424245' }}>
                Pronta para receber matrizes 300 DPI, NF-es e documentos interdepartamentais
              </span>
            )}

            <button
              type="button"
              className={styles.executiveHeaderBtn}
              onClick={(e) => {
                e.stopPropagation();
                window.dispatchEvent(new CustomEvent('ava:open-boardroom', { detail: {} }));
              }}
              title="Abrir a Sala de Reuniões para enviar um anexo a outro Departamento"
            >
              📤 Enviar Anexo p/ Depto
            </button>

            <button
              type="button"
              className={`${styles.accordionToggleBtn} ${
                isOpen ? styles.accordionToggleBtnOpen : ''
              }`}
            >
              {isOpen
                ? '▲ Recolher Caixa Postal'
                : unreadCount > 0
                ? `▼ Ver ${unreadCount} Novo(s) Anexo(s)`
                : `▼ Abrir Caixa Postal (${docs.length})`}
            </button>
          </div>
        </div>

        {isOpen && (
          <div className={styles.accordionBody} style={{ marginTop: '12px' }}>
            {docs.length === 0 ? (
              <div className={styles.innerCardCompact} style={{ textAlign: 'center' }}>
                <p className={styles.textBodySmall}>
                  📭 Nenhum anexo recebido ainda em <strong>{activeDeptTitle}</strong>. Quando um sócio enviar um arquivo pela Sala de Reuniões (seletor <strong>📥 PARA</strong>), ele aparecerá aqui com sinalização sonora e visual.
                </p>
              </div>
            ) : (
              <>
                <div
                  className={styles.flexRowBetween}
                  style={{ marginBottom: '8px' }}
                >
                  <span className={styles.textMutedSmall}>
                    Exibindo todos os documentos e matrizes endereçados a este departamento (ou a TODOS).
                  </span>
                  <div className={styles.flexRowStart}>
                    <button
                      type="button"
                      className={styles.btnSecondary}
                      onClick={() => playWhatsAppAlertChime(false)}
                      title="Testar o alerta sonoro de chegada de anexo na Caixa Postal"
                    >
                      🔔 Testar Som de Alerta
                    </button>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        className={styles.btnSecondary}
                        onClick={() => markAllAsRead(docs)}
                      >
                        ✓ Marcar Todos como Lidos
                      </button>
                    )}
                  </div>
                </div>

                <div className={styles.tableWrapper}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Status / Hora</th>
                        <th>📤 DE (Remetente · Depto Origem)</th>
                        <th>📥 PARA (Destinatário · Depto)</th>
                        <th>📌 Assunto &amp; Nível de Alerta</th>
                        <th>📄 Arquivo Anexado</th>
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
                              {isUnread ? (
                                <span
                                  className={`${styles.statusPill} ${styles.statusPillSuccess}`}
                                  style={{ marginRight: '6px' }}
                                >
                                  ● NOVO
                                </span>
                              ) : null}
                              {formatDate(doc.created_at)}
                            </td>
                            <td style={{ fontWeight: 700, fontSize: '11.5px' }}>
                              {doc.author_name}
                            </td>
                            <td style={{ fontSize: '11px' }}>
                              {recs.includes('TODOS') ? '🏛️ TODOS (01 a 08)' : recs.join(' | ')}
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
                                <div
                                  style={{ color: '#424245', fontSize: '11px', marginTop: '2px' }}
                                >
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
                                    onClick={() => markAllAsRead(docs)}
                                  >
                                    ⬇ Baixar / Abrir
                                  </a>
                                ) : null}
                                <button
                                  type="button"
                                  className={styles.executiveHeaderBtn}
                                  onClick={() => {
                                    markAllAsRead(docs);
                                    window.dispatchEvent(
                                      new CustomEvent('ava:open-boardroom', {
                                        detail: { pautaTitle: doc.subject },
                                      })
                                    );
                                  }}
                                >
                                  💬 Responder na Sala
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
