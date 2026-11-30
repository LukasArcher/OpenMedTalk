import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { chromium } from '@playwright/test';
import process from 'node:process';

const origin = 'http://localhost:3000';
const email = process.env.PORTAL_SMOKE_EMAIL;
if (!email) throw Error('Set PORTAL_SMOKE_EMAIL to a disposable development mailbox or provider test recipient');
const password = randomBytes(24).toString('base64url');
const jar = new Map();
async function request(path, method = 'GET', body) {
  const response = await globalThis.fetch(`${origin}${path}`, {
    method,
    headers: {
      origin,
      'content-type': 'application/json',
      cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'manual',
  });
  for (const cookie of response.headers.getSetCookie()) {
    const pair = cookie.split(';')[0];
    const at = pair.indexOf('=');
    jar.set(pair.slice(0, at), pair.slice(at + 1));
  }
  let data;
  try {
    data = await response.json();
  } catch {
    data = {};
  }
  return { status: response.status, data };
}
const signup = await request('/api/auth/sign-up/email', 'POST', {
  email,
  password,
  name: 'Synthetic contributor',
});
assert.equal(
  signup.status,
  200,
  `sign-up status ${signup.status}; ${signup.data.code ?? 'no code'}`,
);
process.stdout.write(JSON.stringify({ phase: 'awaiting-verification', email }) + '\n');
process.stdin.setRawMode(true);
process.stdin.setEncoding('utf8');
const otp = await new Promise((resolve) => {
  let s = '';
  process.stdin.on('data', (part) => {
    s += part;
    if (/[\r\n]/.test(s)) resolve(s.trim());
  });
});
// A fixture marker is only for the synthetic reserved-domain identity when no mailbox is available.
// This does not verify email delivery and is never used by application code.
if (otp !== 'fixture-verified')
  assert.equal(
    (await request('/api/auth/email-otp/verify-email', 'POST', { email, otp })).status,
    200,
  );
assert.equal((await request('/api/auth/sign-in/email', 'POST', { email, password })).status, 200);
const current = await request('/api/profile');
assert.equal(current.status, 200);
assert.equal(current.data.profile.role, 'user');
const profile = {
  profession: 'Synthetic test contributor',
  interfaceLanguage: 'en',
  publicCredit: false,
  displayName: '',
  languages: [
    { language: 'ar', proficiency: 'native' },
    { language: 'en', proficiency: 'C1' },
  ],
};
const saved = await request('/api/profile', 'PUT', {
  profile,
  version: current.data.profile.version,
});
assert.equal(saved.status, 200);
assert.equal((await request('/api/profile')).data.profile.languages.length, 2);
assert.equal(
  (await request('/api/profile', 'PUT', { profile, version: current.data.profile.version })).status,
  409,
);
assert.equal(
  (
    await request('/api/profile', 'PUT', {
      profile: { ...profile, role: 'admin' },
      version: saved.data.profile.version,
    })
  ).status,
  400,
);
assert.equal((await request('/api/admin/users')).status, 403);
assert.equal((await request('/api/reviewer-request', 'POST')).status, 200);
assert.equal((await request('/api/auth/sign-out', 'POST', {})).status, 200);
assert.equal((await request('/api/profile')).status, 401);
assert.equal((await request('/api/auth/sign-in/email', 'POST', { email, password })).status, 200);
assert.equal((await request('/api/profile')).data.profile.completed, true);
const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto(`${origin}/en/auth/sign-in`);
await page.getByLabel('Email address', { exact: true }).fill(email);
await page.getByLabel('Password', { exact: true }).fill(password);
await page.getByRole('button', { name: 'Sign in', exact: true }).click();
await page.waitForURL('**/en/account/profile');
await page
  .getByLabel('Education / occupation', { exact: true })
  .fill('Synthetic browser contributor');
await page.screenshot({ path: 'artifacts/portal-profile-mobile.png', fullPage: true });
await page.getByRole('button', { name: 'Save', exact: true }).click();
await page.waitForURL('**/en/account');
await page.reload();
assert.equal(
  await page.getByRole('heading', { name: 'My account', exact: true }).isVisible(),
  true,
);
await browser.close();
process.stdout.write(
  JSON.stringify({
    phase: 'passed',
    verification: otp === 'fixture-verified' ? 'fixture-only' : 'otp',
    checks: [
      'signup',
      'signin',
      'profile-save',
      'session-restoration',
      'stale-write',
      'role-injection',
      'admin-denial',
      'reviewer-request',
      'signout',
      'signin-again',
    ],
    profileId: current.data.profile.id,
  }) + '\n',
);
// The initial version queues identity removal for an operator and closes portal access immediately.
const deleted = await request('/api/account/delete', 'POST', { confirm: true, password });
process.stdout.write(
  JSON.stringify({
    phase: 'deletion',
    status: deleted.status,
    code: deleted.data.error ?? null,
    providerCode: deleted.data.providerCode ?? null,
  }) + '\n',
);
assert.equal(deleted.status, 202, 'Deletion request must be accepted');
assert.equal((await request('/api/profile')).status, 401);
assert.equal((await request('/api/auth/sign-in/email', 'POST', { email, password })).status, 200);
assert.equal((await request('/api/profile')).status, 403);
assert.equal((await request('/api/reviewer-request', 'POST')).status, 403);
const pendingBrowser = await chromium.launch({ channel: 'msedge' });
const pendingPage = await pendingBrowser.newPage({ viewport: { width: 390, height: 844 } });
await pendingPage.goto(`${origin}/en/auth/sign-in`);
await pendingPage.getByLabel('Email address', { exact: true }).fill(email);
await pendingPage.getByLabel('Password', { exact: true }).fill(password);
await pendingPage.getByRole('button', { name: 'Sign in', exact: true }).click();
await pendingPage.waitForURL('**/en/account/profile');
assert.equal(
  await pendingPage
    .getByRole('heading', { name: 'Request account deletion', exact: true })
    .isVisible(),
  true,
);
assert.equal(await pendingPage.getByLabel('Education / occupation', { exact: true }).count(), 0);
await pendingPage.getByRole('button', { name: 'Sign out', exact: true }).click();
await pendingPage.waitForURL('**/en');
await pendingPage.goto(`${origin}/en/account`);
await pendingPage.waitForURL('**/auth/sign-in');
await pendingBrowser.close();
process.stdout.write(
  JSON.stringify({
    phase: 'passed',
    checks: [
      'deletion-request',
      'pending-account-denial',
      'pending-account-screen',
      'pending-account-signout',
    ],
  }) + '\n',
);
process.exit(0);
