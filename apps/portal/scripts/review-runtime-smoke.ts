import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { neon } from '@neondatabase/serverless';
import { reviews } from '../src/server/reviews';
import { profiles } from '../src/server/profiles';
async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw Error('DATABASE_URL required');
  const sql = neon(url),
    authId = `review-runtime-smoke-${randomUUID()}`;
  const rows = await sql.query(
    `INSERT INTO editorial.contributor(auth_user_id,completed,languages) VALUES ($1,true,'[{"language":"ar","proficiency":"native"}]') RETURNING id`,
    [authId],
  );
  const contributorId = rows[0]!.id;
  try {
    const task = await reviews().task(authId, 'ar', 'intro_001');
    assert.ok(task);
    const input = {
      requestId: randomUUID(),
      itemId: 'intro_001',
      locale: 'ar',
      sourceHash: task.source_hash,
      expectedHash: task.revision_hash,
      sourceLanguage: 'en',
      understandsSource: true,
      action: 'propose',
      edits: {},
    };
    // These requests intentionally fail before any real translation, vote or approval is created.
    await assert.rejects(
      reviews().act(authId, true, { ...input, sourceHash: '0'.repeat(64) }),
      /review_conflict/,
    );
    await assert.rejects(reviews().act(authId, true, input), /invalid_translation/);
    const count = await sql.query(
      `SELECT (SELECT count(*) FROM editorial.review_vote WHERE contributor_id=$1) AS votes,
      (SELECT count(*) FROM editorial.translation_revision WHERE author_id=$1) AS proposals,
      (SELECT count(*) FROM editorial.review_receipt WHERE contributor_id=$1) AS receipts`,
      [contributorId],
    );
    assert.equal(
      Number(count[0]!.votes) + Number(count[0]!.proposals) + Number(count[0]!.receipts),
      0,
    );
    console.log(
      'PASS: live runtime transaction, exact-source rejection, invalid-draft rollback; no clinical decisions created',
    );
  } finally {
    await profiles().beginDeletion(authId);
    await profiles().finishDeletion(authId);
  }
}
void main();
