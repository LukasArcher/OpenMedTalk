import { expect, type Page } from '@playwright/test';
import bundle from '../../packages/translations/data/patient.v0.2.draft.json';
import { patientResponseTypes } from '../../packages/translations/patient';
import { locales } from '../../packages/translations/locales';
import { ui } from '../../packages/translations/ui';
import type { Locale } from '../../packages/schema/types';

export async function completeIntroduction(page: Page, locale: Locale) {
  const introductions = bundle.introduction as Record<
    string,
    { language: string; explanation: string; languageName?: string }
  >;
  const text = introductions[locale]!;
  await expect(page.getByTestId('patient-question')).toHaveText(
    text.language.replace(
      '{language}',
      text.languageName ?? locales.find((entry) => entry.id === locale)!.autonym,
    ),
  );
  await page
    .getByRole('button', {
      name: patientResponseTypes.bool!.options![0]!.label[locale],
      exact: true,
    })
    .click();
  await expect(page.getByTestId('patient-question')).toHaveText(text.explanation);
  await page.getByRole('button', { name: ui[locale].continue, exact: true }).click();
}
