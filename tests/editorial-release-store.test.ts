import { beforeAll, beforeEach, afterAll, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { ReviewStore } from '../packages/editorial/review-store';
import { ReleaseStore } from '../packages/editorial/release-store';
import type { Query } from '../packages/editorial/profile-store';
const db = new PGlite();
const query: Query = async (q, p) => (await db.query<Record<string, unknown>>(q, p)).rows;
const transaction = <T>(work: (q: Query) => Promise<T>) =>
  db.transaction((tx) =>
    work(async (q, p) => (await tx.query<Record<string, unknown>>(q, p)).rows),
  );
const reviews = new ReviewStore(query, transaction),
  releases = new ReleaseStore(query, transaction);
const sourceHash = 'a'.repeat(64),
  hash = 'b'.repeat(64),
  importId = 'c'.repeat(64);
const payload = {
  text: 'Synthetic target',
  response: { kind: 'info', recordsAnswer: false },
  nonanswers: [],
};
const approval = (action = 'approve') => ({
  requestId: randomUUID(),
  action,
  itemId: 'synthetic_001',
  locale: 'ar',
  sourceHash,
  revisionHash: hash,
});
beforeAll(async () => {
  await db.exec('CREATE ROLE openmedtalk_app');
  for (const file of [
    '001-profiles',
    '002-access-history',
    '003-request-limits',
    '004-catalog',
    '005-reviews',
    '007-review-head-lock',
    '008-contributor-credit',
    '009-release-batches',
    '010-batch-immutability',
    '011-source-comprehension',
  ])
    await db.exec(readFileSync(`apps/portal/migrations/${file}.sql`, 'utf8'));
}, 30000);
beforeEach(async () => {
  await db.exec(
    'TRUNCATE editorial.contributor,editorial.catalog_import,editorial.source_revision CASCADE',
  );
  await query(
    `INSERT INTO editorial.contributor(auth_user_id,completed,role,languages) VALUES ('admin',true,'admin','[]'),('reviewer',true,'reviewer','[{"language":"ar","proficiency":"native"}]')`,
  );
  await query(
    "INSERT INTO editorial.reviewer_grant SELECT r.id,'ar',a.id,now() FROM editorial.contributor r,editorial.contributor a WHERE r.auth_user_id='reviewer' AND a.auth_user_id='admin'",
  );
  await query(
    "INSERT INTO editorial.catalog_import(id,source_hash,content_hash,provenance) VALUES ($1,$2,$3,'{}')",
    [importId, sourceHash, hash],
  );
  await query("INSERT INTO editorial.source_revision VALUES ($1,'synthetic_001',$2::jsonb)", [
    sourceHash,
    JSON.stringify({
      item: {
        sourceVersion: 1,
        source: { en: { text: 'Synthetic source' }, da: { text: 'Syntetisk kilde' } },
      },
      response: payload.response,
      nonanswers: [],
    }),
  ]);
  await query(
    "INSERT INTO editorial.translation_revision(hash,source_hash,locale,origin,payload) VALUES ($1,$2,'ar','ai_generated',$3::jsonb)",
    [hash, sourceHash, JSON.stringify(payload)],
  );
  await query("INSERT INTO editorial.catalog_entry VALUES ($1,'synthetic_001',$2,'ar',$3)", [
    importId,
    sourceHash,
    hash,
  ]);
  await query('INSERT INTO editorial.catalog_head VALUES(true,$1)', [importId]);
});
afterAll(() => db.close());
async function reviewed() {
  await reviews.act('reviewer', true, {
    requestId: randomUUID(),
    itemId: 'synthetic_001',
    locale: 'ar',
    sourceHash,
    expectedHash: hash,
    sourceLanguage: 'en',
    understandsSource: true,
    action: 'approve',
  });
}
it('separates editorial approval from admin inclusion and rejects stale or disputed versions', async () => {
  await expect(releases.approval('admin', true, approval())).rejects.toThrow(
    'release_conflict',
  );
  await reviewed();
  expect((await releases.list('reviewer')).length).toBe(0);
  await expect(releases.approval('reviewer', true, approval())).rejects.toThrow('forbidden');
  await expect(releases.approval('admin', false, approval())).rejects.toThrow('forbidden');
  const input = approval();
  await releases.approval('admin', true, input);
  await releases.approval('admin', true, input);
  expect((await releases.list('admin'))[0]?.included).toBe(true);
  expect(
    (await query("SELECT * FROM editorial.audit WHERE action='app_approved'")).length,
  ).toBe(1);
  await query(
    "INSERT INTO editorial.review_objection(source_hash,locale,revision_hash,contributor_id,reason) SELECT $1,'ar',$2,id,'Synthetic issue' FROM editorial.contributor WHERE auth_user_id='reviewer'",
    [sourceHash, hash],
  );
  expect((await releases.list('admin'))[0]).toMatchObject({ included: true, disputed: true });
  await expect(
    releases.prepare('admin', true, { requestId: randomUUID(), revisions: [hash] }),
  ).rejects.toThrow('release_conflict');
  await releases.approval('admin', true, approval('revoke'));
  expect(
    (await query('SELECT revoked_at FROM editorial.app_approval'))[0]?.revoked_at,
  ).not.toBeNull();
});
it('protects frozen batch columns and refuses a tampered public payload before publication', async () => {
  expect(
    (
      await query(
        "SELECT has_column_privilege('openmedtalk_app','editorial.export_batch','manifest','UPDATE') AS allowed",
      )
    )[0]?.allowed,
  ).toBe(false);
  await reviewed();
  await releases.approval('admin', true, approval());
  const batch = await releases.prepare('admin', true, {
    requestId: randomUUID(),
    revisions: [hash],
  });
  await query(
    "UPDATE editorial.export_batch SET manifest=jsonb_set(manifest,'{entries,0,payload,text}','\"Tampered synthetic text\"') WHERE id=$1",
    [batch.id],
  );
  let called = false;
  const result = await releases.publish('admin', true, String(batch.id), async () => {
    called = true;
    throw Error();
  });
  expect(called).toBe(false);
  expect(result.status).toBe('blocked');
});
it('freezes only public translation data and publishes one idempotent batch', async () => {
  await reviewed();
  await releases.approval('admin', true, approval());
  const input = { requestId: randomUUID(), revisions: [hash] };
  const batch = await releases.prepare('admin', true, input);
  expect((await releases.prepare('admin', true, input)).id).toBe(batch.id);
  const serialized = JSON.stringify(batch.manifest);
  for (const key of [
    'auth_user_id',
    'author_id',
    'contributor',
    'email',
    'profession',
    'eligibility',
    'reason',
  ])
    expect(serialized).not.toContain(`"${key}"`);
  let calls = 0;
  const publish = async () => {
    calls++;
    return {
      number: 1,
      url: 'https://github.com/example/repo/pull/1',
      headSha: '1'.repeat(40),
      baseSha: '2'.repeat(40),
      state: 'open' as const,
      manifestDigest: String(batch.digest),
    };
  };
  expect((await releases.publish('admin', true, String(batch.id), publish)).status).toBe(
    'open',
  );
  await releases.publish('admin', true, String(batch.id), publish);
  expect(calls).toBe(1);
  expect(await releases.publicStatus(String(batch.id), String(batch.digest))).toMatchObject({
    eligible: true,
  });
  await releases.approval('admin', true, approval('revoke'));
  expect(await releases.publicStatus(String(batch.id), String(batch.digest))).toMatchObject({
    eligible: false,
  });
});
it('rechecks revocation, objections and source changes before any public side effect', async () => {
  await reviewed();
  await releases.approval('admin', true, approval());
  const batch = await releases.prepare('admin', true, {
    requestId: randomUUID(),
    revisions: [hash],
  });
  await releases.approval('admin', true, approval('revoke'));
  let called = false;
  const result = await releases.publish('admin', true, String(batch.id), async () => {
    called = true;
    throw Error('must not publish');
  });
  expect(called).toBe(false);
  expect(result.status).toBe('blocked');
  await expect(
    releases.prepare('reviewer', true, { requestId: randomUUID(), revisions: [hash] }),
  ).rejects.toThrow('forbidden');
  await expect(
    releases.prepare('admin', true, { requestId: randomUUID(), revisions: [hash, hash] }),
  ).rejects.toThrow('invalid_request');
});
