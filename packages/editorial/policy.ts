export type Proficiency = 'native' | 'fluent' | 'good' | 'basic' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

export interface Contributor {
  id: string;
  role: 'admin' | 'reviewer' | 'user';
  emailVerified: boolean;
  understandsSource: boolean;
  proficiency: Proficiency;
  reviewerLanguages: readonly string[];
}

export interface ReviewRevision {
  id: string;
  sourceVersion: string;
  language: string;
  authorId: string;
  approvalPath: 'community_or_reviewer' | 'reviewer';
  unresolvedObjection: boolean;
}

export interface ReviewVote {
  contributor: Contributor;
  revisionId: string;
  sourceVersion: string;
}

// Trusted server-side records only. This determines editorial status, never clinical release readiness.
export function getReviewStatus(
  revision: ReviewRevision,
  votes: readonly ReviewVote[],
): 'in_review' | 'approved' | 'disputed' {
  if (revision.unresolvedObjection) return 'disputed';
  const independentContributors = new Set<string>();
  for (const vote of votes) {
    const person = vote.contributor;
    if (vote.revisionId !== revision.id || vote.sourceVersion !== revision.sourceVersion) continue;
    if (!person.id || person.id === revision.authorId || !person.emailVerified) continue;
    if (person.role === 'admin') return 'approved';
    if (person.role === 'reviewer' && person.reviewerLanguages.includes(revision.language)) return 'approved';
    if (revision.approvalPath === 'community_or_reviewer' && person.understandsSource && ['native', 'fluent', 'C1', 'C2'].includes(person.proficiency)) {
      independentContributors.add(person.id);
    }
  }
  return independentContributors.size >= 3 ? 'approved' : 'in_review';
}
