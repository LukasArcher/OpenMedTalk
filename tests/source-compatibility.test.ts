import { it, expect } from 'vitest';
import { assertTranslationSourceCompatible } from '../scripts/lib/source-compatibility';

it('permits only the documented category order and witnessed-duration metadata migration', () => {
  const original = {
    categories: [{ id: 'general' }, { id: 'airway' }],
    items: [{ id: 'witness_007', sourceVersion: 1, source: { en: 'How long?' } }],
  };
  const current = {
    ...original,
    categories: [...original.categories].reverse(),
    items: [{ ...original.items[0]!, allowedUnits: ['s', 'min', 'h'] }],
  };
  expect(() => assertTranslationSourceCompatible(original, current)).not.toThrow();
  expect(() =>
    assertTranslationSourceCompatible(original, {
      ...current,
      items: [{ ...current.items[0]!, source: { en: 'Different meaning?' } }],
    }),
  ).toThrow();
  expect(() =>
    assertTranslationSourceCompatible(original, {
      ...current,
      items: [{ ...current.items[0]!, allowedUnits: ['d'] }],
    }),
  ).toThrow();
});
