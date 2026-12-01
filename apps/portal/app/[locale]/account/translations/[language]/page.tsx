import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { isLocale } from '../../../../../src/content';
import { accountCopy } from '../../../../../src/account-copy';
import { getIdentity } from '../../../../../src/server/auth';
import { profiles } from '../../../../../src/server/profiles';
import { catalogStore } from '../../../../../src/server/catalog';
import { TranslationBundle } from '../../../../../src/components/translation-bundle';
import languages from '../../../../../../../packages/translations/data/locales.v1.json';
import type { TranslationPayload } from '../../../../../../../packages/editorial/catalog-types';
import { reviewCopy } from '../../../../../src/review-copy';

export default async function Translations({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; language: string }>;
  searchParams: Promise<{ after?: string }>;
}) {
  const { locale, language } = await params;
  const target = languages.find((l) => l.id === language);
  if (!isLocale(locale) || !target) notFound();
  const user = await getIdentity();
  if (!user || !user.emailVerified) redirect(`/${locale}/auth/sign-in`);
  const profile = await profiles().get(user.id);
  if (!profile || profile.status !== 'active' || (!profile.completed && profile.role !== 'admin'))
    redirect(`/${locale}/account/profile`);
  const grants = await profiles().grants(profile.id);
  if (
    profile.role !== 'admin' &&
    !profile.languages.some((l) => l.language === language) &&
    !grants.includes(language)
  )
    notFound();
  const { after = '' } = await searchParams;
  if (typeof after !== 'string' || !/^[-a-zA-Z0-9_]{0,100}$/.test(after)) notFound();
  const rows = await catalogStore().page(user.id, language, after);
  const t = accountCopy[locale];
  return (
    <main id="main" className="inner-page wrap">
      <Link href={`/${locale}/account`}>{t.dashboard}</Link>
      <Link className="review-link" href={`/${locale}/account/review/${language}`}>
        {reviewCopy[locale].review}
      </Link>
      <h1>
        {t.translations} · <bdi>{target.autonym}</bdi>
      </h1>
      {rows.slice(0, 20).map((row) => {
        const source = row.source as {
          item: { source: Record<string, { text: string }>; allowedUnits?: unknown };
          response: unknown;
          nonanswers: unknown;
        };
        const translation = row.translation as TranslationPayload | null;
        return (
          <article className="translation-row" key={String(row.item_id)}>
            <h2>{String(row.item_id)}</h2>
            <Link
              href={`/${locale}/account/review/${language}?item=${encodeURIComponent(String(row.item_id))}`}
            >
              {reviewCopy[locale].review}
            </Link>
            <div className="translation-columns">
              <section>
                <h3>{t.sourceText}</h3>
                <TranslationBundle
                  text={source.item.source[locale]!.text}
                  response={source.response}
                  nonanswers={source.nonanswers}
                  locale={locale}
                  direction="ltr"
                  allowedUnits={source.item.allowedUnits}
                />
              </section>
              <section lang={language}>
                <h3>{t.targetText}</h3>
                {translation ? (
                  <TranslationBundle
                    {...translation}
                    locale={locale}
                    direction={target.direction as 'rtl' | 'ltr'}
                    allowedUnits={source.item.allowedUnits}
                  />
                ) : (
                  <p>{t.missing}</p>
                )}
              </section>
            </div>
          </article>
        );
      })}
      {rows.length > 20 && (
        <Link
          className="button secondary"
          href={`/${locale}/account/translations/${language}?after=${String(rows[19]!.item_id)}`}
        >
          {t.next}
        </Link>
      )}
    </main>
  );
}
