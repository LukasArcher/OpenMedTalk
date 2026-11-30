import { beforeEach, expect, it, vi } from 'vitest';

vi.mock('../apps/portal/node_modules/server-only/index.js', () => ({}));
const identity = vi.hoisted(() => vi.fn());
const auth = vi.hoisted(() => ({ signIn: { email: vi.fn() }, signOut: vi.fn() }));
const store = vi.hoisted(() => ({ get: vi.fn(), consume: vi.fn(), beginDeletion: vi.fn() }));
vi.mock('../apps/portal/src/server/auth', () => ({ getIdentity: identity, getAuth: () => auth }));
vi.mock('../apps/portal/src/server/profiles', () => ({ profiles: () => store }));
import { POST } from '../apps/portal/app/api/account/delete/route';

beforeEach(() => {
  vi.resetAllMocks();
  process.env.APP_ORIGIN = 'http://localhost:3000';
  identity.mockResolvedValue({
    id: 'owner',
    email: 'test@example.com',
    emailVerified: true,
    sessionCreatedAt: Date.now(),
  });
  store.get.mockResolvedValue({ role: 'user', status: 'active' });
  auth.signIn.email.mockResolvedValue({ error: null });
  auth.signOut.mockResolvedValue({ error: null });
});
const request = (body: unknown, origin = 'http://localhost:3000') =>
  new Request('http://localhost:3000/api/account/delete', {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
it('accepts a deletion request, scrubs only the session owner and signs out', async () => {
  const response = await POST(request({ confirm: true, password: '' }));
  expect(response.status).toBe(202);
  expect(await response.json()).toEqual({ requested: true });
  expect(store.beginDeletion).toHaveBeenCalledExactlyOnceWith('owner');
  expect(auth.signOut).toHaveBeenCalledOnce();
});
it('rejects old OAuth sessions without fresh credentials', async () => {
  identity.mockResolvedValue({
    id: 'owner',
    emailVerified: true,
    sessionCreatedAt: Date.now() - 600_000,
  });
  expect((await POST(request({ confirm: true, password: '' }))).status).toBe(403);
  expect(store.beginDeletion).not.toHaveBeenCalled();
});
it('verifies the owner password before scrubbing', async () => {
  auth.signIn.email.mockResolvedValue({ error: { code: 'INVALID_PASSWORD' } });
  expect((await POST(request({ confirm: true, password: 'wrong' }))).status).toBe(400);
  expect(store.beginDeletion).not.toHaveBeenCalled();
});
it('does not accept an account identifier or missing confirmation', async () => {
  expect(
    (await POST(request({ confirm: true, password: '', userId: 'someone-else' }))).status,
  ).toBe(400);
  expect((await POST(request({ confirm: false, password: '' }))).status).toBe(400);
  expect(store.beginDeletion).not.toHaveBeenCalled();
});
it('blocks anonymous, unverified and cross-site requests', async () => {
  expect(
    (await POST(request({ confirm: true, password: '' }, 'https://other.example'))).status,
  ).toBe(403);
  identity.mockResolvedValue(null);
  expect((await POST(request({ confirm: true, password: '' }))).status).toBe(401);
  identity.mockResolvedValue({ id: 'owner', emailVerified: false });
  expect((await POST(request({ confirm: true, password: '' }))).status).toBe(403);
  expect(store.beginDeletion).not.toHaveBeenCalled();
});
it('blocks admin deletion until controlled role transfer', async () => {
  store.get.mockResolvedValue({ role: 'admin', status: 'active' });
  expect((await POST(request({ confirm: true, password: '' }))).status).toBe(400);
  expect(store.beginDeletion).not.toHaveBeenCalled();
});
