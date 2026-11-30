import { getIdentity } from '../../../../src/server/auth';
import { profiles } from '../../../../src/server/profiles';
import { releases, githubPublisher, githubConfigured } from '../../../../src/server/releases';
import { checkOrigin, failure, json, readBody } from '../../../../src/server/http';
import { isBatchId } from '../../../../../../packages/editorial/release-input';
export const maxDuration = 60;
async function admin() {
  const user = await getIdentity();
  if (!user || !user.emailVerified) throw Error('forbidden');
  const profile = await profiles().get(user.id);
  if (profile?.role !== 'admin' || profile.status !== 'active') throw Error('forbidden');
  return user;
}
export async function GET(request: Request) {
  try {
    const user = await admin(),
      params = new URL(request.url).searchParams,
      batch = params.get('batch');
    if (batch !== null)
      return json({ batch: (await releases().batch(user.id, batch))[0] ?? null });
    const after = params.get('after') ?? '';
    if (!/^[-a-zA-Z0-9_:]{0,120}$/.test(after)) throw Error('invalid_request');
    const [items, batches] = await Promise.all([
      releases().list(user.id, after),
      releases().batches(user.id),
    ]);
    return json({ items, batches, configured: githubConfigured() });
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const user = await admin();
    await profiles().consume(user.id, 'access', 15);
    const body = await readBody(request),
      store = releases();
    if (body.action === 'approve' || body.action === 'revoke')
      return json(await store.approval(user.id, true, body));
    if (body.action === 'prepare') {
      const { action: _, ...input } = body;
      void _;
      const batch = await store.prepare(user.id, true, input);
      return json({
        id: batch.id,
        digest: batch.digest,
        manifest: batch.manifest,
        status: batch.status,
      });
    }
    if (
      !['publish', 'sync'].includes(String(body.action)) ||
      Object.keys(body).some((k) => !['action', 'batchId'].includes(k)) ||
      !isBatchId(body.batchId)
    )
      throw Error('invalid_request');
    const publisher = githubPublisher();
    return json(
      body.action === 'publish'
        ? await store.publish(user.id, true, body.batchId, (batch, digest) =>
            publisher.publish(batch, digest),
          )
        : await store.sync(user.id, true, body.batchId, (number, batch, digest, previous) =>
            publisher.status(number, batch, digest, previous),
          ),
    );
  } catch (error) {
    return failure(error);
  }
}
