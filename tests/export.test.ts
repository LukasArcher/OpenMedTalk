import { expect, it } from 'vitest';
import { exportText } from '../packages/clinical/export';
import { createEvent, answerText } from '../packages/clinical/session';
import { patientText } from '../packages/translations/patient';
import { ui } from '../packages/translations/ui';

it('exports literal localized questions and answers without routine validation notices', () => {
  const event = createEvent(
    'synthetic-export',
    'thorax_001',
    'ar',
    { kind: 'choice', code: 'no' },
    '2026-01-01T10:00:00.000Z',
  );
  for (const locale of ['en', 'da', 'ar'] as const) {
    const result = exportText({ id: 'synthetic-export-session', events: [event] }, locale);
    expect(result).toContain(patientText(event.itemId, event.itemVersion, locale));
    expect(result).toContain(answerText(event, locale));
    expect(result).toContain(`OpenMedTalk · ${locale} · 0.2.0`);
    expect(result).not.toContain('-draft');
    expect(result).not.toContain(ui[locale].draft);
  }
});
