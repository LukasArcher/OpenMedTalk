import 'server-only';

export function json(value: unknown, status = 200) {
  return Response.json(value, { status, headers: { 'Cache-Control': 'no-store' } });
}
export function checkOrigin(request: Request) {
  const origin = request.headers.get('origin');
  const expected = process.env.APP_ORIGIN;
  if (
    !expected ||
    origin !== expected ||
    request.headers.get('sec-fetch-site') === 'cross-site'
  )
    throw Error('forbidden');
}
export async function readBody(request: Request): Promise<Record<string, unknown>> {
  if (!request.headers.get('content-type')?.startsWith('application/json'))
    throw Error('invalid_request');
  const bytes = await boundedBytes(request);
  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw Error('invalid_request');
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw Error('invalid_request');
  return body as Record<string, unknown>;
}
export async function boundedBytes(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) throw Error('invalid_request');
  const parts: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 16384) {
      await reader.cancel();
      throw Error('invalid_request');
    }
    parts.push(value);
  }
  return Uint8Array.from(Buffer.concat(parts));
}
export function failure(error: unknown) {
  const code = error instanceof Error ? error.message : '';
  if (code === 'forbidden') return json({ error: code }, 403);
  if (code === 'account_unavailable') return json({ error: code }, 403);
  if (code === 'profile_conflict') return json({ error: code }, 409);
  if (code === 'review_conflict') return json({ error: code }, 409);
  if (code === 'release_conflict') return json({ error: code }, 409);
  if (code === 'rate_limited') return json({ error: code }, 429);
  if (code.startsWith('invalid_') || code === 'deletion_blocked')
    return json({ error: code }, 400);
  return json({ error: 'service_unavailable' }, 503);
}
