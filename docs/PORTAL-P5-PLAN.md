# Portal P5 implementation plan

Spec: PORTAL.md and the maintainer's approved rules. Continue inline from P4 on codex/editorial-portal. Existing concurrent Faroese changes remain untouched.

- [x] Add bounded, language-scoped Reviewer/Admin lists for current proposals, unresolved objections (including older sources) and manual approved control samples. Reuse the exact P4 effective revision rule; no bulk approval or vote counts. Verify ordinary users, revoked grants, own proposals and stale source behavior with synthetic database fixtures.
- [x] Connect lists to individual review and preserve the selected queue when advancing. Show bounded source/translation revision history and parent comparison only to authorized Reviewer/Admin; never disclose private contributor profiles or pre-vote counts.
- [x] Add Admin contribution ranking using actual accepted proposals and stored reviews. Keep role promotion manual. Add explicit Admin featuring for consenting approved reviewers with accepted work; public list exposes only chosen name and approved language grants. Consent withdrawal/deletion must remove credit immediately. Audit featuring and check conflicts/authorization.
- [x] Verify lint/typecheck/unit tests, production build, desktop/mobile UI, independent review and development migration. Record actual results and commit only this milestone.

Ruling: reuse P4 transaction/decision API for actions; read queues are filtered views, never another approval mechanism. Own proposals are visible for tracking but existing server self-approval rules remain authoritative. Manual control samples expose approved text for inspection/objection; automatic sampling stays deferred. Ranking counts accepted revisions once and does not imply a verified qualification. No real clinical approvals, production publication, Admin inclusion or GitHub export in P5.

Interfaces: queue list and next-task selection share one SQL view of effective candidates and stable task objections; public credit and featuring depend on active profile consent and current reviewer role. Existing P2 profile/deletion paths must not leak stale public credit.

Review rulings: source-only entries and exact selected/parent context are required even outside the recent-history limit; selected queues advance past the saved item, with other unresolved objections retained in the list. Both review findings reproduced RED and then passed GREEN. Final evidence is recorded in IMPLEMENTATION.md.
