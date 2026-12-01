import { test, expect } from '@playwright/test';
test('theme follows system, persists explicit choice and returns to system', async ({ page },testInfo) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/da');
  const theme = page.getByRole('combobox', { name: 'Udseende', exact: true });
  await expect(theme).toBeVisible();
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark');
  await page.screenshot({path:testInfo.outputPath('home-dark.png'),fullPage:true});
  await theme.selectOption('light');
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light');
  await page.screenshot({path:testInfo.outputPath('home-light.png'),fullPage:true});
  await page.reload();
  await expect(theme).toHaveValue('light');
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light');
  await theme.selectOption('dark');
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark');
  await theme.selectOption('system');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light');
  await page.goto('/en/auth/sign-in');
  await expect(page.getByRole('combobox', { name: 'Appearance', exact: true })).toHaveValue(
    'system',
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
