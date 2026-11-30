'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Locale } from '../content';
import { accountCopy } from '../account-copy';
import { reviewerCopy } from '../reviewer-copy';
export interface RankedContributor {
  id: string;
  display_name: string;
  profession: string;
  role: string;
  public_credit: boolean;
  featured: boolean;
  version: number;
  accepted: number;
  reviews: number;
  has_grants: boolean;
}
export function ContributorRanking({
  rows,
  locale,
}: {
  rows: RankedContributor[];
  locale: Locale;
}) {
  const t = reviewerCopy[locale],
    a = accountCopy[locale],
    router = useRouter();
  const [pending, setPending] = useState(false),
    [error, setError] = useState(''),
    [saved, setSaved] = useState('');
  async function feature(row: RankedContributor) {
    setPending(true);
    setError('');
    setSaved('');
    try {
      const response = await fetch('/api/admin/credit', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: row.id, version: row.version, featured: !row.featured }),
      });
      if (!response.ok) {
        setError(response.status === 409 ? a.conflict : a.error);
        return;
      }
      setSaved(row.id);
      router.refresh();
    } catch {
      setError(a.error);
    } finally {
      setPending(false);
    }
  }
  return (
    <section>
      <h2>{t.ranking}</h2>
      <div className="coverage-table">
        <table>
          <thead>
            <tr>
              <th>{t.name}</th>
              <th>{t.accepted}</th>
              <th>{t.reviews}</th>
              <th>{t.featured}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <th scope="row">{row.display_name || row.profession || a.user}</th>
                <td>{row.accepted}</td>
                <td>{row.reviews}</td>
                <td>
                  {(row.featured ||
                  (row.has_grants && row.public_credit &&
                      row.accepted > 0 &&
                      ['reviewer', 'admin'].includes(row.role))) && (
                    <button
                      className="button secondary"
                      disabled={pending}
                      onClick={() => void feature(row)}
                    >
                      {row.featured ? t.unfeature : t.feature}
                    </button>
                  )}
                  {saved === row.id && <span role="status">{a.saved}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
