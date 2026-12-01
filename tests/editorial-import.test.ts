import { expect, it } from 'vitest';
import source from '../docs/clinical/source-library-v0.2.draft.json';
import patient from '../packages/translations/data/patient.v0.2.draft.json';
import ui from '../packages/translations/data/ui.bundle.v1.json';
import { buildEditorialImport } from '../scripts/lib/editorial-import';
import { createHash } from 'node:crypto';
import { patientContentHash } from '../scripts/lib/patient-bundle-hash';

it('freezes the actual source and complete question/response bundles without approval', () => {
  const result = buildEditorialImport(source, patient, ui);
  expect(result.sources.filter(row=>row.payload.kind === 'question')).toHaveLength(579);
  expect(result.sources.some(row=>row.itemId === 'answers_bool')).toBe(true);
  expect(result.locales).toContain('fo');
  expect(result.translations.some((row) => row.locale === 'fo')).toBe(false);
  expect(result.translations).toHaveLength(result.sources.length * 44);
  expect(result.translations.some((row) => row.locale === 'kl')).toBe(false);
  const question = result.translations.find(
    (row) => row.locale === 'ar' && row.itemId === 'intro_001',
  )!;
  expect(question.origin).toBe('ai_generated');
  expect(question.payload.text).toBe(patient.items.intro_001.text.ar);
  expect(question.sourceHash).toHaveLength(64);
  expect(buildEditorialImport(source, patient, ui).id).toBe(result.id);
}, 15000);
it('rejects stale hashes, missing entries and missing target response labels', () => {
  const changed = structuredClone(patient);
  changed.sourceHash = '0'.repeat(64);
  expect(() => buildEditorialImport(source, changed, ui)).toThrow();
  const corrupt = structuredClone(patient);
  corrupt.items.intro_001.text.ar = '';
  expect(() => buildEditorialImport(source, corrupt, ui)).toThrow();
  const broken = structuredClone(patient);
  broken.responseTypes.bool.options[0]!.label.ar = '';
  broken.contentHash = patientContentHash(broken, ui);
  expect(() => buildEditorialImport(source, broken, ui)).toThrow();
  const missing = structuredClone(patient);
  missing.responseTypes.bool.options = [];
  missing.contentHash = patientContentHash(missing, ui);
  expect(() => buildEditorialImport(source, missing, ui)).toThrow();
  const drift = structuredClone(patient);
  drift.commonNonanswers[0]!.label.en = 'Different source';
  drift.contentHash = patientContentHash(drift, ui);
  expect(() => buildEditorialImport(source, drift, ui)).toThrow();
});
it('invalidates the exact source revision when an item response policy changes', () => {
  const before = buildEditorialImport(source, patient, ui);
  const changedSource = structuredClone(source);
  changedSource.items.find((item) => item.id === 'witness_007')!.allowedUnits = ['s', 'min'];
  const changedPatient = structuredClone(patient);
  changedPatient.sourceHash = createHash('sha256')
    .update(JSON.stringify(changedSource))
    .digest('hex');
  changedPatient.contentHash = patientContentHash(changedPatient, ui);
  const after = buildEditorialImport(changedSource, changedPatient, ui);
  expect(after.sources.find((s) => s.itemId === 'witness_007')!.hash).not.toBe(
    before.sources.find((s) => s.itemId === 'witness_007')!.hash,
  );
  expect(after.sources.find((s) => s.itemId === 'intro_001')!.hash).toBe(
    before.sources.find((s) => s.itemId === 'intro_001')!.hash,
  );
  expect(after.id).not.toBe(before.id);
}, 15000);
