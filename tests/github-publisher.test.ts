import { it, expect } from 'vitest';
import { GitHubPublisher } from '../packages/editorial/github-publisher';
import type { PublicBatch } from '../packages/editorial/release-types';
import { revisionHash } from '../packages/editorial/revision-hash';
const batch: PublicBatch = {
  format: 'openmedtalk.editorial-batch.v1',
  id: '11111111-1111-4111-8111-111111111111',
  entries: [],
};
const validPR = () => ({
  number: 1,
  html_url: 'https://github.com/example/repo/pull/1',
  state: 'open',
  merged_at: null,
  head: {
    sha: 'd'.repeat(40),
    ref: `codex/translations/${batch.id}`,
    repo: { full_name: 'example/repo' },
  },
  base: { sha: 'a'.repeat(40), ref: 'main', repo: { full_name: 'example/repo' } },
});
it('creates one deterministic branch/PR with only the immutable batch file and no merge endpoint', async () => {
  const calls: { url: string; method: string; body: Record<string, unknown> }[] = [];
  let exists = false;
  const transport: typeof fetch = async (url, init) => {
    const path = new URL(String(url)).pathname,
      method = init?.method ?? 'GET',
      body = JSON.parse(String(init?.body ?? '{}'));
    calls.push({ url: path, method, body });
    let data: unknown = {};
    if (path.endsWith('/pulls') && method === 'GET') data = exists ? [validPR()] : [];
    else if (path.includes('/contents/'))
      data = {
        encoding: 'base64',
        content: Buffer.from(JSON.stringify(batch, null, 2) + '\n').toString('base64'),
      };
    else if (path.endsWith('/git/ref/heads/main')) data = { object: { sha: 'a'.repeat(40) } };
    else if (path.endsWith('/git/commits/' + 'a'.repeat(40)))
      data = { tree: { sha: 'b'.repeat(40) } };
    else if (path.endsWith('/git/commits/' + 'd'.repeat(40)))
      data = { parents: [{ sha: 'a'.repeat(40) }] };
    else if (path.includes('/compare/'))
      data = {
        total_commits: 1,
        files: [{ filename: `editorial/approved/${batch.id}.json`, status: 'added' }],
      };
    else if (path.endsWith('/git/trees')) data = { sha: 'c'.repeat(40) };
    else if (path.endsWith('/git/commits')) data = { sha: 'd'.repeat(40) };
    else if (path.endsWith('/pulls') && method === 'POST') {
      exists = true;
      data = validPR();
    }
    return Response.json(data);
  };
  const publisher = new GitHubPublisher(
    { owner: 'example', repository: 'repo', base: 'main' },
    async () => 'synthetic-test-token',
    transport,
  );
  await publisher.publish(batch, revisionHash(batch));
  await publisher.publish(batch, revisionHash(batch));
  expect(calls.filter((c) => c.method === 'POST' && c.url.endsWith('/pulls'))).toHaveLength(1);
  const tree = calls.find((c) => c.url.endsWith('/git/trees'))!;
  expect(tree.body.tree).toEqual([
    {
      path: `editorial/approved/${batch.id}.json`,
      mode: '100644',
      type: 'blob',
      content: JSON.stringify(batch, null, 2) + '\n',
    },
  ]);
  expect(calls.filter((c) => c.method === 'PATCH' || c.url.endsWith('/merge'))).toEqual([]);
  const ref = calls.find((c) => c.url.endsWith('/git/refs'))!;
  expect(ref.body.ref).toBe(`refs/heads/codex/translations/${batch.id}`);
});
it('rejects changed immutable heads, extra files and a substituted merged artifact', async () => {
  for (const variant of ['extra', 'head', 'merge', 'noncanonical']) {
    const pr = {
      ...validPR(),
      ...(variant === 'merge' ? { merged: true, merge_commit_sha: 'e'.repeat(40) } : {}),
    };
    const transport: typeof fetch = async (url) => {
      const path = new URL(String(url)).pathname;
      if (path.endsWith('/pulls/1')) return Response.json(pr);
      if (path.includes('/git/commits/'))
        return Response.json({ parents: [{ sha: 'a'.repeat(40) }] });
      if (path.includes('/compare/'))
        return Response.json({
          total_commits: 1,
          files: [
            { filename: `editorial/approved/${batch.id}.json`, status: 'added' },
            ...(variant === 'extra' ? [{ filename: 'unrelated.txt', status: 'added' }] : []),
          ],
        });
      const value =
        variant === 'merge' && String(url).includes('e'.repeat(40))
          ? { ...batch, entries: ['tampered'] }
          : batch;
      return Response.json({
        encoding: 'base64',
        content: Buffer.from(
          variant === 'noncanonical'
            ? JSON.stringify(value)
            : JSON.stringify(value, null, 2) + '\n',
        ).toString('base64'),
      });
    };
    const publisher = new GitHubPublisher(
      { owner: 'example', repository: 'repo', base: 'main' },
      async () => 'synthetic-test-token',
      transport,
    );
    await expect(
      publisher.status(1, batch, revisionHash(batch), {
        number: 1,
        url: 'https://github.com/example/repo/pull/1',
        headSha: (variant === 'head' ? 'f' : 'd').repeat(40),
        baseSha: 'a'.repeat(40),
        state: 'open',
        manifestDigest: revisionHash(batch),
      }),
    ).rejects.toThrow('release_conflict');
  }
});
it('rejects arbitrary repository destinations and follows no authentication redirects', async () => {
  expect(
    () =>
      new GitHubPublisher(
        { owner: '../other', repository: 'repo', base: 'main' },
        async () => '',
        fetch,
      ),
  ).toThrow('export_unavailable');
  let redirectMode = '';
  const publisher = new GitHubPublisher(
    { owner: 'example', repository: 'repo', base: 'main' },
    async () => 'synthetic-test-token',
    async (_url, init) => {
      redirectMode = String(init?.redirect);
      return new Response('', { status: 302, headers: { location: 'https://other.example' } });
    },
  );
  await expect(publisher.publish(batch, revisionHash(batch))).rejects.toThrow(
    'export_unavailable',
  );
  expect(redirectMode).toBe('error');
});
it('refuses an existing PR with a different base or additional changed files', async () => {
  const pr = {
    number: 1,
    html_url: 'https://github.com/example/repo/pull/1',
    state: 'open',
    head: {
      sha: 'd'.repeat(40),
      ref: `codex/translations/${batch.id}`,
      repo: { full_name: 'example/repo' },
    },
    base: { sha: 'a'.repeat(40), ref: 'other', repo: { full_name: 'example/repo' } },
  };
  const publisher = new GitHubPublisher(
    { owner: 'example', repository: 'repo', base: 'main' },
    async () => 'synthetic-test-token',
    async (url) =>
      Response.json(
        String(url).includes('/pulls?')
          ? [pr]
          : {
              encoding: 'base64',
              content: Buffer.from(JSON.stringify(batch)).toString('base64'),
            },
      ),
  );
  await expect(publisher.publish(batch, revisionHash(batch))).rejects.toThrow();
});
