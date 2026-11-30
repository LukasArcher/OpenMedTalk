import data from './data/locales.v1.json';
import uiBundle from './data/ui.bundle.v1.json';
import patientBundle from './data/patient.v0.2.draft.json';
import type { Locale } from '../schema/types';
export const locales = data;
export function localeDirection(locale: Locale): 'rtl' | 'ltr' {
  return data.find((entry) => entry.id === locale)?.direction === 'rtl' ? 'rtl' : 'ltr';
}
export function isAvailableLocale(id: unknown): id is Locale {
  const introductions = patientBundle.introduction as Record<
    string,
    { language: string; explanation: string }
  >;
  return (
    typeof id === 'string' &&
    Object.hasOwn(uiBundle, id) &&
    !!introductions[id]?.language?.trim() &&
    !!introductions[id]?.explanation?.trim() &&
    Object.values(patientBundle.items).every((i) => Object.hasOwn(i.text, id))
  );
}
export const availableLocales = locales.filter(
  (l) => l.developmentAvailable && isAvailableLocale(l.id),
);
