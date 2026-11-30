import { getAuth, getIdentity } from '../../../../src/server/auth';
import { profiles } from '../../../../src/server/profiles';
import { checkOrigin, failure, json, readBody } from '../../../../src/server/http';
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const user = await getIdentity();
    if (!user) return json({ error: 'unauthorized' }, 401);
    if (!user.emailVerified) return json({ error: 'email_unverified' }, 403);
    const body = await readBody(request);
    if (
      Object.keys(body).some((key) => !['confirm', 'password'].includes(key)) ||
      body.confirm !== true ||
      typeof body.password !== 'string' ||
      body.password.length > 128
    )
      throw Error('invalid_request');
    const profile = await profiles().get(user.id);
    if (!profile || profile.role === 'admin') throw Error('deletion_blocked');
    await profiles().consume(user.id, 'delete', 3);
    // Manual identity removal follows this durable request; require fresh proof before scrubbing.
    if (body.password) {
      const result = await getAuth().signIn.email({ email: user.email, password: body.password });
      if (result.error) return json({ error: 'invalid_password' }, 400);
    } else if (
      !Number.isFinite(user.sessionCreatedAt) ||
      Date.now() - user.sessionCreatedAt > 300_000 ||
      user.sessionCreatedAt > Date.now()
    ) {
      return json({ error: 'reauthentication_required' }, 403);
    }
    await profiles().beginDeletion(user.id);
    await getAuth().signOut();
    return json({ requested: true }, 202);
  } catch (error) {
    return failure(error);
  }
}
