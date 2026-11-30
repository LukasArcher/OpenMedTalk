import { releases } from '../../../../src/server/releases';
import { failure, json } from '../../../../src/server/http';
import {isBatchId,isRevisionHash} from '../../../../../../packages/editorial/release-input';
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params,
      digest = new URL(request.url).searchParams.get('digest') ?? '';
    if(!isBatchId(id)||!isRevisionHash(digest))return json({error:'not_found'},404);
    const status = await releases().publicStatus(id, digest);
    return status ? json(status) : json({ error: 'not_found' }, 404);
  } catch (error) {
    return failure(error);
  }
}
