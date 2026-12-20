'use client';

import React, { useRef, useState } from 'react';
import styles from '../admin-cockpit.module.css';

interface LexMessage {
  role: 'user' | 'model';
  text: string;
  timestamp: string;
  model?: string;
}

interface DrLexCardProps {
  showToast: (msg: string, isError?: boolean) => void;
}

export default function DrLexCard({ showToast }: DrLexCardProps) {
  const [openDrLex, setOpenDrLex] = useState(false);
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

  return (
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
  );
}
