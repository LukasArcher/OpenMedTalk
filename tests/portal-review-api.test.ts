import { beforeEach, expect, it, vi } from 'vitest';
vi.mock('../apps/portal/node_modules/server-only/index.js', () => ({}));
const identity = vi.hoisted(() => vi.fn());
const store = vi.hoisted(() => ({ ensure: vi.fn(), consume: vi.fn() }));
const review = vi.hoisted(() => ({ next: vi.fn(), task: vi.fn(), act: vi.fn() }));
vi.mock('../apps/portal/src/server/auth', () => ({ getIdentity: identity }));
vi.mock('../apps/portal/src/server/profiles', () => ({ profiles: () => store }));
vi.mock('../apps/portal/src/server/reviews', () => ({ reviews: () => review }));
import { GET, POST } from '../apps/portal/app/api/reviews/route';
beforeEach(() => {
  vi.resetAllMocks();
  process.env.APP_ORIGIN = 'http://localhost:3000';
  identity.mockResolvedValue({ id: 'owner', emailVerified: true });
});
const request = (body: unknown, origin = 'http://localhost:3000') =>
  new Request('http://localhost:3000/api/reviews', {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
it('denies cross-site and unverified mutation requests before database mutation', async () => {
  expect((await POST(request({}, 'https://other.example'))).status).toBe(403);
  identity.mockResolvedValue({ id: 'owner', emailVerified: false });
  expect((await POST(request({}))).status).toBe(401);
  expect(review.act).not.toHaveBeenCalled();
});
it('bounds mutation bodies and rejects unknown language/cursor targets', async () => {
  expect((await POST(request({ value: 'a'.repeat(20000) }))).status).toBe(400);
  expect(review.act).not.toHaveBeenCalled();
  expect(
    (await GET(new Request('http://localhost:3000/api/reviews?language=unknown'))).status,
  ).toBe(400);
  expect(
    (await GET(new Request('http://localhost:3000/api/reviews?language=ar&item=%3Cbad%3E')))
      .status,
  ).toBe(400);
});
it('uses only the verified server identity for mutations', async () => {
  review.act.mockResolvedValue({ saved: true, status: 'in_review' });
  expect((await POST(request({ requestId: 'synthetic' }))).status).toBe(200);
  expect(review.act).toHaveBeenCalledWith('owner', true, { requestId: 'synthetic' });
});
it('rejects malformed JSON as an input error', async () => {
  const malformed = new Request('http://localhost:3000/api/reviews', {
    method: 'POST',
    headers: { origin: 'http://localhost:3000', 'content-type': 'application/json' },
    body: '{',
  });
  expect((await POST(malformed)).status).toBe(400);
  expect(review.act).not.toHaveBeenCalled();
});
it('validates and preserves reviewer queue selection', async () => {
  expect(
    (await GET(new Request('http://localhost:3000/api/reviews?language=ar&queue=other')))
      .status,
  ).toBe(400);
  expect(
    (await GET(new Request('http://localhost:3000/api/reviews?language=ar&queue=control')))
      .status,
  ).toBe(200);
  expect(review.next).toHaveBeenCalledWith('owner', 'ar', '', 'control','question');
  expect((await GET(new Request('http://localhost:3000/api/reviews?language=ar&kind=answers'))).status).toBe(200);
  expect(review.next).toHaveBeenLastCalledWith('owner','ar','',undefined,'answers');
  expect((await GET(new Request('http://localhost:3000/api/reviews?language=ar&kind=invalid'))).status).toBe(400);
});
