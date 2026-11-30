import type { Locale } from '../content';
import { accountCopy } from '../account-copy';
import { AccountActions } from './account-actions';

export function PendingDeletion({ locale }: { locale: Locale }) {
  const t = accountCopy[locale];
  return (
    <main id="main" className="inner-page wrap">
      <h1>{t.deletion}</h1>
      <p>{t.deletionPending}</p>
      <AccountActions locale={locale} />
    </main>
  );
}
