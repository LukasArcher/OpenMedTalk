import { getAuth } from './src/server/auth';
export default process.env.NEON_AUTH_BASE_URL && process.env.NEON_AUTH_COOKIE_SECRET
  ? getAuth().middleware({ loginUrl: '/da/auth/sign-in' })
  : () => new Response('Authentication unavailable', { status: 503 });
export const config = { matcher: ['/da/account/:path*', '/en/account/:path*'] };
