import { describe, expect, it } from 'vitest';
import { parseProfile } from '../packages/editorial/profile';

const input = {
  profession: 'Nurse',
  interfaceLanguage: 'en',
  publicCredit: false,
  displayName: '',
  languages: [{ language: 'ar', proficiency: 'native' }],
};
describe('contributor profile boundary', () => {
  it('accepts a bounded real locale and clears nonpublic display names', () => {
    expect(parseProfile({ ...input, displayName: 'Private name' }).displayName).toBe('');
    expect(parseProfile(input).languages).toEqual(input.languages);
  });
  it.each([
    { ...input, role: 'admin' },
    { ...input, languages: [{ language: 'xx', proficiency: 'native' }] },
    { ...input, languages: [...input.languages, ...input.languages] },
    { ...input, profession: 'x'.repeat(121) },
    { ...input, publicCredit: true },
    { ...input, languages: [{ language: 'ar', proficiency: 'expert' }] },
    { ...input, languages: [] },
    { ...input, publicCredit: 'true' },
  ])('rejects invalid or privilege-bearing input', (value) =>
    expect(() => parseProfile(value)).toThrow(),
  );
});
