import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it('uses distinct store identifiers without claiming clinical validation', async () => {
  vi.stubEnv('OPENMEDTALK_BUILD_MODE', 'store');
  const { default: config } = await import('../apps/mobile/app.config');
  expect(config.android?.package).toBe('org.openmedtalk.app');
  expect(config.ios?.bundleIdentifier).toBe('org.openmedtalk.app');
  expect(config.android?.versionCode).toBe(8);
  expect(config.ios?.buildNumber).toBe('8');
  expect(config.extra?.catalogVersion).toBe('0.2.0-draft');
});

it('preserves internal installation identity for local builds', async () => {
  vi.stubEnv('OPENMEDTALK_BUILD_MODE', '');
  const { default: config } = await import('../apps/mobile/app.config');
  expect(config.android?.package).toBe('org.openmedtalk.internal');
  expect(config.ios?.bundleIdentifier).toBe('org.openmedtalk.internal');
});
