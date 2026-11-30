import { test, expect } from '@playwright/test';
test('signed-out account routes and mutation boundaries', async ({ page, request }) => {
  await page.goto('/en/account/profile');
  await expect(page).toHaveURL(/\/auth\/sign-in/);
  expect((await request.get('/api/profile')).status()).toBe(401);
  expect((await request.get('/api/admin/users')).status()).toBe(403);
  expect((await request.get('/api/admin/releases')).status()).toBe(403);
  expect((await request.get('/api/exports/invalid?digest=invalid')).status()).toBe(404);
  expect((await request.post('/api/admin/releases',{data:{action:'publish'},headers:{origin:'http://localhost:3000'}})).status()).toBe(403);
  expect((await request.post('/api/auth/sign-in/email',{data:{password:'x'.repeat(17000)},headers:{origin:'http://localhost:3000'}})).status()).toBe(413);
  expect((await request.get('/api/reviews?language=ar&queue=control')).status()).toBe(401);
  expect((await request.put('/api/admin/credit', {data:{},headers:{origin:'http://localhost:3000'}})).status()).toBe(403);
  await page.goto('/en/account/reviewer');
  await expect(page).toHaveURL(/\/auth\/sign-in/);
  expect(
    (
      await request.put('/api/profile', {
        data: { role: 'admin' },
        headers: { origin: 'https://untrusted.example' },
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await request.post('/api/auth/admin/create-user', {
        data: {},
        headers: { origin: 'http://localhost:3000' },
      })
    ).status(),
  ).toBe(404);
  expect(
    (
      await request.post('/api/auth/delete-user', {
        data: {},
        headers: { origin: 'http://localhost:3000' },
      })
    ).status(),
  ).toBe(404);
  expect(
    (
      await request.post('/api/auth/unlink-account', {
        data: { providerId: 'google' },
        headers: { origin: 'http://localhost:3000' },
      })
    ).status(),
  ).toBe(404);
});
test('localized registration, reset and verification forms', async ({ page }, testInfo) => {
  await page.goto('/en/auth/sign-up');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Create account');
  await expect(page.getByRole('button', { name: 'GitHub', exact: true })).toBeVisible();
  await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute(
    'autocomplete',
    'new-password',
  );
  await page.screenshot({ path: testInfo.outputPath('signup.png'), fullPage: true });
  await page.goto('/da/auth/forgot-password');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Glemt adgangskode');
  await page.goto('/da/auth/reset-password');
  await expect(page.getByLabel('Ny adgangskode')).toBeVisible();
  await page.goto('/da/auth/verify-email');
  await expect(page.getByLabel('Bekræftelseskode')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
