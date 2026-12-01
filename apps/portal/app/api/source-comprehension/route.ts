import { getIdentity } from '../../../src/server/auth';
import { profiles } from '../../../src/server/profiles';
import { checkOrigin,failure,json,readBody } from '../../../src/server/http';
export async function POST(request:Request) {
  try {
    checkOrigin(request);
    const identity=await getIdentity();
    if (!identity?.emailVerified) return json({error:'unauthorized'},401);
    await profiles().consume(identity.id,'review',40);
    return json(await profiles().acknowledgeSource(identity.id,await readBody(request)));
  } catch(error) { return failure(error); }
}
