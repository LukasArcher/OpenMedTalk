import { completeIntroduction } from './introduction-helper';
import { test, expect } from '@playwright/test';
import { ui } from '../../packages/translations/ui';
import { patientText } from '../../packages/translations/patient';
import { itemById } from '../../packages/clinical/catalog';

test('Polish draft stays independent of clinician language and produces literal localized logs', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const item = itemById('thorax_001');
  const sourceQuestion = patientText(item.id, item.sourceVersion, 'da');
  const polishQuestion = patientText(item.id, item.sourceVersion, 'pl');
  await page.goto('/');
  await page.getByRole('button', { name: 'Dansk', exact: true }).click();
  await page.getByRole('button', { name: ui.da.continue, exact: true }).click();
  await page.getByRole('button', { name: ui.da.continue, exact: true }).click();
  await page.getByRole('button', { name: ui.da.done, exact: true }).click();
  await page
    .getByRole('button', { name: /— Polski$/ })
    .last()
    .click();
  await completeIntroduction(page, 'pl');
  await page.getByRole('button', { name: ui.da.search, exact: true }).click();
  await page.getByRole('textbox', { name: ui.da.search, exact: true }).fill(sourceQuestion);
  await page.getByRole('button', { name: sourceQuestion, exact: true }).click();
  await expect(page.getByTestId('patient-question')).toContainText(polishQuestion);
  await expect(page.getByText(ui.pl.draft, { exact: true })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Nie', exact: true })).toBeVisible();
  await page.screenshot({ path: 'test-results/screens/patient-bool-pl.png', fullPage: true });
  await page.getByTestId('patient-question').click();
  await expect(page.getByTestId('patient-question')).toContainText(sourceQuestion);
  await page.getByRole('button', { name: 'Nie', exact: true }).click();
  await page.getByRole('tab', { name: ui.da.log, exact: true }).click();
  await page.getByRole('button', { name: ui.da.all, exact: true }).click();
  await expect(page.getByText(sourceQuestion, { exact: true }).last()).toBeVisible();
  await expect(page.getByText(ui.da.no, { exact: true }).last()).toBeVisible();
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Polski', exact: true }).click();
  await expect(page.getByText(ui.pl.settings, { exact: true })).toBeVisible();
  await page.screenshot({ path: 'test-results/screens/settings-pl.png', fullPage: true });
  await page.getByRole('button', { name: ui.pl.back, exact: true }).click();
  await page
    .getByRole('button', { name: /— Dansk$/ })
    .last()
    .click();
  await completeIntroduction(page, 'da');
  await page.getByRole('button', { name: ui.pl.search, exact: true }).click();
  await page.getByRole('textbox', { name: ui.pl.search, exact: true }).fill(polishQuestion);
  await page.getByRole('button', { name: polishQuestion, exact: true }).click();
  await expect(page.getByTestId('patient-question')).toContainText(sourceQuestion);
  await expect(page.getByRole('button', { name: ui.da.no, exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
