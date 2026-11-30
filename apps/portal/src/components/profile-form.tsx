'use client';
import { useState, type FormEvent } from 'react';
import { languageOptions, proficiencies } from '../../../../packages/editorial/profile';
import type { StoredProfile } from '../../../../packages/editorial/profile-store';
import { accountCopy } from '../account-copy';
import type { Locale } from '../content';

export function ProfileForm({ initial, locale }: { initial: StoredProfile; locale: Locale }) {
  const t = accountCopy[locale];
  const [rows, setRows] = useState(
    initial.languages.length ? initial.languages : [{ language: '', proficiency: 'good' as const }],
  );
  const [credit, setCredit] = useState(initial.public_credit);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    setError('');
    const form = new FormData(e.currentTarget);
    try {
      const profile = {
        profession: form.get('profession'),
        interfaceLanguage: form.get('interfaceLanguage'),
        publicCredit: credit,
        displayName: form.get('displayName') ?? '',
        languages: rows,
      };
      const response = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile, version: initial.version }),
      });
      if (!response.ok) {
        setError(
          response.status === 409 ? t.conflict : response.status === 400 ? t.invalid : t.error,
        );
        return;
      }
      window.location.assign(`/${profile.interfaceLanguage}/account`);
    } catch {
      setError(t.error);
    } finally {
      setPending(false);
    }
  }
  return (
    <form className="account-form profile-form" onSubmit={save}>
      <label>
        {t.profession}
        <input
          name="profession"
          required
          maxLength={120}
          defaultValue={initial.profession}
          autoComplete="organization-title"
        />
      </label>
      <label>
        {t.interfaceLanguage}
        <select
          name="interfaceLanguage"
          defaultValue={initial.completed ? initial.interface_language : locale}
        >
          <option value="da">Dansk</option>
          <option value="en">English</option>
        </select>
      </label>
      <fieldset>
        <legend>{t.language}</legend>
        {rows.map((row, index) => (
          <div className="language-row" key={index}>
            <label>
              {t.language}
              <select
                required
                value={row.language}
                onChange={(e) =>
                  setRows(
                    rows.map((r, i) => (i === index ? { ...r, language: e.target.value } : r)),
                  )
                }
              >
                <option value="">{t.choose}</option>
                {languageOptions
                  .filter((l) => l.id === row.language || !rows.some((r) => r.language === l.id))
                  .map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} — {l.autonym}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              {t.proficiency}
              <select
                value={row.proficiency}
                onChange={(e) =>
                  setRows(
                    rows.map((r, i) =>
                      i === index
                        ? { ...r, proficiency: e.target.value as typeof row.proficiency }
                        : r,
                    ),
                  )
                }
              >
                {proficiencies.map((p) => (
                  <option key={p} value={p}>
                    {p === 'native'
                      ? t.native
                      : p === 'fluent'
                        ? t.fluent
                        : p === 'good'
                          ? t.good
                          : p === 'basic'
                            ? t.basic
                            : p}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="button secondary"
              disabled={rows.length === 1}
              aria-label={`${t.remove} ${row.language}`}
              onClick={() => setRows(rows.filter((_, i) => i !== index))}
            >
              {t.remove}
            </button>
          </div>
        ))}
        <button
          type="button"
          className="button secondary"
          disabled={rows.length >= languageOptions.length}
          onClick={() => setRows([...rows, { language: '', proficiency: 'good' }])}
        >
          {t.addLanguage}
        </button>
      </fieldset>
      <label className="checkbox-label">
        <input type="checkbox" checked={credit} onChange={(e) => setCredit(e.target.checked)} />
        {t.publicCredit}
      </label>
      {credit && (
        <label>
          {t.displayName}
          <input name="displayName" required maxLength={60} defaultValue={initial.display_name} />
        </label>
      )}
      {error && <p role="alert">{error}</p>}
      <button className="button primary" disabled={pending}>
        {pending ? t.pending : t.save}
      </button>
    </form>
  );
}
