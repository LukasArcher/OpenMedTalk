import { getIdentity } from '../../../src/server/auth';
import { profiles } from '../../../src/server/profiles';
import { checkOrigin, failure, json } from '../../../src/server/http';
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const user = await getIdentity();
    if (!user) return json({ error: 'unauthorized' }, 401);
    if (!user.emailVerified) return json({ error: 'email_unverified' }, 403);
    await profiles().ensure(user.id);
    await profiles().consume(user.id, 'request', 4);
    return json({ requested: await profiles().requestReviewer(user.id) });
  } catch (error) {
    return failure(error);
  }
}
