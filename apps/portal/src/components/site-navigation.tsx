'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { content, type Locale } from '../content';
import { alternatePage } from '../alternate-page';
import { accountCopy } from '../account-copy';

function LanguageLink({pathname,other}:{pathname:string;other:Locale}) {
  const search=useSearchParams();
  return <Link href={alternatePage(pathname,search.toString(),other)} hrefLang={other} lang={other} className="language-link">{other==='da'?'Dansk':'English'}</Link>;
}

export function SiteNavigation({ locale }: { locale: Locale }) {
  const t = content[locale];
  const pathname = usePathname();
  const other = locale === 'da' ? 'en' : 'da';
  const alternatePath = `/${other}${pathname.slice(3)}`;
  const inAccount = pathname.startsWith(`/${locale}/account`);
  return (
    <nav aria-label={locale === 'da' ? 'Hovednavigation' : 'Main navigation'}>
      {inAccount ? <>
        <Link href={`/${locale}/account`} aria-current={pathname === `/${locale}/account` ? 'page' : undefined}>{accountCopy[locale].dashboard}</Link>
        <Link href={`/${locale}/account/profile`} aria-current={pathname.endsWith('/profile') ? 'page' : undefined}>{accountCopy[locale].profile}</Link>
      </> : <Link href={`/${locale}#about`}>{t.about}</Link>}
      <Link
        href={`/${locale}/contributors`}
        aria-current={pathname.endsWith('/contributors') ? 'page' : undefined}
      >
        {t.contributors}
      </Link>
      <Suspense fallback={<Link href={alternatePath} hrefLang={other} lang={other} className="language-link">{other === 'da' ? 'Dansk' : 'English'}</Link>}>
        <LanguageLink pathname={pathname} other={other}/>
      </Suspense>
      {!inAccount && <Link href={`/${locale}/account`} prefetch={false}>{t.login}</Link>}
      {!inAccount && <Link
        href={`/${locale}/join`}
        className="join-link"
        aria-current={pathname.endsWith('/join') ? 'page' : undefined}
      >
        {t.navContribute}
      </Link>}
    </nav>
  );
}
