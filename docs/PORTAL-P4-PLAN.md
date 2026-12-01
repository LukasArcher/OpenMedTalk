# Portal P4 implementation plan

Spec: docs/PORTAL.md and the maintainer's approved review rules. Inline continuation after P3.

Goal: real version-bound review decisions and immutable proposals, including complete new Greenlandic bundles. Add System/Light/Dark with existing shared brand tokens.

- [x] Build a pure response editor schema: only question text and existing localized response labels may change. Missing target starts empty, structural controls/units/IDs remain fixed. Validate exact fields and bounded text. Test incomplete bundles, structural injection and no-change edits.
- [x] Add immutable human revisions, unique votes with eligibility snapshots, task state, objections and idempotency receipts. Serialize actor permissions, catalog-head identity and task mutations in a transaction. Test three independent eligible voters, scoped Reviewer/Admin shortcuts, no self-review, Reviewer proposal path, disputes, stale revisions, missing targets, retries and preserved approval precedence.
- [x] Add authenticated review API and focused one-task UI. Source comprehension is explicit. Suggest change reveals the editor; keep edits on errors; next task only after confirmed save. Add actual contribution counts to dashboard. Reviewer dispute-resolution action is scoped; larger reviewer/admin queues remain P5/P6.
- [x] Add accessible System/Light/Dark selector, shared light/dark tokens, local preference persistence and first-paint initialization. Test selection/persistence/system behavior.
- [x] Apply development migration, verify synthetic mutations only, unit/lint/typecheck/build/mobile/desktop smoke, independent review, document outcomes and commit.

Constraints: no production publication, no live human/clinical approval fabricated, no GitHub export or app content changes. Editorial approval is separate from Admin app inclusion and clinical release. Every mutation revalidates server identity, current permissions and exact source/translation version. Objections block the whole source/language task until an authorized resolution. Personal statistics count stored actions only.

Verification: pnpm check passed (96 tests, including concurrent Faroese coverage), portal production build passed, 12 Edge desktop/mobile portal scenarios passed, and the isolated synthetic review UI suite passed. Live runtime rollback smoke passed with zero clinical votes, approvals or human proposals created. Independent review fixes cover author independence, old-source objections and targeted access to approved translations. Real simultaneous multi-connection voting remains to be exercised before production; current evidence covers transactions, lock placement and sequential persisted decisions. No production deployment.
