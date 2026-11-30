import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { isLocale } from '../../../../../src/content';
import { getIdentity } from '../../../../../src/server/auth';
import { profiles } from '../../../../../src/server/profiles';
import { releases, githubConfigured } from '../../../../../src/server/releases';
import { releaseCopy } from '../../../../../src/release-copy';
import { accountCopy } from '../../../../../src/account-copy';
import {
  ReleaseWorkspace,
  type ReleaseItem,
  type ExportBatch,
} from '../../../../../src/components/release-workspace';
export default async function Releases({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ after?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const user = await getIdentity();
  if (!user || !user.emailVerified) redirect(`/${locale}/auth/sign-in`);
  const actor = await profiles().get(user.id);
  if (actor?.role !== 'admin' || actor.status !== 'active') notFound();
  const { after = '' } = await searchParams;
  if (typeof after !== 'string' || !/^[-a-zA-Z0-9_:]{0,120}$/.test(after)) notFound();
  const [items, batches] = await Promise.all([
    releases().list(user.id, after),
    releases().batches(user.id),
  ]);
  return (
    <main id="main" className="inner-page wrap">
      <Link href={`/${locale}/account/admin`}>{accountCopy[locale].admin}</Link>
      <h1>{releaseCopy[locale].title}</h1>
      <ReleaseWorkspace
        items={items.slice(0, 30) as unknown as ReleaseItem[]}
        batches={batches as unknown as ExportBatch[]}
        configured={githubConfigured()}
        locale={locale}
      />
      {items.length > 30 && (
        <Link
          href={`?after=${encodeURIComponent(String(items[29]!.locale) + ':' + String(items[29]!.item_id))}`}
        >
          {releaseCopy[locale].next}
        </Link>
      )}
    </main>
  );
}
