import type { Locale } from '../content';
import type { TranslationPayload } from '../../../../packages/editorial/catalog-types';
import type { ReviewSource } from '../../../../packages/editorial/review-content';
import { TranslationBundle } from './translation-bundle';
import { reviewerCopy } from '../reviewer-copy';
import { accountCopy } from '../account-copy';
export interface RevisionHistory {
  hash: string | null;
  source_hash?: string;
  parent_hash: string | null;
  origin: string;
  created_at: string;
  payload: TranslationPayload | null;
  source: ReviewSource;
  approved: boolean;
}
export function ReviewHistory({
  rows,
  locale,
  language,
  direction,
}: {
  rows: RevisionHistory[];
  locale: Locale;
  language: string;
  direction: 'ltr' | 'rtl';
}) {
  if (!rows.length) return null;
  const t = reviewerCopy[locale];
  return (
    <details className="review-history">
      <summary>{t.history}</summary>
      {rows.map((row) => (
        <section key={row.hash ?? row.source_hash}>
          <h3>
            <time dateTime={new Date(row.created_at).toISOString()}>
              {new Date(row.created_at).toLocaleString(locale === 'da' ? 'da-DK' : 'en-GB', {
                timeZone: 'Europe/Copenhagen',
              })}
            </time>
          </h3>
          <code className="revision-hash">{row.hash ?? row.source_hash}</code>
          <div className="translation-columns">
            <section>
              <h4>{t.source}</h4>
              <TranslationBundle
                text={row.source.item.source[locale]!.text}
                response={row.source.response}
                nonanswers={row.source.nonanswers}
                locale={locale}
                direction="ltr"
                allowedUnits={row.source.item.allowedUnits}
              />
            </section>
            <section lang={language}>
              <h4 lang={locale}>{t.target}</h4>
              {row.payload ? <TranslationBundle
                {...row.payload}
                locale={locale}
                direction={direction}
                allowedUnits={row.source.item.allowedUnits}
              /> : <p lang={locale}>{accountCopy[locale].missing}</p>}
            </section>
          </div>
        </section>
      ))}
    </details>
  );
}
