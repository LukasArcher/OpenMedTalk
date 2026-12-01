import { notFound, redirect } from 'next/navigation';
import { isLocale } from '../../../../src/content';
import { accountCopy } from '../../../../src/account-copy';
import { getIdentity } from '../../../../src/server/auth';
import { profiles } from '../../../../src/server/profiles';
import { UserAccess, type AccessUser } from '../../../../src/components/user-access';
import {
  ContributorRanking,
  type RankedContributor,
} from '../../../../src/components/contributor-ranking';
import { contributors } from '../../../../src/server/reviewer-board';
import Link from 'next/link';
import { reviewerCopy } from '../../../../src/reviewer-copy';
import { releaseCopy } from '../../../../src/release-copy';
export default async function Admin({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const user = await getIdentity();
  if (!user || !user.emailVerified) redirect(`/${locale}/auth/sign-in`);
  const p = await profiles().get(user.id);
  if (p?.role !== 'admin' || p.status !== 'active') notFound();
  const t = accountCopy[locale];
  const deletions = await profiles().pendingDeletions(user.id);
  return (
    <main id="main" className="inner-page wrap">
      <h1>{accountCopy[locale].admin}</h1>
      <Link href={`/${locale}/account/reviewer`}>{reviewerCopy[locale].title}</Link>
      <Link className="review-link" href={`/${locale}/account/admin/releases`}>
        {releaseCopy[locale].title}
      </Link>
      <ContributorRanking
        rows={(await contributors().ranking(user.id)) as unknown as RankedContributor[]}
        locale={locale}
      />
      <UserAccess
        users={(await profiles().users(user.id)) as unknown as AccessUser[]}
        locale={locale}
      />
      {deletions.length > 0 && (
        <section>
          <h2>{t.deletionQueue}</h2>
          <a href="https://console.neon.tech/app/" target="_blank" rel="noreferrer">
            {t.openNeon}
          </a>
          <ul className="deletion-requests">
            {deletions.map((item) => (
              <li key={String(item.id)}>
                <dl>
                  <dt>{t.identityId}</dt>
                  <dd>
                    <code>{String(item.auth_user_id)}</code>
                  </dd>
                  <dt>{t.requestedAt}</dt>
                  <dd>
                    <time dateTime={new Date(String(item.requested_at)).toISOString()}>
                      {new Date(String(item.requested_at)).toLocaleString(
                        locale === 'da' ? 'da-DK' : 'en-GB',
                        { timeZone: 'Europe/Copenhagen' },
                      )}
                    </time>
                  </dd>
                </dl>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
