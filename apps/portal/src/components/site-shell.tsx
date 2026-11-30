import Link from 'next/link';
import { content, type Locale } from '../content';
import { SiteNavigation } from './site-navigation';
import { ThemeSelect } from './theme-select';

export const repositoryUrl = 'https://github.com/LukasArcher/OpenMedTalk';
export function SiteHeader({ locale }: { locale: Locale }) {
  const t = content[locale];
  return (
    <>
      <a href="#main" className="skip-link">
        {t.skip}
      </a>
      <header className="site-header wrap">
        <Link href={`/${locale}`} className="brand" aria-label={`OpenMedTalk — ${t.home}`}>
          {/* The supplied brand master is retained rather than redrawn. */}
          <img src="/brand/mark.svg" alt="" width="44" height="44" />
          <span>
            Open<span className="brand-accent">Med</span>Talk
          </span>
        </Link>
        <SiteNavigation locale={locale} />
      </header>
    </>
  );
}

export function SiteFooter({ locale }: { locale: Locale }) {
  const t = content[locale];
  return (
    <footer className="site-footer wrap">
      <div>
        <strong>OpenMedTalk</strong>
        <p>{t.footer}</p>
      </div>
      <div className="footer-links">
        <Link href={`/${locale}/privacy`}>{locale === 'da' ? 'Privatlivspolitik' : 'Privacy policy'}</Link>
        <a href={repositoryUrl}>{t.source}</a>
        <a href={`${repositoryUrl}/blob/main/LICENSE`}>MPL-2.0</a>
        <ThemeSelect locale={locale} />
      </div>
      <p className="privacy-note">{t.privacy}</p>
    </footer>
  );
}
