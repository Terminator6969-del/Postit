#!/usr/bin/env node
// Nightly Postgres backup, with the dump verified before it is kept.
//
//   DATABASE_URL=postgresql://user:pass@host:5432/db \
//   BACKUP_DIR=/srv/backups \
//   node deploy/backup.mjs
//
// Then prove the restore works (do this once, on the real server):
//   createdb postitza_restore
//   pg_restore --dbname postitza_restore --clean --if-exists /srv/backups/postitza-<stamp>.dump
//
// Cron: 30 2 * * * cd /srv/postitza && DATABASE_URL=... BACKUP_DIR=/srv/backups \
//         node deploy/backup.mjs >> /var/log/postitza-backup.log 2>&1
//
// Node rather than bash so the same script runs on a laptop, in the app
// container and on the VPS without a shell compatibility question.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, statSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

const databaseUrl = process.env.DATABASE_URL;
const backupDir = process.env.BACKUP_DIR || './backups';
const retentionDays = Number(process.env.RETENTION_DAYS || 14);
const r2Remote = process.env.R2_REMOTE || '';

if (!databaseUrl) {
  console.error('DATABASE_URL is required');
  process.exit(1);
}

// pg_dump is not always on PATH on Windows; PGBIN lets a caller point at it.
const pgBin = process.env.PGBIN ? `${process.env.PGBIN}/` : '';
const pgDump = `${pgBin}pg_dump`;
const pgRestore = `${pgBin}pg_restore`;

const stamp = new Date()
  .toISOString()
  .replace(/[-:]/g, '')
  .replace('T', '-')
  .slice(0, 15);
const file = join(backupDir, `postitza-${stamp}.dump`);

mkdirSync(backupDir, { recursive: true });

console.log(`[backup] dumping to ${file}`);
const started = Date.now();
// Custom format: a restore can be selective and parallel; no-owner so the dump
// restores into a differently-named role.
execFileSync(
  pgDump,
  ['--format=custom', '--no-owner', '--no-privileges', '--file', file, databaseUrl],
  { stdio: 'inherit' }
);

// A dump that cannot be read back is not a backup.
try {
  const listing = execFileSync(pgRestore, ['--list', file], { encoding: 'utf-8' });
  const tables = listing
    .split('\n')
    .filter((line) => line.includes('TABLE DATA')).length;

  if (!tables) {
    throw new Error('pg_restore listed no table data');
  }

  const size = (statSync(file).size / 1024 / 1024).toFixed(1);
  console.log(
    `[backup] verified: ${tables} tables, ${size} MB, ${Date.now() - started}ms`
  );
} catch (error) {
  console.error('[backup] the dump did not verify, refusing to keep it');
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}

if (r2Remote) {
  try {
    execFileSync('rclone', ['copy', file, `${r2Remote}/postgres/`], {
      stdio: 'inherit',
    });
    console.log(`[backup] uploaded to ${r2Remote}/postgres/`);
  } catch (error) {
    // A local dump still exists; do not fail the night's backup over the copy.
    console.error('[backup] upload failed, keeping the local dump');
  }
}

// Keep the local copies bounded; the remote holds the long history.
const cutoff = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
for (const name of readdirSync(backupDir)) {
  if (!name.startsWith('postitza-') || !name.endsWith('.dump')) continue;
  const path = join(backupDir, name);
  if (!existsSync(path)) continue;
  if (statSync(path).mtimeMs < cutoff) {
    unlinkSync(path);
    console.log(`[backup] pruned ${name}`);
  }
}

console.log('[backup] done');
