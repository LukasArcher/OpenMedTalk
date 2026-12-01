import 'server-only';
import { neon } from '@neondatabase/serverless';
import { CatalogStore } from '../../../../packages/editorial/catalog-store';
export function catalogStore() {
  const url = process.env.DATABASE_URL;
  if (!url) throw Error('database_unavailable');
  const sql = neon(url);
  return new CatalogStore(
    async (q, p = []) => sql.query(q, p) as Promise<Record<string, unknown>[]>,
  );
}
