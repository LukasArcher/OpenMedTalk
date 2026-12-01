import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { isLocale } from '../../../src/content';
import { accountCopy } from '../../../src/account-copy';
import { getIdentity } from '../../../src/server/auth';
import { profiles } from '../../../src/server/profiles';
import { AccountActions } from '../../../src/components/account-actions';
import { PendingDeletion } from '../../../src/components/pending-deletion';
import { catalogStore } from '../../../src/server/catalog';
import { languageOptions } from '../../../../../packages/editorial/profile';
import { reviewCopy } from '../../../src/review-copy';
import { reviewerCopy } from '../../../src/reviewer-copy';
export default async function AccountPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = accountCopy[locale];
  const user = await getIdentity();
  if (!user) redirect(`/${locale}/auth/sign-in`);
  if (!user.emailVerified) redirect(`/${locale}/auth/verify-email`);
  if ((await profiles().get(user.id))?.status === 'deleting')
    return <PendingDeletion locale={locale} />;
  const profile = await profiles().ensure(user.id);
  if (!profile.completed && profile.role !== 'admin') redirect(`/${locale}/account/profile`);
  const grants = await profiles().grants(profile.id);
  const coverage = await catalogStore().coverage(user.id);
  const contributions = await catalogStore().contributions(user.id);
  const r = reviewCopy[locale];
  return (
    <main id="main" className="inner-page wrap account-page">
      <div className="account-overview">
      <h1>{t.account}</h1>
      <dl className="contribution-stats" aria-label={r.contributions}>
        <div><dt>{r.reviews}</dt><dd>{String(contributions.reviews)}</dd></div>
        <div><dt>{r.proposals}</dt><dd>{String(contributions.proposals)}</dd></div>
      </dl>
      </div>
      <nav className="account-links">
        <Link href={`/${locale}/account/profile`}>{t.profile}</Link>
        {(profile.role==='reviewer'||profile.role==='admin')&&<Link href={`/${locale}/account/reviewer`}>{reviewerCopy[locale].title}</Link>}
        {profile.role === 'admin' && <Link href={`/${locale}/account/admin`}>{t.admin}</Link>}
        <Link href={`/${locale}/account/settings`}>{t.settings}</Link>
      </nav>
      <h2>{t.translations}</h2>
      <div className="coverage-table">
        <table>
          <thead>
            <tr>
              <th>{t.language}</th>
              <th>{t.available}</th>
              <th>{t.missing}</th>
              <th>{r.approved}</th>
              <th>
                <span className="sr-only">{t.browse}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {coverage.map((row) => (
              <tr key={String(row.locale)}>
                <th scope="row">
                  <bdi>
                    {languageOptions.find((l) => l.id === row.locale)?.autonym ??
                      String(row.locale)}
                  </bdi>
                </th>
                <td>{String(row.available)}</td>
                <td>{String(row.missing)}</td>
                <td>{String(row.approved)}</td>
                <td>
                  {Number(row.available) + Number(row.missing) > 0 && (
                    <Link href={`/${locale}/account/translations/${String(row.locale)}`}>
                      {t.browse}
                    </Link>
                  )}
                  <Link
                    className="review-link"
                    href={`/${locale}/account/review/${String(row.locale)}`}
                  >
                    {r.review}
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2>{t.language}</h2>
      <ul className="profile-languages">
        {profile.languages.map((l) => (
          <li key={l.language}>
            <bdi>{languageOptions.find(language => language.id === l.language)?.autonym ?? l.language}</bdi>
            <span>
              {l.proficiency === 'native'
                ? t.native
                : l.proficiency === 'fluent'
                  ? t.fluent
                  : l.proficiency === 'good'
                    ? t.good
                    : l.proficiency === 'basic'
                      ? t.basic
                      : l.proficiency}
            </span>
          </li>
        ))}
      </ul>
      <h2>{t.grants}</h2>
      <p>{grants.map(grant => languageOptions.find(language=>language.id===grant)?.autonym ?? grant).join(', ') || t.noGrants}</p>
      <AccountActions
        locale={locale}
        requested={profile.role === 'admin' ? undefined : profile.reviewer_requested}
      />
    </main>
  );
}
