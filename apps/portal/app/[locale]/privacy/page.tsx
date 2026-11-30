import { notFound } from 'next/navigation';
import { isLocale } from '../../../src/content';
import { privacyContact, privacyPolicy } from '../../../../../packages/legal/privacy';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return isLocale(locale) ? { title: privacyPolicy[locale].title } : {};
}

export default async function PrivacyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const policy = privacyPolicy[locale];
  return (
    <main id="main" className="wrap inner-page policy-page" tabIndex={-1}>
      <h1>{policy.title}</h1>
      <p>{policy.updated}</p>
      <p>{policy.scope}</p>
      {policy.sections.map(section => (
        <section key={section.title}>
          <h2>{section.title}</h2>
          <p>{section.text}</p>
        </section>
      ))}
      <address>
        <p>{privacyContact.name}</p>
        <a href={`mailto:${privacyContact.email}`}>{privacyContact.email}</a>
      </address>
    </main>
  );
}
