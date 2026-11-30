import { it, expect } from 'vitest';
import { catalog } from '../packages/clinical/catalog';
import { createEvent } from '../packages/clinical/session';
import { validateSession } from '../packages/transfer';

it('restricts witnessed jerking duration to seconds, minutes and hours at the event boundary', () => {
  for (const unit of ['s', 'min', 'h'])
    expect(() =>
      createEvent(
        'synthetic-duration',
        'witness_007',
        'da',
        { kind: 'number', value: 2, unit },
        '2026-01-01T10:00:00Z',
      ),
    ).not.toThrow();
  for (const unit of ['d', 'wk', 'mo', 'yr'])
    expect(() =>
      createEvent(
        'synthetic-duration',
        'witness_007',
        'da',
        { kind: 'number', value: 2, unit },
        '2026-01-01T10:00:00Z',
      ),
    ).toThrow();
  const other = catalog.items.find(
    (item) => item.responseType === 'duration' && item.id !== 'witness_007',
  )!;
  expect(() =>
    createEvent(
      'synthetic-other-duration',
      other.id,
      'da',
      { kind: 'number', value: 2, unit: 'd' },
      '2026-01-01T10:00:00Z',
    ),
  ).not.toThrow();
});

it('places communication and general before the ABCDE-oriented clinical categories', () => {
  expect(catalog.categories.slice(0, 7).map((category) => category.id)).toEqual([
    'intro',
    'general',
    'airway',
    'lungs',
    'heart',
    'neuro',
    'thorax',
  ]);
});

it('rejects restricted duration units in transferred answers and correction histories', () => {
  const timestamp = '2026-01-01T10:00:00.000Z';
  const event = createEvent(
    'synthetic-witness',
    'witness_007',
    'da',
    { kind: 'number', value: 2, unit: 'min' },
    timestamp,
  );
  expect(() => validateSession({ id: 'synthetic-session', events: [event] })).not.toThrow();
  const forbidden = { kind: 'number', value: 2, unit: 'd' };
  expect(() =>
    validateSession({ id: 'synthetic-session', events: [{ ...event, answer: forbidden }] }),
  ).toThrow();
  expect(() =>
    validateSession({
      id: 'synthetic-session',
      events: [
        {
          ...event,
          correctedAt: timestamp,
          corrections: [{ answer: forbidden, patientLocale: 'da', timestamp }],
        },
      ],
    }),
  ).toThrow();
});
