import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { ProfileStore } from '../packages/editorial/profile-store';

const db = new PGlite();
const store = new ProfileStore(
  async (q, p) => (await db.query<Record<string, unknown>>(q, p)).rows,
  async (statements) =>
    db.transaction(async (tx) => {
      const results = [];
      for (const { statement, values } of statements)
        results.push((await tx.query<Record<string, unknown>>(statement, values)).rows);
      return results;
    }),
);
beforeAll(async () => {
  await db.exec(readFileSync('apps/portal/migrations/001-profiles.sql', 'utf8'));
  await db.exec(readFileSync('apps/portal/migrations/011-source-comprehension.sql', 'utf8'));
  await db.exec(readFileSync('apps/portal/migrations/002-access-history.sql', 'utf8'));
  await db.exec(readFileSync('apps/portal/migrations/003-request-limits.sql', 'utf8'));
}, 30000);
afterAll(async () => db.close());
const input = {
  profession: 'Interpreter',
  interfaceLanguage: 'en',
  publicCredit: true,
  displayName: 'Test contributor',
  languages: [{ language: 'ar', proficiency: 'native' }],
};
describe('profile persistence and authorization in PostgreSQL', () => {
  it('remembers source comprehension across tasks, isolates users and scrubs it on deletion',async()=>{
    await store.ensure('source-reader');await store.ensure('source-other');
    const profile=await store.get('source-reader');
    await store.save('source-reader',input,profile!.version);
    const declaration={sourceLanguage:'da',understandsSource:true};
    await store.acknowledgeSource('source-reader',declaration);
    await store.acknowledgeSource('source-reader',declaration);
    expect((await store.get('source-reader'))?.understood_sources).toEqual(['da']);
    expect((await store.get('source-other'))?.understood_sources).toEqual([]);
    await expect(store.acknowledgeSource('source-other',declaration)).rejects.toThrow('forbidden');
    await expect(store.acknowledgeSource('source-reader',{...declaration,sourceLanguage:'ar'})).rejects.toThrow('invalid_request');
    await store.beginDeletion('source-reader');
    expect((await store.get('source-reader'))?.understood_sources).toEqual([]);
    await db.exec("UPDATE editorial.contributor SET status='deleted',auth_user_id=NULL WHERE auth_user_id IN ('source-reader','source-other')");
  });
  it('enforces an atomic persistent mutation budget', async () => {
    await store.ensure('test-limit');
    await store.consume('test-limit', 'profile', 2);
    await store.consume('test-limit', 'profile', 2);
    await expect(store.consume('test-limit', 'profile', 2)).rejects.toThrow('rate_limited');
    await db.exec("UPDATE editorial.request_limit SET window_started=now()-interval '2 minutes'");
    await store.consume('test-limit', 'profile', 2);
  });
  it('saves only the owner profile with optimistic concurrency', async () => {
    const a = await store.ensure('test-a');
    const b = await store.ensure('test-b');
    expect((await store.save('test-a', input, a.version)).completed).toBe(true);
    await expect(store.save('test-a', input, a.version)).rejects.toThrow('profile_conflict');
    expect((await store.get('test-b'))?.version).toBe(b.version);
    await expect(store.save('test-b', { ...input, role: 'admin' }, b.version)).rejects.toThrow();
  });
  it('only admin can grant or revoke language-scoped reviewer access', async () => {
    const a = await store.ensure('test-admin');
    await db.query("UPDATE editorial.contributor SET role='admin' WHERE id=$1", [a.id]);
    const b = await store.get('test-b');
    await expect(store.setAccess('test-a', b!.id, ['ar'], 0)).rejects.toThrow();
    expect(await store.users('test-a')).toEqual([]);
    await store.setAccess('test-admin', b!.id, ['ar', 'uk'], 0);
    expect(await store.grants(b!.id)).toEqual(['ar', 'uk']);
    await expect(store.setAccess('test-admin', b!.id, ['uk'], 0)).rejects.toThrow();
    await store.setAccess('test-admin', b!.id, ['ar'], 1);
    expect(await store.grants(b!.id)).toEqual(['ar']);
    await expect(store.setAccess('test-admin', a.id, [], 0)).rejects.toThrow();
    const history = await db.query<{
      details: { previousLanguages: string[]; languages: string[] };
    }>(
      "SELECT details FROM editorial.audit WHERE subject_id=$1 AND action='access_changed' ORDER BY id DESC",
      [b!.id],
    );
    expect(history.rows[0]!.details).toEqual({
      previousLanguages: ['ar', 'uk'],
      languages: ['ar'],
    });
    expect((await store.get('test-admin'))?.role).toBe('admin');
  });
  it('scrubs profile before provider deletion and preserves pseudonymous audit', async () => {
    const a = await store.get('test-a');
    await store.beginDeletion('test-a');
    await expect(store.ensure('test-a')).rejects.toThrow('account_unavailable');
    expect((await store.get('test-a'))?.display_name).toBe('');
    await store.beginDeletion('test-a');
    const requests = await db.query(
      "SELECT id FROM editorial.audit WHERE subject_id=$1 AND action='account_deletion_requested'",
      [a!.id],
    );
    expect(requests.rows).toHaveLength(1);
    expect(await store.pendingDeletions('test-b')).toEqual([]);
    const pending = await store.pendingDeletions('test-admin');
    expect(pending).toHaveLength(1);
    expect(pending[0]).toMatchObject({ id: a!.id, auth_user_id: 'test-a' });
    expect(pending[0]).not.toHaveProperty('profession');
    await store.finishDeletion('test-a');
    expect(await store.get('test-a')).toBeNull();
    expect(
      (await db.query('SELECT * FROM editorial.audit WHERE subject_id=$1', [a!.id])).rows.length,
    ).toBeGreaterThan(1);
    await expect(store.beginDeletion('test-admin')).rejects.toThrow('deletion_blocked');
  });
  it('reconciles deletion after provider success without the lost login session', async () => {
    await db.exec('CREATE SCHEMA neon_auth; CREATE TABLE neon_auth."user" (id uuid PRIMARY KEY)');
    const absent = '00000000-0000-4000-8000-000000000001';
    const present = '00000000-0000-4000-8000-000000000002';
    await db.query('INSERT INTO neon_auth."user"(id) VALUES ($1)', [present]);
    await store.ensure(absent);
    await store.ensure(present);
    await store.beginDeletion(absent);
    await store.beginDeletion(present);
    await db.query(readFileSync('apps/portal/queries/reconcile-deletions.sql', 'utf8'));
    expect(await store.get(absent)).toBeNull();
    expect((await store.get(present))?.status).toBe('deleting');
  });
});
