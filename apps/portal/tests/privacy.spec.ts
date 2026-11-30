import { test, expect } from '@playwright/test';

test('mobile privacy policy is public, localized and readable on narrow screens', async ({ page, request }) => {
  expect((await request.get('/en/privacy')).status()).toBe(200);
  await page.goto('/en/privacy');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Privacy policy');
  await expect(page.getByRole('link', { name: 'patrick@avalab.dk' })).toBeVisible();
  await expect(page.getByText('Patrick Evald Jepsen · Avalab.dk', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Camera and QR transfers' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('link', { name: 'Dansk', exact: true }).click();
  await expect(page).toHaveURL(/\/da\/privacy$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Privatlivspolitik');
});
