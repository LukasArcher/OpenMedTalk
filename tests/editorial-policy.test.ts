import { describe, expect, it } from 'vitest';
import { getReviewStatus, type Contributor, type ReviewRevision } from '../packages/editorial/policy';

const contributor = (id: string, overrides: Partial<Contributor> = {}): Contributor => ({
  id, role: 'user', emailVerified: true, understandsSource: true,
  proficiency: 'C1', reviewerLanguages: [], ...overrides,
});
const revision: ReviewRevision = {
  id: 'revision-2', sourceVersion: 'source-1', language: 'ar', authorId: 'author',
  unresolvedObjection: false,
  approvalPath: 'community_or_reviewer',
};
const vote = (user: Contributor, overrides = {}) => ({
  contributor: user, revisionId: revision.id, sourceVersion: revision.sourceVersion, ...overrides,
});

describe('editorial approval boundary', () => {
  it('requires three distinct verified qualified contributors for the exact version', () => {
    const votes = [vote(contributor('a')), vote(contributor('b')), vote(contributor('c'))];
    expect(getReviewStatus(revision, votes)).toBe('approved');
    expect(getReviewStatus(revision, [votes[0]!, votes[0]!, votes[1]!])).toBe('in_review');
    expect(getReviewStatus(revision, votes.map(v => ({ ...v, sourceVersion: 'old-source' })))).toBe('in_review');
    expect(getReviewStatus({ ...revision, id: 'new-revision' }, votes)).toBe('in_review');
  });
  it.each([
    { emailVerified: false }, { understandsSource: false }, { proficiency: 'B2' as const }, { id: 'author' },
  ])('does not count an ineligible vote: %o', (overrides) => {
    expect(getReviewStatus(revision, [vote(contributor('a')), vote(contributor('b')), vote(contributor('c', overrides))])).toBe('in_review');
  });
  it.each(['native', 'fluent', 'C1', 'C2'] as const)('counts the accepted proficiency %s', proficiency => {
    expect(getReviewStatus(revision, ['a', 'b', 'c'].map(id => vote(contributor(id, { proficiency }))))).toBe('approved');
  });
  it('allows a reviewer only in their assigned language, never on their own proposal', () => {
    const reviewer = contributor('reviewer', { role: 'reviewer', reviewerLanguages: ['ar'] });
    expect(getReviewStatus(revision, [vote(reviewer)])).toBe('approved');
    expect(getReviewStatus({ ...revision, language: 'uk' }, [vote(reviewer)])).toBe('in_review');
    expect(getReviewStatus({ ...revision, authorId: reviewer.id }, [vote(reviewer)])).toBe('in_review');
  });
  it('keeps an objection blocked even with admin approval', () => {
    expect(getReviewStatus({ ...revision, unresolvedObjection: true }, [vote(contributor('admin', { role: 'admin' }))])).toBe('disputed');
  });
  it('requires another reviewer or admin for a reviewer-authored proposal', () => {
    const reviewerProposal = { ...revision, approvalPath: 'reviewer' as const };
    expect(getReviewStatus(reviewerProposal, ['a', 'b', 'c'].map(id => vote(contributor(id))))).toBe('in_review');
    expect(getReviewStatus(reviewerProposal, [vote(contributor('another-reviewer', { role: 'reviewer', reviewerLanguages: ['ar'] }))])).toBe('approved');
  });
  it('gives admin editorial approval without claiming app release approval', () => {
    expect(getReviewStatus(revision, [vote(contributor('admin', { role: 'admin' }))])).toBe('approved');
  });
});
