import { createHash } from 'node:crypto';
import { validateCatalog } from '../../packages/clinical/catalog';
import type { Catalog } from '../../packages/schema/types';
import locales from '../../packages/translations/data/locales.v1.json';
import type { EditorialImport } from '../../packages/editorial/catalog-types';
import { patientContentHash } from './patient-bundle-hash';
import { revisionHash } from '../../packages/editorial/revision-hash';
import { reviewUnitSources, type ReviewCatalog } from '../../packages/editorial/review-units';
export { revisionHash } from '../../packages/editorial/revision-hash';

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw Error('Invalid import object');
  return value as Record<string, unknown>;
}
function text(value: unknown): string {
  if (typeof value !== 'string' || !value.trim() || value.includes('\uFFFD'))
    throw Error('Missing translation text');
  return value;
}
// Keep structural response policies; replace localized label maps by the exact requested locale.
export function localized(value: unknown, locale: string): unknown {
  if (Array.isArray(value)) return value.map((item) => localized(item, locale));
  if (value && typeof value === 'object') {
    const object = record(value);
    if (typeof object.en === 'string' && typeof object.da === 'string') return text(object[locale]);
    return Object.fromEntries(
      Object.entries(object).map(([key, item]) => [key, localized(item, locale)]),
    );
  }
  return value;
}
function assertResponseCompatible(source: unknown, translated: unknown): void {
  if (Array.isArray(source)) {
    if (!Array.isArray(translated) || source.length !== translated.length)
      throw Error('Response coverage mismatch');
    source.forEach((entry, index) => assertResponseCompatible(entry, translated[index]));
  } else if (source && typeof source === 'object') {
    const expected = record(source);
    const actual = record(translated);
    const isLabels = typeof expected.en === 'string' && typeof expected.da === 'string';
    if (
      Object.keys(actual).some(
        (key) => !Object.hasOwn(expected, key) && (!isLabels || !locales.some((l) => l.id === key)),
      )
    )
      throw Error('Unexpected response field');
    for (const [key, value] of Object.entries(expected)) {
      if (!Object.hasOwn(actual, key)) throw Error('Missing response policy or label');
      assertResponseCompatible(value, actual[key]);
    }
  } else if (source !== translated) throw Error('Response policy or source label mismatch');
}
export function buildEditorialImport(
  sourceValue: unknown,
  patientValue: unknown,
  ui: object,
): EditorialImport {
  const source = record(sourceValue);
  validateCatalog(source as unknown as Catalog);
  const patient = record(patientValue);
  const sourceHash = createHash('sha256').update(JSON.stringify(source)).digest('hex');
  if (patient.sourceHash !== sourceHash || patient.contentHash !== patientContentHash(patient, ui))
    throw Error('Import hash mismatch');
  const items = record(patient.items);
  const sourceItems = source.items as Record<string, unknown>[];
  if (Object.keys(items).length !== sourceItems.length)
    throw Error('Import item coverage mismatch');
  const responses = record(patient.responseTypes);
  assertResponseCompatible(source.responseTypes, responses);
  assertResponseCompatible(source.commonNonanswers, patient.commonNonanswers);
  const result: EditorialImport = {
    id: '',
    sourceHash,
    contentHash: String(patient.contentHash),
    sources: [],
    translations: [],
    locales: locales.map((l) => l.id),
  };
  for (const item of sourceItems) {
    const translated = record(items[text(item.id)]);
    if (translated.version !== item.sourceVersion) throw Error('Import source version mismatch');
    for (const locale of locales.filter(l => l.developmentAvailable)) {
      const value = text(record(translated.text)[locale.id]);
      if (['da','en'].includes(locale.id) && value !== record(record(item.source)[locale.id]).text)
        throw Error('Source text mismatch');
    }
  }
  for (const sourcePayload of reviewUnitSources(source as unknown as ReviewCatalog)) {
    const item = sourcePayload.item;
    const itemId = text(item.id);
    if (!/^[a-zA-Z0-9_-]{1,100}$/.test(itemId)) throw Error('Invalid import item ID');
    const responseKey = text(item.responseType);
    const hash = revisionHash(sourcePayload);
    result.sources.push({ hash, itemId, payload: sourcePayload });
    for (const locale of locales.filter((l) => l.developmentAvailable)) {
      const payload = {
        text: sourcePayload.kind === 'question' ? text(record(record(items[itemId]).text)[locale.id]) : item.source.en!.text,
        response: sourcePayload.kind === 'question' ? sourcePayload.response :
          responseKey === 'nonanswers' ? sourcePayload.response : localized(responses[responseKey], locale.id),
        nonanswers: responseKey === 'nonanswers' ? localized(patient.commonNonanswers, locale.id) : [],
      };
      if (!payload.response || !payload.nonanswers) throw Error('Missing response bundle');
      const origin = ['da', 'en'].includes(locale.id)
        ? ('source_draft' as const)
        : ('ai_generated' as const);
      // The source draft itself must remain literal, not a stale translated copy.
      if (origin === 'source_draft' && payload.text !== record(record(item.source)[locale.id]).text)
        throw Error('Source text mismatch');
      result.translations.push({
        hash: revisionHash({ sourceHash: hash, locale: locale.id, payload, origin }),
        sourceHash: hash,
        itemId,
        locale: locale.id,
        origin,
        payload,
      });
    }
  }
  result.id = revisionHash({
    sourceHash,
    contentHash: result.contentHash,
    locales: result.locales,
    sources: result.sources.map((s) => s.hash),
    translations: result.translations.map((t) => t.hash),
  });
  return result;
}
