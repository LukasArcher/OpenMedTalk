import { it, expect, vi } from 'vitest';
vi.mock('../packages/translations/data/patient.v0.2.draft.json', () => ({
  default: {
    sourceHash: 'a'.repeat(64),
    contentHash: 'c'.repeat(64),
    version: 'synthetic',
    items: {
      synthetic_001: {
        version: 1,
        text: { en: 'Synthetic source', da: 'Syntetisk kilde', ar: 'Synthetic AI target' },
      },
    },
    responseTypes: {
      bool: {
        kind: 'single_choice',
        recordsAnswer: true,
        options: [
          {
            id: 'yes',
            label: { en: 'Synthetic yes', da: 'Syntetisk ja', ar: 'Synthetic AI yes' },
          },
        ],
      },
    },
    commonNonanswers: [
      { id: 'unknown', label: { en: 'Unknown', da: 'Ukendt', ar: 'Synthetic AI unknown' } },
    ],
  },
}));
vi.mock('../packages/translations/data/editorial-overrides.v1.json', () => ({
  default: {
    format: 'openmedtalk.editorial-overrides.v1',
    sourceCatalogHash: 'a'.repeat(64),
    items: {
      synthetic_001: {
        ar: {
          sourceVersion: 1,
          payload: {
            text: 'Synthetic reviewed target',
            response: { options: [{ id: 'yes', label: 'Synthetic reviewed yes' }] },
            nonanswers: [{ id: 'unknown', label: 'Synthetic reviewed unknown' }],
          },
        },
      },
    },
  },
}));
import { patientText, patientResponse } from '../packages/translations/patient';
it('uses reviewed per-item question, answer and nonanswer text while preserving source language', () => {
  expect(patientText('synthetic_001', 1, 'ar')).toBe('Synthetic reviewed target');
  expect(patientText('synthetic_001', 1, 'en')).toBe('Synthetic source');
  const { spec, nonanswers } = patientResponse('synthetic_001', 1, 'bool', 'ar');
  expect(spec.options?.[0]?.label.ar).toBe('Synthetic reviewed yes');
  expect(spec.options?.[0]?.label.en).toBe('Synthetic yes');
  expect(nonanswers[0]?.label.ar).toBe('Synthetic reviewed unknown');
  expect(() => patientText('synthetic_001', 2, 'ar')).toThrow('unavailable');
});
