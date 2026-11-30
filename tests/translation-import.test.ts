import { expect, it } from 'vitest';
import { candidateTranslations } from '../scripts/lib/translation-candidate';

const expected = {
  packageId: 'synthetic-package',
  batchId: '01-clinical',
  sourceHash: 'source',
  batchSourceHash: 'batch',
  targetLocale: 'uk',
  entryIds: ['synthetic_question'],
};
const candidate = {
  ...expected,
  status: 'ai_generated',
  translations: { synthetic_question: 'Синтетичне запитання?' },
  provenance: { humanReviewed: false, clinicalValidation: false },
  issues: [],
};
it('accepts a complete candidate without changing its literal translation', () => {
  expect(candidateTranslations(candidate, expected)).toEqual(candidate.translations);
});
it('rejects mismatched metadata, partial text, added IDs and false approval claims', () => {
  for (const change of [
    { sourceHash: 'stale' },
    { batchSourceHash: 'stale' },
    { targetLocale: 'ru' },
    { translations: {} },
    { translations: { synthetic_question: null } },
    { translations: { synthetic_question: ' ' } },
    { translations: { synthetic_question: 'Text', extra: 'Injected' } },
    { provenance: { humanReviewed: true, clinicalValidation: false } },
    { issues: [{ entryId: 'unknown' }] },
  ])
    expect(() => candidateTranslations({ ...candidate, ...change }, expected)).toThrow();
});
