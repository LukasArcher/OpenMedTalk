import { revisionHash } from './revision-hash';
import type { PublicBatch, PublishedPullRequest } from './release-types';
export type GitHubRequest = (
  path: string,
) => Promise<Record<string, unknown> | Record<string, unknown>[]>;
const sha = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);
export async function verifyHead(
  request: GitHubRequest,
  batch: PublicBatch,
  digest: string,
  headSha: string,
  targetSha: string,
  expectedBase?: string,
) {
  if (!sha(headSha) || !sha(targetSha)) throw Error('release_conflict');
  const commit = (await request(`/git/commits/${headSha}`)) as { parents: { sha: string }[] };
  if (
    !Array.isArray(commit.parents) ||
    commit.parents.length !== 1 ||
    !sha(commit.parents[0]?.sha)
  )
    throw Error('release_conflict');
  const baseSha = commit.parents[0]!.sha;
  if (expectedBase && baseSha !== expectedBase) throw Error('release_conflict');
  const comparison = (await request(`/compare/${baseSha}...${headSha}`)) as {
    files: { filename: string; status: string }[];
    total_commits: number;
  };
  const path = `editorial/approved/${batch.id}.json`;
  if (
    comparison.total_commits !== 1 ||
    comparison.files?.length !== 1 ||
    comparison.files[0]?.filename !== path ||
    comparison.files[0]?.status !== 'added'
  )
    throw Error('release_conflict');
  if (baseSha !== targetSha) {
    const ancestry = (await request(`/compare/${baseSha}...${targetSha}`)) as {
      status: string;
    };
    if (!['ahead', 'identical'].includes(ancestry.status)) throw Error('release_conflict');
  }
  await verifyManifest(request, path, headSha, digest);
  return baseSha;
}
async function verifyManifest(
  request: GitHubRequest,
  path: string,
  ref: string,
  digest: string,
) {
  const file = (await request(`/contents/${path}?ref=${ref}`)) as Record<string, unknown>;
  if (
    file.encoding !== 'base64' ||
    typeof file.content !== 'string' ||
    file.content.length > 1_500_000
  )
    throw Error('release_conflict');
  const text = Buffer.from(file.content, 'base64').toString('utf8'),
    parsed = JSON.parse(text);
  if (text !== JSON.stringify(parsed, null, 2) + '\n' || revisionHash(parsed) !== digest)
    throw Error('release_conflict');
}
export async function verifyPullRequest(
  request: GitHubRequest,
  pr: Record<string, unknown>,
  batch: PublicBatch,
  digest: string,
  config: { owner: string; repository: string; base: string },
  expected?: PublishedPullRequest,
): Promise<PublishedPullRequest> {
  const head = pr.head as { sha: string; ref: string; repo: { full_name: string } },
    base = pr.base as { sha: string; ref: string; repo: { full_name: string } };
  const repo = `${config.owner}/${config.repository}`,
    number = Number(pr.number);
  if (
    !Number.isSafeInteger(number) ||
    number < 1 ||
    pr.html_url !== `https://github.com/${repo}/pull/${number}` ||
    head?.repo?.full_name !== repo ||
    base?.repo?.full_name !== repo ||
    base.ref !== config.base ||
    head.ref !== `codex/translations/${batch.id}` ||
    (expected && head.sha !== expected.headSha)
  )
    throw Error('release_conflict');
  const baseSha = await verifyHead(
    request,
    batch,
    digest,
    head.sha,
    base.sha,
    expected?.baseSha,
  );
  const merged = !!pr.merged_at || pr.merged === true;
  if (merged) {
    if (!sha(pr.merge_commit_sha)) throw Error('release_conflict');
    await verifyManifest(
      request,
      `editorial/approved/${batch.id}.json`,
      pr.merge_commit_sha,
      digest,
    );
  }
  return {
    number,
    url: String(pr.html_url),
    headSha: head.sha,
    baseSha,
    state: merged ? 'merged' : pr.state === 'closed' ? 'closed' : 'open',
    manifestDigest: digest,
  };
}
