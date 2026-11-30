import 'server-only';
import { Pool, neonConfig } from '@neondatabase/serverless';
import type { ReviewTransaction } from '../../../../packages/editorial/review-store';
export function editorialTransaction(url: string): ReviewTransaction {
  return async (work) => {
    neonConfig.webSocketConstructor = WebSocket;
    const pool = new Pool({ connectionString: url });
    try {
      const client = await pool.connect();
      try {
        await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
        await client.query("SET LOCAL statement_timeout='55s'");
        const result = await work(async (q, p) => (await client.query(q, p)).rows);
        await client.query('COMMIT');
        return result;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    } finally {
      await pool.end();
    }
  };
}
