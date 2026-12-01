import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { content, isLocale } from '../../../src/content';
import { contributors } from '../../../src/server/reviewer-board';
import { reviewerCopy } from '../../../src/reviewer-copy';
import { languageOptions } from '../../../../../packages/editorial/profile';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return { title: isLocale(locale) ? content[locale].contributors : 'OpenMedTalk' };
}
export default async function ContributorsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = content[locale];
  let credits: Record<string, unknown>[] = [];
  let unavailable = false;
  try {
    credits = await contributors().publicCredits();
  } catch {
    unavailable = true;
  }
  return (
    <main id="main" className="inner-page wrap reading-page">
      <h1>{t.peopleTitle}</h1>
      {unavailable ? (
        <p role="status">{reviewerCopy[locale].creditUnavailable}</p>
      ) : credits.length ? (
        <section>
          <h2>{reviewerCopy[locale].publicTitle}</h2>
          <ul className="public-contributors">
            {credits.map((credit, index) => (
              <li key={index}>
                <h3>
                  <bdi>{String(credit.display_name)}</bdi>
                </h3>
                <p>
                  {(credit.languages as string[])
                    .map(
                      (language) =>
                        languageOptions.find((l) => l.id === language)?.autonym ?? language,
                    )
                    .join(' · ')}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <section className="empty-contributors">
          <p>{t.peopleEmpty}</p>
        </section>
      )}
      <Link href={`/${locale}/join`} className="button primary">
        {t.contribute}
      </Link>
    </main>
  );
}
