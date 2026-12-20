#!/usr/bin/env node
/**
 * Limpeza segura dos registros de teste do Studio no PostgreSQL (mantém arquivos em disco e coleções oficiais).
 * 1) Gera backup JSON completo em docs/BACKUP_TESTES_DEZ2026/ antes de qualquer alteração.
 * 2) Limpa apenas as listas de teste do Studio (Grade, Mockups Salvos, Metadados de Artes Iniciais, Prompts)
 *    e reinicia o contador sequencial em A001.
 * 3) Preserva 100% das coleções oficiais (AVA Sem Limites / Sem Limites / Balenciaga) e arquivos locais.
 *
 * Uso (na máquina desejada):
 *   node scripts/clean_studio_test_db.mjs
 */

import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

const STUDIO_KEYS = [
  'ava_collection_product_grid_v1',
  'ava_studio_saved_mockups_v1',
  'ava_saved_arts_meta_v1',
  'ava_writing_prompts_v1',
  'ava_artwork_code_seq_v1',
];

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  try {
    const existing = await prisma.siteSettings.findMany({
      where: { config_key: { in: STUDIO_KEYS } },
    });

    const backupDir = path.join(process.cwd(), 'docs', 'BACKUP_TESTES_DEZ2026');
    fs.mkdirSync(backupDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupFile = path.join(backupDir, `backup_studio_bd_${stamp}.json`);
    fs.writeFileSync(
      backupFile,
      JSON.stringify({ backedUpAt: new Date().toISOString(), records: existing }, null, 2),
      'utf8'
    );
    console.log('✅ Backup JSON salvo em:', backupFile);

    await prisma.siteSettings.upsert({
      where: { config_key: 'ava_collection_product_grid_v1' },
      update: { config_value: [] },
      create: { config_key: 'ava_collection_product_grid_v1', config_value: [] },
    });
    await prisma.siteSettings.upsert({
      where: { config_key: 'ava_studio_saved_mockups_v1' },
      update: { config_value: [] },
      create: { config_key: 'ava_studio_saved_mockups_v1', config_value: [] },
    });
    await prisma.siteSettings.upsert({
      where: { config_key: 'ava_saved_arts_meta_v1' },
      update: { config_value: {} },
      create: { config_key: 'ava_saved_arts_meta_v1', config_value: {} },
    });
    await prisma.siteSettings.upsert({
      where: { config_key: 'ava_writing_prompts_v1' },
      update: { config_value: {} },
      create: { config_key: 'ava_writing_prompts_v1', config_value: {} },
    });
    await prisma.siteSettings.upsert({
      where: { config_key: 'ava_artwork_code_seq_v1' },
      update: { config_value: { nextSeq: 1, registry: {} } },
      create: { config_key: 'ava_artwork_code_seq_v1', config_value: { nextSeq: 1, registry: {} } },
    });

    // Move arquivos antigos de teste (art_* e applied_*) de data/media-uploads para subpasta de backup (sem deletar!)
    const mediaDir = path.join(process.cwd(), 'data', 'media-uploads');
    const mediaBackupDir = path.join(mediaDir, '_backup_testes_dez2026');
    let movedCount = 0;
    if (fs.existsSync(mediaDir)) {
      const files = fs.readdirSync(mediaDir);
      for (const f of files) {
        if (/^(art|applied|typo)/i.test(f) && /\.(png|jpg|jpeg|webp)$/i.test(f)) {
          fs.mkdirSync(mediaBackupDir, { recursive: true });
          fs.renameSync(path.join(mediaDir, f), path.join(mediaBackupDir, f));
          movedCount++;
        }
      }
    }

    console.log('✅ Listas de teste do Studio limpas no PostgreSQL (contador reiniciado em A001).');
    console.log(`✅ ${movedCount} arquivo(s) antigo(s) de teste movido(s) para ${mediaBackupDir} (nada foi apagado).`);
    console.log('ℹ️  Coleções oficiais (AVA Sem Limites / Balenciaga) foram 100% preservadas.');
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((err) => {
  console.error('❌ Erro na limpeza segura do BD:', err);
  process.exit(1);
});
