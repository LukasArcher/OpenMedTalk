import type { Locale } from '../content';
import { accountCopy } from '../account-copy';
function labels(value: unknown, locale: Locale, allowedUnits?: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap((item) => labels(item, locale, allowedUnits));
  if (!value || typeof value !== 'object') return [];
  const data = value as Record<string, unknown>;
  if (data.label) {
    const label =
      typeof data.label === 'string' ? data.label : (data.label as Record<string, unknown>)[locale];
    return typeof label === 'string'
      ? [typeof data.value === 'number' ? `${data.value}: ${label}` : label]
      : [];
  }
  return Object.entries(data).flatMap(([key, item]) =>
    labels(
      key === 'units' && Array.isArray(item) && Array.isArray(allowedUnits)
        ? item.filter((unit) => allowedUnits.includes(unit.id))
        : item,
      locale,
      allowedUnits,
    ),
  );
}
export function TranslationBundle({
  text,
  response,
  nonanswers,
  locale,
  direction,
  allowedUnits,
  labelLocale = locale,
}: {
  text: string;
  response: unknown;
  nonanswers: unknown;
  locale: Locale;
  direction: 'ltr' | 'rtl';
  allowedUnits?: unknown;
  labelLocale?: Locale;
}) {
  const responseRecord = response as Record<string, unknown>;
  const name =
    typeof responseRecord.displayName === 'string'
      ? responseRecord.displayName
      : responseRecord.displayName && typeof responseRecord.displayName === 'object'
        ? (responseRecord.displayName as Record<string, unknown>)[labelLocale]
        : null;
  const values = [
    ...labels(response, labelLocale, allowedUnits),
    ...(responseRecord.recordsAnswer === true ? labels(nonanswers, labelLocale) : []),
  ];
  return (
    <div className="translation-bundle" dir={direction}>
      {text && <p className="translation-text">
        <bdi>{text}</bdi>
      </p>}
      {typeof name === 'string' && (
        <p>
          <bdi>{name}</bdi>
        </p>
      )}
      {typeof responseRecord.min === 'number' && typeof responseRecord.max === 'number' && (
        <p dir="ltr">
          {responseRecord.min}–{responseRecord.max}
        </p>
      )}
      {values.length > 0 && (
        <>
          <h3>{accountCopy[locale].answers}</h3>
          <ul>
            {values.map((value, index) => (
              <li key={index}>
                <bdi>{value}</bdi>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
