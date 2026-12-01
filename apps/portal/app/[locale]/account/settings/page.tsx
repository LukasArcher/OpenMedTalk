import { notFound, redirect } from 'next/navigation';
import { isLocale } from '../../../../src/content';
import { accountCopy } from '../../../../src/account-copy';
import { getIdentity } from '../../../../src/server/auth';
import { profiles } from '../../../../src/server/profiles';
import { DeleteAccount } from '../../../../src/components/delete-account';
import { PendingDeletion } from '../../../../src/components/pending-deletion';
export default async function Settings({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const user = await getIdentity();
  if (!user || !user.emailVerified) redirect(`/${locale}/auth/sign-in`);
  const p = await profiles().get(user.id);
  if (!p) redirect(`/${locale}/account/profile`);
  if (p.status === 'deleting') return <PendingDeletion locale={locale} />;
  return (
    <main id="main" className="inner-page wrap">
      <h1>{accountCopy[locale].deletion}</h1>
      <DeleteAccount locale={locale} isAdmin={p.role === 'admin'} />
    </main>
  );
}
