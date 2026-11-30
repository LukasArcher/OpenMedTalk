import { getIdentity } from '../../../../src/server/auth';
import { profiles } from '../../../../src/server/profiles';
import { checkOrigin, failure, json, readBody } from '../../../../src/server/http';
async function admin() {
  const user = await getIdentity();
  if (!user || !user.emailVerified) return null;
  const actor = await profiles().get(user.id);
  return actor?.role === 'admin' && actor.status === 'active' ? user : null;
}
export async function GET() {
  try {
    const user = await admin();
    return user
      ? json({ users: await profiles().users(user.id) })
      : json({ error: 'forbidden' }, 403);
  } catch (error) {
    return failure(error);
  }
}
export async function PUT(request: Request) {
  try {
    checkOrigin(request);
    const user = await admin();
    if (!user) return json({ error: 'forbidden' }, 403);
    const body = await readBody(request);
    await profiles().consume(user.id,'access',30);
    if (
      Object.keys(body).some((k) => !['id', 'languages', 'version'].includes(k)) ||
      !Number.isSafeInteger(body.version) || Number(body.version)<0 ||
      typeof body.id !== 'string' ||
      !/^[0-9a-f-]{36}$/i.test(body.id) ||
      !Array.isArray(body.languages) ||
      body.languages.some((l) => typeof l !== 'string')
    )
      throw Error('invalid_request');
    await profiles().setAccess(user.id, body.id, body.languages as string[], Number(body.version));
    return json({ saved: true });
  } catch (error) {
    return failure(error);
  }
}
