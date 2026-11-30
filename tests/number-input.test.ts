import { expect, it } from 'vitest';
import { parseNumberInput } from '../packages/schema/number-input';

it('preserves Western integer and decimal input without rounding', () => {
  expect(parseNumberInput('2')).toBe(2);
  expect(parseNumberInput(' 37,25 ')).toBe(37.25);
  expect(parseNumberInput('2.125')).toBe(2.125);
});
it('accepts Arabic-Indic and Persian digits and decimal separators', () => {
  expect(parseNumberInput('٢')).toBe(2);
  expect(parseNumberInput('٣٧٫٢٥')).toBe(37.25);
  expect(parseNumberInput('۱۲٫۵')).toBe(12.5);
});
it('rejects empty, grouped, exponential and ambiguous input', () => {
  for (const value of ['', ' ', '١٬٠٠٠', '1.2.3', '1e3', 'Infinity'])
    expect(() => parseNumberInput(value)).toThrow();
});
