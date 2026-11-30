'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { authClient } from '../auth-client';
import { accountCopy } from '../account-copy';
import type { Locale } from '../content';

export type AuthView =
  | 'sign-in'
  | 'sign-up'
  | 'forgot-password'
  | 'reset-password'
  | 'verify-email';
export function AuthForm({
  locale,
  view,
  configured,
  githubEnabled,
}: {
  locale: Locale;
  view: AuthView;
  configured: boolean;
  githubEnabled: boolean;
}) {
  const t = accountCopy[locale];
  const [mode, setMode] = useState(view);
  const [email, setEmail] = useState('');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const title =
    mode === 'sign-in'
      ? t.signIn
      : mode === 'sign-up'
        ? t.signUp
        : mode === 'verify-email'
          ? t.verify
          : mode === 'forgot-password'
            ? t.forgot
            : t.reset;
  function report(code?: string) {
    setError(
      code === 'INVALID_EMAIL_OR_PASSWORD' || code === 'INVALID_PASSWORD'
        ? t.invalidLogin
        : code === 'EMAIL_NOT_VERIFIED'
          ? t.unverified
          : t.error,
    );
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !configured) return;
    setPending(true);
    setError('');
    setMessage('');
    const data = new FormData(event.currentTarget);
    const password = String(data.get('password') ?? '');
    try {
      if (mode === 'sign-up') {
        const result = await authClient.signUp.email({ email, password, name: 'Contributor' });
        if (result.error) report(result.error.code);
        else setMode('verify-email');
      } else if (mode === 'sign-in') {
        const result = await authClient.signIn.email({ email, password });
        if (result.error) {
          report(result.error.code);
          if (result.error.code === 'EMAIL_NOT_VERIFIED') setMode('verify-email');
        } else {
          window.location.assign(`/${locale}/account/profile`);
        }
      } else if (mode === 'verify-email') {
        const result = await authClient.emailOtp.verifyEmail({
          email,
          otp: String(data.get('code') ?? ''),
        });
        if (result.error) report(result.error.code);
        else {
          setMode('sign-in');
          setMessage(t.saved);
        }
      } else if (mode === 'forgot-password') {
        const result = await authClient.requestPasswordReset({
          email,
          redirectTo: `${window.location.origin}/${locale}/auth/reset-password`,
        });
        if (result.error) report(result.error.code);
        else setMessage(t.resetSent);
      } else {
        const token = new URLSearchParams(window.location.search).get('token') ?? '';
        const result = await authClient.resetPassword({ newPassword: password, token });
        if (result.error) report(result.error.code);
        else {
          window.history.replaceState(null, '', window.location.pathname);
          setMode('sign-in');
          setMessage(t.saved);
        }
      }
    } catch {
      setError(t.error);
    } finally {
      setPending(false);
    }
  }
  async function social(provider: 'google' | 'github') {
    setPending(true);
    setError('');
    try {
      const result = await authClient.signIn.social({
        provider,
        callbackURL: `${window.location.origin}/${locale}/account/profile`,
      });
      if (result.error) report(result.error.code);
    } catch {
      setError(t.error);
    } finally {
      setPending(false);
    }
  }
  return (
    <section className="auth-panel">
      <h1>{title}</h1>
      {!configured && <p role="status">{t.unavailable}</p>}
      {(mode === 'sign-in' || mode === 'sign-up') && (
        <div className="social-actions">
          <button
            className="button secondary"
            disabled={pending || !configured}
            onClick={() => social('google')}
          >
            Google
          </button>
          <button
            className="button secondary"
            disabled={pending || !configured || !githubEnabled}
            onClick={() => social('github')}
          >
            GitHub
          </button>
          {!githubEnabled && <p className="field-status">{t.githubPending}</p>}
        </div>
      )}
      <form onSubmit={submit} className="account-form">
        {mode !== 'reset-password' && (
          <label>
            {t.email}
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
        )}
        {(mode === 'sign-in' || mode === 'sign-up' || mode === 'reset-password') && (
          <label>
            {mode === 'reset-password' ? t.newPassword : t.password}
            <input
              name="password"
              type="password"
              required
              minLength={mode === 'sign-in' ? 1 : 12}
              maxLength={128}
              autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
            />
          </label>
        )}
        {mode === 'verify-email' && (
          <label>
            {t.code}
            <input
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              required
            />
          </label>
        )}
        <button type="submit" className="button primary" disabled={pending || !configured}>
          {pending ? t.pending : mode === 'forgot-password' ? t.sendReset : title}
        </button>
      </form>
      {error && (
        <p role="alert" className="form-message">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="form-message">
          {message}
        </p>
      )}
      <div className="account-links">
        <Link href={`/${locale}/auth/${mode === 'sign-in' ? 'sign-up' : 'sign-in'}`}>
          {mode === 'sign-in' ? t.signUp : t.signIn}
        </Link>
        {mode === 'sign-in' && <Link href={`/${locale}/auth/forgot-password`}>{t.forgot}</Link>}
        {mode === 'verify-email' && (
          <button
            type="button"
            disabled={pending || !email}
            onClick={async () => {
              setPending(true);
              setError('');
              try {
                const r = await authClient.emailOtp.sendVerificationOtp({
                  email,
                  type: 'email-verification',
                });
                if (r.error) report(r.error.code);
                else setMessage(t.saved);
              } catch {
                setError(t.error);
              } finally {
                setPending(false);
              }
            }}
          >
            {t.sendCode}
          </button>
        )}
      </div>
    </section>
  );
}
