import 'server-only';
import { neon } from '@neondatabase/serverless';
import { ReviewerBoard } from '../../../../packages/editorial/reviewer-board';
import { ContributorStore } from '../../../../packages/editorial/contributor-store';
import type { Query } from '../../../../packages/editorial/profile-store';
function query(): Query {
  const url = process.env.DATABASE_URL;
  if (!url) throw Error('database_unavailable');
  const sql = neon(url);
  return async (q, p = []) => sql.query(q, p) as Promise<Record<string, unknown>[]>;
}
export const reviewerBoard = () => new ReviewerBoard(query());
export const contributors = () => new ContributorStore(query());
