import { test, expect } from '@playwright/test';
import { ui } from '../../packages/translations/ui';
import { countryName } from '../../packages/geography/world';
test.use({ hasTouch: true });

test('offline country map supports zoom, pan, country selection and explicit language selection', async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  const failedRequests: string[] = [];
  page.on('requestfailed', (r) => failedRequests.push(r.url()));
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await page.getByRole('button', { name: 'World map', exact: true }).click();
  await expect(page.getByTestId('world-map')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await context.setOffline(true);
  const map = page.getByTestId('world-map');
  const svg = map.locator('svg');
  const initial = await svg.getAttribute('viewBox');
  const touchBox = (await map.boundingBox())!;
  const cdp = await context.newCDPSession(page);
  const tx = touchBox.x + touchBox.width / 2,
    ty = touchBox.y + 160;
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [
      { x: tx - 25, y: ty, id: 1 },
      { x: tx + 25, y: ty, id: 2 },
    ],
  });
  for (const spread of [35, 45, 55, 65]) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [
        { x: tx - spread, y: ty, id: 1 },
        { x: tx + spread, y: ty, id: 2 },
      ],
    });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(svg).not.toHaveAttribute('viewBox', initial!);
  const pinched = (await svg.getAttribute('viewBox'))!.split(' ').map(Number);
  expect(pinched.every(Number.isFinite)).toBe(true);
  expect(pinched[2]).toBeLessThan(720);
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await page.getByRole('button', { name: 'World map: Increase', exact: true }).click();
  await expect(svg).not.toHaveAttribute('viewBox', initial!);
  const beforePan = await svg.getAttribute('viewBox');
  const box = (await map.boundingBox())!;
  await page.mouse.move(box.x + 150, box.y + 150);
  await page.mouse.down();
  await page.mouse.move(box.x + 210, box.y + 175, { steps: 8 });
  await page.mouse.up();
  await expect(svg).not.toHaveAttribute('viewBox', beforePan!);
  await expect(page.getByRole('textbox', { name: 'Search', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(svg).toHaveAttribute('viewBox', initial!);
  const v = initial!.split(' ').map(Number);
  const x = (((69.17 + 180) * 2 - v[0]!) / v[2]!) * box.width;
  const y = (((90 - 34.53) * 2 - v[1]!) / v[3]!) * box.height;
  await map.click({ position: { x, y } });
  await expect(page.getByRole('heading', { name: 'Afghanistan', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Dari — دری', exact: true })).toBeVisible();
  await expect(page.getByText('Patient language', { exact: true })).toBeHidden();
  await page.screenshot({ path: 'test-results/screens/world-map-afghanistan.png', fullPage: true });
  await page.getByRole('button', { name: 'Countries', exact: true }).click();
  await page.getByRole('textbox', { name: 'Search', exact: true }).fill('Greenland');
  await page.getByRole('button', { name: 'Greenland', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Danish — Dansk', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /Kalaallisut/ })).toHaveCount(0);
  await context.setOffline(false);
  await page.getByRole('button', { name: 'Danish — Dansk', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Ja', exact: true })).toBeVisible();
  expect({ errors, failedRequests }).toEqual({ errors: [], failedRequests: [] });
});

for (const [locale, autonym, width] of [
  ['da', 'Dansk', 320],
  ['ar', 'العربية', 960],
] as const) {
  test(`${locale}: country search, empty results and map fit at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const t = ui[locale];
    await page.goto('/');
    await page.getByRole('button', { name: autonym, exact: true }).click();
    await page.getByRole('button', { name: t.continue, exact: true }).click();
    await page.getByRole('button', { name: t.continue, exact: true }).click();
    await page.getByRole('button', { name: t.done, exact: true }).click();
    await page.getByRole('button', { name: t.worldMap, exact: true }).click();
    const view = (await page.getByTestId('world-map').locator('svg').getAttribute('viewBox'))!
      .split(' ')
      .map(Number);
    expect(view[3]).toBeGreaterThanOrEqual(360);
    const field = page.getByRole('textbox', { name: t.search, exact: true });
    await field.fill('zzzzzzzz');
    await expect(page.getByText(t.noResults, { exact: true })).toBeVisible();
    await field.fill(countryName('DK', locale));
    await page.getByRole('button', { name: countryName('DK', locale), exact: true }).click();
    await expect(
      page.getByRole('heading', { name: countryName('DK', locale), exact: true }),
    ).toBeVisible();
    await page.screenshot({ path: `test-results/screens/world-map-${locale}.png`, fullPage: true });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
    ).toBe(false);
  });
}
