import type { EditorialOverrides } from '../../packages/translations/editorial';
const trustedOrigins = new Set(['https://openmedtalk.com', 'https://www.openmedtalk.com']);
export async function verifyLiveOverrides(
  overrides: EditorialOverrides,
  transport: typeof fetch = fetch,
  origin = process.env.EDITORIAL_PORTAL_ORIGIN ?? 'https://openmedtalk.com',
) {
  if (!trustedOrigins.has(origin)) throw Error('Untrusted editorial portal origin');
  const batches = new Map<string, string>();
  for (const entries of Object.values(overrides.items))
    for (const entry of Object.values(entries)) {
      if (batches.has(entry.batchId) && batches.get(entry.batchId) !== entry.batchDigest)
        throw Error('Invalid batch digest');
      batches.set(entry.batchId, entry.batchDigest);
    }
  for (const [id, digest] of batches) {
    const response = await transport(`${origin}/api/exports/${id}?digest=${digest}`, {
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
      cache: 'no-store',
    });
    if (!response.ok) throw Error('Live app approval unavailable');
    const status = (await response.json()) as {
      digest?: string;
      eligible?: boolean;
      pullRequestState?: string;
    };
    if (
      status.digest !== digest ||
      status.eligible !== true ||
      status.pullRequestState !== 'merged'
    )
      throw Error('Current Admin approval and a verified merged PR are required');
  }
}
