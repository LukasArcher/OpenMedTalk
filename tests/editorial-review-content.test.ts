import { expect, it } from 'vitest';
import { reviewFields, applyReviewEdits } from '../packages/editorial/review-content';
const source = {
  item: { source: { en: { text: 'Synthetic source' }, da: { text: 'Syntetisk kilde' } } },
  response: {
    kind: 'single_choice',
    options: [{ id: 'a', label: { en: 'Synthetic A', da: 'Syntetisk A' } }],
    recordsAnswer: true,
  },
  nonanswers: [{ id: 'unknown', label: { en: 'Unknown', da: 'Ukendt' } }],
};
it('starts missing targets empty and only exposes localized text fields', () => {
  expect(reviewFields(source, null)).toEqual([
    { path: '/text', source: 'Synthetic source', value: '' },
    { path: '/response/options/0/label', source: 'Synthetic A', value: '' },
    { path: '/nonanswers/0/label', source: 'Unknown', value: '' },
  ]);
  const payload = applyReviewEdits(source, {
    '/text': 'Ny tekst',
    '/response/options/0/label': 'A',
    '/nonanswers/0/label': 'Ved ikke',
  });
  expect(payload.response).toEqual({
    kind: 'single_choice',
    options: [{ id: 'a', label: 'A' }],
    recordsAnswer: true,
  });
});
it('rejects missing fields, blank labels, excessive text and structural injection', () => {
  for (const edits of [
    { '/text': 'Text' },
    { '/text': '', '/response/options/0/label': 'A', '/nonanswers/0/label': 'B' },
    { '/text': 'x'.repeat(4001), '/response/options/0/label': 'A', '/nonanswers/0/label': 'B' },
    {
      '/text': 'Text',
      '/response/options/0/label': 'A',
      '/nonanswers/0/label': 'B',
      '/response/kind': 'anything',
    },
  ])
    expect(() => applyReviewEdits(source, edits)).toThrow();
});
it('edits only the response controls used by the exact question', () => {
  const instruction = { ...source, response: { kind: 'info', recordsAnswer: false } };
  expect(reviewFields(instruction, null).map((field) => field.path)).toEqual(['/text']);
  const duration = {
    ...source,
    item: { ...source.item, allowedUnits: ['s'] },
    response: {
      kind: 'duration',
      recordsAnswer: true,
      units: [
        { id: 's', label: { en: 'Seconds', da: 'Sekunder' } },
        { id: 'd', label: { en: 'Days', da: 'Dage' } },
      ],
    },
  };
  expect(reviewFields(duration, null).some((field) => field.source === 'Days')).toBe(false);
});
