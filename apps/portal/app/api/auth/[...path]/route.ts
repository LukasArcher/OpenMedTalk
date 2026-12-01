import { getAuth } from '../../../../src/server/auth';
import { checkOrigin, failure, json, boundedBytes } from '../../../../src/server/http';

// Proxy only the identity flows this portal uses. Admin/org/deletion APIs are not public proxies.
const allowed = new Set([
  'get-session',
  'sign-up/email',
  'sign-in/email',
  'sign-in/social',
  'sign-out',
  'callback/google',
  'callback/github',
  'email-otp/send-verification-otp',
  'email-otp/verify-email',
  'email-otp/request-password-reset',
  'email-otp/reset-password',
  'request-password-reset',
  'reset-password',
  'verify-email',
  'send-verification-email',
]);
type Context = { params: Promise<{ path: string[] }> };
async function handle(request: Request, context: Context) {
  try {
    const path = (await context.params).path.join('/');
    if (!allowed.has(path)) return json({ error: 'not_found' }, 404);
    if (request.method !== 'GET') checkOrigin(request);
    if (Number(request.headers.get('content-length') ?? 0) > 16384)
      return json({ error: 'invalid_request' }, 413);
    if (request.method !== 'GET' && request.body) {
      try {
        const bytes = await boundedBytes(request);
        const headers = new Headers(request.headers);
        headers.set('content-length', String(bytes.byteLength));
        request = new Request(request.url, {
          method: request.method,
          headers,
          body: bytes.buffer,
          signal: request.signal,
        });
      } catch {
        return json({ error: 'invalid_request' }, 413);
      }
    }
    const handlers = getAuth().handler();
    return request.method === 'GET'
      ? handlers.GET(request, context)
      : handlers.POST(request, context);
  } catch (error) {
    return failure(error);
  }
}
export const GET = handle;
export const POST = handle;
