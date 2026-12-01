import { beforeEach, expect, it, vi } from 'vitest';
vi.mock('../apps/portal/node_modules/server-only/index.js', () => ({}));
const identity = vi.hoisted(() => vi.fn());
const profile = vi.hoisted(() => ({ get: vi.fn(), consume: vi.fn() }));
const store = vi.hoisted(() => ({ feature: vi.fn() }));
vi.mock('../apps/portal/src/server/auth', () => ({ getIdentity: identity }));
vi.mock('../apps/portal/src/server/profiles', () => ({ profiles: () => profile }));
vi.mock('../apps/portal/src/server/reviewer-board', () => ({ contributors: () => store }));
import { PUT } from '../apps/portal/app/api/admin/credit/route';
const request = (body: unknown, origin = 'http://localhost:3000') =>
  new Request('http://localhost:3000/api/admin/credit', {
    method: 'PUT',
    headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
beforeEach(() => {
  vi.resetAllMocks();
  process.env.APP_ORIGIN = 'http://localhost:3000';
  identity.mockResolvedValue({ id: 'admin', emailVerified: true });
  profile.get.mockResolvedValue({ role: 'admin', status: 'active' });
});
it('denies cross-origin, ordinary and unverified users before featuring', async () => {
  expect((await PUT(request({}, 'https://other.example'))).status).toBe(403);
  profile.get.mockResolvedValue({ role: 'reviewer', status: 'active' });
  expect((await PUT(request({}))).status).toBe(403);
  identity.mockResolvedValue({ id: 'admin', emailVerified: false });
  expect((await PUT(request({}))).status).toBe(403);
  expect(store.feature).not.toHaveBeenCalled();
});
it('validates a bounded explicit feature request and uses server identity', async () => {
  const body = { id: 'a'.repeat(36), featured: true, version: 1 };
  expect((await PUT(request({ ...body, role: 'admin' }))).status).toBe(400);
  expect((await PUT(request({ ...body, featured: 'true' }))).status).toBe(400);
  expect((await PUT(request(body))).status).toBe(200);
  expect(store.feature).toHaveBeenCalledExactlyOnceWith('admin', body.id, true, 1);
});
