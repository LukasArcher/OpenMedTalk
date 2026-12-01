import { test, expect } from '@playwright/test';

test('public journey, language switch and actual source example', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page).toHaveURL(/\/da$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'da');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Klinisk kommunikation på patientens sprog.');
  await expect(page.getByText('I am here to help you.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Dansk', exact: true }).click();
  await expect(page.getByText('Jeg er her for at hjælpe dig.', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('home.png'), fullPage: true });
  await page.getByRole('link', { name: 'English', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Clinical communication');
  await page.getByRole('link', { name: 'Contributors', exact: true }).click();
  await expect(page.getByText('No public contributor profiles yet.')).toBeVisible();
  await page.getByRole('link', { name: 'Dansk', exact: true }).click();
  await expect(page).toHaveURL(/\/da\/contributors$/);
  await expect(page.getByText('Ingen offentlige bidragyderprofiler endnu.')).toBeVisible();
  await page.getByRole('link', { name: 'English', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Contributors', exact: true })).toHaveAttribute('aria-current', 'page');
  await page.getByRole('link', { name: 'Become a contributor', exact: true }).first().click();
  await expect(page.getByRole('link', { name: 'Create account', exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('keyboard skip link and security headers', async ({ page, request }) => {
  const response = await request.get('/da');
  expect(response.headers()['x-frame-options']).toBe('DENY');
  expect(response.headers()['x-content-type-options']).toBe('nosniff');
  await page.goto('/da');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Gå til indhold' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main$/);
});

test('unknown locale is rejected', async ({ request }) => {
  expect((await request.get('/xx')).status()).toBe(404);
});
