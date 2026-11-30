import { completeIntroduction } from './introduction-helper';
import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 320, height: 740 } });
test('Danish headings and witness duration units remain usable on a narrow screen', async ({
  page,
}) => {
  test.setTimeout(45000);
  await page.goto('/');
  await page.getByRole('button', { name: 'Dansk', exact: true }).click();
  await page.getByRole('button', { name: 'Fortsæt', exact: true }).click();
  await page.getByRole('button', { name: 'Fortsæt', exact: true }).click();
  await page.getByRole('button', { name: 'Færdig', exact: true }).click();
  await page.getByRole('button', { name: 'dansk — Dansk', exact: true }).last().click();
  await completeIntroduction(page, 'da');
  await page.getByText('Vidnespørgsmål', { exact: true }).click();
  const heading = page.getByRole('heading', { name: 'Vidnespørgsmål', exact: true });
  await expect(heading).toBeVisible();
  expect((await heading.boundingBox())!.height).toBeLessThanOrEqual(32);
  await page.screenshot({ path: 'test-results/screens/witness-heading-320.png' });
  await page
    .getByRole('button', { name: 'Hvor længe varede de ukontrollerede ryk?', exact: true })
    .click();
  for (const unit of ['Sekunder', 'Minutter', 'Timer'])
    await expect(page.getByRole('button', { name: unit, exact: true })).toBeVisible();
  for (const unit of ['Dage', 'Uger', 'Måneder', 'År'])
    await expect(page.getByRole('button', { name: unit, exact: true })).toHaveCount(0);
  await page.screenshot({ path: 'test-results/screens/witness-duration-320.png' });
});
