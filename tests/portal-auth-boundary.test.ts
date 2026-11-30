import { beforeEach, it, expect, vi } from 'vitest';
vi.mock('../apps/portal/node_modules/server-only/index.js', () => ({}));
const handler = vi.hoisted(() => vi.fn());
vi.mock('../apps/portal/src/server/auth', () => ({
  getAuth: () => ({ handler: () => ({ POST: handler, GET: handler }) }),
}));
import { POST } from '../apps/portal/app/api/auth/[...path]/route';
beforeEach(() => {
  vi.resetAllMocks();
  process.env.APP_ORIGIN = 'http://localhost:3000';
  handler.mockResolvedValue(Response.json({ ok: true }));
});
it('bounds actual auth request bytes when content-length is omitted', async () => {
  const request = new Request('http://localhost:3000/api/auth/sign-in/email', {
    method: 'POST',
    headers: { origin: 'http://localhost:3000', 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'synthetic@example.com', password: 'x'.repeat(17000) }),
  });
  expect(
    (await POST(request, { params: Promise.resolve({ path: ['sign-in', 'email'] }) })).status,
  ).toBe(413);
  expect(handler).not.toHaveBeenCalled();
});
it('forwards a bounded valid request without logging or changing its payload', async () => {
  const body = JSON.stringify({
    email: 'synthetic@example.com',
    password: 'synthetic-placeholder',
  });
  const request = new Request('http://localhost:3000/api/auth/sign-in/email', {
    method: 'POST',
    headers: { origin: 'http://localhost:3000', 'content-type': 'application/json' },
    body,
  });
  expect(
    (await POST(request, { params: Promise.resolve({ path: ['sign-in', 'email'] }) })).status,
  ).toBe(200);
  expect(await (handler.mock.calls[0]![0] as Request).text()).toBe(body);
});
