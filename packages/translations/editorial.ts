import type { TranslationPayload } from '../editorial/catalog-types';
export interface EditorialOverride {
  sourceHash: string;
  revisionHash: string;
  sourceVersion: number;
  batchId: string;
  batchDigest: string;
  origin: 'human' | 'ai_generated' | 'source_draft';
  payload: TranslationPayload;
}
export interface EditorialOverrides {
  format: 'openmedtalk.editorial-overrides.v1';
  sourceCatalogHash: string | null;
  items: Record<string, Record<string, EditorialOverride>>;
}
export function mergeLocalizedLabels(
  base: unknown,
  translated: unknown,
  locale: string,
): unknown {
  if (Array.isArray(base))
    return base.map((entry, index) => {
      const values = Array.isArray(translated) ? translated : [];
      const replacement =
        entry && typeof entry === 'object' && 'id' in entry
          ? values.find((value) => value && typeof value === 'object' && value.id === entry.id)
          : values[index];
      return mergeLocalizedLabels(entry, replacement, locale);
    });
  if (base && typeof base === 'object') {
    const record = base as Record<string, unknown>;
    if (typeof record.en === 'string' && typeof record.da === 'string')
      return typeof translated === 'string' ? { ...record, [locale]: translated } : record;
    const values =
      translated && typeof translated === 'object'
        ? (translated as Record<string, unknown>)
        : {};
    return Object.fromEntries(
      Object.entries(record).map(([key, value]) => [
        key,
        mergeLocalizedLabels(value, values[key], locale),
      ]),
    );
  }
  return base;
}
