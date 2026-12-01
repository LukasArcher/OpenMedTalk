# Portal P3 implementation plan

Spec: approved docs/PORTAL.md. Continue inline from P2 on codex/editorial-portal.

Goal: immutable development imports, real per-language coverage and authorized read-only translation browsing. No review mutations or app release changes in P3.

- [x] Validate the actual v0.2 source, patient content hash, exact IDs/versions, response labels and per-locale provenance. Freeze complete source/target response bundles with content-derived revision IDs. Tests reject corrupt/stale/incomplete packets and prove source/response changes alter revision IDs.
- [x] Add immutable import/revision tables and an atomic current-import pointer. Operator-only CLI imports transactionally and idempotently; runtime gets SELECT only. Test rollback, repeat imports, preserved prior revisions and profile/language authorization using PostgreSQL.
- [x] Replace the account placeholder with actual language coverage and add authorized, paginated read-only source/translation browsing. Keep source and response context together, isolate RTL, localize controls. No approval buttons until P4 saves decisions.
- [x] Apply to development Neon, validate actual counts, lint/typecheck/unit/build/UI checks, independent final review and update IMPLEMENTATION.md.

Rulings: existing source/clinical gates remain authoritative. Imported AI drafts never become human approved. Import does not write mobile/GitHub content. Dashboard does not fabricate personal review statistics before review records exist. Maintainer clarification: Greenlandic must have all 579 source tasks in the backend, with missing target text and a browseable queue; its mobile availability does not determine backend language coverage. Light/dark (System/Light/Dark, existing shared tokens) is scheduled for the next portal UI increment; P3 retains current colors.

Review focus: source/response hash invalidation; missing target labels; idempotency and rollback; unauthorized target/old import access; pagination and bidirectional long text. No new dependencies or production publication.
