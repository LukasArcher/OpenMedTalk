import 'server-only';
import { neon } from '@neondatabase/serverless';
import { ReleaseStore } from '../../../../packages/editorial/release-store';
import {
  GitHubPublisher,
  installationToken,
} from '../../../../packages/editorial/github-publisher';
import { editorialTransaction } from './editorial-transaction';
export function releases() {
  const url = process.env.DATABASE_URL;
  if (!url) throw Error('database_unavailable');
  const sql = neon(url);
  return new ReleaseStore(
    async (q, p = []) => sql.query(q, p) as Promise<Record<string, unknown>[]>,
    editorialTransaction(url),
  );
}
export function githubConfigured() {
  return [
    'GITHUB_APP_ID',
    'GITHUB_APP_INSTALLATION_ID',
    'GITHUB_APP_PRIVATE_KEY',
    'GITHUB_EXPORT_OWNER',
    'GITHUB_EXPORT_REPOSITORY',
    'GITHUB_EXPORT_BASE',
  ].every((key) => !!process.env[key]);
}
export function githubPublisher() {
  if (!githubConfigured()) throw Error('export_unavailable');
  const repository = process.env.GITHUB_EXPORT_REPOSITORY!;
  return new GitHubPublisher(
    {
      owner: process.env.GITHUB_EXPORT_OWNER!,
      repository,
      base: process.env.GITHUB_EXPORT_BASE!,
    },
    () =>
      installationToken({
        appId: process.env.GITHUB_APP_ID!,
        installationId: process.env.GITHUB_APP_INSTALLATION_ID!,
        privateKey: process.env.GITHUB_APP_PRIVATE_KEY!,
        repository,
      }),
  );
}
