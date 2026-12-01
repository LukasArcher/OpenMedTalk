import 'server-only';
import { createNeonAuth } from '@neon/auth/next/server';
import { connection } from 'next/server';

export function getAuth() {
  const baseUrl = process.env.NEON_AUTH_BASE_URL;
  const secret = process.env.NEON_AUTH_COOKIE_SECRET;
  if (!baseUrl || !secret || secret.length < 32) throw Error('auth_unavailable');
  return createNeonAuth({ baseUrl, cookies: { secret, sessionDataTtl: 30 }, logLevel: 'silent' });
}
export async function getIdentity() {
  await connection();
  const { data, error } = await getAuth().getSession({ query: { disableCookieCache: 'true' } });
  if (error || !data?.user) return null;
  return {
    id: data.user.id,
    emailVerified: data.user.emailVerified,
    email: data.user.email,
    sessionCreatedAt: new Date(data.session.createdAt).getTime(),
  };
}
