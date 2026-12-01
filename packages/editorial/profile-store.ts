import { parseProfile, languageOptions } from './profile';
import type { ProfileInput } from './profile';

export interface StoredProfile {
  id: string;
  auth_user_id: string | null;
  role: 'user' | 'reviewer' | 'admin';
  profession: string;
  interface_language: 'da' | 'en';
  understood_sources?: ('da' | 'en')[];
  public_credit: boolean;
  display_name: string;
  languages: ProfileInput['languages'];
  completed: boolean;
  reviewer_requested: boolean;
  status: 'active' | 'deleting' | 'deleted';
  version: number;
}
export type Query = (statement: string, values?: unknown[]) => Promise<Record<string, unknown>[]>;
export type Transaction = (
  statements: { statement: string; values: unknown[] }[],
) => Promise<Record<string, unknown>[][]>;

export class ProfileStore {
  constructor(
    private readonly query: Query,
    private readonly transaction: Transaction,
  ) {}
  async acknowledgeSource(authId: string, value: unknown) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('invalid_request');
    const data = value as Record<string,unknown>;
    if (Object.keys(data).length !== 2 || typeof data.sourceLanguage !== 'string' || !['da','en'].includes(data.sourceLanguage) || data.understandsSource !== true)
      throw Error('invalid_request');
    const rows = await this.query(`UPDATE editorial.contributor SET
      understood_sources=CASE WHEN $2=ANY(understood_sources) THEN understood_sources ELSE array_append(understood_sources,$2) END
      WHERE auth_user_id=$1 AND status='active' AND (completed OR role='admin') RETURNING id`,[authId,data.sourceLanguage]);
    if (!rows.length) throw Error('forbidden');
    return {saved:true};
  }
  async consume(
    authId: string,
    action: 'profile' | 'access' | 'request' | 'delete' | 'review',
    maximum: number,
  ) {
    const rows = await this.query(
      `INSERT INTO editorial.request_limit(contributor_id,action)
      SELECT id,$2 FROM editorial.contributor WHERE auth_user_id=$1 AND status IN ('active','deleting')
      ON CONFLICT(contributor_id,action) DO UPDATE SET
        used=CASE WHEN request_limit.window_started<now()-interval '1 minute' THEN 1 ELSE request_limit.used+1 END,
        window_started=CASE WHEN request_limit.window_started<now()-interval '1 minute' THEN now() ELSE request_limit.window_started END
      WHERE request_limit.used<$3 OR request_limit.window_started<now()-interval '1 minute'
      RETURNING used`,
      [authId, action, maximum],
    );
    if (!rows.length) throw Error('rate_limited');
  }
  async get(authId: string): Promise<StoredProfile | null> {
    const rows = await this.query('SELECT * FROM editorial.contributor WHERE auth_user_id=$1', [
      authId,
    ]);
    return (rows[0] as unknown as StoredProfile | undefined) ?? null;
  }
  async ensure(authId: string): Promise<StoredProfile> {
    await this.query(
      'INSERT INTO editorial.contributor(auth_user_id) VALUES ($1) ON CONFLICT (auth_user_id) DO NOTHING',
      [authId],
    );
    const profile = await this.get(authId);
    if (!profile || profile.status !== 'active') throw Error('account_unavailable');
    return profile;
  }
  async save(authId: string, input: unknown, version: number) {
    const p = parseProfile(input);
    const rows = await this.query(
      `WITH changed AS (
      UPDATE editorial.contributor SET profession=$2, interface_language=$3, public_credit=$4,
      display_name=$5, languages=$6::jsonb, completed=true, version=version+1, updated_at=now()
      WHERE auth_user_id=$1 AND status='active' AND version=$7 RETURNING *
    ), logged AS (INSERT INTO editorial.audit(actor_id,subject_id,action) SELECT id,id,'profile_saved' FROM changed)
    SELECT * FROM changed`,
      [
        authId,
        p.profession,
        p.interfaceLanguage,
        p.publicCredit,
        p.displayName,
        JSON.stringify(p.languages),
        version,
      ],
    );
    if (!rows.length) throw Error('profile_conflict');
    return rows[0] as unknown as StoredProfile;
  }
  async requestReviewer(authId: string) {
    const rows = await this.query(
      `WITH changed AS (
      UPDATE editorial.contributor SET reviewer_requested=true, updated_at=now()
      WHERE auth_user_id=$1 AND status='active' AND completed AND NOT reviewer_requested RETURNING id
    ), logged AS (INSERT INTO editorial.audit(actor_id,subject_id,action) SELECT id,id,'reviewer_requested' FROM changed)
    SELECT * FROM changed`,
      [authId],
    );
    return rows.length > 0;
  }
  async users(authId: string) {
    return this.query(
      `SELECT c.id,c.role,c.profession,c.languages,c.display_name,c.reviewer_requested,c.completed,c.version,
      COALESCE((SELECT jsonb_agg(language ORDER BY language) FROM editorial.reviewer_grant g WHERE g.contributor_id=c.id),'[]') AS grants
      FROM editorial.contributor c WHERE c.status='active' AND EXISTS
      (SELECT 1 FROM editorial.contributor a WHERE a.auth_user_id=$1 AND a.role='admin' AND a.status='active')
      ORDER BY c.reviewer_requested DESC,c.created_at`,
      [authId],
    );
  }
  async setAccess(authId: string, subjectId: string, languages: string[], version: number) {
    if (
      !Number.isSafeInteger(version) ||
      version < 0 ||
      languages.length > languageOptions.length ||
      new Set(languages).size !== languages.length ||
      languages.some((l) => !languageOptions.some((o) => o.id === l))
    )
      throw Error('invalid_languages');
    const rows = await this.query(
      `WITH actor AS (
      SELECT id FROM editorial.contributor WHERE auth_user_id=$1 AND role='admin' AND status='active'
    ), changed AS (
      UPDATE editorial.contributor c SET role=CASE WHEN jsonb_array_length($3::jsonb)>0 THEN 'reviewer' ELSE 'user' END,
      reviewer_requested=false,version=version+1,updated_at=now() FROM actor a
      WHERE c.id=$2::uuid AND c.id<>a.id AND c.role<>'admin' AND c.status='active' AND c.version=$4
      RETURNING c.id,a.id AS actor_id,
        COALESCE((SELECT jsonb_agg(language ORDER BY language) FROM editorial.reviewer_grant WHERE contributor_id=c.id),'[]') AS old_languages
    ), removed AS (DELETE FROM editorial.reviewer_grant WHERE contributor_id IN (SELECT id FROM changed) RETURNING contributor_id),
    inserted AS (INSERT INTO editorial.reviewer_grant(contributor_id,language,granted_by)
      SELECT c.id,l.value,c.actor_id FROM changed c CROSS JOIN jsonb_array_elements_text($3::jsonb) l
      WHERE (SELECT count(*) FROM removed)>=0
      ON CONFLICT(contributor_id,language) DO UPDATE SET granted_by=excluded.granted_by,granted_at=now()),
    logged AS (INSERT INTO editorial.audit(actor_id,subject_id,action,details)
      SELECT actor_id,id,'access_changed',jsonb_build_object('previousLanguages',old_languages,'languages',$3::jsonb) FROM changed)
    SELECT id FROM changed`,
      [authId, subjectId, JSON.stringify(languages), version],
    );
    if (!rows.length) throw Error('profile_conflict');
  }
  async grants(profileId: string): Promise<string[]> {
    return (
      await this.query(
        'SELECT language FROM editorial.reviewer_grant WHERE contributor_id=$1::uuid ORDER BY language',
        [profileId],
      )
    ).map((r) => String(r.language));
  }
  async beginDeletion(authId: string) {
    // Lock first, then use a fresh READ COMMITTED snapshot to see grants committed while waiting.
    const [, rows] = await this.transaction([
      {
        statement: 'SELECT id FROM editorial.contributor WHERE auth_user_id=$1 FOR UPDATE',
        values: [authId],
      },
      {
        statement: `WITH changed AS (
      UPDATE editorial.contributor SET status='deleting',profession='',display_name='',public_credit=false,languages='[]',understood_sources='{}',
      completed=false,reviewer_requested=false,version=version+1,updated_at=now()
      WHERE auth_user_id=$1 AND status='active' AND role<>'admin' RETURNING id
    ), removed AS (DELETE FROM editorial.reviewer_grant WHERE contributor_id IN (SELECT id FROM changed)),
    logged AS (INSERT INTO editorial.audit(actor_id,subject_id,action) SELECT id,id,'account_deletion_requested' FROM changed)
    SELECT id FROM changed`,
        values: [authId],
      },
    ]);
    if (!rows) throw Error('database_unavailable');
    if (!rows.length && (await this.get(authId))?.status !== 'deleting')
      throw Error('deletion_blocked');
  }
  async pendingDeletions(authId: string) {
    return this.query(
      `SELECT c.id,c.auth_user_id,c.updated_at AS requested_at
      FROM editorial.contributor c WHERE c.status='deleting' AND EXISTS
      (SELECT 1 FROM editorial.contributor a WHERE a.auth_user_id=$1 AND a.role='admin' AND a.status='active')
      ORDER BY c.updated_at,c.id`,
      [authId],
    );
  }
  async finishDeletion(authId: string) {
    await this.query(
      `WITH changed AS (UPDATE editorial.contributor SET status='deleted',auth_user_id=NULL,role='user',updated_at=now()
      WHERE auth_user_id=$1 AND status='deleting' RETURNING id)
      INSERT INTO editorial.audit(actor_id,subject_id,action) SELECT id,id,'account_deleted' FROM changed`,
      [authId],
    );
  }
}
