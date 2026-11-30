import { test, expect } from '@playwright/test';
import { completeIntroduction } from './introduction-helper';

async function setup(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
}

test('language introduction permits return to picker and never records comprehension or acknowledgement', async ({
  page,
}) => {
  await setup(page);
  await expect(page.getByRole('button', { name: /— Kalaallisut$/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'English — English', exact: true }).last().click();
  await expect(page.getByTestId('patient-question')).toContainText('Do you understand English?');
  await page.getByRole('button', { name: 'No', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Patient language', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'English — English', exact: true }).last().click();
  await completeIntroduction(page, 'en');
  await page.getByRole('tab', { name: 'Log', exact: true }).click();
  await expect(page.getByTestId('log-event')).toHaveCount(0);
});

test('introduction source toggle and back preserve patient language and existing literal answers', async ({
  page,
}) => {
  await setup(page);
  await page.getByRole('button', { name: 'Danish — Dansk', exact: true }).last().click();
  await expect(page.getByTestId('patient-question')).toContainText('Forstår du');
  await page.screenshot({ path: 'test-results/screens/introduction-da.png', fullPage: true });
  await page.getByTestId('patient-question').click();
  await expect(page.getByTestId('patient-question')).toContainText('Do you understand Danish?');
  await expect(page.getByRole('button', { name: 'Ja', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Ja', exact: true }).click();
  await expect(page.getByTestId('patient-question')).toContainText('Da vi ikke forstår dit sprog');
  await page.screenshot({
    path: 'test-results/screens/introduction-explanation-da.png',
    fullPage: true,
  });
  await page.getByRole('button', { name: 'Tilbage', exact: true }).click();
  await expect(page.getByTestId('patient-question')).toContainText('Forstår du');
  await completeIntroduction(page, 'da');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await page.getByRole('textbox', { name: 'Search', exact: true }).fill('Do you have chest pain?');
  await page.getByRole('button', { name: 'Do you have chest pain?', exact: true }).click();
  await page.getByRole('button', { name: 'Ja', exact: true }).click();
  await page.getByRole('tab', { name: 'Questions', exact: true }).click();
  await page.getByRole('button', { name: 'Patient language: Danish', exact: true }).click();
  await page.getByRole('button', { name: 'English — English', exact: true }).last().click();
  await completeIntroduction(page, 'en');
  await page.getByRole('tab', { name: 'Log', exact: true }).click();
  await page.getByRole('button', { name: 'Chronological', exact: true }).click();
  await expect(page.getByTestId('log-event')).toHaveCount(1);
  await expect(page.getByTestId('log-event')).toContainText('Do you have chest pain?');
  await expect(page.getByTestId('log-event')).toContainText('Yes');
});
