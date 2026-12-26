'use client';

import React, { useEffect, useState } from 'react';
import styles from '../../admin-cockpit.module.css';
import type { SavedAppliedMockup } from '@/app/api/admin/product-grid/route';

interface SavedMockupsTrayProps {
  savedMockups: SavedAppliedMockup[];
  selectedSavedMockupId: string;
  onRestore: (mockupId: string) => void;
  onDownloadFactoryPng: () => void;
  onDelete: (mockupId: string) => void;
  onGenerateGrid?: () => void;
  generatingGrid?: boolean;
  totalVariationsPreview?: number;
}

export default function SavedMockupsTray({
  savedMockups,
  selectedSavedMockupId,
  onRestore,
  onDownloadFactoryPng,
  onDelete,
  onGenerateGrid,
  generatingGrid = false,
  totalVariationsPreview = 0,
}: SavedMockupsTrayProps) {
  const [activeTab, setActiveTab] = useState<'intermediate' | 'final'>('intermediate');
  const [userPickedTab, setUserPickedTab] = useState(false);
  const [search, setSearch] = useState('');

  const intermediates = savedMockups.filter((m) => m.stage === 'intermediate');
  const finals = savedMockups.filter((m) => m.stage !== 'intermediate');
  const activeApprovedFinal = finals.find((m) => m.id === selectedSavedMockupId) || null;

  // Foca automaticamente na aba correspondente ao item selecionado/recém-salvo
  useEffect(() => {
    if (!selectedSavedMockupId) return;
    const found = savedMockups.find((m) => m.id === selectedSavedMockupId);
    if (!found) return;
    const targetTab: 'intermediate' | 'final' = found.stage === 'intermediate' ? 'intermediate' : 'final';
    setActiveTab(targetTab);
  }, [selectedSavedMockupId, savedMockups]);

  // Se não houver Arte Intermediária mas já existir Arte Final salva, abre direto na aba Artes Finais Salvas
  useEffect(() => {
    if (!userPickedTab && intermediates.length === 0 && finals.length > 0) {
      setActiveTab('final');
    }
  }, [userPickedTab, intermediates.length, finals.length]);

  // Se o usuário estiver na aba Intermediárias vazia mas já houver Finais, mostra a aba com itens ao clicar
  const currentList = activeTab === 'intermediate' ? intermediates : finals;
  const q = search.trim().toLowerCase();
  const filteredMockups = q
    ? currentList.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.artworkCode.toLowerCase().includes(q) ||
          m.modelLabel.toLowerCase().includes(q) ||
          m.previewColorName.toLowerCase().includes(q)
      )
    : currentList;

  return (
    <div
      style={{
        marginTop: '14px',
        border: '1px solid rgba(0,0,0,0.12)',
        borderRadius: '4px',
        padding: '12px 14px',
        background: '#FAFAFC',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
      }}
    >
      <div className={styles.flexRowBetween} style={{ gap: '8px', flexWrap: 'wrap' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => {
              setUserPickedTab(true);
              setActiveTab('intermediate');
            }}
            className={activeTab === 'intermediate' ? styles.btnPrimary : styles.btnSecondary}
            style={{ padding: '5px 10px', fontSize: '11.5px' }}
          >
            Artes Intermediárias Salvas ({intermediates.length}/10)
          </button>
          <button
            type="button"
            onClick={() => {
              setUserPickedTab(true);
              setActiveTab('final');
            }}
            className={activeTab === 'final' ? styles.btnPrimary : styles.btnSecondary}
            style={{ padding: '5px 10px', fontSize: '11.5px' }}
          >
            Artes Finais Salvas ({finals.length}/10)
          </button>
          {onGenerateGrid && finals.length > 0 && (
            <button
              type="button"
              disabled={generatingGrid || !activeApprovedFinal}
              onClick={onGenerateGrid}
              className={activeApprovedFinal ? styles.btnPrimary : styles.btnSecondary}
              style={{ padding: '5px 12px', fontSize: '11.5px', fontWeight: 700 }}
              title={
                activeApprovedFinal
                  ? `Gerar Grade oficial (${totalVariationsPreview} SKUs) a partir da Arte Final aprovada "${activeApprovedFinal.name}"`
                  : 'Carregue uma Arte Final aprovada no Palco primeiro para liberar a geração da Grade'
              }
            >
              {generatingGrid
                ? 'Gerando Grade...'
                : `Gerar Grade (${totalVariationsPreview} SKUs)`}
            </button>
          )}
        </div>

        {currentList.length > 0 && (
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar por nome, código ou cor..."
            className={styles.inputField}
            style={{ width: '210px', fontSize: '11px', padding: '4px 8px' }}
          />
        )}
      </div>

      {filteredMockups.length === 0 ? (
        <span style={{ fontSize: '11.5px', color: '#52525B' }}>
          {currentList.length === 0
            ? activeTab === 'intermediate'
              ? 'Nenhuma Arte Intermediária salva. Clique em "Salvar Arte Intermediária" no Palco para guardar todas as camadas editáveis e continuar amanhã.'
              : 'Nenhuma Arte Final aprovada ainda. Quando a composição estiver pronta, clique em "Aprovar Arte Final" (gera SHA-256 e protocola no Jurídico).'
            : 'Nenhum item encontrado com esse filtro.'}
        </span>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {filteredMockups.slice(0, 10).map((m) => {
            const isActive = selectedSavedMockupId === m.id;
            const isIntermediate = m.stage === 'intermediate';
            const savedDate = new Date(m.savedAt).toLocaleString('pt-BR', {
              day: '2-digit',
              month: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
            });
            return (
              <div
                key={m.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  flexWrap: 'wrap',
                  padding: '7px 10px',
                  borderRadius: '4px',
                  background: isActive ? 'rgba(220, 38, 38, 0.06)' : '#FFFFFF',
                  border: isActive
                    ? '1px solid rgba(220, 38, 38, 0.40)'
                    : '1px solid rgba(0,0,0,0.09)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                  {m.previewThumbUrl && (
                    <img
                      src={m.previewThumbUrl}
                      alt={m.name}
                      style={{
                        width: '34px',
                        height: '42px',
                        objectFit: 'contain',
                        borderRadius: '3px',
                        border: '1px solid rgba(0,0,0,0.12)',
                        background: '#F5F5F8',
                        flexShrink: 0,
                      }}
                    />
                  )}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
                    <span style={{ fontSize: '12px', fontWeight: 700, color: '#1D1D1F' }}>
                      {m.name}
                    </span>
                    <span style={{ fontSize: '11px', color: '#52525B' }}>
                      {isIntermediate ? 'Rascunho Editável' : 'Aprovada · SHA-256'} · {m.artworkCode} · {m.previewColorName} · {savedDate}
                    </span>
                  </div>
                </div>

                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => onRestore(m.id)}
                    className={styles.btnSecondary}
                    style={{ padding: '4px 10px', fontSize: '11px' }}
                  >
                    {isIntermediate ? 'Continuar no Palco' : 'Carregar no Palco'}
                  </button>
                  {isActive && !isIntermediate && onGenerateGrid && (
                    <button
                      type="button"
                      disabled={generatingGrid}
                      onClick={onGenerateGrid}
                      className={styles.btnPrimary}
                      style={{ padding: '4px 10px', fontSize: '11px' }}
                      title="Gera a Grade da coleção (SKUs Dimona + Mockups 9:16/1:1 + PNGs A3 300 DPI)"
                    >
                      {generatingGrid ? 'Gerando...' : `Gerar Grade (${totalVariationsPreview} SKUs)`}
                    </button>
                  )}
                  {isActive && !isIntermediate && (
                    <button
                      type="button"
                      onClick={onDownloadFactoryPng}
                      className={styles.btnSecondary}
                      style={{ padding: '4px 10px', fontSize: '11px' }}
                      title="Baixa o PNG transparente A3 300 DPI desta Arte Final para conferência no computador"
                    >
                      Baixar PNG A3
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDelete(m.id)}
                    className={styles.btnSecondary}
                    style={{
                      padding: '4px 9px',
                      fontSize: '11px',
                      color: '#991B1B',
                      borderColor: 'rgba(220, 38, 38, 0.35)',
                    }}
                    title="Excluir este item da lista"
                  >
                    Excluir
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
