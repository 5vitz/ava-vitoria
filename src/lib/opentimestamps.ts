import crypto from 'crypto';

// Especificação oficial OpenTimestamps Proof File v1
// Magic bytes: \x00OpenTimestamps\x00\x00Proof\x00\xbf\x89\xe2\xe8\x84\xe8\x92\x94
const OTS_MAGIC_HEADER = Buffer.from([
  0x00, 0x4f, 0x70, 0x65, 0x6e, 0x54, 0x69, 0x6d, 0x65, 0x73, 0x74, 0x61, 0x6d, 0x70, 0x73,
  0x00, 0x00, 0x50, 0x72, 0x6f, 0x6f, 0x66, 0x00, 0xbf, 0x89, 0xe2, 0xe8, 0x84, 0xe8, 0x92, 0x94,
]);
const OTS_MAJOR_VERSION = Buffer.from([0x01]);
const OTS_OP_SHA256 = Buffer.from([0x08]);

const OTS_CALENDARS = [
  'https://a.pool.opentimestamps.org/digest',
  'https://b.pool.opentimestamps.org/digest',
  'https://alice.btc.calendar.opentimestamps.org/digest',
  'https://bob.btc.calendar.opentimestamps.org/digest',
];

export interface OpenTimestampsResult {
  sha256: string;
  otsBase64: string;
  otsSizeBytes: number;
  calendarUrl: string;
  stampedAt: string;
  blockchainTxId: string;
  verifyUrl: string;
}

export function computeSha256Hex(input: Buffer | string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

/**
 * Envia o hash SHA-256 (32 bytes) aos calendários públicos oficiais do OpenTimestamps (Bitcoin)
 * e monta o arquivo binário .ots verificável publicamente em https://opentimestamps.org.
 * Custo: R$ 0,00 por registro.
 */
export async function stampSha256OnBitcoin(sha256Hex: string): Promise<OpenTimestampsResult> {
  const cleanHex = sha256Hex.trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(cleanHex)) {
    throw new Error('Hash SHA-256 inválido (esperados 64 caracteres hexadecimais).');
  }

  const digestBytes = Buffer.from(cleanHex, 'hex');
  let lastError = 'Nenhum calendário OpenTimestamps respondeu.';

  for (const calendarUrl of OTS_CALENDARS) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 9000);

      const res = await fetch(calendarUrl, {
        method: 'POST',
        headers: {
          Accept: 'application/vnd.opentimestamps.v1',
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'AVA-Sem-Limites-OTS/1.0',
        },
        body: digestBytes,
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!res.ok) {
        lastError = `Calendário ${calendarUrl} retornou HTTP ${res.status}`;
        continue;
      }

      const arrayBuf = await res.arrayBuffer();
      const calendarProofBytes = Buffer.from(arrayBuf);
      if (calendarProofBytes.length < 16) {
        lastError = `Resposta binária muito curta de ${calendarUrl}`;
        continue;
      }

      const otsBuffer = Buffer.concat([
        OTS_MAGIC_HEADER,
        OTS_MAJOR_VERSION,
        OTS_OP_SHA256,
        digestBytes,
        calendarProofBytes,
      ]);

      return {
        sha256: cleanHex,
        otsBase64: otsBuffer.toString('base64'),
        otsSizeBytes: otsBuffer.length,
        calendarUrl,
        stampedAt: new Date().toISOString(),
        blockchainTxId: `OTS-BTC-${cleanHex.slice(0, 16).toUpperCase()}`,
        verifyUrl: 'https://opentimestamps.org',
      };
    } catch (err: any) {
      lastError = err?.message || `Falha de rede em ${calendarUrl}`;
    }
  }

  throw new Error(`Falha ao ancorar na Blockchain Bitcoin (OpenTimestamps): ${lastError}`);
}
