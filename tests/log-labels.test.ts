import { expect, it } from 'vitest';
import { logGroupLabel } from '../packages/clinical/log-labels';
it('keeps mnemonic headings in English independently of UI locale', () => {
  expect(logGroupLabel('ABCDE.A', 'da')).toBe('A  Airway');
  expect(logGroupLabel('SAMPLER.P', 'ar')).toBe('P  Past medical history');
  expect(logGroupLabel('OPQRST.R', 'da')).toBe('R  Region / radiation');
  expect(logGroupLabel('OTHER.safety', 'da')).toBe('Tryghed');
  expect(() => logGroupLabel('UNKNOWN', 'da')).toThrow();
});
