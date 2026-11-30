import type { Locale } from '../content';
import type { ReviewSource } from '../../../../packages/editorial/review-content';
export function ReviewContext({ source, locale }: { source: ReviewSource; locale: Locale }) {
  const context =
    source.item.context && typeof source.item.context === 'object'
      ? (source.item.context as Record<string, unknown>)
      : {};
  const addressee = String(context.addressee ?? '');
  const people: Record<string, string> =
    locale === 'da'
      ? { patient: 'Patient', caregiver: 'Omsorgsperson', witness: 'Vidne' }
      : { patient: 'Patient', caregiver: 'Caregiver', witness: 'Witness' };
  return (
    <div className="review-context">
      {people[addressee] && <p>{people[addressee]}</p>}
      {typeof context.reviewNote === 'string' && <p lang="en">{context.reviewNote}</p>}
      {typeof context.timePrecision === 'string' && <p lang="en">{context.timePrecision}</p>}
    </div>
  );
}
