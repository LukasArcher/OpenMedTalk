# Editorial portal

Approved direction: maintainer conversation, 2026-11-30. Maintainer-approved contract. Portal milestones P0â€“P7 supplement completed mobile milestones 0â€“4. MPL-2.0 remains unchanged.

## Boundaries

The public website explains the free, open-source offline app and invites contributors. Accounts are only for the editorial portal. Mobile has no contributor login, backend calls, telemetry or patient storage. P0/P1 deliver the contracts and public website; database, login and editorial mutations follow in P2â€“P6. No invented contributor profiles, statistics or functioning-login claims.

## Agreed review rules

- Roles: User, Approved Reviewer, Admin. Admin manually assigns reviewer permissions per language after assessing profile and accepted contributions. Users can request assessment. No document-upload requirement initially.
- Profile: interface language, occupation/education, languages with self-reported proficiency and optional public credit/display name. Native, Fluent, Good, Basic and A1â€“C2 are labels, not automatically equivalent scales or verified qualifications.
- Three distinct verified contributors can editorially approve an exact revision if each reports Native, Fluent, C1 or C2 in the target language and understands the chosen Danish/English source. Others may propose changes. Hide vote counts before submission. Never count one's own proposal.
- One verified language-authorized Reviewer, or Admin, can approve directly. A reviewer's proposal requires another authorized Reviewer or Admin. Server checks must enforce every permission.
- An unresolved objection blocks approval. A language-authorized Reviewer/Admin records the resolution. An objection to approved content reopens control and blocks export until resolved.
- Changed source or translation creates an immutable revision and requires new votes and Admin approval. Keep previous decisions in history. An approved human translation takes precedence over later AI candidates.
- Only Admin approves an exact revision for app inclusion. A least-privilege GitHub App creates a batch PR for human checking before merge. PR creation, merge and actual app release are separate statuses. The app changes only through an update.
- Editorial approval is not clinical verification. Existing clinical release requirements, including qualified clinical/linguistic validation for high risk, remain. Review question/instruction and relevant response labels, units and context together; cover shared patient-facing strings too.
- Credit is opt-in with a chosen display name. Admin features contributors by quality and accepted work. Account deletion removes login/profile/public credit, preserving review decisions under an internal pseudonym. Public GitHub history cannot promise complete erasure; exclude private profile data from PRs.
- First-version deletion decision, 2026-11-30: an authenticated owner requests deletion; profile/public credit/grants and portal access are removed immediately. Admin completes identity removal in Neon and an operator reconciles only after confirming identity absence. The app contains no Neon control-plane key. UI must describe this as a request, not immediate login deletion.

`packages/editorial/policy.ts` is the pure editorial-status contract over trusted records. It is not an identity verifier, HTTP input validator, authorization layer or release gate. Future server mutations load trusted roles and grants, validate inputs, store eligibility evidence at decision time and decide status transactionally. A later profile edit must not rewrite previous review evidence.

## Data responsibilities

| Record | Responsibility |
| --- | --- |
| Contributor | Neon identity reference, private language levels/qualifications, consent and display name |
| Reviewer grant | Language, Admin actor, grant/revocation timestamps |
| Source revision | Stable ID/version/hash, source text, response bundle, risk/context |
| Translation revision | Exact locale text/bundle, source reference, provenance, author, parent revision, server-assigned approval path (reviewer-authored proposals require another Reviewer/Admin) |
| Decision | Exact source/translation revision, contributor, decision, eligibility snapshot; unique contributor/revision |
| Objection/resolution | Revision reference, issue, deciding actor and immutable history |
| Admin approval | Exact revision/hash, actor and timestamp; separate from clinical evidence |
| Export batch | Selected hashes, validation evidence, idempotency key, PR and merge/release state |
| Audit event | Actor, action, reference, time; no secrets or patient information |

Use database constraints/transactions against duplicate votes and concurrent disputes/exports. Recheck exact hashes, objections and permissions before exporting. Never accept role, grant, verified-email flag or approved status from client input. Establish the first maintainer-designated Admin after account/email verification through controlled setup, not a public promotion endpoint.

## Services and cost

Next.js 16.4.6 / React and React DOM 19.3.1, plain CSS and existing shared tokens. Neon PostgreSQL/Neon Auth for future editorial records and Google/GitHub/email-password authentication; Vercel for hosting; Resend for verified account mail. Mandatory Admin MFA was explicitly deferred. Production needs owned OAuth applications, trusted origins, email verification, password reset and secure account linking.

The maintainer authorized the existing Neon Launch organization on 2026-11-30, superseding the Free-only database constraint. The development project uses 0.25 CU and a five-minute suspend timeout; Launch is usage billed. Other services remain within their initial free tiers. Verify quotas, account-mail failure handling, encrypted backups and a restore exercise before launch. Secrets belong in service configuration, never source, PRs, URLs or build output. Preview identities/data stay separate from production. DNS is managed at Simply.com; production website promotion/cutover awaits explicit approval of a tested result.

Vercel project `openmedtalk`, ID `[vercel-project-id]`, root `apps/portal`, Next.js, frozen pnpm install. At P1 it is created but not Git-connected or deployed. OAuth/DNS changes are not needed for P0/P1.

## Screen layouts

Reuse `assets/brand/tokens.json`, supplied logo, system sans, generous space, 48px targets and visible focus. No gradients, decorative metrics/illustrations, redundant help or nested cards. Desktop bilingual columns stack on mobile; isolate bidirectional text and allow long translations to wrap. Ordinary workflows contain necessary headings/controls only.

```text
Public website
Logo            About / Contributors / Language / Become a contributor
Purpose + invitation             Actual source phrase with language toggle
Equal access / Offline / Patient's language
Contribute                       Review â†’ Approve/suggest â†’ App update
Interpreter/validation limitation; source/license/no-patient-data notice

Profile
Language [search/select]    Proficiency [select]    Remove
Add language; Education/occupation
Optional public credit + chosen display name
Save profile

Dashboard
Navigation       My languages: actual pending reviews and proposals
                 Continue review; My contributions

Review
Source text + responses           Translation + responses
[Suggest change opens editable text and original/proposed comparison]
Skip / Suggest change / Approve

Reviewer
Proposals / Objections / Control samples
Source + original + proposed text + history; Approve / Resolve

Admin
Approved translations / Users and language grants / Export batches
Select exact versions â†’ Approve for app â†’ Batch PR â†’ Merge â†’ App release
```

Public routes: `/` redirects to `/da`; `/da` and `/en` expose equivalent home/contributors/join pages. Language switching preserves the current page. Contributors remain empty until real consenting profiles exist. Join states that accounts open in P2. Prelaunch pages are not indexed. The source example is imported server-side from v0.2; the dataset is not sent to the client.

Review moves to the next task only after a confirmed save and moves accessible focus with it. Failed saves retain proposals; changed revisions require review again. No shortcuts inside input fields, pre-vote counts or blind bulk approval. Manual control samples ship first; automatic control frequency is deferred until usage evidence exists. Matching source and interface languages need no extra confirmation. Other source languages require one persisted declaration per contributor.

## Milestones and acceptance

The backend includes all 46 planned languages, including Faroese and Greenlandic even though it is not currently available in the mobile bundle. Missing Greenlandic translations are explicit source tasks, ready for creation and review. No fallback or inferred approval. Portal theme selection (System / Light / Dark) uses the existing app tokens.

| Milestone | Deliverable and evidence |
| --- | --- |
| P0 | This contract, data responsibilities/layouts, actual dataset inventory; tests for independent/version-bound votes, scoped grants, self-review and objections |
| P1 | Danish/English website, supplied assets, contributor empty state, Vercel project; production build and mobile/desktop navigation/keyboard/security smoke tests |
| P2 | Neon Auth, profiles and grants; real provider login, verification/reset, ownership, linking and deletion tests |
| P3 | Versioned import/dashboard; idempotent import, source/hash coverage, actual counts and authorized queues |
| P4 | Review/proposals; transactional uniqueness, source changes, retries and concurrent decisions |
| P5 | Reviewer queues/objections/manual samples/credit; scoped rights, no self-approval, objection export block |
| P6 | Admin gate and GitHub batch PR; hash/permission rechecks, idempotency, no direct main commit or automatic merge |
| P7 | Full journey, RTL/long text, accessibility, quotas, encrypted backup/restore and maintainer launch review |

After each milestone: lint, strict typecheck, unit tests, relevant UI smoke tests; record actual results/blockers in IMPLEMENTATION.md. Real OAuth validation is not replaced by mocked tests.

## Local development

Run `pnpm install --frozen-lockfile`, then `pnpm portal`. Build with `pnpm portal:build`. Stop any dev server before `pnpm test:portal`, which starts the production build on port 3000. UI tests use installed Edge by default; `PLAYWRIGHT_CHANNEL=chrome` selects installed Chrome. Screenshots go to ignored `apps/portal/test-results`. Run `pnpm check` for lint, both app typechecks and unit tests. P1 needs no environment variables; add an example when P2 adds configuration.

Faroese is awaiting manual translation, with 579 missing target bundles. Contributor profiles and language-scoped reviewer permissions use the shared locale registry; mobile availability is independent. Apply migration `006-faroese.sql` before saving profiles with all 46 languages, and rerun the catalog importer to create the missing tasks.

## P4 implementation

Review and new-translation editing are implemented, including missing Greenlandic bundles. System/Light/Dark is available in the footer and stored locally. Apply 005-reviews.sql and 007-review-head-lock.sql for review storage and the minimal catalog-head lock function; apply the separate 006-faroese.sql for Faroese profile capacity. Runtime requires Node 24 and uses transactional Neon Pool connections. Immutable revisions cannot be overwritten by the runtime role.

Run pnpm test:review-ui for isolated synthetic editor checks; no authentication or real clinical mutation is involved. The optional review-runtime-smoke.ts verifies rejected operations/rollback against the development database. It must never approve actual clinical content. See IMPLEMENTATION.md for observed results and outstanding concurrency/acceptance checks. Editorial approval remains separate from Admin app inclusion and clinical release.

## P5 implementation

Reviewer/Admin queues at /[locale]/account/reviewer expose proposals, unresolved objections and manual approved control samples per authorized language. Lists contain 30 items per page; actions remain individual and exact-version-bound. Review context survives interface-language changes. History includes 20 recent entries plus the selected version and its exact parent, and retains source-only changes. Neither ordinary users nor public readers receive private review history or pre-vote counts.

Apply 008-contributor-credit.sql for the Admin feature flag and audit action. The Admin ranking uses accepted proposals and review actions; it never promotes users automatically. Public credit requires current active status, consent, a chosen name, Reviewer/Admin role, language grants, accepted undisputed work and an explicit Admin feature selection. Feature selection persists, while current eligibility is checked on every uncached read. Public output excludes account IDs, email, occupation, language levels and internal statistics. Admin inclusion and GitHub batch publishing are P6.

## P6 implementation and launch status

Admin inclusion and draft batch-PR code is implemented. App approval is separate from editorial approval and clinical validation. Publication is restricted to immutable, public-only JSON under editorial/approved; one-file immutable-head and merged-artifact verification prevents adopting unrelated branch changes. Installation credentials remain server-only. Actual GitHub App installation and live publication are pending owner approval; no real clinical approval or PR was fabricated.

The offline app resolves reviewed per-item question/response/nonanswer overrides only after an explicitly checked repository update. CI requires current approval from the owned portal for active overrides, including source binding and verified merged artifacts. Historical files are shape-checked independently. App release, PR merge and Admin inclusion remain separate states. See PORTAL-SETUP.md for secure portable operation and SECURITY-REVIEW.md for public-history boundaries, verified checks and remaining launch gates.

## Review workspace v2 — 2026-12-01

Review has separate Questions and Answer labels queues. Import projects 579 source questions/instructions as text-only units plus 14 shared response/nonanswer templates, for 593 units per language. Templates with no localized text are omitted. Each unit has its own immutable source/candidate revision, votes, objections, reviewer approval and separate Admin inclusion. No answer label is silently approved by approving a question. Shared templates retain structural policies and cover all localized labels, anchors and units; per-question unit restrictions remain in question source snapshots. A changed label invalidates its answer task, while question wording and structural-policy changes invalidate the question task. Previous combined revisions and their votes remain historical; their approvals are not transferred to the newly separated units.

Public batches retain the existing envelope and use reserved answers_TYPE item IDs for shared templates. Both the import validator and offline consumer understand these units. Current source hash, genuine review/Admin approval and merged-PR checks remain mandatory before applying an override. Shared approved labels apply to every applicable question in an app update; older combined manifests remain valid against their exact original snapshots. The mobile app still makes no runtime backend calls.

The review workspace retains the existing light/dark tokens. Source and target stack on mobile. Actions use 1 Approve, 2 Suggest change, 3 Objection, 4 Skip; keystrokes inside inputs, selectors, buttons, links or editable content, modified/repeated/composing keys and pending requests do not trigger shortcuts. Proposal and objection inputs open only on demand and receive focus. A saved action advances and focuses the next task; failed saves retain the draft and retry ID. Histories and parent revisions stay restricted to current authorized reviewers/Admin, including at the API boundary.

Apply 011-source-comprehension.sql before the new server code, then import the projected catalog with the separate operator connection. Runtime credentials cannot select the catalog head. Persistent source declarations contain only da/en codes, are scoped to the current verified active account, and use origin/body/rate-limit checks. No contributor identity or comprehension declaration is exported to GitHub. Catalog migration is additive and does not fabricate approvals or delete old review history.
