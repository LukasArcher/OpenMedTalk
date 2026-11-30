'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { content, type Locale } from '../content';
import { alternatePage } from '../alternate-page';

function LanguageLink({pathname,other}:{pathname:string;other:Locale}) {
  const search=useSearchParams();
  return <Link href={alternatePage(pathname,search.toString(),other)} hrefLang={other} lang={other} className="language-link">{other==='da'?'Dansk':'English'}</Link>;
}

export function SiteNavigation({ locale }: { locale: Locale }) {
  const t = content[locale];
  const pathname = usePathname();
  const other = locale === 'da' ? 'en' : 'da';
  const alternatePath = `/${other}${pathname.slice(3)}`;
  return (
    <nav aria-label={locale === 'da' ? 'Hovednavigation' : 'Main navigation'}>
      <Link href={`/${locale}#about`}>{t.about}</Link>
      <Link
        href={`/${locale}/contributors`}
        aria-current={pathname.endsWith('/contributors') ? 'page' : undefined}
      >
        {t.contributors}
      </Link>
      <Suspense fallback={<Link href={alternatePath} hrefLang={other} lang={other} className="language-link">{other === 'da' ? 'Dansk' : 'English'}</Link>}>
        <LanguageLink pathname={pathname} other={other}/>
      </Suspense>
      <Link href={`/${locale}/account`} prefetch={false}>{t.login}</Link>
      <Link
        href={`/${locale}/join`}
        className="button small secondary"
        aria-current={pathname.endsWith('/join') ? 'page' : undefined}
      >
        {t.contribute}
      </Link>
    </nav>
  );
}
