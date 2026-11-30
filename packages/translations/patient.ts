import bundle from './data/patient.v0.2.draft.json';
import type { Locale, ResponseSpec, Option } from '../schema/types';
import overrideData from './data/editorial-overrides.v1.json';
import { mergeLocalizedLabels, type EditorialOverrides } from './editorial';
const overrides = overrideData as EditorialOverrides;
export const patientResponseTypes = bundle.responseTypes as unknown as Record<
  string,
  ResponseSpec
>;
export const patientNonanswers = bundle.commonNonanswers as unknown as Option[];
export const sourceHash = bundle.sourceHash;
export const patientBundleHash = bundle.contentHash;
export const patientBundleVersion = bundle.version;
const items: Record<string, { version: number; text: Record<Locale, string> }> = bundle.items;
export function patientText(id: string, version: number, locale: Locale): string {
  const approved = patientOverride(id, version, locale);
  if (approved) return approved.payload.text;
  const item = items[id];
  if (!item || item.version !== version || !item.text[locale])
    throw Error('Patient translation unavailable');
  return item.text[locale];
}
function patientOverride(id: string, version: number, locale: string) {
  const value = overrides.items[id]?.[locale];
  if (value && (overrides.sourceCatalogHash !== sourceHash || value.sourceVersion !== version))
    throw Error('Patient translation unavailable');
  return value;
}
export function patientResponse(id: string, version: number, type: string, locale: Locale) {
  const value = patientOverride(id, version, locale);
  return {
    spec: (value
      ? mergeLocalizedLabels(patientResponseTypes[type], value.payload.response, locale)
      : patientResponseTypes[type]) as ResponseSpec,
    nonanswers: (value
      ? mergeLocalizedLabels(patientNonanswers, value.payload.nonanswers, locale)
      : patientNonanswers) as Option[],
  };
}
