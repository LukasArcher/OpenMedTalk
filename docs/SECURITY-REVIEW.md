# Public repository and portal security review

Review scope: editorial portal through P6, offline update integration and initial P7 verification. This is an engineering review, not certification or clinical validation.

## Public data boundaries

- Runtime database/Auth/GitHub credentials are server-only environment variables. Operator credentials, encrypted backups, DPAPI key wrappers, local environment files, generated builds and private notes must never be committed or uploaded with a deployment.
- Export manifests contain only translation bundles and opaque source/revision/batch references. Contributor identities, emails, professions, levels, votes, objections and private notes are excluded by construction.
- A public PR and Git history remain public after account deletion or credit withdrawal. Public credit is independently consent-based and uncached; retained review records use internal pseudonyms.

## Findings and corrections

The initial redacted scan covered 45 reachable commits, 534 unique blobs (36.4 MB) and the 34 members of the tracked reference archive. It found no matching private keys, provider tokens or credential-bearing URLs. Personal operator contact addresses and environment identifiers in setup/progress documentation were removed from public files. Necessary original operator notes were retained only in ignored local artifacts. Earlier local development commits still contain those notes; do not publish that branch's full ancestry. A separate sanitized squash branch is prepared against the existing public base. New commits use the account's GitHub noreply identity. Existing upstream commit metadata is not rewritten.

Independent review led to the following corrections:

- Login proxy checks actual streamed body bytes, including omitted/chunked Content-Length.
- GitHub publication/reconciliation checks repository, branch/base, immutable head and parent, the complete one-file change and the manifest digest. Sync also verifies the merged artifact before it can authorize an app import. Unverifiable sync blocks the batch. The app never force-pushes, writes directly to the base branch or merges a PR.
- Active app overrides require current approval from an allowlisted owned portal and a verified merged PR during CI. Co-editing local JSON and its hash cannot grant approval. Archive validation is separate from active source binding.
- Per-item source snapshots permit explicitly validated rebinding after unrelated source changes. A changed bound item needs a new reviewed version or explicit retirement; it cannot silently use stale approved text.
- The import validates the complete resulting overlay and retained manifests before writes. Two-file updates retain recovery copies and roll back a failed replacement. Runtime cannot update frozen batch manifest/digest/identity columns.
- Included disputed translations remain visible for revocation. Publication size is capped using actual serialized bytes. Restore verifies record digests and the next generated audit identity.
- CI has read-only repository permissions, pinned action commits and public-data checks. CODEOWNERS identifies security-critical paths; enforce required checks/review in production branch protection before launch.

## Repeatable checks

`pnpm security:public` inspects working and index Git objects, sensitive artifact paths and redacted text patterns. Add `--history --range=BASE..BRANCH` to inspect newly published ancestry and commit identities, or `--history` for all reachable history. The original development branch is expected to report historical private contacts/identities; sanitizing only the current working files cannot remove them.

`pnpm editorial:check` validates retained manifest shape, active per-item source binding, retained dependencies, the current catalog marker and offline content hash. `pnpm editorial:verify` additionally requires live Admin approval and a verified merged artifact for every active batch. An empty overlay performs no network lookup. Production CI must retain this gate and the owned portal origin.

Tests use synthetic records. Runtime lock/rollback tests request no real votes or clinical approvals. Local encrypted backup/restore covers editorial records only; managed Auth recovery, off-machine key recovery, scheduled backup retention and disaster recovery require separate operator verification.

## Limitations and launch gates

Pattern scanning cannot prove the absence of arbitrary secrets. Binary image metadata/OCR, unreachable Git objects, external forks/caches, production service configuration and real provider installation permissions are outside the completed code scan. Repository settings and Google OAuth production audience still require owner review. Production database/Auth separation, domain cutover, live GitHub App acceptance, service quotas/abuse controls, a complete authenticated multi-user journey and deployment approval remain launch gates. Clinical/linguistic validation and native-device acceptance remain separate human responsibilities.
