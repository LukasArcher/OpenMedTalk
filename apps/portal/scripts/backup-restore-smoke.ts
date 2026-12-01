import { Pool, neonConfig } from '@neondatabase/serverless';
import { PGlite } from '@electric-sql/pglite';
import { randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { encryptBackup, decryptBackup } from '../../../packages/editorial/backup';
import { revisionHash } from '../../../packages/editorial/revision-hash';
const tables = [
  'contributor',
  'reviewer_grant',
  'audit',
  'catalog_import',
  'source_revision',
  'translation_revision',
  'catalog_entry',
  'catalog_head',
  'review_state',
  'review_vote',
  'review_approval',
  'review_objection',
  'review_receipt',
  'request_limit',
  'app_approval',
  'release_receipt',
  'export_batch',
];
type Snapshot = { format: string; tables: Record<string, Record<string, unknown>[]> };
async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw Error();
  neonConfig.webSocketConstructor = WebSocket;
  const pool = new Pool({ connectionString: url }),
    snapshot: Snapshot = { format: 'openmedtalk.editorial-backup.v1', tables: {} };
  try {
    const client = await pool.connect();
    try {
      await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
      for (const table of tables) {
        const rows = await client.query(
          `SELECT to_jsonb(t) AS value FROM editorial.${table} t ORDER BY to_jsonb(t)::text`,
        );
        snapshot.tables[table] = rows.rows.map((row) => row.value);
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
  let key: Buffer;
  let wrapped: string | undefined;
  if (process.env.OPENMEDTALK_BACKUP_KEY)
    key = Buffer.from(process.env.OPENMEDTALK_BACKUP_KEY, 'base64');
  else {
    if (process.platform !== 'win32') throw Error();
    key = randomBytes(32);
    wrapped = execFileSync(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        "$null=[Reflection.Assembly]::LoadWithPartialName('System.Security'); [Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Protect([Convert]::FromBase64String([Console]::In.ReadToEnd()),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser))",
      ],
      { input: key.toString('base64'), encoding: 'utf8', windowsHide: true },
    ).trim();
  }
  const directory = 'artifacts/private-backups';
  mkdirSync(directory, { recursive: true });
  const path = `${directory}/editorial-${new Date().toISOString().replace(/[:.]/g, '-')}.enc`;
  writeFileSync(path, encryptBackup(snapshot, key), { flag: 'wx' });
  if (wrapped) writeFileSync(path + '.dpapi', wrapped, { flag: 'wx' });
  if (wrapped) {
    const recovered = execFileSync(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        "$null=[Reflection.Assembly]::LoadWithPartialName('System.Security'); [Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Unprotect([Convert]::FromBase64String([Console]::In.ReadToEnd()),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser))",
      ],
      { input: wrapped, encoding: 'utf8', windowsHide: true },
    ).trim();
    key = Buffer.from(recovered, 'base64');
  }
  const restored = decryptBackup(readFileSync(path), key) as Snapshot;
  const db = new PGlite();
  try {
    await db.exec('CREATE ROLE openmedtalk_app');
    for (const file of readdirSync('apps/portal/migrations')
      .filter((file) => /^\d+[-a-z]+\.sql$/.test(file))
      .sort())
      await db.exec(readFileSync(`apps/portal/migrations/${file}`, 'utf8'));
    await db.transaction(async (tx) => {
      for (const table of tables) {
        const rows = restored.tables[table]!;
        if (rows.length)
          await tx.query(
            `INSERT INTO editorial.${table} ${table === 'audit' ? 'OVERRIDING SYSTEM VALUE' : ''} SELECT * FROM jsonb_populate_recordset(NULL::editorial.${table},$1::jsonb)`,
            [JSON.stringify(rows)],
          );
      }
      for (const table of tables) {
        const result = await tx.query<{ value: Record<string, unknown> }>(
          `SELECT to_jsonb(t) AS value FROM editorial.${table} t ORDER BY to_jsonb(t)::text`,
        );
        if (
          revisionHash(result.rows.map((row) => row.value)) !==
          revisionHash(restored.tables[table])
        )
          throw Error();
      }
      await tx.query(
        "SELECT setval(pg_get_serial_sequence('editorial.audit','id'),COALESCE((SELECT max(id) FROM editorial.audit),1),EXISTS(SELECT 1 FROM editorial.audit))",
      );
      await tx.exec('SAVEPOINT verify_identity');
      const probe = await tx.query<{ id: number }>(
        "INSERT INTO editorial.audit(actor_id,subject_id,action) SELECT id,id,'profile_saved' FROM editorial.contributor ORDER BY id LIMIT 1 RETURNING id",
      );
      const highest = Math.max(0, ...restored.tables.audit!.map((row) => Number(row.id)));
      if (probe.rows.length && Number(probe.rows[0]!.id) <= highest) throw Error();
      await tx.exec('ROLLBACK TO SAVEPOINT verify_identity');
    });
  } finally {
    await db.close();
    key.fill(0);
  }
  console.log(
    `PASS: encrypted editorial backup and isolated restore verified across ${tables.length} tables; private backup retained under ignored artifacts/private-backups`,
  );
}
main().catch(() => {
  console.error('Backup/restore exercise failed; no private records logged');
  process.exitCode = 1;
});
