import { notFound, redirect } from 'next/navigation';
import { isLocale } from '../../../../src/content';
import { accountCopy } from '../../../../src/account-copy';
import { getIdentity } from '../../../../src/server/auth';
import { profiles } from '../../../../src/server/profiles';
import { ProfileForm } from '../../../../src/components/profile-form';
import { AccountActions } from '../../../../src/components/account-actions';
import { PendingDeletion } from '../../../../src/components/pending-deletion';
export default async function ProfilePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const user = await getIdentity();
  if (!user) redirect(`/${locale}/auth/sign-in`);
  if (!user.emailVerified) redirect(`/${locale}/auth/verify-email`);
  if ((await profiles().get(user.id))?.status === 'deleting')
    return <PendingDeletion locale={locale} />;
  const profile = await profiles().ensure(user.id);
  return (
    <main id="main" className="inner-page wrap">
      <h1>{accountCopy[locale].profile}</h1>
      <ProfileForm initial={profile} locale={locale} />
      <AccountActions locale={locale} />
    </main>
  );
}
