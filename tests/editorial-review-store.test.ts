import { beforeAll, beforeEach, afterAll, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { ReviewStore } from '../packages/editorial/review-store';
import { ReviewerBoard } from '../packages/editorial/reviewer-board';
import { ContributorStore } from '../packages/editorial/contributor-store';
import type { Query } from '../packages/editorial/profile-store';
const db = new PGlite();
const query: Query = async (q, p) => (await db.query<Record<string, unknown>>(q, p)).rows;
const store = new ReviewStore(query, (work) =>
  db.transaction((tx) =>
    work(async (q, p) => (await tx.query<Record<string, unknown>>(q, p)).rows),
  ),
);
const sourceHash = 'a'.repeat(64),
  baseHash = 'b'.repeat(64),
  importId = 'c'.repeat(64);
const source = {
  item: {
    source: { en: { text: 'Synthetic source' }, da: { text: 'Syntetisk kilde' } },
    riskLevel: 'low',
  },
  response: { kind: 'info', recordsAnswer: false },
  nonanswers: [],
};
const payload = { text: 'Synthetic target', response: source.response, nonanswers: [] };
const input = (action = 'approve', locale = 'ar', expectedHash: string | null = baseHash) => ({
  requestId: randomUUID(),
  itemId: 'synthetic_001',
  locale,
  sourceHash,
  expectedHash,
  sourceLanguage: 'en',
  understandsSource: true,
  action,
});
beforeAll(async () => {
  await db.exec('CREATE ROLE openmedtalk_app');
  for (const file of [
    '001-profiles',
    '002-access-history',
    '003-request-limits',
    '004-catalog',
    '005-reviews',
    '007-review-head-lock',
    '008-contributor-credit',
    '011-source-comprehension',
  ])
    await db.exec(readFileSync(`apps/portal/migrations/${file}.sql`, 'utf8'));
}, 30000);
beforeEach(async () => {
  await db.exec(
    'TRUNCATE editorial.contributor,editorial.catalog_import,editorial.source_revision CASCADE',
  );
  for (const authId of [
    'one',
    'two',
    'three',
    'reviewer',
    'reviewer2',
    'administrator',
    'basic',
  ])
    await db.query(
      `INSERT INTO editorial.contributor(auth_user_id,completed,role,languages) VALUES ($1,true,$2,$3::jsonb)`,
      [
        authId,
        authId === 'administrator'
          ? 'admin'
          : authId.startsWith('reviewer')
            ? 'reviewer'
            : 'user',
        JSON.stringify([
          { language: 'ar', proficiency: authId === 'basic' ? 'good' : 'native' },
          { language: 'kl', proficiency: authId === 'basic' ? 'good' : 'native' },
        ]),
      ],
    );
  await db.exec(
    `INSERT INTO editorial.reviewer_grant(contributor_id,language,granted_by) SELECT c.id,'ar',a.id FROM editorial.contributor c,editorial.contributor a WHERE c.role='reviewer' AND a.auth_user_id='administrator'`,
  );
  await db.query(
    "INSERT INTO editorial.catalog_import(id,source_hash,content_hash,provenance) VALUES ($1,$2,$3,'{}')",
    [importId, sourceHash, baseHash],
  );
  await db.query(
    "INSERT INTO editorial.source_revision(hash,item_id,payload) VALUES ($1,'synthetic_001',$2::jsonb)",
    [sourceHash, JSON.stringify(source)],
  );
  await db.query(
    "INSERT INTO editorial.translation_revision(hash,source_hash,locale,origin,payload) VALUES ($1,$2,'ar','ai_generated',$3::jsonb)",
    [baseHash, sourceHash, JSON.stringify(payload)],
  );
  await db.query(
    "INSERT INTO editorial.catalog_entry(import_id,item_id,source_hash,locale,translation_hash) VALUES ($1,'synthetic_001',$2,'ar',$3),($1,'synthetic_001',$2,'kl',NULL)",
    [importId, sourceHash, baseHash],
  );
  await db.query('INSERT INTO editorial.catalog_head VALUES(true,$1)', [importId]);
});
it('infers matching interface language and persists a different source declaration once per account',async()=>{
  await expect(store.act('one',true,{...input(),sourceLanguage:'en',understandsSource:false})).rejects.toThrow('forbidden');
  await store.act('one',true,input());
  const accepted=(await query("SELECT understood_sources FROM editorial.contributor WHERE auth_user_id='one'"))[0]!;
  expect(accepted.understood_sources).toEqual(['en']);
  await store.act('one',true,{...input(),understandsSource:false});
  await store.act('two',true,{...input(),sourceLanguage:'da',understandsSource:false});
  expect((await query("SELECT understood_sources FROM editorial.contributor WHERE auth_user_id='two'"))[0]!.understood_sources).toEqual([]);
});
it('keeps question and answer queues and exact-version votes independent',async()=>{
  const answerSource='d'.repeat(64),answerRevision='e'.repeat(64);
  await query('INSERT INTO editorial.source_revision(hash,item_id,payload) VALUES ($1,$2,$3::jsonb)',
    [answerSource,'answers_synthetic',JSON.stringify({...source,kind:'answers'})]);
  await query("INSERT INTO editorial.translation_revision(hash,source_hash,locale,origin,payload) VALUES ($1,$2,'ar','ai_generated',$3::jsonb)",
    [answerRevision,answerSource,JSON.stringify(payload)]);
  await query("INSERT INTO editorial.catalog_entry(import_id,item_id,source_hash,locale,translation_hash) VALUES ($1,'answers_synthetic',$2,'ar',$3)",
    [importId,answerSource,answerRevision]);
  expect((await store.next('one','ar'))?.item_id).toBe('synthetic_001');
  expect((await store.next('one','ar','',undefined,'answers'))?.item_id).toBe('answers_synthetic');
  await store.act('one',true,{...input(),itemId:'answers_synthetic',sourceHash:answerSource,expectedHash:answerRevision});
  expect(await store.next('one','ar','',undefined,'answers')).toBeNull();
  expect((await store.next('one','ar'))?.item_id).toBe('synthetic_001');
});
afterAll(async () => db.close());
it('scopes proposal queues and history to current reviewer grants without vote counts', async () => {
  const result = await store.act('one', true, {
    ...input('propose'),
    edits: { '/text': 'Synthetic proposal' },
  });
  const board = new ReviewerBoard(query);
  expect(await board.list('one', 'ar', 'proposals')).toEqual([]);
  expect(await board.list('reviewer', 'kl', 'proposals')).toEqual([]);
  const rows = await board.list('reviewer', 'ar', 'proposals');
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({
    item_id: 'synthetic_001',
    revision_hash: result.revisionHash,
    own: false,
  });
  expect(rows[0]).not.toHaveProperty('votes');
  expect(await board.history('one', 'ar', 'synthetic_001')).toEqual([]);
  expect(await board.history('reviewer', 'kl', 'synthetic_001')).toEqual([]);
  const history = await board.history('reviewer', 'ar', 'synthetic_001');
  expect(history).toHaveLength(2);
  expect(history[0]).toMatchObject({ hash: result.revisionHash, parent_hash: baseHash });
  expect(history[0]).not.toHaveProperty('author_id');
  await query(
    "DELETE FROM editorial.reviewer_grant WHERE contributor_id=(SELECT id FROM editorial.contributor WHERE auth_user_id='reviewer')",
  );
  expect(await board.list('reviewer', 'ar', 'proposals')).toEqual([]);
  expect(await board.history('reviewer', 'ar', 'synthetic_001')).toEqual([]);
});
it('separates proposal, objection and manual control queues and supports own tracking', async () => {
  const board = new ReviewerBoard(query);
  const proposal = await store.act('reviewer', true, {
    ...input('propose'),
    edits: { '/text': 'Synthetic reviewer proposal' },
  });
  expect((await board.list('reviewer', 'ar', 'proposals'))[0]?.own).toBe(true);
  await store.act('reviewer2', true, {
    ...input('approve'),
    expectedHash: proposal.revisionHash,
  });
  expect(await board.list('reviewer', 'ar', 'proposals')).toEqual([]);
  expect(await board.list('reviewer', 'ar', 'objections')).toEqual([]);
  expect(await board.list('reviewer', 'ar', 'control')).toHaveLength(1);
  await store.act('one', true, {
    ...input('object'),
    expectedHash: proposal.revisionHash,
    reason: 'Synthetic issue',
  });
  expect(await board.list('reviewer', 'ar', 'control')).toEqual([]);
  expect(await board.list('reviewer', 'ar', 'objections')).toHaveLength(1);
  expect(await store.next('reviewer', 'ar', '', 'control')).toBeNull();
  expect((await store.next('reviewer2', 'ar', '', 'objections'))?.item_id).toBe(
    'synthetic_001',
  );
  const nextSource = 'd'.repeat(64),
    nextImport = 'e'.repeat(64);
  await query(
    "INSERT INTO editorial.source_revision(hash,item_id,payload) VALUES ($1,'synthetic_001',$2::jsonb)",
    [nextSource, JSON.stringify(source)],
  );
  await query(
    "INSERT INTO editorial.catalog_import(id,source_hash,content_hash,provenance) VALUES ($1,$2,$3,'{}')",
    [nextImport, nextSource, baseHash],
  );
  await query(
    "INSERT INTO editorial.catalog_entry(import_id,item_id,source_hash,locale) VALUES ($1,'synthetic_001',$2,'ar')",
    [nextImport, nextSource],
  );
  await query('UPDATE editorial.catalog_head SET import_id=$1', [nextImport]);
  expect((await board.list('reviewer', 'ar', 'objections'))[0]?.source_hash).toBe(nextSource);
  expect(await board.history('reviewer', 'ar', 'synthetic_001')).toHaveLength(3);
  const issue = (await query('SELECT id FROM editorial.review_objection'))[0]!;
  const resolution = await store.act('reviewer2', true, {
    ...input('resolve', 'ar', null),
    sourceHash: nextSource,
    objectionId: issue.id,
    reason: 'Synthetic old-source resolution',
  });
  expect(resolution.status).toBe('in_review');
  expect(await board.list('reviewer', 'ar', 'objections')).toEqual([]);
});
it('keeps the selected human revision and its exact parent outside the recent history window', async () => {
  const proposal=await store.act('one',true,{...input('propose'),edits:{'/text':'Synthetic retained proposal'}});
  await store.act('reviewer',true,{...input('approve'),expectedHash:proposal.revisionHash});
  for(let i=0;i<22;i++) await query(
    "INSERT INTO editorial.translation_revision(hash,source_hash,locale,origin,payload,created_at) VALUES ($1,$2,'ar','ai_generated',$3::jsonb,now()+interval '1 day')",
    [(i+100).toString(16).padStart(64,'0'),sourceHash,JSON.stringify(payload)],
  );
  const history=await new ReviewerBoard(query).history('reviewer','ar','synthetic_001');
  expect(history.some(row=>row.hash===proposal.revisionHash)).toBe(true);
  expect(history.some(row=>row.hash===baseHash)).toBe(true);
  expect(history.length).toBeLessThanOrEqual(22);
});
it('ranks accepted work privately and publishes only explicitly featured consenting reviewers', async () => {
  const contributors = new ContributorStore(query);
  const author = (
    await query("SELECT id FROM editorial.contributor WHERE auth_user_id='reviewer'")
  )[0]!;
  await query(
    "UPDATE editorial.contributor SET public_credit=true,display_name='Chosen name' WHERE id=$1",
    [author.id],
  );
  const revision = await store.act('reviewer', true, {
    ...input('propose'),
    edits: { '/text': 'Synthetic accepted target' },
  });
  await store.act('reviewer2', true, {
    ...input('approve'),
    expectedHash: revision.revisionHash,
  });
  expect(await contributors.ranking('one')).toEqual([]);
  const ranking = await contributors.ranking('administrator');
  expect(ranking[0]).toMatchObject({ id: author.id, accepted: 1 });
  expect(await contributors.publicCredits()).toEqual([]);
  await expect(contributors.feature('one', String(author.id), true, 0)).rejects.toThrow(
    'profile_conflict',
  );
  await contributors.feature('administrator', String(author.id), true, 0);
  expect(await contributors.publicCredits()).toEqual([
    { display_name: 'Chosen name', languages: ['ar'] },
  ]);
  await expect(
    contributors.feature('administrator', String(author.id), false, 0),
  ).rejects.toThrow('profile_conflict');
  await query('UPDATE editorial.contributor SET public_credit=false WHERE id=$1', [author.id]);
  expect(await contributors.publicCredits()).toEqual([]);
  await query("UPDATE editorial.contributor SET public_credit=true,role='user' WHERE id=$1", [
    author.id,
  ]);
  expect(await contributors.publicCredits()).toEqual([]);
  await query(
    "UPDATE editorial.contributor SET role='reviewer',status='deleting',profession='',display_name='',public_credit=false,languages='[]' WHERE id=$1",
    [author.id],
  );
  expect(await contributors.publicCredits()).toEqual([]);
});
it('requires three distinct eligible voters, retains immutable evidence and hides reviewed work', async () => {
  const request = input();
  expect((await store.act('one', true, request)).status).toBe('in_review');
  await store.act('one', true, request);
  await store.act('one', true, input());
  await expect(store.act('basic', true, input())).rejects.toThrow('forbidden');
  expect(await store.next('one', 'ar')).toBeNull();
  expect((await store.act('two', true, input())).status).toBe('in_review');
  expect((await store.act('three', true, input())).status).toBe('approved');
  expect((await query('SELECT * FROM editorial.review_vote')).length).toBe(3);
  expect(await store.next('reviewer', 'ar')).toBeNull();
  const targeted = await store.task('one', 'ar', 'synthetic_001');
  expect(targeted?.is_approved).toBe(true);
  expect(targeted?.can_approve).toBe(false);
});
it('allows scoped reviewers/admin directly but rejects unverified and injected privileges', async () => {
  await expect(store.act('one', false, input())).rejects.toThrow('forbidden');
  await expect(store.act('one', true, { ...input(), role: 'admin' })).rejects.toThrow(
    'invalid_request',
  );
  expect((await store.act('reviewer', true, input())).status).toBe('approved');
});
it('creates missing Greenlandic targets with no source fallback or self-approval', async () => {
  const result = await store.act('basic', true, {
    ...input('propose', 'kl', null),
    edits: { '/text': 'Synthetic new target' },
  });
  expect(result.status).toBe('in_review');
  await expect(
    store.act('basic', true, input('approve', 'kl', String(result.revisionHash))),
  ).rejects.toThrow('forbidden');
  expect(
    (await store.act('reviewer', true, input('approve', 'kl', String(result.revisionHash))))
      .status,
  ).toBe('in_review');
  expect(
    (
      await store.act(
        'administrator',
        true,
        input('approve', 'kl', String(result.revisionHash)),
      )
    ).status,
  ).toBe('approved');
});
it('requires another authorized Reviewer for a Reviewer proposal and resets votes on revision changes', async () => {
  await store.act('one', true, input());
  const proposal = await store.act('reviewer', true, {
    ...input('propose'),
    edits: { '/text': 'Synthetic correction' },
  });
  const hash = String(proposal.revisionHash);
  await expect(store.act('two', true, input())).rejects.toThrow('review_conflict');
  await expect(store.act('reviewer', true, input('approve', 'ar', hash))).rejects.toThrow(
    'forbidden',
  );
  for (const id of ['one', 'two', 'three'])
    expect((await store.act(id, true, input('approve', 'ar', hash))).status).toBe('in_review');
  expect((await store.act('reviewer2', true, input('approve', 'ar', hash))).status).toBe(
    'approved',
  );
});
it('blocks approval on objections until an independent reviewer resolves them', async () => {
  await store.act('one', true, { ...input('object'), reason: 'Synthetic issue' });
  for (const id of ['one', 'two', 'three'])
    expect((await store.act(id, true, input())).status).toBe('disputed');
  const objection = (await query('SELECT id FROM editorial.review_objection'))[0]!;
  await expect(
    store.act('one', true, {
      ...input('resolve'),
      reason: 'Synthetic resolution',
      objectionId: objection.id,
    }),
  ).rejects.toThrow('forbidden');
  expect(
    (
      await store.act('reviewer', true, {
        ...input('resolve'),
        reason: 'Synthetic resolution',
        objectionId: objection.id,
      })
    ).status,
  ).toBe('approved');
});
it('rejects no-change edits and idempotency-key reuse with changed content', async () => {
  await expect(
    store.act('one', true, { ...input('propose'), edits: { '/text': payload.text } }),
  ).rejects.toThrow('invalid_translation');
  const request = { ...input('propose'), edits: { '/text': 'Synthetic changed target' } };
  const saved = await store.act('one', true, request);
  expect(await store.act('one', true, request)).toEqual(saved);
  await expect(
    store.act('one', true, { ...request, edits: { '/text': 'Different' } }),
  ).rejects.toThrow('review_conflict');
  expect(
    (await query("SELECT * FROM editorial.translation_revision WHERE origin='human'")).length,
  ).toBe(1);
});
it('retains approved human work when a later AI import arrives and rejects stale source hashes', async () => {
  const proposal = await store.act('one', true, {
    ...input('propose'),
    edits: { '/text': 'Synthetic human target' },
  });
  const hash = String(proposal.revisionHash);
  await store.act('administrator', true, input('approve', 'ar', hash));
  const nextImport = 'd'.repeat(64),
    newAi = 'e'.repeat(64);
  await query(
    "INSERT INTO editorial.catalog_import(id,source_hash,content_hash,provenance) VALUES ($1,$2,$3,'{}')",
    [nextImport, sourceHash, newAi],
  );
  await query(
    "INSERT INTO editorial.translation_revision(hash,source_hash,locale,origin,payload) VALUES ($1,$2,'ar','ai_generated',$3::jsonb)",
    [newAi, sourceHash, JSON.stringify({ ...payload, text: 'New AI draft' })],
  );
  await query(
    "INSERT INTO editorial.catalog_entry(import_id,item_id,source_hash,locale,translation_hash) VALUES ($1,'synthetic_001',$2,'ar',$3)",
    [nextImport, sourceHash, newAi],
  );
  await query('UPDATE editorial.catalog_head SET import_id=$1', [nextImport]);
  expect(await store.next('two', 'ar')).toBeNull();
  await expect(store.act('two', true, input())).rejects.toThrow('review_conflict');
  await expect(
    store.act('two', true, { ...input('approve', 'ar', hash), sourceHash: 'f'.repeat(64) }),
  ).rejects.toThrow('review_conflict');
});
it('does not let an author resolve an objection on their older proposal', async () => {
  const first = await store.act('reviewer', true, {
    ...input('propose'),
    edits: { '/text': 'First proposal' },
  });
  await store.act('one', true, {
    ...input('object', 'ar', String(first.revisionHash)),
    reason: 'Synthetic concern',
  });
  const second = await store.act('reviewer2', true, {
    ...input('propose', 'ar', String(first.revisionHash)),
    edits: { '/text': 'Second proposal' },
  });
  const objection = (await query('SELECT id FROM editorial.review_objection'))[0]!;
  await expect(
    store.act('reviewer', true, {
      ...input('resolve', 'ar', String(second.revisionHash)),
      reason: 'Synthetic resolution',
      objectionId: objection.id,
    }),
  ).rejects.toThrow('forbidden');
});
it('keeps objections blocking after a source revision changes', async () => {
  await store.act('one', true, { ...input('object'), reason: 'Synthetic concern' });
  const nextSource = 'd'.repeat(64),
    nextRevision = 'e'.repeat(64);
  await query(
    "INSERT INTO editorial.source_revision(hash,item_id,payload) VALUES ($1,'synthetic_001',$2::jsonb)",
    [nextSource, JSON.stringify(source)],
  );
  await query(
    "INSERT INTO editorial.translation_revision(hash,source_hash,locale,origin,payload) VALUES ($1,$2,'ar','ai_generated',$3::jsonb)",
    [nextRevision, nextSource, JSON.stringify(payload)],
  );
  const nextImport = 'f'.repeat(64);
  await query(
    "INSERT INTO editorial.catalog_import(id,source_hash,content_hash,provenance) VALUES ($1,$2,$3,'{}')",
    [nextImport, nextSource, nextRevision],
  );
  await query("INSERT INTO editorial.catalog_entry VALUES ($1,'synthetic_001',$2,'ar',$3)", [
    nextImport,
    nextSource,
    nextRevision,
  ]);
  await query('UPDATE editorial.catalog_head SET import_id=$1', [nextImport]);
  for (const authId of ['one', 'two', 'three'])
    expect(
      (
        await store.act(authId, true, {
          ...input('approve', 'ar', nextRevision),
          sourceHash: nextSource,
        })
      ).status,
    ).toBe('disputed');
});
