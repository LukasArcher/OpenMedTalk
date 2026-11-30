import { getIdentity } from '../../../../src/server/auth';
import { profiles } from '../../../../src/server/profiles';
import { contributors } from '../../../../src/server/reviewer-board';
import { checkOrigin, failure, json, readBody } from '../../../../src/server/http';
export async function PUT(request: Request) {
  try {
    checkOrigin(request);
    const user = await getIdentity();
    if (!user || !user.emailVerified) return json({ error: 'forbidden' }, 403);
    const actor = await profiles().get(user.id);
    if (actor?.role !== 'admin' || actor.status !== 'active')
      return json({ error: 'forbidden' }, 403);
    await profiles().consume(user.id, 'access', 30);
    const body = await readBody(request);
    if (
      Object.keys(body).some((k) => !['id', 'featured', 'version'].includes(k)) ||
      typeof body.id !== 'string' ||
      typeof body.featured !== 'boolean' ||
      !Number.isSafeInteger(body.version)
    )
      throw Error('invalid_request');
    await contributors().feature(user.id, body.id, body.featured, Number(body.version));
    return json({ saved: true });
  } catch (error) {
    return failure(error);
  }
}
