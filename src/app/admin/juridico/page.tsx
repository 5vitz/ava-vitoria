'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import AdminHeader from '../AdminHeader';
import styles from '../admin-cockpit.module.css';
import { WorkflowPersistentState } from '@/lib/workflowState';

export default function JuridicoPage() {
  const [openBlockchain, setOpenBlockchain] = useState(false);
  const [openDrLex, setOpenDrLex] = useState(false);

  const [lexQuestion, setLexQuestion] = useState('');
  const [lexAnswer, setLexAnswer] = useState<string | null>(null);

  const [wfState, setWfState] = useState<WorkflowPersistentState | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [registering, setRegistering] = useState(false);

  const fetchWorkflow = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/workflow', { cache: 'no-store' });
      const data = await res.json();
      if (data.success && data.state) {
        setWfState(data.state);
      }
    } catch (err) {
      console.error('Erro ao carregar fila Blockchain:', err);
    }
  }, []);

  useEffect(() => {
    fetchWorkflow();
  }, [fetchWorkflow]);

  const handleRegisterOnBlockchain = async () => {
    setRegistering(true);
    try {
      const res = await fetch('/api/admin/workflow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'REGISTER_ARTWORK_ON_BLOCKCHAIN' }),
      });
      const data = await res.json();
      if (data.success) {
        setWfState(data.state);
        setFeedback(data.message);
        setTimeout(() => setFeedback(null), 6500);
      }
    } finally {
      setRegistering(false);
    }
  };

  const askLexTopic = (questionText: string) => {
    setLexQuestion(questionText);
    const q = questionText.toLowerCase();
    let ans =
      'Dr. Lex orienta: A conformidade jurídica e tributária da AVA Sem Limites deve resguardar os 4 sócios mediante Contrato Social registrado na JUCEES e emissão regular de NF-e (Modelo 55) via Bling ERP.';

    if (
      q.includes('rtc') ||
      q.includes('cbs') ||
      q.includes('ibs') ||
      q.includes('reforma') ||
      q.includes('214') ||
      q.includes('cclasstrib') ||
      q.includes('ncm') ||
      q.includes('b2b')
    ) {
      ans =
        'Dr. Lex (Reforma Tributária — LC 214/2025 · Motor RFB RTC): 1) Na emissão de NF-e (Modelo 55) via Bling ERP, o NCM padrão de vestuário (6109.10.00) deve estar vinculado ao código cClassTrib e CST de IBS/CBS. 2) No Varejo B2C (Site e Marketplaces), recolhemos CBS e IBS por dentro do DAS (Simples Nacional). Em contratos B2B Corporativos, a LC 214/2025 permite avaliar o destaque regular caso o comprador exija crédito integral.';
    } else if (
      q.includes('mei') ||
      q.includes('ltda') ||
      q.includes('simples') ||
      q.includes('tribut') ||
      q.includes('imposto')
    ) {
      ans =
        'Dr. Lex: O desenquadramento de MEI para LTDA no Simples Nacional comporta os 4 sócios no Contrato Social, eleva o teto de faturamento anual e libera canais como Dafiti e Reserva mantendo o mesmo CNPJ.';
    } else if (
      q.includes('inpi') ||
      q.includes('marca') ||
      q.includes('patente') ||
      q.includes('registro') ||
      q.includes('blockchain')
    ) {
      ans =
        'Dr. Lex: A blindagem autoral das artes da AVA opera em fluxo bipartite: o Atelier (Tripoint) aprova o JSON de 26 Chaves gerando o Hash SHA-256, e o Jurídico (Flávio) ancora esse Hash no protocolo OpenTimestamps (Blockchain Bitcoin — custo R$ 0,00), emitindo o comprovante imutável (.ots / Certificado COA).';
    } else if (
      q.includes('troca') ||
      q.includes('devolu') ||
      q.includes('cdc') ||
      q.includes('direito') ||
      q.includes('arrependimento')
    ) {
      ans =
        'Dr. Lex: O Artigo 49 do Código de Defesa do Consumidor garante 7 dias corridos para devolução sem ônus em compras online.';
    }

    setLexAnswer(ans);
  };

  const handleAskLex = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lexQuestion.trim()) return;
    askLexTopic(lexQuestion);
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

        {/* =================================================================== */}
        {/* CARD 1: REGISTRO BLOCKCHAIN                                         */}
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
            <div className={styles.accordionBody}>
              {!pilot ? (
                <div className={`${styles.innerCard} ${styles.flexRowBetween}`}>
                  <div>
                    <div className={styles.decisionTitle}>
                      Nenhuma arte aguardando registro na fila
                    </div>
                    <p className={styles.textBodySmall}>
                      Quando o <strong>Depto 08 · Atelier</strong> aprovar uma obra para a coleção, o Hash SHA-256 do JSON de 26 Chaves aparecerá aqui para registro via OpenTimestamps (Bitcoin).
                    </p>
                  </div>
                  <Link href="/admin/atelier" className={styles.btnPrimary}>
                    Ir ao Atelier (Depto 08) ➔
                  </Link>
                </div>
              ) : (
                <div
                  className={`${styles.innerCard} ${styles.flexColStack} ${
                    pilot.blockchainTxId ? styles.innerCardSuccess : styles.innerCardSelected
                  }`}
                >
                  <div className={styles.flexRowBetween}>
                    <div>
                      <div className={styles.decisionTitle}>
                        {pilot.code} — {pilot.title}
                      </div>
                      <div className={styles.textBodySmall}>
                        Coleção: <strong>{pilot.collectionName}</strong> · Modelagem:{' '}
                        <strong>
                          {pilot.garmentModel} ({pilot.garmentColor} · Tam {pilot.garmentSize})
                        </strong>{' '}
                        · MDV: <strong>{pilot.mutatedKeysCount}/26 Chaves</strong>
                      </div>
                    </div>
                    <span className={styles.statusPill}>
                      {pilot.blockchainTxId
                        ? `🔒 ${pilot.blockchainTxId}`
                        : 'Aguardando Registro'}
                    </span>
                  </div>

                  <div className={styles.innerCardCompact}>
                    <div className={styles.kpiLabel}>
                      Hash Criptográfico SHA-256 do JSON de 26 Chaves:
                    </div>
                    <code>{pilot.sha256}</code>
                    {pilot.otsReceipt && (
                      <div className={`${styles.textPrimaryBold} ${styles.textSuccess}`}>
                        ✓ Certificado OpenTimestamps emitido: {pilot.otsReceipt} em{' '}
                        {pilot.blockchainRegisteredAt}
                      </div>
                    )}
                  </div>

                  <div className={styles.flexRowStart}>
                    {pilot.status === 'APPROVED_PENDING_BLOCKCHAIN' ? (
                      <button
                        type="button"
                        onClick={handleRegisterOnBlockchain}
                        disabled={registering}
                        className={styles.btnPrimary}
                      >
                        {registering
                          ? 'Registrando Hash SHA-256 na Blockchain...'
                          : 'Registrar JSON na Blockchain (OpenTimestamps)'}
                      </button>
                    ) : (
                      <Link href="/admin/financeiro" className={styles.btnSuccess}>
                        Avançar para Financeiro (Depto 02) ➔
                      </Link>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* =================================================================== */}
        {/* CARD 2: DR. LEX (HORIZONTAL EXPANSÍVEL EM 1 LINHA)                  */}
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
            <div className={styles.accordionBody}>
              <div className={styles.flexRowStart} style={{ marginBottom: '10px' }}>
                <button
                  type="button"
                  onClick={() => askLexTopic('Como funciona o registro Blockchain do JSON 26 chaves?')}
                  className={styles.btnSecondary}
                >
                  Registro Blockchain (.ots)
                </button>
                <button
                  type="button"
                  onClick={() => askLexTopic('Como funciona a Reforma Tributária (RTC — CBS, IBS e cClassTrib) na AVA?')}
                  className={styles.btnSecondary}
                >
                  Reforma Tributária (LC 214/2025)
                </button>
                <button
                  type="button"
                  onClick={() => askLexTopic('Qual a estratégia de transição MEI para LTDA no Simples Nacional?')}
                  className={styles.btnSecondary}
                >
                  Transição MEI ➔ LTDA
                </button>
              </div>

              <form onSubmit={handleAskLex} className={styles.flexColStack}>
                <textarea
                  rows={3}
                  placeholder="Digite sua dúvida jurídica ou tributária para o Dr. Lex..."
                  value={lexQuestion}
                  onChange={(e) => setLexQuestion(e.target.value)}
                  className={styles.formTextarea}
                />
                <div>
                  <button type="submit" className={styles.btnPrimary}>
                    Consultar Dr. Lex
                  </button>
                </div>
              </form>

              {lexAnswer && (
                <div className={styles.innerCard} style={{ marginTop: '12px' }}>
                  <p className={styles.textBodySmall}>{lexAnswer}</p>
                </div>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
