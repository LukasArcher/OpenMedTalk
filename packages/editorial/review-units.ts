export interface ReviewCatalog {
  items: { id: string; sourceVersion: number; responseType: string; source: Record<string, { text: string }>; [key: string]: unknown }[];
  responseTypes: Record<string, unknown>;
  commonNonanswers: unknown;
  presentationPolicy?: unknown;
  summaryPolicy?: unknown;
}
export const answerItemId = (type: string) => `answers_${type}`;
export const textOnlyResponse = { kind: 'info', recordsAnswer: false };
function hasLabels(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(hasLabels);
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string,unknown>;
  return (typeof record.en === 'string' && typeof record.da === 'string') || Object.values(record).some(hasLabels);
}
function withoutLabels(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutLabels);
  if (!value || typeof value !== 'object') return value;
  const record = value as Record<string, unknown>;
  if (typeof record.en === 'string' && typeof record.da === 'string') return { localizedLabel: true };
  return Object.fromEntries(Object.entries(record).map(([key, entry]) => [key, withoutLabels(entry)]));
}
export function reviewUnitSources(source: ReviewCatalog) {
  const questions = source.items.map(item => ({
    kind: 'question' as const, item, response: textOnlyResponse, nonanswers: [],
    responsePolicy: withoutLabels(source.responseTypes[item.responseType]),
    presentationPolicy: source.presentationPolicy, summaryPolicy: source.summaryPolicy,
  }));
  const templates = [...Object.entries(source.responseTypes), ['nonanswers', null] as const]
    .map(([type, response]) => ({
      kind: 'answers' as const,
      item: { id: answerItemId(type), sourceVersion: 1, responseType: type,
        source: { da: { text: type }, en: { text: type } } },
      response: type === 'nonanswers' ? { kind: 'info', recordsAnswer: true } : response,
      nonanswers: type === 'nonanswers' ? source.commonNonanswers : [],
    }));
  const result = [...questions, ...templates.filter(template => hasLabels(template.response) || hasLabels(template.nonanswers))];
  if (new Set(result.map(unit=>unit.item.id)).size !== result.length) throw Error('invalid_review_unit_ids');
  return result;
}
