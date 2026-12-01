import { createRoot } from 'react-dom/client';
import { ReviewWorkspace } from '../../src/components/review-workspace';
import type { ReviewTask } from '../../../../packages/editorial/review-types';
import '../../app/globals.css';
import { isReviewQueue } from '../../../../packages/editorial/review-selection';
import { ReleaseWorkspace } from '../../src/components/release-workspace';
const missing = new URLSearchParams(window.location.search).has('missing');
const reviewer = new URLSearchParams(window.location.search).has('reviewer');
const mode = new URLSearchParams(window.location.search).get('queue');
const release = new URLSearchParams(window.location.search).has('release');
const modern = new URLSearchParams(window.location.search).has('modern');
const answers = new URLSearchParams(window.location.search).has('answers');
const response = {
  kind: 'single_choice',
  recordsAnswer: true,
  options: [
    { id: 'a', label: { en: 'Synthetic A', da: 'Syntetisk A' } },
    { id: 'b', label: { en: 'Synthetic B', da: 'Syntetisk B' } },
  ],
};
const initial: ReviewTask = {
  item_id: 'synthetic_001',
  locale: missing ? 'kl' : 'ar',
  source_hash: 'a'.repeat(64),
  revision_hash: missing ? null : 'b'.repeat(64),
  source: {
    item: {
      source: { en: { text: 'Synthetic source' }, da: { text: 'Syntetisk kilde' } },
      context: { addressee: 'patient' },
    },
    response,
    nonanswers: [{ id: 'unknown', label: { en: 'Synthetic unknown', da: 'Syntetisk ukendt' } }],
  },
  translation: missing
    ? null
    : {
        text: 'Synthetic target',
        response: {
          ...response,
          options: [
            { id: 'a', label: 'Target A' },
            { id: 'b', label: 'Target B' },
          ],
        },
        nonanswers: [{ id: 'unknown', label: 'Target unknown' }],
      },
  direct: reviewer,
  can_approve: !missing && !reviewer,
  is_approved: reviewer,
  objections: [],
};
if (modern || answers) {
  initial.source.kind = answers ? 'answers' : 'question';
  initial.source.nonanswers = [];
  if (!answers) initial.source.response = {kind:'info',recordsAnswer:false};
  if (initial.translation) {
    initial.translation.nonanswers = [];
    if (!answers) initial.translation.response = {kind:'info',recordsAnswer:false};
  }
}
createRoot(document.getElementById('root')!).render(
  <main className="inner-page wrap">
    <h1>Synthetic review fixture</h1>
    {release ? (
      <ReleaseWorkspace
        locale="en"
        configured
        items={[
          {
            item_id: initial.item_id,
            locale: 'ar',
            source_hash: initial.source_hash,
            revision_hash: initial.revision_hash!,
            source: initial.source,
            payload: initial.translation!,
            included: true,
          },
        ]}
        batches={[]}
      />
    ) : (
      <ReviewWorkspace
        initial={initial}
        locale="en"
        language={missing ? 'kl' : 'ar'}
        direction={missing ? 'ltr' : 'rtl'}
        queue={reviewer ? (isReviewQueue(mode) ? mode : 'control') : undefined}
        kind={answers ? 'answers' : 'question'}
        understoodSources={new URLSearchParams(window.location.search).has('remembered') ? ['da'] : []}
        initialHistory={
          reviewer
            ? [
                {
                  hash: initial.revision_hash!,
                  parent_hash: 'd'.repeat(64),
                  origin: 'human',
                  created_at: '2026-11-30T10:00:00Z',
                  source: initial.source,
                  payload: initial.translation!,
                  approved: true,
                },
                {
                  hash: 'd'.repeat(64),
                  parent_hash: null,
                  origin: 'ai_generated',
                  created_at: '2026-11-30T09:00:00Z',
                  source: initial.source,
                  payload: { ...initial.translation!, text: 'Previous synthetic target' },
                  approved: false,
                },
              ]
            : []
        }
      />
    )}
  </main>,
);
