'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Locale } from '../content';
import type { ReviewSource } from '../../../../packages/editorial/review-content';
import type { TranslationPayload } from '../../../../packages/editorial/catalog-types';
import type {
  PublicBatch,
  PublishedPullRequest,
} from '../../../../packages/editorial/release-types';
import { releaseCopy } from '../release-copy';
import { accountCopy } from '../account-copy';
import { TranslationBundle } from './translation-bundle';
import { languageOptions } from '../../../../packages/editorial/profile';
import registry from '../../../../packages/translations/data/locales.v1.json';
export interface ReleaseItem {
  item_id: string;
  locale: string;
  source_hash: string;
  revision_hash: string;
  source: ReviewSource;
  payload: TranslationPayload;
  included: boolean;
  disputed?: boolean;
}
export interface ExportBatch {
  id: string;
  status: string;
  digest: string;
  manifest?: PublicBatch;
  pull_request?: PublishedPullRequest;
  entries?: number;
}
export function ReleaseWorkspace({
  items,
  batches,
  configured,
  locale,
}: {
  items: ReleaseItem[];
  batches: ExportBatch[];
  configured: boolean;
  locale: Locale;
}) {
  const t = releaseCopy[locale],
    a = accountCopy[locale],
    router = useRouter();
  const [selected, setSelected] = useState<string[]>([]),
    [pending, setPending] = useState(false),
    [error, setError] = useState(''),
    [preview, setPreview] = useState<ExportBatch | null>(null);
  const attempt = useRef<{ fingerprint: string; requestId: string } | null>(null);
  async function act(body: Record<string, unknown>) {
    setPending(true);
    setError('');
    try {
      const fingerprint = JSON.stringify(body);
      if (attempt.current?.fingerprint !== fingerprint)
        attempt.current = { fingerprint, requestId: crypto.randomUUID() };
      const response = await fetch('/api/admin/releases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          ['approve', 'revoke', 'prepare'].includes(String(body.action))
            ? { ...body, requestId: attempt.current.requestId }
            : body,
        ),
      });
      if (!response.ok) {
        setError(response.status === 409 ? t.conflict : a.error);
        return;
      }
      const result = await response.json();
      if (result.status === 'blocked' || result.status === 'failed') {
        setError(result.status === 'blocked' ? t.conflict : t.failed);
        router.refresh();
        return;
      }
      if (body.action === 'prepare') setPreview(result);
      else if (body.action === 'publish' || body.action === 'sync') setPreview(null);
      attempt.current = null;
      router.refresh();
    } catch {
      setError(a.error);
    } finally {
      setPending(false);
    }
  }
  async function show(id: string) {
    setPending(true);
    setError('');
    try {
      const response = await fetch(`/api/admin/releases?batch=${id}`, { cache: 'no-store' });
      if (!response.ok) throw Error();
      setPreview((await response.json()).batch);
    } catch {
      setError(a.error);
    } finally {
      setPending(false);
    }
  }
  const status = (value: string) =>
    value === 'prepared'
      ? t.prepared
      : value === 'open'
        ? t.statusOpen
        : value === 'closed'
          ? t.closed
          : value === 'merged'
            ? t.merged
            : value === 'blocked'
              ? t.blocked
              : t.failed;
  return (
    <div aria-busy={pending}>
      <p>{t.clinical}</p>
      {items.length ? (
        <ol className="review-queue">
          {items.map((item) => (
            <li key={item.revision_hash}>
              <details>
                <summary>
                  <bdi>
                    {languageOptions.find((l) => l.id === item.locale)?.autonym ?? item.locale}
                  </bdi>{' '}
                  · {item.item_id}
                </summary>
                <div className="translation-columns">
                  <section>
                    <h3>{t.source}</h3>
                    <TranslationBundle
                      text={item.source.item.source[locale]!.text}
                      response={item.source.response}
                      nonanswers={item.source.nonanswers}
                      locale={locale}
                      direction="ltr"
                      allowedUnits={item.source.item.allowedUnits}
                    />
                  </section>
                  <section lang={item.locale}>
                    <h3 lang={locale}>{t.target}</h3>
                    <TranslationBundle
                      {...item.payload}
                      locale={locale}
                      direction={
                        registry.find((l) => l.id === item.locale)?.direction === 'rtl'
                          ? 'rtl'
                          : 'ltr'
                      }
                      allowedUnits={item.source.item.allowedUnits}
                    />
                  </section>
                </div>
              </details>
              <div className="account-actions">
                <button
                  className="button secondary"
                  disabled={pending}
                  onClick={() =>
                    void act({
                      action: item.included ? 'revoke' : 'approve',
                      itemId: item.item_id,
                      locale: item.locale,
                      sourceHash: item.source_hash,
                      revisionHash: item.revision_hash,
                    })
                  }
                >
                  {item.included ? t.revoke : t.approve}
                </button>
                {item.disputed && <span>{t.blocked}</span>}
                {item.included && !item.disputed && (
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={selected.includes(item.revision_hash)}
                      disabled={pending}
                      onChange={(event) =>
                        setSelected(
                          event.target.checked
                            ? [...selected, item.revision_hash]
                            : selected.filter((hash) => hash !== item.revision_hash),
                        )
                      }
                    />
                    {t.select}
                  </label>
                )}
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p>{t.empty}</p>
      )}
      <button
        className="button primary"
        disabled={pending || !selected.length}
        onClick={() => void act({ action: 'prepare', revisions: selected })}
      >
        {t.prepare}
      </button>
      <h2>{t.batches}</h2>
      <p>{t.notice}</p>
      {!configured && <p role="status">{t.configure}</p>}
      {preview?.manifest && (
        <section className="export-preview">
          <h3>{t.preview}</h3>
          <pre>{JSON.stringify(preview.manifest, null, 2)}</pre>
          <button
            className="button primary"
            disabled={
              pending ||
              !configured ||
              !['prepared', 'failed', 'blocked'].includes(preview.status)
            }
            onClick={() => void act({ action: 'publish', batchId: preview.id })}
          >
            {t.publish}
          </button>
        </section>
      )}
      <ul className="export-batches">
        {batches.map((batch) => (
          <li key={batch.id}>
            <code>{batch.id}</code>
            <span>{status(batch.status)}</span>
            <div className="account-actions">
              <button
                className="button secondary"
                disabled={pending}
                onClick={() => void show(batch.id)}
              >
                {t.contents}
              </button>
              {batch.pull_request && (
                <>
                  <a
                    className="button secondary"
                    href={batch.pull_request.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {t.open}
                  </a>
                  <button
                    className="button secondary"
                    disabled={pending || !configured}
                    onClick={() => void act({ action: 'sync', batchId: batch.id })}
                  >
                    {t.sync}
                  </button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
