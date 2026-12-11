'use client';

import React, { useState, useRef } from 'react';
import styles from '../admin-cockpit.module.css';

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

const QUICK_PROMPTS = [
  'Auditar nosso Caixa do mês e o Termômetro do Teto MEI (R$ 81.000).',
  'Quantas camisetas precisamos vender por mês para empatar os custos fixos (ponto de equilíbrio)?',
  'Conferir regras de NF-e Modelo 55 no Bling para MEI (CRT 4, NCM 6109.10.00, SEFAZ-ES).',
  'Quando vale a pena virar de MEI para LTDA no Simples Nacional (Anexo I) e quais custos entram?',
];

export default function DrCounterCard() {
  const [open, setOpen] = useState(false);
  const [connected, setConnected] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [attachmentText, setAttachmentText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeModel, setActiveModel] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleToggleConnect = () => {
    if (connected) {
      setConnected(false);
      setError(null);
      return;
    }
    setConnected(true);
    setError(null);
    if (messages.length === 0) {
      setMessages([
        {
          role: 'model',
          text:
            'Olá! Sou o **Dr. Counter**, Contador Digital & CFO Especialista da AVA Sem Limites.\n\n' +
            'Estou conectado ao **Fluxo de Caixa Real**, ao **Termômetro do Teto MEI (R$ 81.000/ano)** e ao **módulo fiscal do Bling ERP v3**.\n\n' +
            'Como posso ajudar o Flávio e a Diretoria hoje? Você pode clicar em um dos atalhos acima ou enviar qualquer dúvida/extrato.',
        },
      ]);
    }
  };

  const handleSend = async (customText?: string) => {
    const textToSend = (customText ?? input).trim();
    if ((!textToSend && !attachmentText) || busy) return;

    if (!connected) setConnected(true);
    setBusy(true);
    setError(null);

    const userDisplay = attachmentName
      ? `${textToSend || 'Analise o documento anexado.'}\n\n📎 Anexo: ${attachmentName}`
      : textToSend;

    const nextHistory: ChatMessage[] = [...messages, { role: 'user', text: userDisplay }];
    setMessages(nextHistory);
    if (!customText) setInput('');

    try {
      const res = await fetch('/api/dr-counter/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: textToSend,
          attachmentName,
          attachmentText,
          history: messages,
        }),
      });
      const data = await res.json();
      if (data.success && data.reply) {
        setMessages((prev) => [...prev, { role: 'model', text: data.reply }]);
        if (data.model) setActiveModel(data.model);
        setAttachmentName('');
        setAttachmentText('');
        if (fileRef.current) fileRef.current.value = '';
      } else {
        setError(data.error || 'Falha ao consultar o Dr. Counter.');
      }
    } catch {
      setError('Erro de conexão ao consultar o Dr. Counter.');
    } finally {
      setBusy(false);
    }
  };

  const handleFileChange = async (file: File | null) => {
    if (!file) return;
    setAttachmentName(file.name);
    try {
      const text = await file.text();
      setAttachmentText(text.slice(0, 12000));
    } catch {
      setError('Não foi possível ler o arquivo selecionado (envie .txt, .csv, .json ou .xml).');
    }
  };

  return (
    <section className={styles.moduleCard}>
      <div className={styles.accordionHeaderBar} onClick={() => setOpen(!open)}>
        <div className={styles.accordionTitleGroup}>
          <h2 className={styles.cardHeadingNoBorder}>
            Dr. Counter — Contador &amp; CFO IA (Sob Demanda)
          </h2>
        </div>

        <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
          <span className={`${styles.statusPill} ${connected ? styles.statusPillSuccess : ''}`}>
            {connected
              ? `Conectado${activeModel ? ` · ${activeModel}` : ' · Gemini'}`
              : 'Standby (Zero Consumo)'}
          </span>
          <button
            type="button"
            onClick={() => setOpen(!open)}
            className={`${styles.accordionToggleBtn} ${open ? styles.accordionToggleBtnOpen : ''}`}
            aria-label={open ? 'Recolher' : 'Expandir'}
          >
            {open ? '▴' : '▾'}
          </button>
        </div>
      </div>

      {open && (
        <div className={styles.accordionBody}>
          <div className={styles.flexColStack} style={{ gap: '12px' }}>
            {/* Barra de conexão sob demanda */}
            <div className={`${styles.innerCard} ${styles.flexRowBetween}`} style={{ flexWrap: 'wrap', gap: '8px' }}>
              <div>
                <div className={styles.decisionTitle}>
                  Assessoria Contábil, Fiscal &amp; Financeira em Tempo Real
                </div>
                <div className={styles.textMutedSmall} style={{ marginTop: '2px' }}>
                  Lê ao vivo o Fluxo de Caixa Real, Termômetro MEI (R$ 81k), Custos Fixos e NF-es do Bling. Só consome API quando conectado e acionado.
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                {messages.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setMessages([])}
                    className={styles.btnOutline}
                  >
                    Limpar Conversa
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleToggleConnect}
                  className={connected ? styles.btnOutline : styles.btnPrimary}
                  style={
                    connected
                      ? {
                          background: 'rgba(220, 38, 38, 0.14)',
                          borderColor: 'rgba(220, 38, 38, 0.55)',
                          color: '#991B1B',
                        }
                      : undefined
                  }
                >
                  {connected ? 'Desconectar Dr. Counter' : 'Conectar Dr. Counter'}
                </button>
              </div>
            </div>

            {connected && (
              <>
                {/* Perguntas rápidas */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      disabled={busy}
                      onClick={() => handleSend(q)}
                      className={styles.btnOutline}
                      style={{ fontSize: '11px', padding: '5px 10px' }}
                    >
                      {q}
                    </button>
                  ))}
                </div>

                {error && (
                  <div className={`${styles.alertBanner} ${styles.alertBannerError}`} style={{ margin: 0 }}>
                    {error}
                  </div>
                )}

                {/* Histórico do Chat */}
                <div
                  className={styles.innerCard}
                  style={{
                    maxHeight: '380px',
                    overflowY: 'auto',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                    background: '#FAFAFC',
                  }}
                >
                  {messages.map((msg, idx) => (
                    <div
                      key={idx}
                      style={{
                        alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
                        maxWidth: '88%',
                        padding: '10px 12px',
                        borderRadius: '4px',
                        fontSize: '12.5px',
                        lineHeight: 1.55,
                        whiteSpace: 'pre-wrap',
                        background:
                          msg.role === 'user' ? 'rgba(220, 38, 38, 0.10)' : '#FFFFFF',
                        border:
                          msg.role === 'user'
                            ? '1px solid rgba(220, 38, 38, 0.35)'
                            : '1px solid rgba(0, 0, 0, 0.10)',
                        color: '#1D1D1F',
                      }}
                    >
                      <div style={{ fontSize: '10px', fontWeight: 700, marginBottom: '4px', color: '#6E6E73' }}>
                        {msg.role === 'user' ? 'DIRETORIA / FLÁVIO' : 'DR. COUNTER · CONTADOR & CFO IA'}
                      </div>
                      {msg.text}
                    </div>
                  ))}
                  {busy && (
                    <div className={styles.textMutedSmall} style={{ fontStyle: 'italic' }}>
                      Dr. Counter está auditando o Fluxo de Caixa e o Bling...
                    </div>
                  )}
                </div>

                {/* Entrada de Mensagem + Anexo (.xml / .csv / .txt) */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSend();
                  }}
                  style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}
                >
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                    <input
                      type="text"
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      placeholder="Pergunte sobre MEI, NF-e SEFAZ-ES, taxas Mercado Pago, ponto de equilíbrio, DAS, Reforma Tributária..."
                      className={styles.inputField}
                      style={{ flex: 1, minWidth: '260px' }}
                      disabled={busy}
                    />
                    <label
                      className={styles.btnOutline}
                      style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
                      title="Anexar XML de NF-e, extrato CSV ou TXT para auditoria"
                    >
                      📎 {attachmentName ? attachmentName.slice(0, 18) : 'Anexar XML/CSV'}
                      <input
                        ref={fileRef}
                        type="file"
                        accept=".txt,.csv,.xml,.json"
                        style={{ display: 'none' }}
                        onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={busy || (!input.trim() && !attachmentText)}
                      className={styles.btnPrimary}
                    >
                      {busy ? 'Consultando...' : 'Enviar ao Dr. Counter'}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
