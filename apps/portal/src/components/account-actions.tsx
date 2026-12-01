'use client';
import { useState } from 'react';
import { authClient } from '../auth-client';
import { accountCopy } from '../account-copy';
import type { Locale } from '../content';
export function AccountActions({ locale, requested }: { locale: Locale; requested?: boolean }) {
  const t = accountCopy[locale];
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(requested);
  const [error, setError] = useState('');
  return (
    <div className="account-actions">
      {requested !== undefined && (
        <button
          className="button secondary"
          disabled={pending || sent}
          onClick={async () => {
            setPending(true);
            try {
              const r = await fetch('/api/reviewer-request', { method: 'POST' });
              if (!r.ok) throw Error();
              setSent(true);
            } catch {
              setError(t.error);
            } finally {
              setPending(false);
            }
          }}
        >
          {sent ? t.requested : t.reviewerRequest}
        </button>
      )}
      <button
        className="button secondary"
        disabled={pending}
        onClick={async () => {
          setPending(true);
          try {
            const r = await authClient.signOut();
            if (r.error) throw Error();
            window.location.assign(`/${locale}`);
          } catch {
            setError(t.error);
            setPending(false);
          }
        }}
      >
        {t.signOut}
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
