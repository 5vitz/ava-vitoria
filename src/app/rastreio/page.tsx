'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import styles from './rastreio.module.css';

interface TrackedOrder {
  orderCode: string;
  createdAt: string;
  paymentStatus: string;
  stepIndex: number;
  stageLabel: string;
  dimonaStatus: string | null;
  shippingService: string;
  shippingCarrier: string;
  destinationCityUf: string | null;
  trackingCode: string | null;
  trackingUrl: string | null;
  lastTrackingUpdateAt: string | null;
  items: Array<{
    name: string;
    color: string;
    size: string;
    quantity: number;
  }>;
}

function formatCpfMask(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

const TIMELINE_STEPS = [
  { idx: 1, label: 'Pedido Recebido' },
  { idx: 2, label: 'Em Produção' },
  { idx: 3, label: 'Enviado' },
  { idx: 4, label: 'Entregue' },
];

export default function RastreioPage() {
  const [cpf, setCpf] = useState('');
  const [orderCode, setOrderCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setOrder(null);
    setCopied(false);

    const digits = cpf.replace(/\D/g, '');
    if (digits.length !== 11) {
      setError('Digite um CPF válido com 11 dígitos.');
      return;
    }
    if (orderCode.trim().length < 4) {
      setError('Informe o número do seu pedido (ex.: AVA-A1B2C3D4).');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/orders/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cpf: digits,
          orderCode: orderCode.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || 'Não foi possível localizar o pedido.');
        return;
      }
      setOrder(data.order);
    } catch {
      setError('Erro de conexão ao consultar seu pedido. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyCode = async () => {
    if (!order?.trackingCode) return;
    try {
      await navigator.clipboard.writeText(order.trackingCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Silencioso
    }
  };

  return (
    <div className={styles.pageWrapper}>
      <div className={styles.container}>
        <section className={styles.card}>
          <Link href="/" className={styles.backLink}>
            ← Voltar à vitrine
          </Link>

          <div>
            <h1 className={styles.title}>Rastrear Pedido</h1>
            <p className={styles.subtitle}>
              Acompanhe a produção e a entrega do seu pedido sem precisar fazer login. Informe o CPF
              utilizado na compra e o número do pedido.
            </p>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className={styles.formGrid}>
              <div className={styles.fieldGroup}>
                <label htmlFor="track-cpf" className={styles.label}>
                  CPF do comprador
                </label>
                <input
                  id="track-cpf"
                  type="text"
                  inputMode="numeric"
                  value={cpf}
                  onChange={(e) => setCpf(formatCpfMask(e.target.value))}
                  placeholder="000.000.000-00"
                  maxLength={14}
                  className={styles.input}
                  required
                />
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="track-order" className={styles.label}>
                  Número do pedido
                </label>
                <input
                  id="track-order"
                  type="text"
                  value={orderCode}
                  onChange={(e) => setOrderCode(e.target.value.toUpperCase())}
                  placeholder="Ex.: AVA-A1B2C3D4"
                  className={styles.input}
                  required
                />
              </div>
            </div>

            <button type="submit" disabled={loading} className={styles.submitBtn}>
              {loading ? 'Consultando...' : 'Rastrear Pedido'}
            </button>
          </form>

          {error && <div className={styles.errorBox}>{error}</div>}
        </section>

        {order && (
          <section className={styles.card}>
            <div className={styles.resultHeader}>
              <div>
                <h2 className={styles.orderCodeTitle}>Pedido {order.orderCode}</h2>
                <div className={styles.orderMeta}>
                  Realizado em{' '}
                  {new Date(order.createdAt).toLocaleDateString('pt-BR', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                  })}
                  {order.destinationCityUf ? ` · Destino: ${order.destinationCityUf}` : ''}
                  {order.shippingService ? ` · ${order.shippingService}` : ''}
                </div>
              </div>
              <span className={styles.statusBadge}>{order.stageLabel}</span>
            </div>

            {order.stepIndex > 0 && (
              <div className={styles.timeline}>
                {TIMELINE_STEPS.map((st) => {
                  const done = order.stepIndex >= st.idx;
                  return (
                    <div
                      key={st.idx}
                      className={`${styles.step} ${done ? styles.stepDone : ''}`}
                    >
                      <span className={styles.stepNum}>Etapa {st.idx}</span>
                      <span className={styles.stepName}>{st.label}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {order.trackingCode || order.trackingUrl ? (
              <div className={styles.trackingBox}>
                <div>
                  <div className={styles.trackingLabel}>
                    Código de Rastreamento ({order.shippingCarrier})
                  </div>
                  <div className={styles.trackingCode}>
                    {order.trackingCode || 'Link de rastreamento disponível'}
                  </div>
                </div>
                <div className={styles.trackingActions}>
                  {order.trackingCode && (
                    <button type="button" onClick={handleCopyCode} className={styles.secondaryBtn}>
                      {copied ? 'Copiado ✓' : 'Copiar Código'}
                    </button>
                  )}
                  {order.trackingUrl && (
                    <a
                      href={order.trackingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.primaryLinkBtn}
                    >
                      Acompanhar Entrega ↗
                    </a>
                  )}
                </div>
              </div>
            ) : (
              <div className={styles.pendingTrackingNote}>
                Assim que sua peça finalizar a produção sob demanda e for postada nos Correios /
                transportadora, o código e o link oficial de rastreamento aparecerão automaticamente
                aqui.
              </div>
            )}

            {order.items.length > 0 && (
              <div className={styles.itemsList}>
                <span className={styles.label}>Peças do Pedido</span>
                {order.items.map((it, i) => (
                  <div key={i} className={styles.itemRow}>
                    <span>
                      {it.quantity}× {it.name}
                    </span>
                    <span style={{ color: 'rgba(0,0,0,0.6)', fontSize: '0.78rem' }}>
                      {[it.color, it.size].filter(Boolean).join(' · ')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
