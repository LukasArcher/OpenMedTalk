import { expect, it } from 'vitest';
import { availableLocales, isAvailableLocale, locales } from '../packages/translations/locales';
import { languageOptions, parseProfile } from '../packages/editorial/profile';

it('registers Faroese for manual editorial translation while keeping it unavailable in mobile', () => {
  expect(locales.find((locale) => locale.id === 'fo')).toMatchObject({
    autonym: 'Føroyskt',
    developmentAvailable: false,
    countries: ['Faroe Islands'],
  });
  expect(languageOptions.some((locale) => locale.id === 'fo')).toBe(true);
  const profile = parseProfile({
    profession: 'Interpreter',
    interfaceLanguage: 'da',
    publicCredit: false,
    displayName: '',
    languages: [{ language: 'fo', proficiency: 'native' }],
  });
  expect(profile.languages).toEqual([{ language: 'fo', proficiency: 'native' }]);
  expect(isAvailableLocale('fo')).toBe(false);
  expect(availableLocales.some((locale) => locale.id === 'fo')).toBe(false);
});
