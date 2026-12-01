import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { isLocale } from '../../../../../src/content';
import { getIdentity } from '../../../../../src/server/auth';
import { profiles } from '../../../../../src/server/profiles';
import { reviews } from '../../../../../src/server/reviews';
import { ReviewWorkspace } from '../../../../../src/components/review-workspace';
import { reviewCopy } from '../../../../../src/review-copy';
import { accountCopy } from '../../../../../src/account-copy';
import languages from '../../../../../../../packages/translations/data/locales.v1.json';
import type { ReviewTask } from '../../../../../../../packages/editorial/review-types';
import { isReviewQueue } from '../../../../../../../packages/editorial/review-selection';
import { reviewerBoard } from '../../../../../src/server/reviewer-board';
import { reviewerCopy } from '../../../../../src/reviewer-copy';
import type { RevisionHistory } from '../../../../../src/components/review-history';
export default async function ReviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; language: string }>;
  searchParams: Promise<{ item?: string; queue?: string; kind?: string }>;
}) {
  const { locale, language } = await params;
  const target = languages.find((l) => l.id === language);
  if (!isLocale(locale) || !target) notFound();
  const user = await getIdentity();
  if (!user || !user.emailVerified) redirect(`/${locale}/auth/sign-in`);
  const profile = await profiles().get(user.id);
  if (
    !profile ||
    profile.status !== 'active' ||
    (!profile.completed && profile.role !== 'admin')
  )
    redirect(`/${locale}/account/profile`);
  const grants = await profiles().grants(profile.id);
  if (
    profile.role !== 'admin' &&
    !profile.languages.some((l) => l.language === language) &&
    !grants.includes(language)
  )
    notFound();
  const { item, queue, kind = 'question' } = await searchParams;
  if (!['question','answers'].includes(kind)) notFound();
  if (
    queue !== undefined &&
    (!isReviewQueue(queue) ||
      (profile.role !== 'admin' && (profile.role !== 'reviewer' || !grants.includes(language))))
  )
    notFound();
  const mode = isReviewQueue(queue) ? queue : undefined;
  if (item !== undefined && (typeof item !== 'string' || !/^[-a-zA-Z0-9_]{1,100}$/.test(item)))
    notFound();
  const task = (item
    ? await reviews().task(user.id, language, item, mode)
    : await reviews().next(user.id, language, '', mode, kind as 'question' | 'answers')) as unknown as ReviewTask | null;
  const history = task?.direct
    ? await reviewerBoard().history(user.id, language, task.item_id)
    : [];
  return (
    <main id="main" className="inner-page wrap">
      <Link href={`/${locale}/account`}>{accountCopy[locale].dashboard}</Link>
      {mode && (
        <Link
          className="review-link"
          href={`/${locale}/account/reviewer?language=${language}&queue=${mode}`}
        >
          {reviewerCopy[locale].title}
        </Link>
      )}
      <h1>
        {reviewCopy[locale].review} · <bdi>{target.autonym}</bdi>
      </h1>
      <ReviewWorkspace
        key={`${locale}:${language}:${kind}:${item ?? ''}`}
        initial={task}
        locale={locale}
        language={language}
        direction={target.direction as 'ltr' | 'rtl'}
        queue={mode}
        initialHistory={history as unknown as RevisionHistory[]}
        understoodSources={profile.understood_sources ?? []}
        kind={task?.source.kind === 'answers' ? 'answers' : kind as 'question' | 'answers'}
      />
    </main>
  );
}
