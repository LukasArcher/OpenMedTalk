import 'server-only';
import { neon, Pool, neonConfig } from '@neondatabase/serverless';
import { ReviewStore } from '../../../../packages/editorial/review-store';
export function reviews() {
  const url = process.env.DATABASE_URL;
  if (!url) throw Error('database_unavailable');
  const sql = neon(url);
  return new ReviewStore(
    async (q, p = []) => sql.query(q, p) as Promise<Record<string, unknown>[]>,
    async (work) => {
      neonConfig.webSocketConstructor = WebSocket;
      const pool = new Pool({ connectionString: url });
      try {
        const client = await pool.connect();
        try {
          await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
          const result = await work(async (q, p) => (await client.query(q, p)).rows);
          await client.query('COMMIT');
          return result;
        } catch(error) {await client.query('ROLLBACK');throw error;}
        finally {client.release();}
      } finally {
        await pool.end();
      }
    },
  );
}
