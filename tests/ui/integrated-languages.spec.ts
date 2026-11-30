import { completeIntroduction } from './introduction-helper';
import { test, expect } from '@playwright/test';
import { ui } from '../../packages/translations/ui';
import { patientText } from '../../packages/translations/patient';
import { languageName } from '../../packages/translations/language-names';
import { locales } from '../../packages/translations/locales';
import type { Locale } from '../../packages/schema/types';

const targets = locales
  .filter((locale) => locale.developmentAvailable && !['en', 'da'].includes(locale.id))
  .map((locale) => locale.id as Locale);
for (const locale of targets) {
  test(`${locale}: localized patient screen and literal Danish log without routine disclosure`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/');
    await page.getByRole('button', { name: 'Dansk', exact: true }).click();
    await page.getByRole('button', { name: ui.da.continue, exact: true }).click();
    await page.getByRole('button', { name: ui.da.continue, exact: true }).click();
    await page.getByRole('button', { name: ui.da.done, exact: true }).click();
    await expect(page.getByText(ui.da.draft, { exact: true })).toBeHidden();
    const metadata = locales.find((entry) => entry.id === locale)!;
    await page
      .getByRole('button', {
        name: `${languageName(locale, 'da')} — ${metadata.autonym}`,
        exact: true,
      })
      .last()
      .click();
    await completeIntroduction(page, locale);
    await page.getByRole('button', { name: ui.da.search, exact: true }).click();
    const original = patientText('thorax_001', 1, 'da');
    const translated = patientText('thorax_001', 1, locale);
    await page.getByRole('textbox', { name: ui.da.search, exact: true }).fill(original);
    await page.getByRole('button', { name: original, exact: true }).click();
    await expect(page.getByTestId('patient-question')).toContainText(translated);
    await expect(page.getByText(ui[locale].draft, { exact: true })).toBeHidden();
    await expect(page.getByRole('button', { name: ui[locale].no, exact: true })).toBeVisible();
    await expect(page.getByTestId('patient-question-text')).toHaveCSS(
      'direction',
      metadata.direction,
    );
    if (['ar', 'ps', 'pl'].includes(locale))
      await page.screenshot({
        path: `test-results/screens/integrated-${locale}.png`,
        fullPage: true,
      });
    await page.getByTestId('patient-question').click();
    await expect(page.getByTestId('patient-question')).toContainText(original);
    await expect(page.getByTestId('patient-question-text')).toHaveCSS('direction', 'ltr');
    await page.getByRole('button', { name: ui[locale].no, exact: true }).click();
    await page.getByRole('tab', { name: ui.da.log, exact: true }).click();
    await page.getByRole('button', { name: ui.da.all, exact: true }).click();
    await expect(page.getByText(original, { exact: true }).last()).toBeVisible();
    await expect(page.getByText(ui.da.no, { exact: true }).last()).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test('About holds AI/validation/privacy disclosures in English and Arabic, including dark mode', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await page.getByRole('button', { name: ui.en.continue, exact: true }).click();
  await page.getByRole('button', { name: ui.en.continue, exact: true }).click();
  await page.getByRole('button', { name: ui.en.done, exact: true }).click();
  await page.getByRole('button', { name: ui.en.settings, exact: true }).click();
  await page.getByRole('button', { name: ui.en.about, exact: true }).click();
  await expect(page.getByText(ui.en.aboutTranslations, { exact: true })).toBeVisible();
  await expect(page.getByText(ui.en.privacy, { exact: true })).toBeVisible();
  await page.screenshot({ path: 'test-results/screens/about-en.png', fullPage: true });
  await page.getByRole('button', { name: ui.en.back, exact: true }).click();
  await page.getByRole('button', { name: ui.en.dark, exact: true }).click();
  await page.getByRole('button', { name: 'العربية', exact: true }).click();
  await page.getByRole('button', { name: ui.ar.about, exact: true }).click();
  await expect(page.getByText(ui.ar.aboutTranslations, { exact: true })).toBeVisible();
  await expect(page.getByText(ui.ar.aboutTranslations, { exact: true })).toHaveCSS(
    'direction',
    'rtl',
  );
  await page.screenshot({ path: 'test-results/screens/about-ar-dark.png', fullPage: true });
});

test('Arabic numeric input and step controls preserve the literal count in a Danish log', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Dansk', exact: true }).click();
  await page.getByRole('button', { name: ui.da.continue, exact: true }).click();
  await page.getByRole('button', { name: ui.da.continue, exact: true }).click();
  await page.getByRole('button', { name: ui.da.done, exact: true }).click();
  await page
    .getByRole('button', { name: `${languageName('ar', 'da')} — العربية`, exact: true })
    .last()
    .click();
  await completeIntroduction(page, 'ar');
  await page.getByRole('button', { name: ui.da.search, exact: true }).click();
  const question = patientText('abdomen_008', 1, 'da');
  await page.getByRole('textbox', { name: ui.da.search, exact: true }).fill(question);
  await page.getByRole('button', { name: question, exact: true }).click();
  await page.getByRole('textbox', { name: ui.ar.value, exact: true }).fill('٢');
  await page.getByRole('button', { name: ui.ar.increase, exact: true }).click();
  await expect(page.getByRole('textbox', { name: ui.ar.value, exact: true })).toHaveValue('3');
  await page.getByRole('textbox', { name: ui.ar.value, exact: true }).fill('٢');
  await page.getByRole('button', { name: ui.ar.confirm, exact: true }).click();
  await expect(page.getByRole('textbox', { name: ui.da.search, exact: true })).toBeVisible();
  await page.getByRole('tab', { name: ui.da.log, exact: true }).click();
  await page.getByRole('button', { name: ui.da.all, exact: true }).click();
  await expect(page.getByText(question, { exact: true }).last()).toBeVisible();
  await expect(page.getByTestId('log-event').getByText('2', { exact: true })).toBeVisible();
});
