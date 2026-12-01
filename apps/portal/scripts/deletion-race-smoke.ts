import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Pool, neonConfig } from '@neondatabase/serverless';
import {
  ProfileStore,
  type Query,
  type Transaction,
} from '../../../packages/editorial/profile-store';

async function main() {
  // Development-only fixtures have no Auth identity or public credit.
  neonConfig.webSocketConstructor = WebSocket;
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const writer = await pool.connect();
  const deleting = await pool.connect();
  const reader = await pool.connect();
  const actor = `race-admin-${randomUUID()}`;
  const target = `race-user-${randomUUID()}`;
  const query: Query = async (q, p) => (await deleting.query(q, p)).rows;
  const transaction: Transaction = async (statements) => {
    await deleting.query('BEGIN ISOLATION LEVEL READ COMMITTED');
    try {
      const results = [];
      for (const { statement, values } of statements)
        results.push((await deleting.query(statement, values)).rows);
      await deleting.query('COMMIT');
      return results;
    } catch (error) {
      await deleting.query('ROLLBACK');
      throw error;
    }
  };
  const store = new ProfileStore(query, transaction);
  try {
    await writer.query(
      "INSERT INTO editorial.contributor(auth_user_id,role) VALUES ($1,'admin'),($2,'user')",
      [actor, target],
    );
    const targetRow = (
      await writer.query('SELECT id FROM editorial.contributor WHERE auth_user_id=$1', [target])
    ).rows[0];
    await writer.query('BEGIN');
    await writer.query(
      "UPDATE editorial.contributor SET role='reviewer',version=version+1 WHERE id=$1",
      [targetRow.id],
    );
    await writer.query(
      "INSERT INTO editorial.reviewer_grant(contributor_id,language,granted_by) SELECT $1,'ar',id FROM editorial.contributor WHERE auth_user_id=$2",
      [targetRow.id, actor],
    );
    const pid = (await deleting.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
    const requested = store.beginDeletion(target);
    let blocked = false;
    for (let attempt = 0; attempt < 100; attempt++) {
      const state = (
        await reader.query('SELECT wait_event_type FROM pg_stat_activity WHERE pid=$1', [pid])
      ).rows[0];
      if (state?.wait_event_type === 'Lock') {
        blocked = true;
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    assert.equal(blocked, true, 'Deletion must wait for the concurrent grant transaction');
    await writer.query('COMMIT');
    await requested;
    assert.deepEqual(
      await store.grants(targetRow.id),
      [],
      'No grant may survive the deletion request',
    );
    assert.equal((await store.get(target))?.status, 'deleting');
    console.log('PASS: concurrent reviewer grant cannot survive account deletion');
  } finally {
    await writer.query('ROLLBACK');
    await reader.query(
      'DELETE FROM editorial.reviewer_grant WHERE contributor_id IN (SELECT id FROM editorial.contributor WHERE auth_user_id IN ($1,$2))',
      [actor, target],
    );
    await reader.query(
      "UPDATE editorial.contributor SET status='deleted',auth_user_id=NULL,role='user' WHERE auth_user_id IN ($1,$2)",
      [actor, target],
    );
    writer.release();
    deleting.release();
    reader.release();
    await pool.end();
  }
}
void main();
