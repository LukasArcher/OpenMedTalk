'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { accountCopy } from '../account-copy';
import type { Locale } from '../content';
export function DeleteAccount({ locale, isAdmin }: { locale: Locale; isAdmin: boolean }) {
  const t = accountCopy[locale];
  const [confirm, setConfirm] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [requested, setRequested] = useState(false);
  async function remove(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError('');
    try {
      const password = String(new FormData(e.currentTarget).get('password') ?? '');
      const r = await fetch('/api/account/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: true, password }),
      });
      if (!r.ok) {
        const b = await r.json();
        setError(
          b.error === 'reauthentication_required'
            ? t.reauthenticate
            : b.error === 'invalid_password'
              ? t.invalidLogin
              : t.error,
        );
        return;
      }
      setRequested(true);
    } catch {
      setError(t.error);
    } finally {
      setPending(false);
    }
  }
  if (isAdmin) return <p>{t.deleteBlocked}</p>;
  if (requested)
    return (
      <div>
        <p role="status">{t.deletionPending}</p>
        <Link href={`/${locale}`}>{t.home}</Link>
      </div>
    );
  return confirm ? (
    <form className="account-form" onSubmit={remove}>
      <p>{t.deletionWarning}</p>
      <label>
        {t.password}
        <input name="password" type="password" autoComplete="current-password" maxLength={128} />
      </label>
      <button className="button secondary" disabled={pending}>
        {pending ? t.pending : t.deleteConfirm}
      </button>
      <button
        className="button secondary"
        type="button"
        disabled={pending}
        onClick={() => setConfirm(false)}
      >
        {t.cancel}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  ) : (
    <button className="button secondary" onClick={() => setConfirm(true)}>
      {t.deletion}
    </button>
  );
}
