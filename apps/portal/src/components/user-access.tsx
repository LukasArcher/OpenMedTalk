'use client';
import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { languageOptions } from '../../../../packages/editorial/profile';
import { accountCopy } from '../account-copy';
import type { Locale } from '../content';
export interface AccessUser {
  id: string;
  role: string;
  profession: string;
  display_name: string;
  languages: { language: string; proficiency: string }[];
  grants: string[];
  reviewer_requested: boolean;
  version: number;
}
export function UserAccess({ users, locale }: { users: AccessUser[]; locale: Locale }) {
  const t = accountCopy[locale];
  const router = useRouter();
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const [pending, setPending] = useState(false);
  async function save(e: FormEvent<HTMLFormElement>, id: string, version: number) {
    e.preventDefault();
    setPending(true);
    setError('');
    setSaved('');
    try {
      const languages = new FormData(e.currentTarget).getAll('language');
      const r = await fetch('/api/admin/users', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, languages, version }),
      });
      if (!r.ok) {setError(r.status===409?t.conflict:t.error);return;}
      setSaved(id);
      router.refresh();
    } catch {
      setError(t.error);
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="user-list">
      {users.map((u) => (
        <section key={u.id}>
          <h2>{u.display_name || u.profession || t.user}</h2>
          <p>
            {u.role === 'admin' ? t.administrator : u.role === 'reviewer' ? t.reviewer : t.user}
          </p>
          <p>{u.languages.map((l) => `${l.language}: ${l.proficiency}`).join(', ')}</p>
          {u.reviewer_requested && <p>{t.requested}</p>}
          {u.role !== 'admin' && (
            <form onSubmit={(e) => save(e, u.id, u.version)}>
              <fieldset>
                <legend>{t.grants}</legend>
                <div className="grant-options">
                  {languageOptions.map((l) => (
                    <label className="checkbox-label" key={l.id}>
                      <input
                        type="checkbox"
                        name="language"
                        value={l.id}
                        defaultChecked={u.grants.includes(l.id)}
                      />
                      {l.name} — {l.autonym}
                    </label>
                  ))}
                </div>
              </fieldset>
              <button className="button secondary" disabled={pending}>
                {t.save}
              </button>
              {saved === u.id && <p role="status">{t.saved}</p>}
            </form>
          )}
        </section>
      ))}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
