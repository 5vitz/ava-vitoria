#!/usr/bin/env node
/**
 * Limpeza GERAL do Studio + Cloudflare R2 + Pastas locais de mídia gerada.
 * - Zera objetos em `starink-public` e `starink-private` (prefixo `ava/`) no Cloudflare R2;
 * - Zera todas as listas do Studio no PostgreSQL (Grade, Mockups Salvos, Artes Iniciais,
 *   Prompts, Biblioteca de Mídias) e reinicia o contador sequencial em A001;
 * - Remove mídias geradas em `data/media-uploads`;
 * - Preserva Coleções oficiais, Design System, Fontes e Configurações da loja.
 *
 * Uso:
 *   node scripts/reset_all_studio_and_r2.mjs
 */

import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { S3Client, ListObjectsV2Command, DeleteObjectsCommand } from '@aws-sdk/client-s3';

async function emptyR2BucketPrefix(s3, bucket, prefix) {
  let deleted = 0;
  let continuationToken = undefined;
  do {
    const listed = await s3.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: prefix,
        ContinuationToken: continuationToken,
      })
    );
    const objs = (listed.Contents || []).map((o) => ({ Key: o.Key })).filter((o) => o.Key);
    if (objs.length > 0) {
      await s3.send(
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
}

async function cleanCloudflareR2() {
  const endpoint = (process.env.R2_ENDPOINT || '').trim();
  const accessKeyId = (process.env.R2_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY || '').trim();
  const publicBucket = (process.env.R2_PUBLIC_BUCKET || '').trim();
  const privateBucket = (process.env.R2_PRIVATE_BUCKET || '').trim();

  if (!endpoint || !accessKeyId || !secretAccessKey || !publicBucket) {
    console.log('⚠️  Credenciais R2 não encontradas no .env — pulando limpeza do Cloudflare R2.');
    return;
  }

  const s3 = new S3Client({
    region: 'auto',
    endpoint,
    credentials: { accessKeyId, secretAccessKey },
  });

  const pubDeleted = await emptyR2BucketPrefix(s3, publicBucket, 'ava/');
  console.log(`☁️  Cloudflare R2 (${publicBucket}/ava/): ${pubDeleted} arquivo(s) removido(s).`);

  if (privateBucket && privateBucket !== publicBucket) {
    const privDeleted = await emptyR2BucketPrefix(s3, privateBucket, 'ava/');
    console.log(`☁️  Cloudflare R2 (${privateBucket}/ava/): ${privDeleted} arquivo(s) removido(s).`);
  }
}

async function cleanLocalMediaUploads() {
  const mediaDir = path.join(process.cwd(), 'data', 'media-uploads');
  if (!fs.existsSync(mediaDir)) {
    console.log('📁 data/media-uploads não existe — nada a limpar localmente.');
    return;
  }
  let removed = 0;
  const entries = fs.readdirSync(mediaDir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(mediaDir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name.startsWith('_backup')) {
        fs.rmSync(full, { recursive: true, force: true });
        removed++;
      }
      continue;
    }
    if (/^(art|applied|typo|mock|artistic|design|quadro|lookbook|grid)/i.test(entry.name)) {
      fs.unlinkSync(full);
      removed++;
    }
  }
  console.log(`📁 data/media-uploads: ${removed} item(ns) removido(s).`);
}

async function cleanPostgresStudio() {
  if (!process.env.DATABASE_URL) {
    console.log('⚠️  DATABASE_URL não configurada — pulando limpeza do PostgreSQL.');
    return;
  }
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  try {
    const resets = [
      ['ava_collection_product_grid_v1', []],
      ['ava_studio_saved_mockups_v1', []],
      ['ava_saved_arts_meta_v1', {}],
      ['ava_writing_prompts_v1', {}],
      ['ava_collection_media_library_v1', []],
      ['ava_artwork_code_seq_v1', { nextSeq: 1, registry: {} }],
    ];

    for (const [key, val] of resets) {
      await prisma.siteSettings.upsert({
        where: { config_key: key },
        update: { config_value: val },
        create: { config_key: key, config_value: val },
      });
    }
    console.log('🗄️  PostgreSQL: Grade, Artes Salvas, Biblioteca de Mídias e Prompts zerados (contador em A001).');
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

async function main() {
  console.log('🧹 INICIANDO LIMPEZA GERAL — STUDIO AVA + CLOUDFLARE R2...');
  await cleanCloudflareR2();
  await cleanLocalMediaUploads();
  await cleanPostgresStudio();
  console.log('✅ LIMPEZA GERAL CONCLUÍDA! Tudo pronto para começar limpo em A001.');
}

main().catch((err) => {
  console.error('❌ Erro na limpeza geral:', err);
  process.exit(1);
});
