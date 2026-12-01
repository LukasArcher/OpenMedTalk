import type { Query, StoredProfile } from './profile-store';
import { getReviewStatus, type Contributor, type ReviewVote, type Proficiency } from './policy';
import { applyReviewEdits, reviewFields, type ReviewSource } from './review-content';
import { parseReviewInput } from './review-input';
import { revisionHash } from './revision-hash';
import { nextReview } from './review-queue';
import type { TranslationPayload } from './catalog-types';
import type { ReviewQueue } from './review-selection';
export type ReviewTransaction = <T>(work: (query: Query) => Promise<T>) => Promise<T>;
interface Candidate {
  hash: string;
  payload: TranslationPayload;
  author_id: string | null;
  approval_path: 'community_or_reviewer' | 'reviewer';
  origin: string;
}
export class ReviewStore {
  constructor(
    private readonly query: Query,
    private readonly transaction: ReviewTransaction,
  ) {}
  next(authId: string, locale: string, after = '', queue?: ReviewQueue, kind: 'question' | 'answers' = 'question') {
    return nextReview(this.query, authId, locale, after, '', queue, kind);
  }
  task(authId: string, locale: string, itemId: string, queue?: ReviewQueue) {
    return nextReview(this.query, authId, locale, '', itemId, queue);
  }
  async act(
    authId: string,
    verified: boolean,
    value: unknown,
  ): Promise<{ saved: true; status: string; revisionHash: string | null }> {
    if (!verified) throw Error('forbidden');
    const input = parseReviewInput(value);
    return this.transaction(async (query) => {
      const actor = (
        await query(
          `SELECT * FROM editorial.contributor WHERE auth_user_id=$1 AND status='active' AND (completed OR role='admin') FOR UPDATE`,
          [authId],
        )
      )[0] as unknown as StoredProfile | undefined;
      if (!actor) throw Error('forbidden');
      if (actor.interface_language !== input.sourceLanguage &&
          !actor.understood_sources?.includes(input.sourceLanguage)) {
        if (!input.understandsSource) throw Error('forbidden');
        await query(`UPDATE editorial.contributor SET understood_sources=array_append(understood_sources,$2)
          WHERE id=$1 AND NOT ($2=ANY(understood_sources))`, [actor.id,input.sourceLanguage]);
      }
      const grants = (
        await query('SELECT language FROM editorial.reviewer_grant WHERE contributor_id=$1', [
          actor.id,
        ])
      ).map((row) => String(row.language));
      const language = actor.languages.find((l) => l.language === input.locale);
      if (actor.role !== 'admin' && !language && !grants.includes(input.locale))
        throw Error('forbidden');
      const direct =
        actor.role === 'admin' || (actor.role === 'reviewer' && grants.includes(input.locale));
      const prior = (
        await query(
          'SELECT body_hash,result FROM editorial.review_receipt WHERE contributor_id=$1 AND request_id=$2',
          [actor.id, input.requestId],
        )
      )[0];
      const bodyHash = revisionHash(input);
      if (prior) {
        if (prior.body_hash !== bodyHash) throw Error('review_conflict');
        return prior.result as { saved: true; status: string; revisionHash: string | null };
      }
      await query('SELECT editorial.lock_catalog_head()');
      const entry = (
        await query(
          `SELECT e.*,s.payload AS source FROM editorial.catalog_entry e JOIN editorial.catalog_head h ON h.import_id=e.import_id
        JOIN editorial.source_revision s ON s.hash=e.source_hash WHERE e.item_id=$1 AND e.locale=$2`,
          [input.itemId, input.locale],
        )
      )[0];
      if (!entry || entry.source_hash !== input.sourceHash) throw Error('review_conflict');
      await query(
        `INSERT INTO editorial.review_state(source_hash,locale,candidate_hash) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`,
        [input.sourceHash, input.locale, entry.translation_hash],
      );
      const state = (
        await query(
          'SELECT * FROM editorial.review_state WHERE source_hash=$1 AND locale=$2 FOR UPDATE',
          [input.sourceHash, input.locale],
        )
      )[0]!;
      // A queued request may have been waiting on this task's lock; check its receipt again.
      const replay = (
        await query(
          'SELECT body_hash,result FROM editorial.review_receipt WHERE contributor_id=$1 AND request_id=$2',
          [actor.id, input.requestId],
        )
      )[0];
      if (replay) {
        if (replay.body_hash !== bodyHash) throw Error('review_conflict');
        return replay.result as { saved: true; status: string; revisionHash: string | null };
      }
      let current = state.candidate_hash
        ? ((
            await query('SELECT * FROM editorial.translation_revision WHERE hash=$1', [
              state.candidate_hash,
            ])
          )[0] as unknown as Candidate)
        : undefined;
      if (!current || (current.origin !== 'human' && !state.approved_hash)) {
        current = entry.translation_hash
          ? ((
              await query('SELECT * FROM editorial.translation_revision WHERE hash=$1', [
                entry.translation_hash,
              ])
            )[0] as unknown as Candidate)
          : undefined;
      }
      let hash = current?.hash ?? null;
      if (hash !== input.expectedHash) throw Error('review_conflict');
      const log = async (action: string, details: unknown) => {
        await query(
          'INSERT INTO editorial.audit(actor_id,subject_id,action,details) VALUES ($1,$1,$2,$3::jsonb)',
          [actor.id, action, JSON.stringify(details)],
        );
      };
      const details = { sourceHash: input.sourceHash, locale: input.locale, revisionHash: hash };
      const snapshot: Contributor = {
        id: actor.id,
        role: actor.role,
        emailVerified: true,
        understandsSource: true,
        proficiency: (language?.proficiency as Proficiency) ?? 'basic',
        reviewerLanguages: grants,
      };
      if (input.action === 'propose') {
        const payload = applyReviewEdits(entry.source as ReviewSource, input.edits);
        if (
          current &&
          reviewFields(entry.source as ReviewSource, current.payload).every(
            (field) =>
              String((input.edits as Record<string, unknown>)[field.path]).trim() ===
              field.value.trim(),
          )
        )
          throw Error('invalid_translation');
        hash = revisionHash({
          sourceHash: input.sourceHash,
          locale: input.locale,
          author: actor.id,
          parentHash: hash,
          payload,
        });
        const path = actor.role === 'user' ? 'community_or_reviewer' : 'reviewer';
        await query(
          `INSERT INTO editorial.translation_revision(hash,source_hash,locale,origin,payload,author_id,parent_hash,approval_path)
          VALUES ($1,$2,$3,'human',$4::jsonb,$5,$6,$7) ON CONFLICT DO NOTHING`,
          [
            hash,
            input.sourceHash,
            input.locale,
            JSON.stringify(payload),
            actor.id,
            current?.hash ?? null,
            path,
          ],
        );
        current = { hash, payload, author_id: actor.id, approval_path: path, origin: 'human' };
        await log('translation_proposed', {
          ...details,
          revisionHash: hash,
          parentHash: input.expectedHash,
        });
      } else {
        if (input.action === 'approve') {
          if (!current) throw Error('invalid_request');
          if (
            current.author_id === actor.id ||
            (!direct && !['native', 'fluent', 'C1', 'C2'].includes(snapshot.proficiency))
          )
            throw Error('forbidden');
          const inserted = await query(
            `INSERT INTO editorial.review_vote(revision_hash,contributor_id,eligibility) VALUES ($1,$2,$3::jsonb) ON CONFLICT DO NOTHING RETURNING revision_hash`,
            [hash, actor.id, JSON.stringify({ ...snapshot, sourceLanguage: input.sourceLanguage })],
          );
          if (inserted.length) await log('review_voted', details);
        } else if (input.action === 'object') {
          if (!current) throw Error('invalid_request');
          await query(
            `INSERT INTO editorial.review_objection(source_hash,locale,revision_hash,contributor_id,reason) VALUES ($1,$2,$3,$4,$5)`,
            [input.sourceHash, input.locale, hash, actor.id, input.reason!.trim()],
          );
          await log('review_objected', details);
        } else {
          if (!direct || current?.author_id === actor.id) throw Error('forbidden');
          const resolved = await query(
            `UPDATE editorial.review_objection o SET resolved_by=$1,resolution=$2,resolved_at=now()
            WHERE o.id=$3 AND o.locale=$5 AND o.resolved_at IS NULL AND o.contributor_id<>$1
              AND EXISTS(SELECT 1 FROM editorial.source_revision s WHERE s.hash=o.source_hash AND s.item_id=$4)
              AND NOT EXISTS(SELECT 1 FROM editorial.translation_revision t WHERE t.hash=o.revision_hash AND t.author_id=$1)
            RETURNING o.id`,
            [actor.id, input.reason!.trim(), input.objectionId, input.itemId, input.locale],
          );
          if (!resolved.length) throw Error('forbidden');
          await log('objection_resolved', {
            ...details,
            objectionId: input.objectionId,
            resolution: input.reason!.trim(),
          });
        }
      }
      const objections = await query(
        `SELECT o.id FROM editorial.review_objection o JOIN editorial.source_revision s ON s.hash=o.source_hash
          WHERE s.item_id=$1 AND o.locale=$2 AND o.resolved_at IS NULL`,
        [input.itemId, input.locale],
      );
      const votes = hash
        ? ((
            await query('SELECT eligibility FROM editorial.review_vote WHERE revision_hash=$1', [
              hash,
            ])
          ).map((row) => ({
            contributor: row.eligibility as Contributor,
            revisionId: hash!,
            sourceVersion: input.sourceHash,
          })) as ReviewVote[])
        : [];
      const status = current
        ? getReviewStatus(
            {
              id: hash!,
              sourceVersion: input.sourceHash,
              language: input.locale,
              authorId: current.author_id ?? '',
              approvalPath: current.approval_path,
              unresolvedObjection: objections.length > 0,
            },
            votes,
          )
        : 'in_review';
      if (status === 'approved') {
        const inserted = await query(
          'INSERT INTO editorial.review_approval(revision_hash) VALUES ($1) ON CONFLICT DO NOTHING RETURNING revision_hash',
          [hash],
        );
        if (inserted.length) await log('translation_approved', { ...details, revisionHash: hash });
      }
      await query(
        `UPDATE editorial.review_state SET candidate_hash=$3,approved_hash=CASE WHEN $4='approved' THEN $3 ELSE approved_hash END WHERE source_hash=$1 AND locale=$2`,
        [input.sourceHash, input.locale, hash, status],
      );
      const result = { saved: true as const, status, revisionHash: hash };
      await query(
        'INSERT INTO editorial.review_receipt(contributor_id,request_id,body_hash,result) VALUES ($1,$2,$3,$4::jsonb)',
        [actor.id, input.requestId, bodyHash, JSON.stringify(result)],
      );
      return result;
    });
  }
}
