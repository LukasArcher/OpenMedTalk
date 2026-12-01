import { afterAll, beforeAll, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { CatalogStore } from '../packages/editorial/catalog-store';
import { catalogImportStatements } from '../packages/editorial/catalog-import-sql';
import type { EditorialImport } from '../packages/editorial/catalog-types';
const db = new PGlite();
const store = new CatalogStore(
  async (q, p) => (await db.query<Record<string, unknown>>(q, p)).rows,
);
const hash = 'a'.repeat(64),
  translation = 'b'.repeat(64);
const packet: EditorialImport = {
  id: 'c'.repeat(64),
  sourceHash: hash,
  contentHash: translation,
  locales: ['ar', 'kl', 'fo'],
  sources: [{ hash, itemId: 'synthetic_001', payload: {} }],
  translations: [
    {
      hash: translation,
      sourceHash: hash,
      itemId: 'synthetic_001',
      locale: 'ar',
      origin: 'ai_generated',
      payload: { text: 'Synthetic', response: {}, nonanswers: [] },
    },
  ],
};
async function ingest(data: EditorialImport) {
  await db.transaction(async (tx) => {
    for (const q of catalogImportStatements(data, {})) await tx.query(q.statement, q.values);
  });
}
beforeAll(async () => {
  await db.exec('CREATE ROLE openmedtalk_app');
  await db.exec(readFileSync('apps/portal/migrations/001-profiles.sql', 'utf8'));
  await db.exec(readFileSync('apps/portal/migrations/002-access-history.sql', 'utf8'));
  await db.exec(readFileSync('apps/portal/migrations/003-request-limits.sql', 'utf8'));
  await db.exec(readFileSync('apps/portal/migrations/004-catalog.sql', 'utf8'));
  await db.exec(readFileSync('apps/portal/migrations/005-reviews.sql', 'utf8'));
  await db.exec(readFileSync('apps/portal/migrations/006-faroese.sql', 'utf8'));
  await db.query(`INSERT INTO editorial.contributor(auth_user_id,completed,languages) VALUES
    ('arabic',true,'[{"language":"ar","proficiency":"native"},{"language":"kl","proficiency":"native"},{"language":"fo","proficiency":"native"}]'),
    ('german',true,'[{"language":"de","proficiency":"native"}]')`);
}, 30000);
afterAll(async () => db.close());
it('imports idempotently and counts only the contributor languages', async () => {
  await ingest(packet);
  await ingest(packet);
  expect((await db.query('SELECT hash FROM editorial.translation_revision')).rows).toHaveLength(1);
  expect(await store.coverage('arabic')).toEqual([
    { locale: 'ar', available: 1, missing: 0, approved: 0 },
    { locale: 'fo', available: 0, missing: 1, approved: 0 },
    { locale: 'kl', available: 0, missing: 1, approved: 0 },
  ]);
  expect(await store.page('german', 'ar', '')).toEqual([]);
  expect(await store.page('anonymous', 'ar', '')).toEqual([]);
  expect(await store.page('arabic', 'ar', '')).toHaveLength(1);
  expect((await store.page('arabic', 'kl', ''))[0]).toMatchObject({
    translation: null,
    translation_hash: null,
  });
  expect(await store.page('arabic', 'ar', 'synthetic_001')).toEqual([]);
  expect((await store.page('arabic', 'fo', ''))[0]).toMatchObject({
    translation: null,
    translation_hash: null,
  });
  expect(await store.page('german', 'fo', '')).toEqual([]);
});
it('rolls back a broken import and preserves the previous head and immutable rows', async () => {
  const broken = structuredClone(packet);
  broken.id = 'd'.repeat(64);
  broken.translations[0]!.sourceHash = 'e'.repeat(64);
  broken.translations[0]!.hash = 'f'.repeat(64);
  await expect(ingest(broken)).rejects.toThrow();
  expect((await db.query('SELECT import_id FROM editorial.catalog_head')).rows[0]).toEqual({
    import_id: packet.id,
  });
  expect((await db.query('SELECT id FROM editorial.catalog_import')).rows).toHaveLength(1);
  await db.query(
    "UPDATE editorial.contributor SET status='deleting',languages='[]' WHERE auth_user_id='arabic'",
  );
  expect(await store.coverage('arabic')).toEqual([]);
  expect(await store.page('arabic', 'ar', '')).toEqual([]);
  const next = structuredClone(packet);
  next.id = 'd'.repeat(64);
  next.sources[0]!.hash = 'e'.repeat(64);
  next.sources[0]!.payload = { revision: 2 };
  next.translations[0]!.sourceHash = next.sources[0]!.hash;
  next.translations[0]!.hash = 'f'.repeat(64);
  await ingest(next);
  expect((await db.query('SELECT hash FROM editorial.source_revision')).rows).toHaveLength(2);
  expect(
    (await db.query('SELECT payload FROM editorial.source_revision WHERE hash=$1', [hash])).rows[0],
  ).toEqual({ payload: {} });
  expect((await db.query('SELECT import_id FROM editorial.catalog_head')).rows[0]).toEqual({
    import_id: next.id,
  });
});
