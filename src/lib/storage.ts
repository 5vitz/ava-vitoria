import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  type ListObjectsV2CommandOutput,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import fs from 'fs';
import path from 'path';

export type StorageVisibility = 'public' | 'private';

export interface UploadMediaOptions {
  storeId?: string;
  folder: string;
  filename: string;
  buffer: Buffer;
  contentType: string;
  visibility?: StorageVisibility;
  /** Quando true, mantém cópia local em data/media-uploads para listagens legadas (ex.: Recuperar Arte Inicial) */
  keepLocalCopy?: boolean;
}

export interface UploadMediaResult {
  url: string;
  storage: 'r2' | 'local';
  key: string;
  bucket?: string;
}

const LOCAL_MEDIA_DIR = path.join(process.cwd(), 'data', 'media-uploads');

let cachedClient: S3Client | null = null;

function getR2Config() {
  const endpoint = (process.env.R2_ENDPOINT || '').trim();
  const accessKeyId = (process.env.R2_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY || '').trim();
  const publicBucket = (process.env.R2_PUBLIC_BUCKET || '').trim();
  const privateBucket = (process.env.R2_PRIVATE_BUCKET || '').trim();
  const publicUrl = (process.env.R2_PUBLIC_URL || '').trim().replace(/\/+$/, '');

  const enabled = Boolean(
    endpoint && accessKeyId && secretAccessKey && publicBucket && publicUrl
  );

  return {
    enabled,
    endpoint,
    accessKeyId,
    secretAccessKey,
    publicBucket,
    privateBucket: privateBucket || publicBucket,
    publicUrl,
  };
}

export function isR2Enabled(): boolean {
  return getR2Config().enabled;
}

function getS3Client(): S3Client | null {
  const cfg = getR2Config();
  if (!cfg.enabled) return null;
  if (!cachedClient) {
    cachedClient = new S3Client({
      region: 'auto',
      endpoint: cfg.endpoint,
      credentials: {
        accessKeyId: cfg.accessKeyId,
        secretAccessKey: cfg.secretAccessKey,
      },
    });
  }
  return cachedClient;
}

function sanitizeSegment(seg: string, fallback: string): string {
  const clean = seg
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return clean || fallback;
}

export function buildR2Key(storeId: string, folder: string, filename: string): string {
  const safeStore = sanitizeSegment(storeId || 'ava', 'ava');
  const safeFolder = folder
    .split('/')
    .map((s) => sanitizeSegment(s, 'media'))
    .filter(Boolean)
    .join('/');
  const safeFile = path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, '_');
  return `${safeStore}/${safeFolder}/${safeFile}`;
}

export function guessContentTypeFromFilename(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  const map: Record<string, string> = {
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.mov': 'video/quicktime',
    '.pdf': 'application/pdf',
  };
  return map[ext] || 'application/octet-stream';
}

function writeLocalFallback(filename: string, buffer: Buffer): string {
  if (!fs.existsSync(LOCAL_MEDIA_DIR)) {
    fs.mkdirSync(LOCAL_MEDIA_DIR, { recursive: true });
  }
  const safeName = path.basename(filename);
  fs.writeFileSync(path.join(LOCAL_MEDIA_DIR, safeName), buffer);
  return `/api/media/${encodeURIComponent(safeName)}`;
}

/**
 * Grava mídia no Cloudflare R2 organizado por Tenant (`{storeId}/{folder}/{filename}`).
 * Faz fallback seguro para `data/media-uploads` caso o R2 não esteja configurado ou falhe.
 */
export async function uploadMediaToStorage(
  opts: UploadMediaOptions
): Promise<UploadMediaResult> {
  const storeId = opts.storeId || 'ava';
  const visibility: StorageVisibility = opts.visibility || 'public';
  const key = buildR2Key(storeId, opts.folder, opts.filename);
  const cfg = getR2Config();
  const client = getS3Client();

  if (opts.keepLocalCopy) {
    try {
      writeLocalFallback(opts.filename, opts.buffer);
    } catch (err) {
      console.warn('[storage] Aviso ao gravar cópia local auxiliar:', err);
    }
  }

  if (client && cfg.enabled) {
    const bucket = visibility === 'private' ? cfg.privateBucket : cfg.publicBucket;
    try {
      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: opts.buffer,
          ContentType: opts.contentType || guessContentTypeFromFilename(opts.filename),
          CacheControl:
            visibility === 'public'
              ? 'public, max-age=31536000, immutable'
              : 'private, no-store',
        })
      );

      if (visibility === 'public') {
        return {
          url: `${cfg.publicUrl}/${key}`,
          storage: 'r2',
          key,
          bucket,
        };
      }

      const signed = await getPrivateSignedUrl(key, 3600);
      return {
        url: signed || `${cfg.publicUrl}/${key}`,
        storage: 'r2',
        key,
        bucket,
      };
    } catch (err) {
      console.error('[storage] Falha no upload para Cloudflare R2, aplicando fallback local:', err);
    }
  }

  const localUrl = writeLocalFallback(opts.filename, opts.buffer);
  return {
    url: localUrl,
    storage: 'local',
    key: path.basename(opts.filename),
  };
}

/**
 * Gera URL temporária assinada para leitura de objetos no bucket privado (ex.: matrizes A3 300 DPI).
 */
export async function getPrivateSignedUrl(
  key: string,
  expiresInSeconds = 300
): Promise<string | null> {
  const cfg = getR2Config();
  const client = getS3Client();
  if (!client || !cfg.enabled) return null;

  return getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket: cfg.privateBucket,
      Key: key,
    }),
    { expiresIn: expiresInSeconds }
  );
}

/**
 * Remove objeto do Cloudflare R2 caso a URL pertença ao bucket público configurado.
 */
export async function deleteMediaFromStorage(fileUrl: string): Promise<boolean> {
  const cfg = getR2Config();
  const client = getS3Client();
  if (!client || !cfg.enabled || !fileUrl) return false;

  const prefix = `${cfg.publicUrl}/`;
  if (!fileUrl.startsWith(prefix)) return false;

  const key = decodeURIComponent(fileUrl.slice(prefix.length));
  if (!key) return false;

  try {
    await client.send(
      new DeleteObjectCommand({
        Bucket: cfg.publicBucket,
        Key: key,
      })
    );
    return true;
  } catch (err) {
    console.warn('[storage] Falha ao remover objeto do Cloudflare R2:', key, err);
    return false;
  }
}

/**
 * Remove objetos sob `{storeId}/` (ou `{storeId}/{subPrefix}/`) nos buckets público e privado do Cloudflare R2.
 */
export async function purgeStoreMediaFromR2(
  storeId = 'ava',
  subPrefix?: string
): Promise<{
  publicDeleted: number;
  privateDeleted: number;
}> {
  const cfg = getR2Config();
  const client = getS3Client();
  if (!client || !cfg.enabled) {
    return { publicDeleted: 0, privateDeleted: 0 };
  }

  const cleanSub = (subPrefix || '').replace(/^\/+|\/+$/g, '');
  const prefix = cleanSub
    ? `${sanitizeSegment(storeId, 'ava')}/${cleanSub}/`
    : `${sanitizeSegment(storeId, 'ava')}/`;
  const emptyBucket = async (bucket: string): Promise<number> => {
    let deleted = 0;
    let continuationToken: string | undefined = undefined;
    do {
      const listed: ListObjectsV2CommandOutput = await client.send(
        new ListObjectsV2Command({
          Bucket: bucket,
          Prefix: prefix,
          ContinuationToken: continuationToken,
        })
      );
      const objs = (listed.Contents || [])
        .map((o) => ({ Key: o.Key }))
        .filter((o): o is { Key: string } => Boolean(o.Key));
      if (objs.length > 0) {
        await client.send(
          new DeleteObjectsCommand({
            Bucket: bucket,
            Delete: { Objects: objs, Quiet: true },
          })
        );
        deleted += objs.length;
      }
      continuationToken = listed.IsTruncated ? listed.NextContinuationToken : undefined;
    } while (continuationToken);
    return deleted;
  };

  const publicDeleted = await emptyBucket(cfg.publicBucket);
  const privateDeleted =
    cfg.privateBucket && cfg.privateBucket !== cfg.publicBucket
      ? await emptyBucket(cfg.privateBucket)
      : 0;

  return { publicDeleted, privateDeleted };
}
