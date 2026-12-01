import type { TranslationPayload } from './catalog-types';
export interface ReviewSource {
  kind?: 'question' | 'answers';
  item: {
    source: Record<string, { text: string }>;
    allowedUnits?: string[];
    riskLevel?: string;
    context?: unknown;
  };
  response: unknown;
  nonanswers: unknown;
}
export interface ReviewField {
  path: string;
  source: string;
  value: string;
}
function relevant(source: ReviewSource) {
  const response = source.response as Record<string, unknown>;
  return {
    ...source,
    response: {
      ...response,
      ...(source.item.allowedUnits && Array.isArray(response.units)
        ? {
            units: response.units.filter((unit) =>
              source.item.allowedUnits!.includes(String(unit.id)),
            ),
          }
        : {}),
    },
    nonanswers: response.recordsAnswer === true ? source.nonanswers : [],
  };
}
function object(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}
function at(value: unknown, path: string): unknown {
  return path
    .slice(1)
    .split('/')
    .reduce<unknown>(
      (current, key) =>
        current && typeof current === 'object'
          ? Object.hasOwn(current, key)
            ? (current as Record<string, unknown>)[key]
            : undefined
          : undefined,
      value,
    );
}
function transform(
  value: unknown,
  path: string,
  change: (path: string, labels: Record<string, unknown>) => unknown,
): unknown {
  if (Array.isArray(value))
    return value.map((item, index) => transform(item, `${path}/${index}`, change));
  const record = object(value);
  if (!record) return value;
  if (typeof record.en === 'string' && typeof record.da === 'string') return change(path, record);
  return Object.fromEntries(
    Object.entries(record).map(([key, item]) => [key, transform(item, `${path}/${key}`, change)]),
  );
}
export function reviewFields(
  source: ReviewSource,
  current: TranslationPayload | null,
  language: 'en' | 'da' = 'en',
): ReviewField[] {
  source = relevant(source);
  const result: ReviewField[] = source.kind === 'answers' ? [] : [
    { path: '/text', source: source.item.source[language]!.text, value: current?.text ?? '' },
  ];
  for (const key of ['response', 'nonanswers'] as const)
    transform(source[key], `/${key}`, (path, labels) => {
      const existing = at(current, path);
      result.push({
        path,
        source: String(labels[language]),
        value: typeof existing === 'string' ? existing : '',
      });
      return null;
    });
  return result;
}
export function applyReviewEdits(source: ReviewSource, input: unknown): TranslationPayload {
  source = relevant(source);
  const edits = object(input);
  const fields = reviewFields(source, null);
  if (!edits || Object.keys(edits).length !== fields.length) throw Error('invalid_translation');
  for (const field of fields) {
    const value = edits[field.path];
    if (
      typeof value !== 'string' ||
      !value.trim() ||
      value.length > 4000 ||
      value.includes('\uFFFD') ||
      Array.from(value).some(character=>character.charCodeAt(0)<32&&!['\t','\n','\r'].includes(character))
    )
      throw Error('invalid_translation');
  }
  const change = (path: string) => String(edits[path]).trim();
  return {
    text: source.kind === 'answers' ? source.item.source.en!.text : change('/text'),
    response: transform(source.response, '/response', change),
    nonanswers: transform(source.nonanswers, '/nonanswers', change),
  };
}
