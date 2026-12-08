import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { DIMONA_OFFICIAL_SKU_TABLE } from './dimonaOfficialSkus';

export type DimonaSkuTable = Record<string, Record<string, Record<string, string>>>;

export interface DimonaSkuDiffEntry {
  model: string;
  color: string;
  size: string;
  sku: string;
  oldSku?: string;
}

export interface DimonaSkuStoredData {
  updatedAt: string;
  fileName: string;
  totalSkus: number;
  modelsCount: number;
  table: DimonaSkuTable;
}

export interface DimonaSkuAuditReport {
  compatible: boolean;
  blockReason?: string;
  warnings: string[];
  fileName: string;
  headerRowNumber: number;
  detectedColumns: {
    sku?: string;
    nome?: string;
    estilo?: string;
    cor?: string;
    tamanho?: string;
  };
  currentTotalSkus: number;
  parsedTotalSkus: number;
  parsedModelsCount: number;
  addedCount: number;
  changedCount: number;
  removedCount: number;
  addedSample: DimonaSkuDiffEntry[];
  changedSample: DimonaSkuDiffEntry[];
  removedSample: DimonaSkuDiffEntry[];
  impactedGridProducts: Array<{
    productCode: string;
    title: string;
    affectedSku: string;
    reason: 'REMOVIDO' | 'ALTERADO';
  }>;
  parsedTable?: DimonaSkuTable;
}

const DATA_DIR = path.join(process.cwd(), 'data');
const ACTIVE_FILE = path.join(DATA_DIR, 'dimona-skus.json');
const BACKUP_FILE = path.join(DATA_DIR, 'dimona-skus.backup.json');
const PRODUCT_GRID_FILE = path.join(DATA_DIR, 'product-grid.json');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function normalizeHeader(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function normalizeLookup(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

export function countSkusInTable(table: DimonaSkuTable): { totalSkus: number; modelsCount: number } {
  let totalSkus = 0;
  const models = Object.keys(table);
  for (const model of models) {
    const colors = table[model] || {};
    for (const color of Object.keys(colors)) {
      totalSkus += Object.keys(colors[color] || {}).length;
    }
  }
  return { totalSkus, modelsCount: models.length };
}

export function getActiveDimonaSkuTable(): DimonaSkuTable {
  try {
    if (fs.existsSync(ACTIVE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(ACTIVE_FILE, 'utf-8')) as DimonaSkuStoredData;
      if (parsed && parsed.table && Object.keys(parsed.table).length > 0) {
        return parsed.table;
      }
    }
  } catch {
    // Fallback para tabela padrão embutida
  }
  return DIMONA_OFFICIAL_SKU_TABLE;
}

export function getDimonaSkuStatus() {
  let source: 'planilha_atualizada' | 'base_padrao' = 'base_padrao';
  let updatedAt: string | null = null;
  let fileName = "Dropsimples _ Catálogo de SKU's .xlsx (Embutida)";
  const table = getActiveDimonaSkuTable();

  try {
    if (fs.existsSync(ACTIVE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(ACTIVE_FILE, 'utf-8')) as DimonaSkuStoredData;
      if (parsed && parsed.table) {
        source = 'planilha_atualizada';
        updatedAt = parsed.updatedAt || null;
        fileName = parsed.fileName || fileName;
      }
    }
  } catch {
    // Silencioso
  }

  let hasBackup = false;
  let backupDate: string | null = null;
  try {
    if (fs.existsSync(BACKUP_FILE)) {
      const bkp = JSON.parse(fs.readFileSync(BACKUP_FILE, 'utf-8')) as DimonaSkuStoredData;
      hasBackup = Boolean(bkp?.table);
      backupDate = bkp?.updatedAt || null;
    }
  } catch {
    // Silencioso
  }

  const { totalSkus, modelsCount } = countSkusInTable(table);

  return {
    source,
    updatedAt,
    fileName,
    totalSkus,
    modelsCount,
    hasBackup,
    backupDate,
  };
}

// =============================================================================
// PARSER NATIVO DE .XLSX (ZIP + XML) E .CSV EM NODE.JS PURO (ZERO DEPENDÊNCIAS)
// =============================================================================

function extractZipEntries(buf: Buffer): Map<string, Buffer> {
  const entries = new Map<string, Buffer>();
  // Localiza End of Central Directory (EOCD: 0x06054b50)
  let eocdOffset = -1;
  const minOffset = Math.max(0, buf.length - 65557);
  for (let i = buf.length - 22; i >= minOffset; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('Arquivo .xlsx inválido (cabeçalho ZIP não encontrado).');
  }

  const cdEntriesCount = buf.readUInt16LE(eocdOffset + 10);
  let cdOffset = buf.readUInt32LE(eocdOffset + 16);

  for (let i = 0; i < cdEntriesCount; i++) {
    if (cdOffset + 46 > buf.length || buf.readUInt32LE(cdOffset) !== 0x02014b50) {
      break;
    }
    const compressionMethod = buf.readUInt16LE(cdOffset + 10);
    const compressedSize = buf.readUInt32LE(cdOffset + 20);
    const fileNameLen = buf.readUInt16LE(cdOffset + 28);
    const extraLen = buf.readUInt16LE(cdOffset + 30);
    const commentLen = buf.readUInt16LE(cdOffset + 32);
    const localHeaderOffset = buf.readUInt32LE(cdOffset + 42);

    const fileName = buf.toString('utf8', cdOffset + 46, cdOffset + 46 + fileNameLen);
    cdOffset += 46 + fileNameLen + extraLen + commentLen;

    // Apenas extraímos arquivos XML relevantes do Excel
    if (!fileName.endsWith('.xml')) continue;

    if (localHeaderOffset + 30 > buf.length || buf.readUInt32LE(localHeaderOffset) !== 0x04034b50) {
      continue;
    }
    const localNameLen = buf.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const rawData = buf.subarray(dataStart, dataStart + compressedSize);

    if (compressionMethod === 0) {
      entries.set(fileName, rawData);
    } else if (compressionMethod === 8) {
      entries.set(fileName, zlib.inflateRawSync(rawData));
    }
  }

  return entries;
}

function decodeXmlEntities(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function colLettersToIndex(letters: string): number {
  let idx = 0;
  for (let i = 0; i < letters.length; i++) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return idx - 1;
}

function indexToColLetters(index: number): string {
  let n = index + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function parseXlsxRows(buf: Buffer): string[][] {
  const entries = extractZipEntries(buf);

  // 1. Shared Strings
  const sharedStrings: string[] = [];
  const ssBuf = entries.get('xl/sharedStrings.xml');
  if (ssBuf) {
    const ssXml = ssBuf.toString('utf8');
    const siRegex = /<si[^>]*>([\s\S]*?)<\/si>/g;
    let siMatch: RegExpExecArray | null;
    while ((siMatch = siRegex.exec(ssXml)) !== null) {
      const siBody = siMatch[1];
      const tRegex = /<t[^>]*>([\s\S]*?)<\/t>/g;
      let text = '';
      let tMatch: RegExpExecArray | null;
      while ((tMatch = tRegex.exec(siBody)) !== null) {
        text += decodeXmlEntities(tMatch[1]);
      }
      sharedStrings.push(text);
    }
  }

  // 2. Primeira planilha disponível (sheet1.xml ou primeira em xl/worksheets/)
  let sheetBuf = entries.get('xl/worksheets/sheet1.xml');
  if (!sheetBuf) {
    for (const [key, val] of entries.entries()) {
      if (key.startsWith('xl/worksheets/sheet') && key.endsWith('.xml')) {
        sheetBuf = val;
        break;
      }
    }
  }
  if (!sheetBuf) {
    throw new Error('Nenhuma aba de planilha encontrada dentro do arquivo .xlsx.');
  }

  const sheetXml = sheetBuf.toString('utf8');
  const rows: string[][] = [];
  const rowRegex = /<row[^>]*>([\s\S]*?)<\/row>/g;
  let rowMatch: RegExpExecArray | null;

  while ((rowMatch = rowRegex.exec(sheetXml)) !== null) {
    const rowBody = rowMatch[1];
    const cells: string[] = [];
    const cellRegex = /<c\b([^>]*)>([\s\S]*?)<\/c>/g;
    let cellMatch: RegExpExecArray | null;

    while ((cellMatch = cellRegex.exec(rowBody)) !== null) {
      const attrs = cellMatch[1];
      const body = cellMatch[2];
      const refMatch = /r="([A-Z]+)\d+"/.exec(attrs);
      const typeMatch = /t="([^"]+)"/.exec(attrs);
      const colIdx = refMatch ? colLettersToIndex(refMatch[1]) : cells.length;
      const cellType = typeMatch ? typeMatch[1] : '';

      let value = '';
      if (cellType === 'inlineStr') {
        const tMatch = /<t[^>]*>([\s\S]*?)<\/t>/.exec(body);
        value = tMatch ? decodeXmlEntities(tMatch[1]) : '';
      } else {
        const vMatch = /<v[^>]*>([\s\S]*?)<\/v>/.exec(body);
        if (vMatch) {
          const rawVal = decodeXmlEntities(vMatch[1]);
          if (cellType === 's') {
            const sIdx = parseInt(rawVal, 10);
            value = Number.isFinite(sIdx) ? sharedStrings[sIdx] || '' : '';
          } else {
            value = rawVal;
          }
        }
      }

      cells[colIdx] = value.trim();
    }

    if (cells.some((c) => Boolean(c))) {
      rows.push(cells);
    }
  }

  return rows;
}

function parseCsvRows(buf: Buffer): string[][] {
  const text = buf.toString('utf8').replace(/^\uFEFF/, '');
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];
  const sample = lines.slice(0, 5).join('\n');
  const delimiter = (sample.match(/;/g) || []).length >= (sample.match(/,/g) || []).length ? ';' : ',';

  return lines.map((line) => {
    const out: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        out.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    out.push(current.trim());
    return out;
  });
}

// =============================================================================
// AUDITORIA INTELIGENTE (HEADER DETECTION + DIFF + TRAVA DE COMPATIBILIDADE)
// =============================================================================

interface ColumnMapping {
  headerRowIndex: number;
  skuIdx: number;
  nomeIdx: number;
  estiloIdx: number;
  corIdx: number;
  tamanhoIdx: number;
  detectedColumns: DimonaSkuAuditReport['detectedColumns'];
}

function detectColumns(rows: string[][]): ColumnMapping | null {
  const maxScan = Math.min(rows.length, 15);
  for (let r = 0; r < maxScan; r++) {
    const row = rows[r] || [];
    let skuIdx = -1;
    let nomeIdx = -1;
    let estiloIdx = -1;
    let corIdx = -1;
    let tamanhoIdx = -1;

    for (let c = 0; c < row.length; c++) {
      const h = normalizeHeader(row[c] || '');
      if (!h) continue;

      if (skuIdx === -1 && (h === 'sku' || h.includes('codigo sku') || h === 'dimona sku id' || h === 'cod sku')) {
        skuIdx = c;
      } else if (nomeIdx === -1 && (h === 'nome' || h === 'produto' || h === 'modelo' || h.includes('nome produto') || h.includes('descricao'))) {
        nomeIdx = c;
      } else if (estiloIdx === -1 && (h === 'estilo' || h === 'modelagem' || h === 'corte' || h === 'tipo')) {
        estiloIdx = c;
      } else if (corIdx === -1 && (h === 'cor' || h === 'cores' || h === 'color')) {
        corIdx = c;
      } else if (tamanhoIdx === -1 && (h === 'tamanho' || h === 'tam' || h === 'size' || h === 'grade')) {
        tamanhoIdx = c;
      }
    }

    if (skuIdx !== -1 && nomeIdx !== -1 && corIdx !== -1 && tamanhoIdx !== -1) {
      return {
        headerRowIndex: r,
        skuIdx,
        nomeIdx,
        estiloIdx,
        corIdx,
        tamanhoIdx,
        detectedColumns: {
          sku: `Col ${indexToColLetters(skuIdx)} (${row[skuIdx]})`,
          nome: `Col ${indexToColLetters(nomeIdx)} (${row[nomeIdx]})`,
          estilo: estiloIdx !== -1 ? `Col ${indexToColLetters(estiloIdx)} (${row[estiloIdx]})` : undefined,
          cor: `Col ${indexToColLetters(corIdx)} (${row[corIdx]})`,
          tamanho: `Col ${indexToColLetters(tamanhoIdx)} (${row[tamanhoIdx]})`,
        },
      };
    }
  }
  return null;
}

function checkImpactedGridProducts(
  removedSet: Set<string>,
  changedOldSet: Set<string>
): DimonaSkuAuditReport['impactedGridProducts'] {
  const impacted: DimonaSkuAuditReport['impactedGridProducts'] = [];
  try {
    if (!fs.existsSync(PRODUCT_GRID_FILE)) return impacted;
    const raw = JSON.parse(fs.readFileSync(PRODUCT_GRID_FILE, 'utf-8'));
    const items = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
    for (const item of items) {
      const choices = Array.isArray(item?.colorChoices) ? item.colorChoices : [];
      for (const ch of choices) {
        const variants = Array.isArray(ch?.variants) ? ch.variants : [];
        for (const v of variants) {
          const sku = String(v?.dimonaSkuId || '').trim();
          if (!sku) continue;
          if (removedSet.has(sku)) {
            impacted.push({
              productCode: item.code || item.id,
              title: item.title || item.code || 'Peça da Grade',
              affectedSku: sku,
              reason: 'REMOVIDO',
            });
          } else if (changedOldSet.has(sku)) {
            impacted.push({
              productCode: item.code || item.id,
              title: item.title || item.code || 'Peça da Grade',
              affectedSku: sku,
              reason: 'ALTERADO',
            });
          }
        }
      }
    }
  } catch {
    // Silencioso
  }
  return impacted;
}

export function auditDimonaSpreadsheet(fileBuffer: Buffer, fileName: string): DimonaSkuAuditReport {
  const currentTable = getActiveDimonaSkuTable();
  const { totalSkus: currentTotalSkus } = countSkusInTable(currentTable);
  const warnings: string[] = [];

  let rows: string[][] = [];
  const lowerName = fileName.toLowerCase();
  try {
    if (lowerName.endsWith('.csv')) {
      rows = parseCsvRows(fileBuffer);
    } else if (lowerName.endsWith('.xlsx')) {
      rows = parseXlsxRows(fileBuffer);
    } else {
      return {
        compatible: false,
        blockReason: 'Formato não suportado. Envie a planilha oficial da Dimona em .xlsx ou .csv.',
        warnings: [],
        fileName,
        headerRowNumber: 0,
        detectedColumns: {},
        currentTotalSkus,
        parsedTotalSkus: 0,
        parsedModelsCount: 0,
        addedCount: 0,
        changedCount: 0,
        removedCount: 0,
        addedSample: [],
        changedSample: [],
        removedSample: [],
        impactedGridProducts: [],
      };
    }
  } catch (err: any) {
    return {
      compatible: false,
      blockReason: `Não foi possível ler o arquivo: ${err?.message || 'arquivo corrompido ou protegido por senha.'}`,
      warnings: [],
      fileName,
      headerRowNumber: 0,
      detectedColumns: {},
      currentTotalSkus,
      parsedTotalSkus: 0,
      parsedModelsCount: 0,
      addedCount: 0,
      changedCount: 0,
      removedCount: 0,
      addedSample: [],
      changedSample: [],
      removedSample: [],
      impactedGridProducts: [],
    };
  }

  const mapping = detectColumns(rows);
  if (!mapping) {
    return {
      compatible: false,
      blockReason:
        'Incompatibilidade de Layout Detectada: não encontramos as colunas obrigatórias (Código SKU, Nome/Produto, Cor e Tamanho) nas primeiras 15 linhas da planilha. A base atual foi mantida intacta.',
      warnings: [],
      fileName,
      headerRowNumber: 0,
      detectedColumns: {},
      currentTotalSkus,
      parsedTotalSkus: 0,
      parsedModelsCount: 0,
      addedCount: 0,
      changedCount: 0,
      removedCount: 0,
      addedSample: [],
      changedSample: [],
      removedSample: [],
      impactedGridProducts: [],
    };
  }

  const parsedTable: DimonaSkuTable = {};
  let invalidSkuRows = 0;

  for (let r = mapping.headerRowIndex + 1; r < rows.length; r++) {
    const row = rows[r] || [];
    const rawSku = (row[mapping.skuIdx] || '').trim();
    const rawNome = (row[mapping.nomeIdx] || '').trim();
    const rawEstilo = mapping.estiloIdx !== -1 ? (row[mapping.estiloIdx] || '').trim() : '';
    const rawCor = (row[mapping.corIdx] || '').trim();
    const rawTam = (row[mapping.tamanhoIdx] || '').trim();

    if (!rawSku && !rawNome) continue;

    // Limpa notação científica ou espaços acidentais no SKU
    const cleanSku = rawSku.replace(/\s+/g, '');
    if (!/^[A-Za-z0-9-]{6,20}$/.test(cleanSku) || !rawNome || !rawCor || !rawTam) {
      invalidSkuRows++;
      continue;
    }

    const modelKey = normalizeLookup(rawEstilo ? `${rawNome} ${rawEstilo}` : rawNome);
    const colorKey = normalizeLookup(rawCor);
    const sizeKey = rawTam.toUpperCase();

    if (!parsedTable[modelKey]) parsedTable[modelKey] = {};
    if (!parsedTable[modelKey][colorKey]) parsedTable[modelKey][colorKey] = {};
    parsedTable[modelKey][colorKey][sizeKey] = cleanSku;
  }

  const { totalSkus: parsedTotalSkus, modelsCount: parsedModelsCount } = countSkusInTable(parsedTable);

  if (parsedTotalSkus === 0) {
    return {
      compatible: false,
      blockReason:
        'Incompatibilidade de Layout Detectada: nenhum SKU válido foi encontrado abaixo da linha de cabeçalho. A base atual foi mantida intacta.',
      warnings,
      fileName,
      headerRowNumber: mapping.headerRowIndex + 1,
      detectedColumns: mapping.detectedColumns,
      currentTotalSkus,
      parsedTotalSkus: 0,
      parsedModelsCount: 0,
      addedCount: 0,
      changedCount: 0,
      removedCount: 0,
      addedSample: [],
      changedSample: [],
      removedSample: [],
      impactedGridProducts: [],
    };
  }

  if (invalidSkuRows > 0) {
    warnings.push(`${invalidSkuRows} linha(s) incompleta(s) ou sem SKU válido foram ignoradas.`);
  }

  // Diff completo: Compara parsedTable vs currentTable
  const added: DimonaSkuDiffEntry[] = [];
  const changed: DimonaSkuDiffEntry[] = [];
  const removed: DimonaSkuDiffEntry[] = [];
  const removedSkuSet = new Set<string>();
  const changedOldSkuSet = new Set<string>();

  for (const [model, colors] of Object.entries(parsedTable)) {
    for (const [color, sizes] of Object.entries(colors)) {
      for (const [size, sku] of Object.entries(sizes)) {
        const oldSku = currentTable[model]?.[color]?.[size];
        if (!oldSku) {
          added.push({ model, color, size, sku });
        } else if (oldSku !== sku) {
          changed.push({ model, color, size, sku, oldSku });
          changedOldSkuSet.add(oldSku);
        }
      }
    }
  }

  for (const [model, colors] of Object.entries(currentTable)) {
    for (const [color, sizes] of Object.entries(colors)) {
      for (const [size, sku] of Object.entries(sizes)) {
        const newSku = parsedTable[model]?.[color]?.[size];
        if (!newSku) {
          removed.push({ model, color, size, sku });
          removedSkuSet.add(sku);
        }
      }
    }
  }

  const impactedGridProducts = checkImpactedGridProducts(removedSkuSet, changedOldSkuSet);
  if (impactedGridProducts.length > 0) {
    warnings.push(
      `Atenção: ${impactedGridProducts.length} variante(s) da sua Grade ativa no Depto 07 possuem SKU alterado ou removido nesta planilha.`
    );
  }

  // Trava de segurança: queda abrupta > 30% no total de SKUs indica planilha parcial ou layout alterado
  if (currentTotalSkus > 0 && parsedTotalSkus < currentTotalSkus * 0.7) {
    return {
      compatible: false,
      blockReason: `Trava de Segurança Acionada: a planilha enviada contém apenas ${parsedTotalSkus} SKUs frente aos ${currentTotalSkus} ativos (queda superior a 30%). Verifique se o arquivo não está incompleto ou filtrado antes de aplicar.`,
      warnings,
      fileName,
      headerRowNumber: mapping.headerRowIndex + 1,
      detectedColumns: mapping.detectedColumns,
      currentTotalSkus,
      parsedTotalSkus,
      parsedModelsCount,
      addedCount: added.length,
      changedCount: changed.length,
      removedCount: removed.length,
      addedSample: added.slice(0, 12),
      changedSample: changed.slice(0, 12),
      removedSample: removed.slice(0, 12),
      impactedGridProducts,
    };
  }

  return {
    compatible: true,
    warnings,
    fileName,
    headerRowNumber: mapping.headerRowIndex + 1,
    detectedColumns: mapping.detectedColumns,
    currentTotalSkus,
    parsedTotalSkus,
    parsedModelsCount,
    addedCount: added.length,
    changedCount: changed.length,
    removedCount: removed.length,
    addedSample: added.slice(0, 12),
    changedSample: changed.slice(0, 12),
    removedSample: removed.slice(0, 12),
    impactedGridProducts,
    parsedTable,
  };
}

export function applyDimonaSkuTable(table: DimonaSkuTable, fileName: string) {
  ensureDataDir();

  // Salva backup da versão ativa atual antes de substituir
  const currentTable = getActiveDimonaSkuTable();
  const currentMeta = getDimonaSkuStatus();
  const backupPayload: DimonaSkuStoredData = {
    updatedAt: currentMeta.updatedAt || new Date().toISOString(),
    fileName: currentMeta.fileName,
    totalSkus: currentMeta.totalSkus,
    modelsCount: currentMeta.modelsCount,
    table: currentTable,
  };
  fs.writeFileSync(BACKUP_FILE, JSON.stringify(backupPayload, null, 2), 'utf-8');

  const { totalSkus, modelsCount } = countSkusInTable(table);
  const nextPayload: DimonaSkuStoredData = {
    updatedAt: new Date().toISOString(),
    fileName,
    totalSkus,
    modelsCount,
    table,
  };
  fs.writeFileSync(ACTIVE_FILE, JSON.stringify(nextPayload, null, 2), 'utf-8');

  return getDimonaSkuStatus();
}

export function rollbackDimonaSkuTable() {
  if (!fs.existsSync(BACKUP_FILE)) {
    throw new Error('Nenhum backup anterior disponível para restauração.');
  }
  const backupRaw = fs.readFileSync(BACKUP_FILE, 'utf-8');
  const parsed = JSON.parse(backupRaw) as DimonaSkuStoredData;
  if (!parsed?.table || Object.keys(parsed.table).length === 0) {
    throw new Error('Arquivo de backup inválido.');
  }
  fs.writeFileSync(ACTIVE_FILE, backupRaw, 'utf-8');
  return getDimonaSkuStatus();
}
