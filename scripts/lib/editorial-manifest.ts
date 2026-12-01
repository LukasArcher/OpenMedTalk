import { createHash } from 'node:crypto';
import { revisionHash } from '../../packages/editorial/revision-hash';
import {
  applyReviewEdits,
  reviewFields,
  type ReviewSource,
} from '../../packages/editorial/review-content';
import type { PublicBatch, PublicTranslation } from '../../packages/editorial/release-types';
import { isBatchId, isRevisionHash } from '../../packages/editorial/release-input';
import { reviewUnitSources, type ReviewCatalog } from '../../packages/editorial/review-units';
import type {
  EditorialOverrides,
  EditorialOverride,
} from '../../packages/translations/editorial';
import locales from '../../packages/translations/data/locales.v1.json';
export interface EditorialSource {
  items: {
    id: string;
    sourceVersion: number;
    responseType: string;
    source: Record<string, { text: string }>;
    allowedUnits?: string[];
  }[];
  responseTypes: Record<string, unknown>;
  commonNonanswers: unknown;
  presentationPolicy?: unknown;
  summaryPolicy?: unknown;
}
export const emptyOverrides: EditorialOverrides = {
  format: 'openmedtalk.editorial-overrides.v1',
  sourceCatalogHash: null,
  items: {},
};
function exact(value: unknown, keys: string[]) {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    Object.keys(value).some((key) => !keys.includes(key)) ||
    keys.some((key) => !Object.hasOwn(value, key))
  )
    throw Error('invalid_manifest');
}
export function canonicalPublicBatch(text: string): PublicBatch {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw Error('invalid_manifest');
  }
  const batch = parsePublicBatch(value);
  if (text.replace(/\r\n/g, '\n') !== JSON.stringify(batch, null, 2) + '\n')
    throw Error('invalid_manifest');
  return batch;
}
export function parsePublicBatch(value: unknown, digest?: string): PublicBatch {
  exact(value, ['format', 'id', 'entries']);
  const batch = value as PublicBatch;
  if (
    batch.format !== 'openmedtalk.editorial-batch.v1' ||
    !isBatchId(batch.id) ||
    !Array.isArray(batch.entries) ||
    !batch.entries.length ||
    batch.entries.length > 100 ||
    Buffer.byteLength(JSON.stringify(batch, null, 2) + '\n') > 900_000 ||
    (digest && revisionHash(batch) !== digest)
  )
    throw Error('invalid_manifest');
  const seen = new Set<string>();
  for (const entry of batch.entries) {
    exact(entry, [
      'itemId',
      'locale',
      'sourceHash',
      'revisionHash',
      'sourceVersion',
      'origin',
      'payload',
    ]);
    if (
      typeof entry.itemId !== 'string' ||
      !/^(?!__proto__$|constructor$|prototype$)[-a-zA-Z0-9_]{1,100}$/.test(entry.itemId) ||
      !isRevisionHash(entry.revisionHash) ||
      !isRevisionHash(entry.sourceHash) ||
      !Number.isSafeInteger(entry.sourceVersion) ||
      entry.sourceVersion < 1 ||
      !locales.some((l) => l.id === entry.locale) ||
      ['da', 'en'].includes(entry.locale) ||
      !['human', 'ai_generated', 'source_draft'].includes(entry.origin)
    )
      throw Error('invalid_manifest');
    const key = entry.itemId + ':' + entry.locale;
    if (seen.has(key)) throw Error('invalid_manifest');
    seen.add(key);
    exact(entry.payload, ['text', 'response', 'nonanswers']);
    if (
      typeof entry.payload.text !== 'string' ||
      !entry.payload.text.trim() ||
      entry.payload.text.length > 4000
    )
      throw Error('invalid_manifest');
  }
  return batch;
}
function checkEntry(source: EditorialSource, entry: PublicTranslation) {
  const unit = reviewUnitSources(source as ReviewCatalog).find(unit => unit.item.id === entry.itemId);
  if (unit && revisionHash(unit) === entry.sourceHash) {
    if (unit.item.sourceVersion !== entry.sourceVersion) throw Error('release_conflict');
    const fields = reviewFields(unit as ReviewSource,entry.payload);
    const normalized = applyReviewEdits(unit as ReviewSource,Object.fromEntries(fields.map(f=>[f.path,f.value])));
    if (revisionHash(normalized)!==revisionHash(entry.payload)) throw Error('invalid_manifest');
    return normalized;
  }
  const item = source.items.find((item) => item.id === entry.itemId);
  if (!item || item.sourceVersion !== entry.sourceVersion) throw Error('release_conflict');
  const snapshot = {
    item,
    response: source.responseTypes[item.responseType],
    nonanswers: source.commonNonanswers,
    presentationPolicy: source.presentationPolicy,
    summaryPolicy: source.summaryPolicy,
  };
  if (revisionHash(snapshot) !== entry.sourceHash) throw Error('release_conflict');
  const fields = reviewFields(snapshot as ReviewSource, entry.payload);
  const normalized = applyReviewEdits(
    snapshot as ReviewSource,
    Object.fromEntries(fields.map((f) => [f.path, f.value])),
  );
  if (revisionHash(normalized) !== revisionHash(entry.payload)) throw Error('invalid_manifest');
  return normalized;
}
export function rebindOverrides(
  source: EditorialSource,
  existing: EditorialOverrides,
): EditorialOverrides {
  exact(existing, ['format', 'sourceCatalogHash', 'items']);
  if (
    existing.format !== 'openmedtalk.editorial-overrides.v1' ||
    !existing.items ||
    typeof existing.items !== 'object' ||
    Array.isArray(existing.items) ||
    (existing.sourceCatalogHash !== null && !isRevisionHash(existing.sourceCatalogHash))
  )
    throw Error('invalid_manifest');
  const result = structuredClone(existing);
  for (const [itemId, translations] of Object.entries(result.items))
    for (const [locale, entry] of Object.entries(translations)) {
      exact(entry, [
        'sourceHash',
        'revisionHash',
        'sourceVersion',
        'batchId',
        'batchDigest',
        'origin',
        'payload',
      ]);
      if (!isBatchId(entry.batchId) || !isRevisionHash(entry.batchDigest))
        throw Error('invalid_manifest');
      const batch = parsePublicBatch({
        format: 'openmedtalk.editorial-batch.v1',
        id: entry.batchId,
        entries: [
          {
            itemId,
            locale,
            sourceHash: entry.sourceHash,
            revisionHash: entry.revisionHash,
            sourceVersion: entry.sourceVersion,
            origin: entry.origin,
            payload: entry.payload,
          },
        ],
      });
      checkEntry(source, batch.entries[0]!);
    }
  result.sourceCatalogHash = Object.keys(result.items).length
    ? createHash('sha256').update(JSON.stringify(source)).digest('hex')
    : null;
  return result;
}
export function validateActiveOverrides(
  source: EditorialSource,
  existing: EditorialOverrides,
  load: (id: string) => unknown,
) {
  const result = rebindOverrides(source, existing),
    loaded = new Map<string, PublicBatch>();
  for (const [itemId, translations] of Object.entries(result.items))
    for (const [locale, entry] of Object.entries(translations)) {
      let batch = loaded.get(entry.batchId);
      if (!batch) {
        batch = parsePublicBatch(load(entry.batchId), entry.batchDigest);
        loaded.set(entry.batchId, batch);
      }
      const translation = batch.entries.find(
        (value) =>
          value.itemId === itemId &&
          value.locale === locale &&
          value.revisionHash === entry.revisionHash,
      );
      if (!translation) throw Error('invalid_manifest');
      const expected: EditorialOverride = {
        sourceHash: translation.sourceHash,
        revisionHash: translation.revisionHash,
        sourceVersion: translation.sourceVersion,
        origin: translation.origin,
        payload: checkEntry(source, translation),
        batchId: batch.id,
        batchDigest: entry.batchDigest,
      };
      if (revisionHash(expected) !== revisionHash(entry)) throw Error('invalid_manifest');
    }
  return result;
}
export function applyBatch(
  source: EditorialSource,
  existing: EditorialOverrides,
  value: unknown,
  digest: string,
): EditorialOverrides {
  const batch = parsePublicBatch(value, digest),
    remaining = structuredClone(existing);
  for (const entry of batch.entries) {
    if (remaining.items[entry.itemId]) {
      delete remaining.items[entry.itemId]![entry.locale];
      if (!Object.keys(remaining.items[entry.itemId]!).length)
        delete remaining.items[entry.itemId];
    }
  }
  const result = rebindOverrides(source, remaining);
  for (const entry of batch.entries) {
    const payload = checkEntry(source, entry);
    result.items[entry.itemId] ??= {};
    result.items[entry.itemId]![entry.locale] = {
      sourceHash: entry.sourceHash,
      revisionHash: entry.revisionHash,
      sourceVersion: entry.sourceVersion,
      origin: entry.origin,
      payload,
      batchId: batch.id,
      batchDigest: digest,
    };
  }
  return rebindOverrides(source, result);
}
