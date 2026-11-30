import { beforeEach, it, expect, vi } from 'vitest';
vi.mock('../apps/portal/node_modules/server-only/index.js', () => ({}));
const identity = vi.hoisted(() => vi.fn());
const profiles = vi.hoisted(() => ({ get: vi.fn(), consume: vi.fn() }));
const store = vi.hoisted(() => ({
  approval: vi.fn(),
  prepare: vi.fn(),
  publish: vi.fn(),
  sync: vi.fn(),
  list: vi.fn(),
  batches: vi.fn(),
}));
vi.mock('../apps/portal/src/server/auth', () => ({ getIdentity: identity }));
vi.mock('../apps/portal/src/server/profiles', () => ({ profiles: () => profiles }));
vi.mock('../apps/portal/src/server/releases', () => ({
  releases: () => store,
  githubPublisher: () => ({ publish: vi.fn(), status: vi.fn() }),
  githubConfigured: () => true,
}));
import { POST } from '../apps/portal/app/api/admin/releases/route';
const request = (body: unknown, origin = 'http://localhost:3000') =>
  new Request('http://localhost:3000/api/admin/releases', {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
beforeEach(() => {
  vi.resetAllMocks();
  process.env.APP_ORIGIN = 'http://localhost:3000';
  identity.mockResolvedValue({ id: 'admin', emailVerified: true });
  profiles.get.mockResolvedValue({ role: 'admin', status: 'active' });
});
it('requires verified current admin and exact origin before any export action', async () => {
  expect((await POST(request({}, 'https://other.example'))).status).toBe(403);
  profiles.get.mockResolvedValue({ role: 'reviewer', status: 'active' });
  expect((await POST(request({ action: 'publish' }))).status).toBe(403);
  expect(store.publish).not.toHaveBeenCalled();
});
it('rejects unknown actions/extra identity fields and uses only server identity', async () => {
  expect((await POST(request({ action: 'merge' }))).status).toBe(400);
  expect(
    (
      await POST(
        request({
          action: 'publish',
          batchId: '11111111-1111-4111-8111-111111111111',
          role: 'admin',
        }),
      )
    ).status,
  ).toBe(400);
  store.approval.mockResolvedValue({ saved: true });
  expect((await POST(request({ action: 'approve', requestId: 'synthetic' }))).status).toBe(200);
  expect(store.approval).toHaveBeenCalledWith('admin', true, {
    action: 'approve',
    requestId: 'synthetic',
  });
});
