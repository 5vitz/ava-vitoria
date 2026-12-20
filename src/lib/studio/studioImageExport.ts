/**
 * Helpers puros de exportação PNG do AvaMockupStudio.
 * Usa File System Access API (showSaveFilePicker) antes do render pesado para
 * preservar o gesto do clique no Chrome/Edge/Brave, com fallback seguro para download.
 */

export type CanvasExportResult = 'saved' | 'cancelled' | 'fallback' | 'empty';

export async function saveCanvasPngWithPicker(
  buildCanvas: () => HTMLCanvasElement | null,
  suggestedName: string
): Promise<CanvasExportResult> {
  const pickerFn = (
    window as unknown as {
      showSaveFilePicker?: (opts: {
        suggestedName?: string;
        types?: Array<{ description: string; accept: Record<string, string[]> }>;
      }) => Promise<{
        createWritable: () => Promise<{
          write: (data: Blob) => Promise<void>;
          close: () => Promise<void>;
        }>;
      }>;
    }
  ).showSaveFilePicker;

  if (typeof pickerFn === 'function') {
    try {
      const fileHandle = await pickerFn({
        suggestedName,
        types: [{ description: 'Imagem PNG Transparente', accept: { 'image/png': ['.png'] } }],
      });
      const canvas = buildCanvas();
      if (!canvas) return 'empty';
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      );
      if (!blob) throw new Error('Falha ao gerar PNG.');
      const writable = await fileHandle.createWritable();
      await writable.write(blob);
      await writable.close();
      return 'saved';
    } catch (err: unknown) {
      if (
        err &&
        typeof err === 'object' &&
        'name' in err &&
        (err as { name?: string }).name === 'AbortError'
      ) {
        return 'cancelled';
      }
      // Se o navegador bloquear o picker (política ou contexto não-HTTPS), cai no download padrão
    }
  }

  const canvas = buildCanvas();
  if (!canvas) return 'empty';
  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = suggestedName;
  a.click();
  return 'fallback';
}
