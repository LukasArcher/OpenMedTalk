import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { content, isLocale } from '../../../src/content';
import { repositoryUrl } from '../../../src/components/site-shell';
import Link from 'next/link';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return { title: isLocale(locale) ? content[locale].contribute : 'OpenMedTalk' };
}
export default async function JoinPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = content[locale];
  return (
    <main id="main" className="inner-page wrap reading-page">
      <h1>{t.joinTitle}</h1>
      <p className="lead">{t.joinText}</p>
      <div className="actions">
        <Link className="button primary" href={`/${locale}/auth/sign-up`}>
          {locale === 'da' ? 'Opret konto' : 'Create account'}
        </Link>
        <Link href={`/${locale}/auth/sign-in`}>{t.login}</Link>
      </div>
      <a href={repositoryUrl} className="text-link">
        {t.viewSource}
      </a>
    </main>
  );
}
