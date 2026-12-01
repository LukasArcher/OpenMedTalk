import { randomUUID } from 'node:crypto';
import type { Query } from './profile-store';
import type { ReviewTransaction } from './review-store';
import { effectiveRevisionJoin, taskHasObjection } from './review-selection';
import { revisionHash } from './revision-hash';
import { isBatchId, isRevisionHash, releaseInput } from './release-input';
import type {
  PublicBatch,
  PublicTranslation,
  PublishBatch,
  PublishedPullRequest,
} from './release-types';
import { applyReviewEdits, reviewFields, type ReviewSource } from './review-content';

const selection = `SELECT e.item_id,e.locale,e.source_hash,t.hash AS revision_hash,t.payload,t.origin,
  s.payload AS source,approved.revision_hash IS NOT NULL AS reviewed,
  app.revision_hash IS NOT NULL AND app.revoked_at IS NULL AS included,${taskHasObjection} AS disputed
  FROM editorial.catalog_head h JOIN editorial.catalog_entry e ON e.import_id=h.import_id
  JOIN editorial.source_revision s ON s.hash=e.source_hash ${effectiveRevisionJoin}
  LEFT JOIN editorial.app_approval app ON app.revision_hash=t.hash`;

async function admin(query: Query, authId: string, verified: boolean) {
  if (!verified) throw Error('forbidden');
  const actor = (
    await query(
      "SELECT id FROM editorial.contributor WHERE auth_user_id=$1 AND status='active' AND role='admin' FOR SHARE",
      [authId],
    )
  )[0];
  if (!actor) throw Error('forbidden');
  return String(actor.id);
}
async function log(query: Query, actor: string, action: string, details: unknown) {
  await query(
    'INSERT INTO editorial.audit(actor_id,subject_id,action,details) VALUES($1,$1,$2,$3::jsonb)',
    [actor, action, JSON.stringify(details)],
  );
}
async function current(query: Query, hash: string) {
  const revision = (
    await query('SELECT source_hash,locale FROM editorial.translation_revision WHERE hash=$1', [
      hash,
    ])
  )[0];
  if (!revision) throw Error('release_conflict');
  await query(
    'SELECT * FROM editorial.review_state WHERE source_hash=$1 AND locale=$2 FOR UPDATE',
    [revision.source_hash, revision.locale],
  );
  const row = (
    await query(`${selection} WHERE e.source_hash=$1 AND e.locale=$2`, [
      revision.source_hash,
      revision.locale,
    ])
  )[0];
  if (!row || row.revision_hash !== hash || ['da', 'en'].includes(String(row.locale)))
    throw Error('release_conflict');
  return row;
}
function assertEligible(row: Record<string, unknown>, included = true) {
  if (!row.reviewed || row.disputed || (included && !row.included))
    throw Error('release_conflict');
}
function publicEntry(row: Record<string, unknown>): PublicTranslation {
  const source = row.source as { item: { sourceVersion: number } };
  const fields = reviewFields(
    row.source as ReviewSource,
    row.payload as PublicTranslation['payload'],
  );
  const payload = applyReviewEdits(
    row.source as ReviewSource,
    Object.fromEntries(fields.map((f) => [f.path, f.value])),
  );
  return {
    itemId: String(row.item_id),
    locale: String(row.locale),
    sourceHash: String(row.source_hash),
    revisionHash: String(row.revision_hash),
    sourceVersion: source.item.sourceVersion,
    origin: row.origin as PublicTranslation['origin'],
    payload,
  };
}
export class ReleaseStore {
  constructor(
    private readonly query: Query,
    private readonly transaction: ReviewTransaction,
  ) {}
  list(authId: string, after = '') {
    return this.query(
      `${selection} WHERE e.locale NOT IN ('da','en') AND approved.revision_hash IS NOT NULL AND (NOT ${taskHasObjection} OR (app.revision_hash IS NOT NULL AND app.revoked_at IS NULL))
      AND e.locale||':'||e.item_id>$2 AND EXISTS(SELECT 1 FROM editorial.contributor a WHERE a.auth_user_id=$1 AND a.status='active' AND a.role='admin')
      ORDER BY e.locale,e.item_id LIMIT 31`,
      [authId, after],
    );
  }
  async approval(authId: string, verified: boolean, value: unknown) {
    const input = releaseInput(value, [
      'requestId',
      'action',
      'itemId',
      'locale',
      'sourceHash',
      'revisionHash',
    ]);
    if (
      !['approve', 'revoke'].includes(String(input.action)) ||
      !isRevisionHash(input.revisionHash) ||
      !isRevisionHash(input.sourceHash) ||
      typeof input.itemId !== 'string' ||
      typeof input.locale !== 'string'
    )
      throw Error('invalid_request');
    const hash = input.revisionHash;
    await this.transaction(async (query) => {
      const actor = await admin(query, authId, verified),
        bodyHash = revisionHash(input);
      await query('SELECT editorial.lock_catalog_head()');
      const row = await current(query, hash);
      if (
        row.item_id !== input.itemId ||
        row.locale !== input.locale ||
        row.source_hash !== input.sourceHash
      )
        throw Error('release_conflict');
      const receipt = (
        await query(
          'SELECT body_hash FROM editorial.release_receipt WHERE contributor_id=$1 AND request_id=$2',
          [actor, input.requestId],
        )
      )[0];
      if (receipt) {
        if (receipt.body_hash !== bodyHash) throw Error('release_conflict');
        return;
      }
      if (input.action === 'approve') {
        assertEligible(row, false);
        await query(
          `INSERT INTO editorial.app_approval(revision_hash,approved_by) VALUES($1,$2)
          ON CONFLICT(revision_hash) DO UPDATE SET approved_by=$2,approved_at=now(),revoked_at=NULL`,
          [hash, actor],
        );
      } else
        await query(
          'UPDATE editorial.app_approval SET revoked_at=now() WHERE revision_hash=$1 AND revoked_at IS NULL',
          [hash],
        );
      await log(
        query,
        actor,
        input.action === 'approve' ? 'app_approved' : 'app_approval_revoked',
        { revisionHash: hash },
      );
      await query('INSERT INTO editorial.release_receipt VALUES($1,$2,$3)', [
        actor,
        input.requestId,
        bodyHash,
      ]);
    });
    return { saved: true };
  }
  async prepare(authId: string, verified: boolean, value: unknown) {
    const input = releaseInput(value, ['requestId', 'revisions']);
    if (
      !Array.isArray(input.revisions) ||
      input.revisions.length < 1 ||
      input.revisions.length > 100 ||
      input.revisions.some((h) => !isRevisionHash(h)) ||
      new Set(input.revisions).size !== input.revisions.length
    )
      throw Error('invalid_request');
    const hashes = (input.revisions as string[]).slice().sort();
    return this.transaction(async (query) => {
      const actor = await admin(query, authId, verified);
      await query('SELECT editorial.lock_catalog_head()');
      const entries: PublicTranslation[] = [];
      for (const hash of hashes) {
        const row = await current(query, hash);
        assertEligible(row);
        entries.push(publicEntry(row));
      }
      const prior = (
        await query(
          'SELECT * FROM editorial.export_batch WHERE actor_id=$1 AND request_id=$2',
          [actor, input.requestId],
        )
      )[0];
      if (prior) {
        if (revisionHash((prior.manifest as PublicBatch).entries) !== revisionHash(entries))
          throw Error('release_conflict');
        return prior;
      }
      const manifest: PublicBatch = {
        format: 'openmedtalk.editorial-batch.v1',
        id: randomUUID(),
        entries,
      };
      if (Buffer.byteLength(JSON.stringify(manifest, null, 2) + '\n') > 900_000)
        throw Error('invalid_request');
      const batch = (
        await query(
          'INSERT INTO editorial.export_batch(id,actor_id,request_id,digest,manifest) VALUES($1,$2,$3,$4,$5::jsonb) RETURNING *',
          [
            manifest.id,
            actor,
            input.requestId,
            revisionHash(manifest),
            JSON.stringify(manifest),
          ],
        )
      )[0]!;
      await log(query, actor, 'export_prepared', {
        batchId: manifest.id,
        digest: batch.digest,
      });
      return batch;
    });
  }
  batches(authId: string) {
    return this.query(
      `SELECT id,digest,status,pull_request,created_at,jsonb_array_length(manifest->'entries') AS entries FROM editorial.export_batch WHERE EXISTS(
      SELECT 1 FROM editorial.contributor a WHERE a.auth_user_id=$1 AND a.status='active' AND a.role='admin') ORDER BY created_at DESC,id LIMIT 30`,
      [authId],
    );
  }
  batch(authId: string, id: string) {
    if (!isBatchId(id)) throw Error('invalid_request');
    return this.query(
      `SELECT id,digest,status,pull_request,manifest FROM editorial.export_batch WHERE id=$2 AND EXISTS(
      SELECT 1 FROM editorial.contributor a WHERE a.auth_user_id=$1 AND a.status='active' AND a.role='admin')`,
      [authId, id],
    );
  }
  async publish(authId: string, verified: boolean, id: string, publish: PublishBatch) {
    if (!isBatchId(id)) throw Error('invalid_request');
    return this.transaction(async (query) => {
      const actor = await admin(query, authId, verified);
      await query('SELECT editorial.lock_catalog_head()');
      const batch = (
        await query('SELECT * FROM editorial.export_batch WHERE id=$1 FOR UPDATE', [id])
      )[0];
      if (!batch) throw Error('invalid_request');
      const manifest = batch.manifest as PublicBatch;
      try {
        if (revisionHash(manifest) !== batch.digest) throw Error('release_conflict');
        for (const entry of manifest.entries) {
          const row = await current(query, entry.revisionHash);
          assertEligible(row);
          if (revisionHash(publicEntry(row)) !== revisionHash(entry))
            throw Error('release_conflict');
        }
      } catch (error) {
        if (!(error instanceof Error) || error.message !== 'release_conflict') throw error;
        await query(
          "UPDATE editorial.export_batch SET status='blocked',updated_at=now() WHERE id=$1",
          [id],
        );
        await log(query, actor, 'export_blocked', { batchId: id });
        return { ...batch, status: 'blocked' };
      }
      if (['open', 'merged', 'closed'].includes(String(batch.status))) return batch;
      let pr: PublishedPullRequest;
      try {
        pr = await publish(manifest, String(batch.digest));
        if (pr.manifestDigest !== batch.digest) throw Error('release_conflict');
      } catch {
        await query(
          "UPDATE editorial.export_batch SET status='failed',updated_at=now() WHERE id=$1",
          [id],
        );
        return { ...batch, status: 'failed' };
      }
      await query(
        'UPDATE editorial.export_batch SET status=$2,pull_request=$3::jsonb,updated_at=now() WHERE id=$1',
        [id, pr.state, JSON.stringify(pr)],
      );
      await log(query, actor, 'export_published', { batchId: id, pullRequest: pr.number });
      return { ...batch, status: pr.state, pull_request: pr };
    });
  }
  async publicStatus(id: string, digest: string) {
    if (!isBatchId(id) || !isRevisionHash(digest)) return null;
    // One SQL snapshot: no contributor, note, source text or draft manifest leaves this endpoint.
    const row = (
      await this.query(
        `SELECT b.digest,b.pull_request->>'state' AS pr_state,b.status IN ('open','merged') AND b.pull_request->>'manifestDigest'=b.digest AND NOT EXISTS(
      SELECT 1 FROM jsonb_array_elements(b.manifest->'entries') entry WHERE NOT EXISTS(
        SELECT 1 FROM (${selection}) current WHERE current.revision_hash=entry->>'revisionHash'
          AND current.source_hash=entry->>'sourceHash' AND current.locale=entry->>'locale' AND current.item_id=entry->>'itemId'
          AND current.reviewed AND current.included AND NOT current.disputed)) AS eligible
      FROM editorial.export_batch b WHERE b.id=$1 AND b.digest=$2 AND b.pull_request IS NOT NULL`,
        [id, digest],
      )
    )[0];
    return row
      ? {
          digest: String(row.digest),
          eligible: row.eligible === true,
          pullRequestState: String(row.pr_state),
        }
      : null;
  }
  async sync(
    authId: string,
    verified: boolean,
    id: string,
    lookup: (
      number: number,
      batch: PublicBatch,
      digest: string,
      previous: PublishedPullRequest,
    ) => Promise<PublishedPullRequest>,
  ) {
    if (!isBatchId(id)) throw Error('invalid_request');
    return this.transaction(async (query) => {
      const actor = await admin(query, authId, verified);
      await query('SELECT editorial.lock_catalog_head()');
      const batch = (
        await query('SELECT * FROM editorial.export_batch WHERE id=$1 FOR UPDATE', [id])
      )[0];
      if (!batch?.pull_request) throw Error('invalid_request');
      const manifest = batch.manifest as PublicBatch,
        previous = batch.pull_request as PublishedPullRequest;
      let pr: PublishedPullRequest;
      try {
        pr = await lookup(previous.number, manifest, String(batch.digest), previous);
      } catch {
        await query(
          "UPDATE editorial.export_batch SET status='blocked',updated_at=now() WHERE id=$1",
          [id],
        );
        await log(query, actor, 'export_blocked', { batchId: id });
        return { ...batch, status: 'blocked' };
      }
      let status: string = pr.state;
      try {
        if (revisionHash(manifest) !== batch.digest || pr.manifestDigest !== batch.digest)
          throw Error('release_conflict');
        for (const entry of manifest.entries) {
          const row = await current(query, entry.revisionHash);
          assertEligible(row);
          if (revisionHash(publicEntry(row)) !== revisionHash(entry))
            throw Error('release_conflict');
        }
      } catch (error) {
        if (!(error instanceof Error) || error.message !== 'release_conflict') throw error;
        status = 'blocked';
      }
      await query(
        'UPDATE editorial.export_batch SET status=$2,pull_request=$3::jsonb,updated_at=now() WHERE id=$1',
        [id, status, JSON.stringify(pr)],
      );
      if (status !== batch.status || revisionHash(pr) !== revisionHash(previous))
        await log(query, actor, 'export_synced', {
          batchId: id,
          status,
          pullRequest: pr.number,
        });
      return { ...batch, status, pull_request: pr };
    });
  }
}
