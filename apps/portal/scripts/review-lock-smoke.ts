import { neon, Pool, neonConfig, type PoolClient } from '@neondatabase/serverless';
import { randomUUID } from 'node:crypto';
import { ReviewStore, type ReviewTransaction } from '../../../packages/editorial/review-store';
import { ProfileStore, type Query } from '../../../packages/editorial/profile-store';
import { setTimeout as delay } from 'node:timers/promises';
let phase = 'configuration';
async function main() {
  if (process.env.APP_ORIGIN !== 'http://localhost:3000' || !process.env.DATABASE_URL)
    throw Error();
  const sql = neon(process.env.DATABASE_URL),
    query: Query = async (q, p = []) => sql.query(q, p) as Promise<Record<string, unknown>[]>;
  const profiles = new ProfileStore(
    query,
    async (statements) =>
      sql.transaction(statements.map((s) => sql.query(s.statement, s.values))) as Promise<
        Record<string, unknown>[][]
      >,
  );
  const ids = [`smoke-review-lock-${randomUUID()}`, `smoke-review-lock-${randomUUID()}`];
  neonConfig.webSocketConstructor = WebSocket;
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 3 });
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  try {
    phase = 'fixture profiles';
    for (const id of ids) {
      await profiles.ensure(id);
      await profiles.save(
        id,
        {
          interfaceLanguage: 'en',
          profession: 'Synthetic locking fixture',
          publicCredit: false,
          displayName: '',
          languages: [{ language: 'ar', proficiency: 'native' }],
        },
        0,
      );
    }
    const counts = async () =>
      query(
        "SELECT (SELECT count(*) FROM editorial.review_vote) AS votes,(SELECT count(*) FROM editorial.review_approval) AS approvals,(SELECT count(*) FROM editorial.translation_revision WHERE origin='human') AS proposals",
      );
    const before = JSON.stringify(await counts());
    const a = await pool.connect(),
      b = await pool.connect();
    try {
      let pid = 0;
      let held: () => void = () => {},
        started: () => void = () => {};
      const locked = new Promise<void>((resolve) => {
          held = resolve;
        }),
        entered = new Promise<void>((resolve) => {
          started = resolve;
        });
      const transaction =
        (client: PoolClient, first: boolean): ReviewTransaction =>
        async (work) => {
          await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
          if (!first) pid = (await client.query('SELECT pg_backend_pid() AS id')).rows[0].id;
          try {
            const result = await work(async (q, p) => {
              if (!first && q.includes('INSERT INTO editorial.review_state')) started();
              const rows = (await client.query(q, p)).rows;
              if (
                first &&
                q.includes('FROM editorial.review_state') &&
                q.includes('FOR UPDATE')
              ) {
                held();
                await gate;
              }
              return rows;
            });
            await client.query('COMMIT');
            return result;
          } catch (error) {
            await client.query('ROLLBACK');
            throw error;
          }
        };
      const storeA = new ReviewStore(query, transaction(a, true)),
        storeB = new ReviewStore(query, transaction(b, false));
      phase = 'task lookup';
      const task = await storeA.next(ids[0]!, 'ar');
      if (!task) throw Error();
      const input = {
        action: 'propose',
        itemId: task.item_id,
        locale: 'ar',
        sourceHash: task.source_hash,
        expectedHash: task.revision_hash,
        sourceLanguage: 'en',
        understandsSource: true,
        edits: {},
      };
      const runA = storeA.act(ids[0]!, true, { ...input, requestId: randomUUID() }).then(
        () => '',
        (error) => (error instanceof Error ? error.message : 'unknown'),
      );
      phase = 'first lock';
      await Promise.race([
        locked,
        delay(10_000).then(() => {
          throw Error();
        }),
      ]);
      const runB = storeB.act(ids[1]!, true, { ...input, requestId: randomUUID() }).then(
        () => '',
        (error) => (error instanceof Error ? error.message : 'unknown'),
      );
      phase = 'second entry';
      await Promise.race([
        entered,
        delay(10_000).then(() => {
          throw Error();
        }),
      ]);
      let waiting = false;
      for (let attempt = 0; attempt < 20 && !waiting; attempt++) {
        const state = await pool.query(
          "SELECT wait_event_type='Lock' AS waiting FROM pg_stat_activity WHERE pid=$1",
          [pid],
        );
        waiting = state.rows[0]?.waiting === true;
        if (!waiting) await delay(100);
      }
      phase = 'rollback results';
      release();
      const results = await Promise.all([runA, runB]);
      if (
        !waiting ||
        results.some((result) => result !== 'invalid_translation') ||
        before !== JSON.stringify(await counts())
      )
        throw Error();
    } finally {
      release();
      a.release();
      b.release();
    }
  } finally {
    release();
    await pool.end();
    for (const id of ids)
      if (await profiles.get(id)) {
        await profiles.beginDeletion(id);
        await profiles.finishDeletion(id);
      }
  }
  console.log(
    'PASS: two real runtime transactions serialized on one review task and rolled back invalid drafts; clinical decisions unchanged',
  );
}
main().catch(() => {
  console.error(
    `Review lock verification failed at ${phase}; no clinical decisions were requested`,
  );
  process.exitCode = 1;
});
