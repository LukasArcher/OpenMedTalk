import { test, expect } from '@playwright/test';

test('Settings exposes the privacy policy and the full text works offline', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('openmedtalk.settings.v1', JSON.stringify({
    uiLocale: 'en', theme: 'light', setupDone: true,
  })));
  await page.reload();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'Privacy policy', exact: true }).click();
  await expect(page.getByText('Who is responsible', { exact: true })).toBeVisible();
  await context.setOffline(true);
  await expect(page.getByText('patrick@avalab.dk', { exact: true })).toBeAttached();
  await page.getByRole('button', { name: 'Dansk', exact: true }).click();
  await expect(page.getByText('Hvem er ansvarlig', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /https:\/\/.+\/da\/privacy/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
