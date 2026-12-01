import { mkdirSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { completeIntroduction } from './introduction-helper';
import { ui } from '../../packages/translations/ui';
import { patientText } from '../../packages/translations/patient';

test.use({ viewport: { width: 390, height: 700 }, deviceScaleFactor: 2 });
for (const locale of ['en', 'da'] as const) {
  test(`capture six synthetic store layout previews: ${locale}`, async ({ page }) => {
    const t = ui[locale];
    const patient = locale === 'en' ? 'da' : 'en';
    const folder = `artifacts/store-assets/${locale}/web-preview`;
    mkdirSync(folder, { recursive: true });
    const capture = async (name: string) => {
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: `${folder}/${name}.png` });
    };
    await page.goto('/');
    await page.evaluate(locale => localStorage.setItem('openmedtalk.settings.v1', JSON.stringify({
      uiLocale: locale, theme: 'light', setupDone: true, favorites: [], recent: [],
    })), locale);
    await page.reload();
    await expect(page.getByRole('button', { name: t.settings, exact: true })).toBeVisible();
    await capture('01-languages');
    await page.getByRole('button', { name: t.worldMap, exact: true }).click();
    await expect(page.getByTestId('world-map')).toBeVisible();
    await capture('02-map');
    await page.getByRole('button', { name: t.back, exact: true }).click();
    await page.getByRole('button', { name: patient === 'da' ? /— Dansk$/ : /— English$/ }).last().click();
    await completeIntroduction(page, patient);
    await expect(page.getByRole('button', { name: t.search, exact: true })).toBeVisible();
    await expect(page.getByRole('tab', { name: t.log, exact: true })).toBeVisible();
    await capture('03-topics');
    await page.getByRole('button', { name: t.search, exact: true }).click();
    const question = patientText('thorax_001', 1, locale);
    await page.getByRole('textbox', { name: t.search, exact: true }).fill(question);
    await page.getByRole('button', { name: question, exact: true }).click();
    await expect(page.getByTestId('patient-question')).toBeVisible();
    await capture('04-question');
    await page.getByRole('button', { name: ui[patient].no, exact: true }).click();
    await page.getByRole('textbox', { name: t.search, exact: true }).fill('');
    const pain = patientText('pain_004', 1, locale);
    await page.getByRole('textbox', { name: t.search, exact: true }).fill(pain);
    await page.getByRole('button', { name: pain, exact: true }).click();
    await page.getByRole('button', { name: ui[patient].decrease, exact: true }).click();
    for (let step = 0; step < 4; step++)
      await page.getByRole('button', { name: ui[patient].increase, exact: true }).click();
    await expect(page.getByText('4 / 10', { exact: true })).toBeVisible();
    await capture('05-pain');
    await page.getByRole('button', { name: ui[patient].confirm, exact: true }).click();
    await page.getByRole('tab', { name: t.log, exact: true }).click();
    await page.getByRole('button', { name: t.all, exact: true }).click();
    await expect(page.getByTestId('log-event')).toHaveCount(2);
    await capture('06-log');
  });
}
