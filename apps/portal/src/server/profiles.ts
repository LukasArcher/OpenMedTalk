import 'server-only';
import { neon } from '@neondatabase/serverless';
import { ProfileStore } from '../../../../packages/editorial/profile-store';

export function profiles() {
  const url = process.env.DATABASE_URL;
  if (!url) throw Error('database_unavailable');
  const sql = neon(url);
  return new ProfileStore(
    async (q, p = []) => sql.query(q, p) as Promise<Record<string, unknown>[]>,
    async (statements) =>
      sql.transaction(
        statements.map(({ statement, values }) => sql.query(statement, values)),
        { isolationLevel: 'ReadCommitted' },
      ) as Promise<Record<string, unknown>[][]>,
  );
}
