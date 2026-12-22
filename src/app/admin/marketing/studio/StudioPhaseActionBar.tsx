'use client';

import React from 'react';
import styles from '../../admin-cockpit.module.css';

export interface StudioActionSpec {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  title?: string;
}

interface StudioPhaseActionBarProps {
  /** Selo curto da fase atual (ex: "Fase 1 · Arte Inicial", "Fase 2/3 · Palco") */
  phaseLabel: string;
  /** Slot à esquerda (ex: seletor Recuperar ou contagem da fase) */
  leftSlot?: React.ReactNode;
  /** Slot central para ações utilitárias equivalentes (Limpar, Baixar PNG) */
  centerSlot?: React.ReactNode;
  /** Ação de salvar rascunho/fase atual (posição fixa à direita — secundária) */
  secondarySaveAction?: StudioActionSpec;
  /** Ação soberana principal (posição fixa extrema direita — destaque vermelho) */
  primaryAction?: StudioActionSpec;
  /** Organiza em 2 linhas alinhadas (Linha 1: fase + utilitários; Linha 2: salvar + ação principal) */
  stackedRows?: boolean;
}

/**
 * Barra de Ações Padronizada das 3 Interfaces de Criação (Consistência Espacial):
 * - Esquerda: Fase + Recuperar
 * - Centro: Utilitários (Limpar / Baixar PNG)
 * - Direita: Salvar Fase + Ação Soberana (Enviar p/ Palco / Aprovar Arte Final)
 */
export default function StudioPhaseActionBar({
  phaseLabel,
  leftSlot,
  centerSlot,
  secondarySaveAction,
  primaryAction,
  stackedRows = false,
}: StudioPhaseActionBarProps) {
  if (stackedRows) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          padding: '10px 12px',
          borderRadius: '4px',
          background: '#F5F5F8',
          border: '1px solid rgba(0, 0, 0, 0.14)',
          marginTop: '10px',
        }}
      >
        {/* LINHA 1: Identidade da Fase à esquerda + Utilitários alinhados à direita */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span
              style={{
                fontSize: '10.5px',
                fontWeight: 700,
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
                color: '#3F3F46',
                background: '#E4E4E7',
                padding: '3px 7px',
                borderRadius: '3px',
              }}
            >
              {phaseLabel}
            </span>
            {leftSlot}
          </div>

          {centerSlot && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {centerSlot}
            </div>
          )}
        </div>

        {/* LINHA 2: Ações decisórias em 2 colunas simétricas */}
        {(secondarySaveAction || primaryAction) && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: secondarySaveAction && primaryAction ? '1fr 1fr' : '1fr',
              gap: '8px',
              paddingTop: '8px',
              borderTop: '1px solid rgba(0, 0, 0, 0.08)',
            }}
          >
            {secondarySaveAction && (
              <button
                type="button"
                disabled={secondarySaveAction.disabled}
                onClick={secondarySaveAction.onClick}
                className={styles.btnSecondary}
                title={secondarySaveAction.title}
                style={{ fontWeight: 700, width: '100%', justifyContent: 'center' }}
              >
                {secondarySaveAction.label}
              </button>
            )}
            {primaryAction && (
              <button
                type="button"
                disabled={primaryAction.disabled}
                onClick={primaryAction.onClick}
                className={styles.btnPrimary}
                title={primaryAction.title}
                style={{ width: '100%', justifyContent: 'center' }}
              >
                {primaryAction.label}
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '10px',
        flexWrap: 'wrap',
        padding: '10px 12px',
        borderRadius: '4px',
        background: '#F5F5F8',
        border: '1px solid rgba(0, 0, 0, 0.14)',
        marginTop: '10px',
      }}
    >
      {/* ESQUERDA: Identidade da Fase + Recuperação */}
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <span
          style={{
            fontSize: '10.5px',
            fontWeight: 700,
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
            color: '#3F3F46',
            background: '#E4E4E7',
            padding: '3px 7px',
            borderRadius: '3px',
          }}
        >
          {phaseLabel}
        </span>
        {leftSlot}
      </div>

      {/* CENTRO: Utilitários consistentes (Limpar / Baixar PNG) */}
      {centerSlot && (
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {centerSlot}
        </div>
      )}

      {/* DIREITA: Posição fixa de Salvar Fase + Ação Soberana */}
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginLeft: 'auto' }}>
        {secondarySaveAction && (
          <button
            type="button"
            disabled={secondarySaveAction.disabled}
            onClick={secondarySaveAction.onClick}
            className={styles.btnSecondary}
            title={secondarySaveAction.title}
            style={{ fontWeight: 700 }}
          >
            {secondarySaveAction.label}
          </button>
        )}
        {primaryAction && (
          <button
            type="button"
            disabled={primaryAction.disabled}
            onClick={primaryAction.onClick}
            className={styles.btnPrimary}
            title={primaryAction.title}
          >
            {primaryAction.label}
          </button>
        )}
      </div>
    </div>
  );
}
