import { createPrivateKey, sign } from 'node:crypto';
import { revisionHash } from './revision-hash';
import type { PublicBatch, PublishedPullRequest } from './release-types';
import { verifyHead, verifyPullRequest } from './github-verify';
interface Repository {
  owner: string;
  repository: string;
  base: string;
}
class GitHubError extends Error {
  constructor(readonly status: number) {
    super('export_unavailable');
  }
}
export class GitHubPublisher {
  private readonly root: string;
  constructor(
    private readonly config: Repository,
    private readonly token: () => Promise<string>,
    private readonly transport: typeof fetch = fetch,
  ) {
    if (
      !/^[a-zA-Z0-9-]+$/.test(config.owner) ||
      !/^[-a-zA-Z0-9_.]+$/.test(config.repository) ||
      !/^[-a-zA-Z0-9_/]+$/.test(config.base) ||
      config.base.includes('..')
    )
      throw Error('export_unavailable');
    this.root = `https://api.github.com/repos/${config.owner}/${config.repository}`;
  }
  private async request(
    path: string,
    token: string,
    method = 'GET',
    body?: unknown,
    signal?: AbortSignal,
  ): Promise<Record<string, unknown> | Record<string, unknown>[]> {
    const response = await this.transport(this.root + path, {
      method,
      redirect: 'error',
      signal: signal ?? AbortSignal.timeout(10_000),
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2026-03-10',
        'Content-Type': 'application/json',
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (!response.ok) throw new GitHubError(response.status);
    return response.json();
  }
  async status(
    number: number,
    batch: PublicBatch,
    digest: string,
    expected: PublishedPullRequest,
  ): Promise<PublishedPullRequest> {
    if (!Number.isSafeInteger(number) || number < 1) throw Error('invalid_request');
    const token = await this.token(),
      signal = AbortSignal.timeout(45_000),
      request = (path: string) => this.request(path, token, 'GET', undefined, signal);
    return verifyPullRequest(
      request,
      (await request(`/pulls/${number}`)) as Record<string, unknown>,
      batch,
      digest,
      this.config,
      expected,
    );
  }
  async publish(batch: PublicBatch, digest: string): Promise<PublishedPullRequest> {
    if (
      revisionHash(batch) !== digest ||
      !/^[-a-f0-9]{36}$/.test(batch.id) ||
      Buffer.byteLength(JSON.stringify(batch, null, 2) + '\n') > 900_000
    )
      throw Error('invalid_request');
    const token = await this.token(),
      signal = AbortSignal.timeout(45_000);
    const branch = `codex/translations/${batch.id}`,
      path = `editorial/approved/${batch.id}.json`;
    const request = (path: string) => this.request(path, token, 'GET', undefined, signal);
    const existing = (await this.request(
      `/pulls?state=all&head=${encodeURIComponent(this.config.owner + ':' + branch)}&per_page=10`,
      token,
      'GET',
      undefined,
      signal,
    )) as Record<string, unknown>[];
    if (existing.length)
      return verifyPullRequest(request, existing[0]!, batch, digest, this.config);
    const ref = (await this.request(
      `/git/ref/heads/${this.config.base}`,
      token,
      'GET',
      undefined,
      signal,
    )) as { object: { sha: string } };
    const base = (await this.request(
      `/git/commits/${ref.object.sha}`,
      token,
      'GET',
      undefined,
      signal,
    )) as { tree: { sha: string } };
    const tree = (await this.request(
      '/git/trees',
      token,
      'POST',
      {
        base_tree: base.tree.sha,
        tree: [
          {
            path,
            mode: '100644',
            type: 'blob',
            content: JSON.stringify(batch, null, 2) + '\n',
          },
        ],
      },
      signal,
    )) as { sha: string };
    const commit = (await this.request(
      '/git/commits',
      token,
      'POST',
      {
        message: `Review translation batch ${batch.id}`,
        tree: tree.sha,
        parents: [ref.object.sha],
      },
      signal,
    )) as { sha: string };
    let expectedHead = commit.sha;
    try {
      await this.request(
        '/git/refs',
        token,
        'POST',
        { ref: `refs/heads/${branch}`, sha: commit.sha },
        signal,
      );
    } catch (error) {
      if (!(error instanceof GitHubError) || error.status !== 422) throw error;
      const existingRef = (await request(`/git/ref/heads/${branch}`)) as {
        object: { sha: string };
      };
      expectedHead = existingRef.object.sha;
      await verifyHead(request, batch, digest, expectedHead, ref.object.sha);
    }
    const pr = (await this.request(
      '/pulls',
      token,
      'POST',
      {
        title: `Translation batch ${batch.id}`,
        head: branch,
        base: this.config.base,
        draft: true,
        body: `This batch contains ${batch.entries.length} editorially reviewed translation bundles with separate Admin inclusion approval.\n\nManifest SHA-256: ${digest}\n\nCheck the portal's current batch status and this diff before merge. Editorial approval is not clinical validation. Merging this PR does not release an app update.\n\nOnly translation bundles and opaque version references are exported; contributor identities, profiles, votes and private notes are excluded.`,
      },
      signal,
    )) as Record<string, unknown>;
    try {
      const verified = await verifyPullRequest(request, pr, batch, digest, this.config);
      if (verified.headSha !== expectedHead) throw Error('release_conflict');
      return verified;
    } catch (error) {
      if (Number.isSafeInteger(Number(pr.number)))
        await this.request(`/pulls/${pr.number}`, token, 'PATCH', { state: 'closed' }, signal);
      throw error;
    }
  }
}
export async function installationToken(
  config: { appId: string; installationId: string; privateKey: string; repository: string },
  transport: typeof fetch = fetch,
) {
  if (
    !/^\d+$/.test(config.appId) ||
    !/^\d+$/.test(config.installationId) ||
    !/^[-a-zA-Z0-9_.]+$/.test(config.repository)
  )
    throw Error('export_unavailable');
  const now = Math.floor(Date.now() / 1000),
    encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const message = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode({ iat: now - 60, exp: now + 540, iss: config.appId })}`;
  const signature = sign(
    'RSA-SHA256',
    Buffer.from(message),
    createPrivateKey(config.privateKey.replace(/\\n/g, '\n')),
  ).toString('base64url');
  const response = await transport(
    `https://api.github.com/app/installations/${config.installationId}/access_tokens`,
    {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${message}.${signature}`,
        'X-GitHub-Api-Version': '2026-03-10',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        repositories: [config.repository],
        permissions: { contents: 'write', pull_requests: 'write' },
      }),
    },
  );
  if (!response.ok) throw Error('export_unavailable');
  const data = (await response.json()) as { token?: string };
  if (!data.token) throw Error('export_unavailable');
  return data.token;
}
