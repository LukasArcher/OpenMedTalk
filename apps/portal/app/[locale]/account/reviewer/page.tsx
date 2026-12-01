import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { isLocale } from '../../../../src/content';
import { accountCopy } from '../../../../src/account-copy';
import { reviewerCopy } from '../../../../src/reviewer-copy';
import { getIdentity } from '../../../../src/server/auth';
import { profiles } from '../../../../src/server/profiles';
import { reviewerBoard } from '../../../../src/server/reviewer-board';
import { languageOptions } from '../../../../../../packages/editorial/profile';
import {
  isReviewQueue,
  reviewQueues,
} from '../../../../../../packages/editorial/review-selection';

export default async function ReviewerPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ language?: string; queue?: string; after?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const user = await getIdentity();
  if (!user || !user.emailVerified) redirect(`/${locale}/auth/sign-in`);
  const profile = await profiles().get(user.id);
  if (
    !profile ||
    profile.status !== 'active' ||
    !['reviewer', 'admin'].includes(profile.role) ||
    (!profile.completed && profile.role !== 'admin')
  )
    notFound();
  const grants = await profiles().grants(profile.id);
  const languages = languageOptions.filter(
    (l) => profile.role === 'admin' || grants.includes(l.id),
  );
  const input = await searchParams;
  const language = input.language ?? languages[0]?.id;
  const queue = input.queue ?? 'proposals',
    after = input.after ?? '';
  if (
    !isReviewQueue(queue) ||
    typeof after !== 'string' ||
    !/^[-a-zA-Z0-9_]{0,100}$/.test(after) ||
    !languages.some((l) => l.id === language)
  )
    notFound();
  const rows = await reviewerBoard().list(user.id, language!, queue, after);
  const page = rows.slice(0, 30),
    t = reviewerCopy[locale];
  const href = (mode: string) =>
    `/${locale}/account/reviewer?language=${language}&queue=${mode}`;
  return (
    <main id="main" className="inner-page wrap">
      <Link href={`/${locale}/account`}>{accountCopy[locale].dashboard}</Link>
      <h1>{t.title}</h1>
      <nav className="queue-tabs" aria-label={t.title}>
        {reviewQueues.map((mode) => (
          <Link key={mode} href={href(mode)} aria-current={mode === queue ? 'page' : undefined}>
            {t[mode]}
          </Link>
        ))}
      </nav>
      <form className="queue-filter" method="get">
        <input type="hidden" name="queue" value={queue} />
        <label>
          {t.language}
          <select name="language" defaultValue={language}>
            {languages.map((l) => (
              <option key={l.id} value={l.id}>
                {l.autonym}
              </option>
            ))}
          </select>
        </label>
        <button className="button secondary">{t.filter}</button>
      </form>
      {page.length ? (
        <ol className="review-queue">
          {page.map((row) => (
            <li key={String(row.item_id)}>
              <div className="queue-item-title">
                <h2>{String(row.item_id)}</h2>
                {row.own === true && <span>{t.own}</span>}
              </div>
              <div className="translation-columns">
                <p>{(row.source as Record<string, { text: string }>)[locale]?.text}</p>
                <p dir="auto">
                  <bdi>{String(row.translation ?? accountCopy[locale].missing)}</bdi>
                </p>
              </div>
              <Link
                className="button secondary"
                href={`/${locale}/account/review/${language}?item=${encodeURIComponent(String(row.item_id))}&queue=${queue}`}
              >
                {t.open}
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <p role="status">{t.empty}</p>
      )}
      {rows.length > 30 && (
        <Link
          className="button secondary"
          href={`${href(queue)}&after=${encodeURIComponent(String(page.at(-1)!.item_id))}`}
        >
          {t.next}
        </Link>
      )}
    </main>
  );
}
