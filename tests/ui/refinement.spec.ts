import { completeIntroduction } from './introduction-helper';
import { test, expect } from '@playwright/test';
test.use({ viewport: { width: 320, height: 740 } });
test('compact navigation, explicit pain selection and distinct literal log hierarchy', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await page.getByRole('button', { name: 'English — English', exact: true }).last().click();
  await completeIntroduction(page, 'en');
  const tabs = page.getByRole('tablist').getByRole('tab');
  await expect(tabs).toHaveCount(3);
  const bounds = await tabs.evaluateAll((elements) =>
    elements.map((element) => ({
      width: element.getBoundingClientRect().width,
      height: element.getBoundingClientRect().height,
    })),
  );
  expect(new Set(bounds.map((bound) => Math.round(bound.width))).size).toBe(1);
  expect(bounds.every((bound) => bound.height >= 48 && bound.height <= 80)).toBe(true);
  await page.screenshot({ path: 'test-results/screens/refined-categories.png', fullPage: true });
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  const question = 'How severe is your pain right now, from 0 to 10?';
  await page.getByRole('textbox', { name: 'Search', exact: true }).fill(question);
  await page.getByRole('button', { name: question, exact: true }).click();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(
    page.getByText('Invalid value. Check the value and unit.', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Decrease', exact: true }).click();
  await expect(page.getByText('0 / 10', { exact: true })).toBeVisible();
  await expect(page.getByRole('slider')).toHaveAttribute('max', '10');
  await page.getByRole('slider').press('End');
  await expect(page.getByText('10 / 10', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '7', exact: true })).toHaveCount(0);
  await page.getByRole('slider').press('ArrowLeft');
  await page.getByRole('slider').press('ArrowLeft');
  await page.getByRole('slider').press('ArrowLeft');
  await expect(page.getByText('7 / 10', { exact: true })).toBeVisible();
  const nonanswers = [
    page.getByRole('button', { name: 'Do not know', exact: true }),
    page.getByRole('button', { name: 'Do not understand', exact: true }),
  ];
  const first = await nonanswers[0]!.boundingBox();
  const second = await nonanswers[1]!.boundingBox();
  expect(first!.width).toBe(second!.width);
  expect(first!.height).toBe(second!.height);
  await page.screenshot({ path: 'test-results/screens/refined-pain.png', fullPage: true });
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await page.getByRole('tab', { name: 'Log', exact: true }).click();
  await page.getByRole('button', { name: 'OPQRST', exact: true }).click();
  await expect(page.getByText('S  Severity', { exact: true })).toBeVisible();
  const entry = page.getByTestId('log-event').first();
  await expect(entry.getByText('7 / 10', { exact: true })).toHaveCSS('font-size', '24px');
  await expect(entry.getByText(question, { exact: true })).toHaveCSS('font-size', '16px');
  await page.screenshot({ path: 'test-results/screens/refined-log.png', fullPage: true });
  await entry.click();
  await expect(page.getByRole('button', { name: 'Edit', exact: true })).toBeVisible();
});
