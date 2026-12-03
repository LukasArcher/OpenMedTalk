import { expect, it, vi } from 'vitest';
import { createEvent, groupedLog } from '../packages/clinical/session';

it('formats pain responses and decimal values when Intl lacks formatToParts', () => {
  const timestamp = '2026-01-01T10:00:00.000Z';
  const location = createEvent('location', 'pain_002', 'en', {
    kind: 'body',
    points: [{ view: 'front', region: 'right_hand' }],
  }, timestamp);
  const intensity = createEvent('intensity', 'pain_004', 'en', {
    kind: 'number',
    value: 7,
  }, timestamp);
  const temperature = createEvent('temperature', 'general_006', 'en', {
    kind: 'number',
    value: 37.2,
  }, timestamp);
  vi.stubGlobal('Intl', {
    NumberFormat: class {
      format = new IntlNumberFormat('da').format;
    },
  });
  try {
    const render = (events: typeof location[]) =>
      groupedLog({ id: 'synthetic', events }, 'da').flatMap((group) => group.events);
    expect(render([location])).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'location', answer: 'Forside: Højre hånd' }),
    ]));
    expect(render([location, intensity, temperature])).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'intensity', answer: '7 / 10' }),
      expect.objectContaining({ id: 'temperature', answer: expect.stringContaining('37,2') }),
    ]));
  } finally {
    vi.unstubAllGlobals();
  }
});

const IntlNumberFormat = Intl.NumberFormat;
