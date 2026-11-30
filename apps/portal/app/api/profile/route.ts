import { getIdentity } from '../../../src/server/auth';
import { profiles } from '../../../src/server/profiles';
import { checkOrigin, failure, json, readBody } from '../../../src/server/http';

export async function GET() {
  try {
    const user = await getIdentity();
    if (!user) return json({ error: 'unauthorized' }, 401);
    if (!user.emailVerified) return json({ error: 'email_unverified' }, 403);
    const store = profiles();
    const profile = await store.ensure(user.id);
    return json({ profile, grants: await store.grants(profile.id) });
  } catch (error) {
    return failure(error);
  }
}
export async function PUT(request: Request) {
  try {
    checkOrigin(request);
    const user = await getIdentity();
    if (!user) return json({ error: 'unauthorized' }, 401);
    if (!user.emailVerified) return json({ error: 'email_unverified' }, 403);
    const body = await readBody(request);
    if (
      !Number.isSafeInteger(body.version) ||
      Number(body.version) < 0 ||
      Object.keys(body).some((k) => !['profile', 'version'].includes(k))
    )
      throw Error('invalid_request');
    await profiles().ensure(user.id);
    await profiles().consume(user.id,'profile',30);
    return json({ profile: await profiles().save(user.id, body.profile, Number(body.version)) });
  } catch (error) {
    return failure(error);
  }
}
