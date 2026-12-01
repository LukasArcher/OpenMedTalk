import { getIdentity } from '../../../src/server/auth';
import { profiles } from '../../../src/server/profiles';
import { reviews } from '../../../src/server/reviews';
import { checkOrigin, failure, json, readBody } from '../../../src/server/http';
import { languageOptions } from '../../../../../packages/editorial/profile';
import { isReviewQueue } from '../../../../../packages/editorial/review-selection';
import { reviewerBoard } from '../../../src/server/reviewer-board';
export async function GET(request: Request) {
  try {
    const user = await getIdentity();
    if (!user || !user.emailVerified) return json({ error: 'unauthorized' }, 401);
    await profiles().ensure(user.id);
    const params = new URL(request.url).searchParams;
    const language = params.get('language') ?? '',
      after = params.get('after') ?? '';
    const item = params.get('item') ?? '';
    const queue = params.get('queue');
    const kind = params.get('kind') ?? 'question';
    if (
      !languageOptions.some((l) => l.id === language) ||
      !/^[-a-zA-Z0-9_]{0,100}$/.test(after) ||
      !/^[-a-zA-Z0-9_]{0,100}$/.test(item) ||
      (queue !== null && !isReviewQueue(queue)) || !['question','answers'].includes(kind)
    )
      throw Error('invalid_request');
    const mode = isReviewQueue(queue) ? queue : undefined;
    const task = item
      ? await reviews().task(user.id, language, item, mode)
      : await reviews().next(user.id, language, after, mode, kind as 'question' | 'answers');
    return json({
      task,
      history: task?.direct
        ? await reviewerBoard().history(user.id, language, String(task.item_id))
        : [],
    });
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const user = await getIdentity();
    if (!user || !user.emailVerified) return json({ error: 'unauthorized' }, 401);
    await profiles().ensure(user.id);
    await profiles().consume(user.id, 'review', 40);
    return json(await reviews().act(user.id, user.emailVerified, await readBody(request)));
  } catch (error) {
    return failure(error);
  }
}
