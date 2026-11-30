import { it, expect } from 'vitest';
import bundle from '../packages/translations/data/patient.v0.2.draft.json';
import { availableLocales, isAvailableLocale } from '../packages/translations/locales';

it('requires both localized patient introductions for every available language and archives Greenlandic', () => {
  const introductions = bundle.introduction as Record<
    string,
    { language: string; explanation: string }
  >;
  expect(availableLocales).toHaveLength(44);
  expect(isAvailableLocale('kl')).toBe(false);
  for (const locale of availableLocales) {
    expect(introductions[locale.id]!.language.split('{language}')).toHaveLength(2);
    expect(introductions[locale.id]!.explanation.trim().length).toBeGreaterThan(0);
  }
  expect(introductions.da!.language).toBe(
    'Forstår du {language}? Hvis ja, bedes du signalisere dette ved at nikke eller ved at løfte en hånd eller tommelfinger. Hvis det ikke går, kan du også blinke én gang tydeligt med øjnene.',
  );
  expect(introductions.da!.explanation).toBe(
    'Da vi ikke forstår dit sprog, bruger vi dette værktøj til at stille spørgsmål og give informationer på dit sprog. Vi kan ikke oversætte dine svar, så brug derfor tegn som svar.',
  );
});
