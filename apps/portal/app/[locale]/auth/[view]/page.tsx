import { notFound } from 'next/navigation';
import { isLocale } from '../../../../src/content';
import { AuthForm, type AuthView } from '../../../../src/components/auth-form';

export default async function AuthPage({
  params,
}: {
  params: Promise<{ locale: string; view: string }>;
}) {
  const { locale, view } = await params;
  if (
    !isLocale(locale) ||
    !['sign-in', 'sign-up', 'forgot-password', 'reset-password', 'verify-email'].includes(view)
  )
    notFound();
  return (
    <main id="main" className="inner-page wrap">
      <AuthForm
        key={`${locale}/${view}`}
        locale={locale}
        view={view as AuthView}
        configured={Boolean(process.env.NEON_AUTH_BASE_URL && process.env.NEON_AUTH_COOKIE_SECRET)}
        githubEnabled={process.env.NEON_AUTH_GITHUB_ENABLED === 'true'}
      />
    </main>
  );
}
