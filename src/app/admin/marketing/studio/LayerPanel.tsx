'use client';

import React from 'react';
import styles from '../../admin-cockpit.module.css';
import studioStyles from '../marketing-studio.module.css';
import { AVA_CURATED_FONTS } from '@/lib/avaFonts';
import type { StudioLayer, StudioSide, StudioTextLayer } from '@/lib/studio/layerTypes';

interface LayerPanelProps {
  side: StudioSide;
  layers: StudioLayer[];
  selectedLayerId: string | null;
  hasBaseArt: boolean;
  isBaseArtSelected: boolean;
  baseLayerIndex: number;
  onSelectBaseArt: () => void;
  onMoveBaseLayerOrder: (direction: 'up' | 'down') => void;
  onSelectLayer: (id: string) => void;
  onAddImageFiles: (files: FileList) => void;
  onAddTextLayer: () => void;
  onUpdateLayer: (id: string, patch: Partial<StudioLayer>) => void;
  onMoveLayerOrder: (id: string, direction: 'up' | 'down') => void;
  onDuplicateLayer: (id: string) => void;
  onDeleteLayer: (id: string) => void;
  onCenterLayer: (id: string) => void;
  checkedLayerIds?: string[];
  onToggleCheckLayer?: (id: string) => void;
  onToggleCheckAll?: () => void;
  onClearStage?: () => void;
  clearStageDisabled?: boolean;
  beforeImportCheck?: () => boolean;
  extraCreationActions?: React.ReactNode;
  footerLeftSlot?: React.ReactNode;
  embedded?: boolean;
}

export default function LayerPanel({
  side,
  layers,
  selectedLayerId,
  hasBaseArt,
  isBaseArtSelected,
  baseLayerIndex,
  onSelectBaseArt,
  onMoveBaseLayerOrder,
  onSelectLayer,
  onAddImageFiles,
  onAddTextLayer,
  onUpdateLayer,
  onMoveLayerOrder,
  onDuplicateLayer,
  onDeleteLayer,
  onCenterLayer,
  checkedLayerIds = [],
  onToggleCheckLayer,
  onToggleCheckAll,
  onClearStage,
  clearStageDisabled = false,
  beforeImportCheck,
  extraCreationActions,
  footerLeftSlot,
  embedded = false,
}: LayerPanelProps) {
  const [renamingId, setRenamingId] = React.useState<string | null>(null);
  const [renamingValue, setRenamingValue] = React.useState<string>('');
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const selectedLayer = layers.find((l) => l.id === selectedLayerId) || null;

  const commitRename = () => {
    if (!renamingId) return;
    const trimmed = renamingValue.trim();
    if (trimmed) {
      onUpdateLayer(renamingId, { name: trimmed.slice(0, 32) });
    }
    setRenamingId(null);
    setRenamingValue('');
  };
  // Monta a pilha unificada (de baixo para cima) inserindo a BASE na sua posição Z-index real
  // e inverte para exibição estilo Photoshop: topo da lista = mais à frente no Palco
  const clampedBaseIdx = Math.max(0, Math.min(layers.length, baseLayerIndex));
  type StackItem = { kind: 'base' } | { kind: 'extra'; layer: StudioLayer };
  const unifiedBottomToTop: StackItem[] = [];
  for (let i = 0; i < layers.length; i++) {
    if (hasBaseArt && i === clampedBaseIdx) {
      unifiedBottomToTop.push({ kind: 'base' });
    }
    unifiedBottomToTop.push({ kind: 'extra', layer: layers[i] });
  }
  if (hasBaseArt && clampedBaseIdx >= layers.length) {
    unifiedBottomToTop.push({ kind: 'base' });
  }
  const visualStack = [...unifiedBottomToTop].reverse();

  return (
    <div
      style={
        embedded
          ? {
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }
          : {
              border: '1px solid rgba(0,0,0,0.12)',
              borderRadius: '4px',
              padding: '9px 10px',
              background: '#FAFAFC',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }
      }
    >
      {/* Cabeçalho do Painel de Camadas */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <div className={styles.flexRowBetween} style={{ gap: '6px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#1D1D1F' }}>
            Camadas ({side === 'front' ? 'Frente' : 'Costas'}) · {layers.length + (hasBaseArt ? 1 : 0)}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={studioStyles.studioChipBtn}
            onClick={() => {
              if (beforeImportCheck && !beforeImportCheck()) return;
              fileInputRef.current?.click();
            }}
            title="Importar 1 ou vários arquivos PNG/SVG/JPG em lote como camadas independentes no Palco"
          >
            + Importar (Lote)
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/svg+xml,image/png,image/webp,image/jpeg"
            style={{ display: 'none' }}
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onAddImageFiles(e.target.files);
              }
              e.currentTarget.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => {
              if (beforeImportCheck && !beforeImportCheck()) return;
              onAddTextLayer();
            }}
            className={studioStyles.studioChipBtn}
            title="Adicionar uma camada de texto editável (reto ou arqueado) direto no Palco"
          >
            + Texto
          </button>
          {extraCreationActions}
        </div>
      </div>

      {/* Pilha de Camadas (estilo Photoshop: topo = frente) */}
      {visualStack.length > 0 ? (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
            maxHeight: '168px',
            overflowY: 'auto',
          }}
        >
          {visualStack.map((item, visualIdx) => {
            const isTop = visualIdx === 0;
            const isBottom = visualIdx === visualStack.length - 1;

            if (item.kind === 'base') {
              const isBaseChecked = checkedLayerIds.includes('__BASE__');
              return (
                <div
                  key="__BASE_ART__"
                  onClick={onSelectBaseArt}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '6px',
                    padding: '4px 7px',
                    borderRadius: '3px',
                    cursor: 'pointer',
                    background: isBaseChecked
                      ? 'rgba(124, 58, 237, 0.10)'
                      : isBaseArtSelected
                        ? 'rgba(220, 38, 38, 0.11)'
                        : '#F4F4F5',
                    border: isBaseChecked
                      ? '1px solid rgba(124, 58, 237, 0.50)'
                      : isBaseArtSelected
                        ? '1px solid rgba(220, 38, 38, 0.48)'
                        : '1px solid rgba(0,0,0,0.08)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0, flex: 1 }}>
                    {onToggleCheckLayer && (
                      <input
                        type="checkbox"
                        checked={isBaseChecked}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => onToggleCheckLayer('__BASE__')}
                        title="Marcar para mover e redimensionar em conjunto com outras camadas"
                        style={{ accentColor: '#7C3AED', cursor: 'pointer', flexShrink: 0 }}
                      />
                    )}
                    <span
                      style={{
                        fontSize: '10px',
                        fontWeight: 700,
                        padding: '1px 5px',
                        borderRadius: '2px',
                        background: '#D4D4D8',
                        color: '#27272A',
                        flexShrink: 0,
                      }}
                    >
                      BASE
                    </span>
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: isBaseArtSelected ? 700 : 500,
                        color: isBaseArtSelected ? '#991B1B' : '#3F3F46',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      Arte Principal
                    </span>
                  </div>
                  <div
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', flexShrink: 0 }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      disabled={isTop}
                      onClick={() => onMoveBaseLayerOrder('up')}
                      className={styles.btnSecondary}
                      style={{ padding: '1px 5px', fontSize: '10px', opacity: isTop ? 0.35 : 1 }}
                      title="Trazer Arte Principal para frente (acima da camada superior)"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      disabled={isBottom}
                      onClick={() => onMoveBaseLayerOrder('down')}
                      className={styles.btnSecondary}
                      style={{ padding: '1px 5px', fontSize: '10px', opacity: isBottom ? 0.35 : 1 }}
                      title="Enviar Arte Principal para trás (abaixo da camada inferior)"
                    >
                      ↓
                    </button>
                  </div>
                </div>
              );
            }

            const { layer } = item;
            const isSelected = selectedLayerId === layer.id;
            const isChecked = checkedLayerIds.includes(layer.id);
            const label =
              layer.kind === 'text'
                ? layer.text.trim() || layer.name
                : layer.name;

            return (
              <div
                key={layer.id}
                onClick={() => onSelectLayer(layer.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '6px',
                  padding: '4px 7px',
                  borderRadius: '3px',
                  cursor: 'pointer',
                  background: isChecked
                    ? 'rgba(124, 58, 237, 0.10)'
                    : isSelected
                      ? 'rgba(220, 38, 38, 0.11)'
                      : '#FFFFFF',
                  border: isChecked
                    ? '1px solid rgba(124, 58, 237, 0.50)'
                    : isSelected
                      ? '1px solid rgba(220, 38, 38, 0.48)'
                      : '1px solid rgba(0,0,0,0.09)',
                  opacity: layer.visible ? 1 : 0.52,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0, flex: 1 }}>
                  {onToggleCheckLayer && (
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onClick={(e) => e.stopPropagation()}
                      onChange={() => onToggleCheckLayer(layer.id)}
                      title="Marcar para mover e redimensionar em conjunto com outras camadas"
                      style={{ accentColor: '#7C3AED', cursor: 'pointer', flexShrink: 0 }}
                    />
                  )}
                  <span
                    style={{
                      fontSize: '10px',
                      fontWeight: 700,
                      padding: '1px 5px',
                      borderRadius: '2px',
                      background: layer.kind === 'text' ? '#18181B' : '#E4E4E7',
                      color: layer.kind === 'text' ? '#FFFFFF' : '#27272A',
                      flexShrink: 0,
                    }}
                  >
                    {layer.kind === 'text' ? 'T' : 'IMG'}
                  </span>
                  {renamingId === layer.id ? (
                    <input
                      type="text"
                      autoFocus
                      value={renamingValue}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => setRenamingValue(e.target.value)}
                      onBlur={commitRename}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitRename();
                        if (e.key === 'Escape') {
                          setRenamingId(null);
                          setRenamingValue('');
                        }
                      }}
                      className={styles.inputField}
                      style={{
                        flex: 1,
                        minWidth: '80px',
                        fontSize: '11px',
                        padding: '1px 5px',
                        height: '20px',
                      }}
                    />
                  ) : (
                    <span
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        setRenamingId(layer.id);
                        setRenamingValue(layer.name);
                      }}
                      style={{
                        fontSize: '11px',
                        fontWeight: isSelected ? 700 : 500,
                        color: isSelected ? '#991B1B' : '#1D1D1F',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                      title={`${label} (duplo clique para renomear)`}
                    >
                      {label}
                    </span>
                  )}
                </div>

                <div
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', flexShrink: 0 }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setRenamingId(layer.id);
                      setRenamingValue(layer.name);
                    }}
                    className={styles.btnSecondary}
                    style={{ padding: '1px 5px', fontSize: '10px' }}
                    title="Renomear camada"
                  >
                    ✎
                  </button>
                  <button
                    type="button"
                    disabled={isTop}
                    onClick={() => onMoveLayerOrder(layer.id, 'up')}
                    className={styles.btnSecondary}
                    style={{ padding: '1px 5px', fontSize: '10px', opacity: isTop ? 0.35 : 1 }}
                    title="Trazer para frente (subir camada)"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={isBottom}
                    onClick={() => onMoveLayerOrder(layer.id, 'down')}
                    className={styles.btnSecondary}
                    style={{ padding: '1px 5px', fontSize: '10px', opacity: isBottom ? 0.35 : 1 }}
                    title="Enviar para trás (descer camada)"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateLayer(layer.id, { visible: !layer.visible })}
                    className={styles.btnSecondary}
                    style={{ padding: '1px 5px', fontSize: '10px' }}
                    title={layer.visible ? 'Ocultar camada' : 'Mostrar camada'}
                  >
                    {layer.visible ? '●' : '○'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateLayer(layer.id, { locked: !layer.locked })}
                    className={styles.btnSecondary}
                    style={{
                      padding: '1px 5px',
                      fontSize: '10px',
                      color: layer.locked ? '#991B1B' : undefined,
                    }}
                    title={layer.locked ? 'Desbloquear camada' : 'Bloquear posição da camada'}
                  >
                    {layer.locked ? 'Fix' : 'Liv'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicateLayer(layer.id)}
                    className={styles.btnSecondary}
                    style={{ padding: '1px 5px', fontSize: '10px' }}
                    title="Duplicar camada"
                  >
                    +1
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteLayer(layer.id)}
                    className={styles.btnSecondary}
                    style={{
                      padding: '1px 5px',
                      fontSize: '10px',
                      color: '#991B1B',
                      borderColor: 'rgba(220, 38, 38, 0.30)',
                    }}
                    title="Excluir camada"
                  >
                    ×
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <span style={{ fontSize: '11px', color: '#71717A' }}>
          Clique em <strong>+ Importar (Lote)</strong> (aceita vários PNGs de uma vez) ou <strong>+ Texto</strong> para empilhar camadas no Palco.
        </span>
      )}

      {/* Rodapé de Ações das Camadas (Frente / Costas + Selecionar Todas · Limpar Palco) */}
      {(footerLeftSlot || visualStack.length >= 2 || onClearStage) && (
        <div
          style={{
            borderTop: '1px solid rgba(0,0,0,0.08)',
            paddingTop: '7px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '6px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            {footerLeftSlot}
            {visualStack.length >= 2 && onToggleCheckAll && (
              <button
                type="button"
                onClick={onToggleCheckAll}
                className={`${studioStyles.studioChipBtn} ${
                  checkedLayerIds.length >= 2 ? studioStyles.studioChipBtnActive : ''
                }`}
                title="Seleciona ou desmarca todas as camadas para mover e redimensionar em conjunto (sem perder posição)"
              >
                {checkedLayerIds.length >= visualStack.length
                  ? `Desmarcar Todas (${checkedLayerIds.length})`
                  : checkedLayerIds.length >= 2
                    ? `Agrupadas (${checkedLayerIds.length}) · Selecionar Todas`
                    : `Selecionar Todas (${visualStack.length})`}
              </button>
            )}
          </div>
          {onClearStage && (
            <button
              type="button"
              disabled={clearStageDisabled}
              onClick={onClearStage}
              className={studioStyles.studioChipBtn}
              title="Limpa todas as camadas do Palco mantendo você nesta tela"
            >
              Limpar Palco
            </button>
          )}
        </div>
      )}

      {/* Inspetor Contextual da Camada Selecionada (Texto ou Imagem) */}
      {selectedLayer && (
        <div
          style={{
            borderTop: '1px solid rgba(0,0,0,0.09)',
            paddingTop: '8px',
            display: 'flex',
            flexDirection: 'column',
            gap: '7px',
          }}
        >
          <div className={styles.flexRowBetween} style={{ gap: '6px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '11px', fontWeight: 700, color: '#991B1B' }}>
              Editando {selectedLayer.kind === 'text' ? 'Texto' : 'Imagem'}: {selectedLayer.name}
            </span>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <button
                type="button"
                onClick={() => onCenterLayer(selectedLayer.id)}
                className={styles.btnSecondary}
                style={{ padding: '2px 7px', fontSize: '10px' }}
                title="Centralizar camada horizontalmente (50%)"
              >
                Centralizar X
              </button>
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '10.5px',
                  color: '#3F3F46',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={selectedLayer.autoContrast}
                  onChange={(e) =>
                    onUpdateLayer(selectedLayer.id, {
                      autoContrast: e.target.checked,
                      colorTint: e.target.checked ? null : selectedLayer.colorTint,
                    })
                  }
                />
                Preto/Branco auto
              </label>
            </div>
          </div>

          {selectedLayer.kind === 'text' && (
            <TextLayerInspector
              layer={selectedLayer}
              onChange={(patch) => onUpdateLayer(selectedLayer.id, patch)}
            />
          )}
        </div>
      )}
    </div>
  );
}

function TextLayerInspector({
  layer,
  onChange,
}: {
  layer: StudioTextLayer;
  onChange: (patch: Partial<StudioTextLayer>) => void;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
      <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
        <input
          type="text"
          value={layer.text}
          onChange={(e) =>
            onChange({
              text: e.target.value,
              name: e.target.value.trim().slice(0, 24) || 'Texto',
            })
          }
          placeholder="Digite o texto da estampa..."
          className={styles.inputField}
          style={{ flex: 1, fontSize: '12px', padding: '5px 8px' }}
        />
        <button
          type="button"
          onClick={() => onChange({ uppercase: !layer.uppercase })}
          className={`${studioStyles.artTypeBtn} ${layer.uppercase ? studioStyles.artTypeBtnActive : ''}`}
          style={{ padding: '4px 8px', fontSize: '11px' }}
          title="Alternar CAIXA ALTA"
        >
          AA
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '6px', alignItems: 'center' }}>
        <select
          value={layer.fontFamily}
          onChange={(e) => onChange({ fontFamily: e.target.value })}
          className={styles.inputField}
          style={{ fontSize: '11.5px', padding: '4px 6px' }}
        >
          {AVA_CURATED_FONTS.map((font) => (
            <option key={font} value={font}>
              {font}
            </option>
          ))}
        </select>

        <div style={{ display: 'inline-flex', gap: '3px' }}>
          {([400, 700, 800, 900] as const).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => onChange({ fontWeight: w })}
              className={`${studioStyles.artTypeBtn} ${layer.fontWeight === w ? studioStyles.artTypeBtnActive : ''}`}
              style={{ padding: '3px 6px', fontSize: '10px' }}
              title={`Peso da fonte: ${w}`}
            >
              {w === 400 ? 'Reg' : w === 700 ? 'Bold' : w === 800 ? 'Ext' : 'Blk'}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
        <div>
          <div className={styles.flexRowBetween} style={{ marginBottom: '2px' }}>
            <span style={{ fontSize: '10.5px', color: '#3F3F46' }}>Espaçamento</span>
            <span style={{ fontSize: '10.5px', fontWeight: 600, color: '#52525B' }}>
              {layer.letterSpacing}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={40}
            step={1}
            value={layer.letterSpacing}
            onChange={(e) => onChange({ letterSpacing: Number(e.target.value) })}
            className={styles.rangeSlider}
          />
        </div>

        <div>
          <div className={styles.flexRowBetween} style={{ marginBottom: '2px' }}>
            <span style={{ fontSize: '10.5px', color: '#3F3F46' }}>Curvatura / Arco</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ fontSize: '10.5px', fontWeight: 600, color: '#52525B' }}>
                {layer.arcCurvature === 0 ? 'Reto' : `${layer.arcCurvature}%`}
              </span>
              {layer.arcCurvature !== 0 && (
                <button
                  type="button"
                  onClick={() => onChange({ arcCurvature: 0 })}
                  style={{
                    fontSize: '9.5px',
                    padding: '0 4px',
                    border: '1px solid rgba(0,0,0,0.2)',
                    borderRadius: '2px',
                    background: '#FFF',
                    cursor: 'pointer',
                  }}
                >
                  0
                </button>
              )}
            </span>
          </div>
          <input
            type="range"
            min={-100}
            max={100}
            step={2}
            value={layer.arcCurvature}
            onChange={(e) => onChange({ arcCurvature: Number(e.target.value) })}
            className={styles.rangeSlider}
          />
        </div>
      </div>
    </div>
  );
}
