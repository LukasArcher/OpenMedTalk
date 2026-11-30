import localeData from '../translations/data/locales.v1.json';
import type { Proficiency } from './policy';

export const languageOptions = localeData.map(({ id, name, autonym }) => ({ id, name, autonym }));
export const proficiencies: readonly Proficiency[] = [
  'native',
  'fluent',
  'good',
  'basic',
  'A1',
  'A2',
  'B1',
  'B2',
  'C1',
  'C2',
];
export interface ProfileInput {
  profession: string;
  interfaceLanguage: 'da' | 'en';
  publicCredit: boolean;
  displayName: string;
  languages: { language: string; proficiency: Proficiency }[];
}
export function parseProfile(value: unknown): ProfileInput {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('invalid_profile');
  const p = value as Record<string, unknown>;
  if (
    Object.keys(p).some(
      (key) =>
        !['profession', 'interfaceLanguage', 'publicCredit', 'displayName', 'languages'].includes(
          key,
        ),
    )
  )
    throw Error('invalid_profile');
  if (typeof p.profession !== 'string' || !p.profession.trim() || p.profession.length > 120)
    throw Error('invalid_profession');
  if (p.interfaceLanguage !== 'da' && p.interfaceLanguage !== 'en') throw Error('invalid_profile');
  if (
    typeof p.publicCredit !== 'boolean' ||
    typeof p.displayName !== 'string' ||
    p.displayName.length > 60
  )
    throw Error('invalid_profile');
  if (p.publicCredit && !p.displayName.trim()) throw Error('invalid_display_name');
  if (
    !Array.isArray(p.languages) ||
    p.languages.length < 1 ||
    p.languages.length > languageOptions.length
  )
    throw Error('invalid_languages');
  const seen = new Set<string>();
  const languages = p.languages.map((entry: unknown) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry))
      throw Error('invalid_languages');
    const row = entry as Record<string, unknown>;
    if (
      Object.keys(row).some((key) => !['language', 'proficiency'].includes(key)) ||
      typeof row.language !== 'string' ||
      seen.has(row.language) ||
      !languageOptions.some((l) => l.id === row.language) ||
      !proficiencies.includes(row.proficiency as Proficiency)
    )
      throw Error('invalid_languages');
    seen.add(row.language);
    return { language: row.language, proficiency: row.proficiency as Proficiency };
  });
  return {
    profession: p.profession.trim(),
    interfaceLanguage: p.interfaceLanguage,
    publicCredit: p.publicCredit,
    displayName: p.publicCredit ? p.displayName.trim() : '',
    languages,
  };
}
