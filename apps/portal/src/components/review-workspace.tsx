'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Locale } from '../content';
import { accountCopy } from '../account-copy';
import { reviewCopy } from '../review-copy';
import type { ReviewTask } from '../../../../packages/editorial/review-types';
import { reviewFields } from '../../../../packages/editorial/review-content';
import { TranslationBundle } from './translation-bundle';
import { ReviewContext } from './review-context';
import { ReviewHistory, type RevisionHistory } from './review-history';
import type { ReviewQueue } from '../../../../packages/editorial/review-selection';
import { reviewerCopy } from '../reviewer-copy';
export function ReviewWorkspace({
  initial,
  locale,
  language,
  direction,
  queue,
  initialHistory = [],
  understoodSources = [],
  kind = 'question',
}: {
  initial: ReviewTask | null;
  locale: Locale;
  language: string;
  direction: 'ltr' | 'rtl';
  queue?: ReviewQueue;
  initialHistory?: RevisionHistory[];
  understoodSources?: ('da' | 'en')[];
  kind?: 'question' | 'answers';
}) {
  const t = reviewCopy[locale],
    a = accountCopy[locale];
  const [task, setTask] = useState(initial),
    [editor, setEditor] = useState(false),
    [edits, setEdits] = useState<Record<string, string>>({});
  const [history, setHistory] = useState(initialHistory);
  const [sourceLanguage, setSourceLanguage] = useState<Locale>(locale);
  const [confirmed, setConfirmed] = useState<Locale[]>(understoodSources);
  const [acknowledged, setAcknowledged] = useState<Locale[]>(understoodSources);
  const understands = sourceLanguage === locale || confirmed.includes(sourceLanguage);
  const [pending,
    setPending] = useState(false),
    [error, setError] = useState('');
  const [reason, setReason] = useState(''),
    [note, setNote] = useState<'object' | 'resolve' | null>(null),
    [objectionId, setObjectionId] = useState<string | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const firstField = useRef<HTMLTextAreaElement>(null);
  const attempted = useRef<{ fingerprint: string; requestId: string } | null>(null);
  const busy = useRef(false);
  useEffect(() => {
    title.current?.focus();
  }, [task?.item_id, task?.revision_hash]);
  useEffect(() => { if (editor || note) firstField.current?.focus(); }, [editor,note]);
  async function next(after = '', saved = false) {
    if (busy.current && !saved) return;
    busy.current = true;
    setPending(true);
    setError('');
    try {
      const response = await fetch(
        `/api/reviews?language=${encodeURIComponent(language)}&kind=${kind}&after=${encodeURIComponent(after)}${queue ? `&queue=${queue}` : ''}`,
        { cache: 'no-store' },
      );
      if (!response.ok) throw Error();
      const data = await response.json();
      setTask(data.task);
      setHistory(data.history ?? []);
      setEditor(false);
      setEdits({});
      setNote(null);
      setReason('');
      attempted.current = null;
    } catch {
      setError(t.error);
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  async function act(action: 'approve' | 'propose' | 'object' | 'resolve') {
    if (!task || busy.current || !understands) return;
    busy.current = true;
    setPending(true);
    setError('');
    try {
      const body = {
        itemId: task.item_id,
        locale: language,
        sourceHash: task.source_hash,
        expectedHash: task.revision_hash,
        sourceLanguage,
        understandsSource: understands,
        action,
        ...(action === 'propose' ? { edits } : {}),
        ...(['object', 'resolve'].includes(action) ? { reason } : {}),
        ...(action === 'resolve' ? { objectionId } : {}),
      };
      const fingerprint = JSON.stringify(body);
      if (attempted.current?.fingerprint !== fingerprint)
        attempted.current = { fingerprint, requestId: crypto.randomUUID() };
      const response = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, requestId: attempted.current.requestId }),
      });
      if (!response.ok) {
        setError(response.status === 409 ? t.conflict : t.error);
        return;
      }
      // Clear the saved task before loading another; a failed GET must not repeat a saved mutation.
      setAcknowledged(values => values.includes(sourceLanguage) ? values : [...values,sourceLanguage]);
      setTask(null);
      setEditor(false);
      setEdits({});
      setNote(null);
      setReason('');
      attempted.current = null;
      await next(queue ? task.item_id : '', true);
    } catch {
      setError(t.error);
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  const fields = task ? reviewFields(task.source, task.translation, sourceLanguage) : [];
  function openEditor() {
    setEdits(Object.fromEntries(fields.map((field) => [field.path, field.value])));
    setEditor(true);
    setNote(null);
  }
  async function acknowledgeSource() {
    if (busy.current) return;
    busy.current=true;setPending(true);setError('');
    try {
      const response=await fetch('/api/source-comprehension',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({sourceLanguage,understandsSource:true})});
      if (!response.ok) throw Error();
      setConfirmed(values=>values.includes(sourceLanguage)?values:[...values,sourceLanguage]);
      setAcknowledged(values=>values.includes(sourceLanguage)?values:[...values,sourceLanguage]);
      title.current?.focus();
    } catch {setError(t.error);} finally {busy.current=false;setPending(false);}
  }
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.repeat || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
          busy.current || !task || editor || note ||
          (event.target instanceof Element && event.target.closest('input,textarea,select,button,a,[contenteditable]:not([contenteditable="false"]),[role="textbox"]'))) return;
      if (!['1','2','3','4'].includes(event.key)) return;
      event.preventDefault();
      if (event.key === '1' && task.can_approve && task.translation && !task.objections.length) void act('approve');
      if (event.key === '2') openEditor();
      if (event.key === '3' && task.translation) { setNote('object'); setReason(''); }
      if (event.key === '4') void next(task.item_id);
    }
    window.addEventListener('keydown',shortcut);
    return () => window.removeEventListener('keydown',shortcut);
  });
  function submit(event: FormEvent) {
    event.preventDefault();
    void act('propose');
  }
  return (
    <div className="review-workspace" aria-busy={pending}>
      <nav className="review-tabs" aria-label={t.review}>
        {(['question','answers'] as const).map(tab => <a key={tab} aria-current={kind === tab ? 'page' : undefined}
          href={`/${locale}/account/review/${language}?kind=${tab}${queue ? `&queue=${queue}` : ''}`}>{tab === 'question' ? t.questions : t.answers}</a>)}
      </nav>
      {task ? (
        <>
          <label className="review-source-language">{t.sourceLanguage}
            <select value={sourceLanguage} disabled={pending || editor || !!note} onChange={event => setSourceLanguage(event.target.value as Locale)}>
              <option value="da">Dansk</option><option value="en">English</option>
            </select>
          </label>
          <h2 ref={title} tabIndex={-1} className={task.source.kind ? 'review-task-title' : undefined}>
            {task.source.kind ? (task.source.kind === 'answers' ? t.answers : t.questions) : task.item_id}
          </h2>
          {task.is_approved && task.objections.length === 0 && <p>{t.approved}</p>}
          <div className="translation-columns">
            <section>
              <h3>{a.sourceText}</h3>
              <TranslationBundle
                text={task.source.kind === 'answers' ? '' : task.source.item.source[sourceLanguage]!.text}
                response={task.source.response}
                nonanswers={task.source.nonanswers}
                locale={locale}
                labelLocale={sourceLanguage}
                direction="ltr"
                allowedUnits={task.source.item.allowedUnits}
              />
            </section>
            <section lang={language}>
              <h3 lang={locale}>{a.targetText}</h3>
              {task.translation ? (
                <TranslationBundle
                  {...task.translation}
                  text={task.source.kind === 'answers' ? '' : task.translation.text}
                  locale={locale}
                  direction={direction}
                  allowedUnits={task.source.item.allowedUnits}
                />
              ) : (
                <p lang={locale}>{a.missing}</p>
              )}
            </section>
          </div>
          {task.source.kind !== 'answers' && <ReviewContext source={task.source} locale={locale} />}
          {task.direct &&
            history.find((row) => row.hash === task.revision_hash)?.parent_hash &&
            (() => {
              const parentHash = history.find(
                (row) => row.hash === task.revision_hash,
              )?.parent_hash;
              const parent = history.find((row) => row.hash === parentHash);
              return parent?.payload ? (
                <details className="review-history">
                  <summary>{reviewerCopy[locale].previous}</summary>
                  <div lang={language}>
                    <TranslationBundle
                      {...parent.payload}
                      locale={locale}
                      direction={direction}
                      allowedUnits={parent.source.item.allowedUnits}
                    />
                  </div>
                </details>
              ) : null;
            })()}
          {task.direct && (
            <ReviewHistory
              rows={history}
              locale={locale}
              language={language}
              direction={direction}
            />
          )}
          {sourceLanguage !== locale && !acknowledged.includes(sourceLanguage) && <label className="checkbox-label">
            <input
              type="checkbox"
              checked={understands}
              onChange={() => void acknowledgeSource()}
              disabled={pending}
            />
            {sourceLanguage === 'da' ? t.understandsDa : t.understandsEn}
          </label>}
          {task.objections.map((objection) => (
            <section className="review-objection" key={objection.id}>
              <h3>{t.objection}</h3>
              <p>{objection.reason}</p>
              {!objection.sameRevision && (
                <details>
                  <summary>{t.affectedRevision}</summary>
                  <div className="translation-columns">
                    <TranslationBundle
                      text={objection.source.item.source[locale]!.text}
                      response={objection.source.response}
                      nonanswers={objection.source.nonanswers}
                      locale={locale}
                      direction="ltr"
                      allowedUnits={objection.source.item.allowedUnits}
                    />
                    <TranslationBundle
                      {...objection.translation}
                      locale={locale}
                      direction={direction}
                      allowedUnits={objection.source.item.allowedUnits}
                    />
                  </div>
                </details>
              )}
              {task.direct && objection.canResolve && (
                <button
                  className="button secondary"
                  disabled={pending}
                  onClick={() => {
                    setObjectionId(objection.id);
                    setNote('resolve');
                    setEditor(false);
                  }}
                >
                  {t.resolve}
                </button>
              )}
            </section>
          ))}
          {editor ? (
            <form className="account-form" onSubmit={submit}>
              {fields.map((field,index) => (
                <label key={field.path}>
                  <bdi>{field.source}</bdi>
                  <textarea
                    ref={index === 0 ? firstField : undefined}
                    aria-label={field.source}
                    dir={direction}
                    lang={language}
                    required
                    maxLength={4000}
                    value={edits[field.path] ?? ''}
                    onChange={(event) =>
                      setEdits({ ...edits, [field.path]: event.target.value })
                    }
                  />
                  {field.value !== (edits[field.path] ?? '') && (
                    <span className="change-preview">
                      <del>{field.value}</del>
                      <ins>{edits[field.path]}</ins>
                    </span>
                  )}
                </label>
              ))}
              <div className="account-actions">
                <button className="button primary" disabled={pending || !understands}>
                  {pending ? a.pending : t.save}
                </button>
                <button
                  type="button"
                  className="button secondary"
                  disabled={pending}
                  onClick={() => setEditor(false)}
                >
                  {t.cancel}
                </button>
              </div>
            </form>
          ) : note ? (
            <form
              className="account-form"
              onSubmit={(event) => {
                event.preventDefault();
                void act(note);
              }}
            >
              <label>
                {note === 'resolve' ? t.resolution : t.reason}
                <textarea
                  ref={firstField}
                  required
                  maxLength={2000}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              </label>
              <div className="account-actions">
                <button className="button primary" disabled={pending || !understands}>
                  {note === 'resolve' ? t.sendResolution : t.sendObjection}
                </button>
                <button
                  className="button secondary"
                  type="button"
                  disabled={pending}
                  onClick={() => setNote(null)}
                >
                  {t.cancel}
                </button>
              </div>
            </form>
          ) : (
            <div className="account-actions review-actions">
              <button
                className="button primary"
                disabled={
                  pending ||
                  !understands ||
                  !task.translation ||
                  !task.can_approve ||
                  task.objections.length > 0
                }
                onClick={() => void act('approve')}
                aria-keyshortcuts="1"
              >
                {pending ? a.pending : t.approve}<kbd aria-hidden="true">1</kbd>
              </button>
              <button className="button secondary" disabled={pending} onClick={openEditor} aria-keyshortcuts="2">
                {task.translation ? t.suggest : t.create}<kbd aria-hidden="true">2</kbd>
              </button>
              {task.translation && (
                <button
                  className="button secondary"
                  disabled={pending}
                  aria-keyshortcuts="3"
                  onClick={() => {
                    setNote('object');
                    setReason('');
                  }}
                >
                  {t.objection}<kbd aria-hidden="true">3</kbd>
                </button>
              )}
              <button
                className="button secondary"
                disabled={pending}
                onClick={() => void next(task.item_id)}
                aria-keyshortcuts="4"
              >
                {t.skip}<kbd aria-hidden="true">4</kbd>
              </button>
            </div>
          )}
        </>
      ) : !pending && !error ? (
        <p role="status">{t.empty}</p>
      ) : null}
      {error && (
        <div role="alert">
          <p>{error}</p>
          {!task && (
            <button className="button secondary" disabled={pending} onClick={() => void next()}>
              {t.retry}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
