# Portal operator setup

Keep environment-specific IDs, private contacts and credentials outside Git. Public source must remain deployable without embedding any operator identity. Runtime variables are listed in apps/portal/.env.example; the root .vercelignore excludes private local artifacts from deployment uploads.

## Database and authentication

Create a separate development environment and production environment. Confirm service costs before provisioning. Create the openmedtalk_app login role securely with the provider, then apply migrations 001 through 011 in numeric order using a separate schema-owner/operator connection. Migration numbers can have gaps in a checkout that does not include an independent locale migration.

The runtime needs editorial schema usage; SELECT/INSERT/UPDATE on contributor and request_limit; SELECT/INSERT/UPDATE/DELETE on reviewer_grant; SELECT/INSERT on audit and USAGE on its identity sequence. The catalog/review/release migrations grant their narrower table permissions. Audit UPDATE/DELETE, immutable revision UPDATE/DELETE and frozen export manifest/digest/identity UPDATE must stay revoked. Never give the runtime auth-schema or provider control-plane access.

Configure Neon Auth with owned Google/GitHub OAuth clients, verified email, password reset, secure account linking and trusted exact application origins. Obtain callback URLs from the project's Auth console; do not hardcode an environment hostname in public documentation. Login OAuth requests profile/email only and has no repository access. Confirm Google's production audience/branding and both real login flows before launch. Configure custom account SMTP with a sender-domain-restricted Resend key directly in Neon. Copy the provider's current DNS records to the DNS host; verify delivery, mailbox verification and password reset. Do not expose SMTP/provider secrets in app code.

The maintainer-designated first Admin registers and verifies their mailbox. An operator verifies that exact identity and assigns the editorial Admin role with an admin_bootstrapped audit event in one transaction. There is no public admin-promotion endpoint. Reviewer language grants remain manually assigned by Admin; self-reported language levels are not verified qualifications.

## Catalog and review

Validate with node --import tsx apps/portal/scripts/import-catalog.ts --check. Import using a separate DATABASE_IMPORT_URL supplied securely to the operator CLI; never set that operator credential in the deployed portal. The runtime can propose new immutable revisions but cannot overwrite catalog revisions or change the selected catalog head. The minimal lock_catalog_head function exposes a fixed row lock only.

Editorial approval and Admin app inclusion are separate gates. Three independent eligible users or an authorized Reviewer/Admin may editorially approve an exact version. Objections block the stable item/language across source changes. Only Admin may approve inclusion or prepare/publish batches. A disputed included version remains visible for revocation.

## Dedicated GitHub App

Register OpenMedTalk Translations as a private GitHub App. Disable webhooks and user OAuth requests; no callback/client secret is needed for server installation authentication. Install it on the single OpenMedTalk repository only. Repository permissions: Contents read/write and Pull requests read/write; Metadata read is implicit. Do not grant Actions, Workflows, Administration, organization or other-repository access. GitHub's Contents permission is repository-wide, so the application additionally restricts writes to editorial/approved/BATCH-ID.json and a deterministic codex/translations/BATCH-ID branch.

Store the App ID, installation ID and generated RSA private key directly in server environment configuration and an ignored local environment for development. Set the export owner, repository and base branch explicitly. Never substitute the maintainer's login OAuth token or a personal CLI/PAT credential. Rotate a compromised key and invalidate the installation credential through GitHub.

Publication creates a draft PR. Reconciliation validates exact repository/base/head, immutable commit parent, one-file diff and manifest content. Sync verifies the merged artifact. Other PR edits or unverified status block import. No direct base-branch writes, force push or automatic merge exist. Admin reviews public content before publishing, checks the current portal status before merge and refreshes PR status after merge. A merged PR and an app release are separate events.

## Apply a reviewed offline update

Retained batch files contain only public translation data and opaque version references. Run pnpm editorial:check for shape/source/hash checks and pnpm editorial:verify for the live approval gate. CI must retain both. The live verifier accepts only the owned OpenMedTalk HTTPS origins and follows no redirects.

After the batch is merged and the portal status refreshed:

```sh
pnpm editorial:apply editorial/approved/BATCH-ID.json --apply
```

The file must be its canonical retained repository path. The complete resulting overlay and all retained dependencies are validated before either output file is replaced. Current Admin approval, no unresolved objections and a verified merged PR are mandatory. Failed/interrupted two-file writes have local recovery copies; the next invocation recovers before validating. Do not commit recovery copies.

Per-item source hashes protect approved wording. After an unrelated catalog edit, pnpm editorial:apply --rebind validates every active item and its live approval before updating the catalog marker/content hash. If a bound item changed, retire it explicitly or apply a newly approved version; stale human text cannot be rebound automatically. Historical manifests are shape-checked without requiring that old source versions still be current. Existing clinical release gates and explicit locale availability stay unchanged.

## Deletion and recovery

The first version uses deletion requests: immediately scrub profile/public credit/grants, block portal access and sign out. Admin removes the exact login identity through Neon. Only then run apps/portal/scripts/reconcile-deletions.mjs with a securely provided DATABASE_ADMIN_URL; it checks identity absence before pseudonymizing the retained contributor history. The runtime has no broad Auth administration key.

Run review-runtime-smoke.ts and review-lock-smoke.ts only against development with ignored environment configuration. They use non-signable synthetic contributor fixtures and invalid drafts; no real clinical votes or approvals are requested. The lock test uses two real transactions and verifies blocking/rollback.

backup-restore-smoke.ts captures a consistent read-only snapshot of editorial tables, encrypts it with AES-256-GCM and restores it into isolated local PGlite. It compares full table digests, restores the audit identity high-water mark and probes the next generated identity under rollback. Plaintext records are never written or logged. On Windows the random backup key is wrapped with current-user DPAPI; private ciphertext/key wrappers remain under ignored artifacts/private-backups. For portable operator backups, supply a 32-byte base64 OPENMEDTALK_BACKUP_KEY from a protected secret manager. Do not set it in the portal runtime or commit it. Current-user DPAPI is not an off-machine disaster-recovery strategy. Managed Auth, provider configuration, off-machine key recovery, scheduling and retention need separate verification.

## Publication

Do not push the original development ancestry containing private operator notes. Use the separately sanitized public-ready branch after security:public has inspected both index/working files and its new Git ancestry. Existing public upstream commit metadata is not rewritten. Require owner review and CI on protected production branches. Production deployment, domain cutover, production Auth isolation and live provider/abuse-control acceptance require the maintainer's explicit launch approval.


## Separate question and answer review units

Apply 011-source-comprehension.sql before deploying review v2. After deploying the server, rerun the operator catalog importer. It adds 14 shared answer-label tasks and creates text-only versions of the 579 questions/instructions. Older combined revisions and votes remain in history and do not approve newly split units. Source-language declarations are saved immediately by the verified account through the bounded, same-origin source-comprehension endpoint and are scrubbed on deletion.
