# Editorial translation batches

The portal's dedicated GitHub App creates one immutable JSON file per batch in a draft pull request. Files contain translation bundles and opaque version references only. Do not add identities, profiles, emails, votes, notes, objections, service credentials or clinical validation claims.

Check the diff and the portal's current batch status before merge. A later objection or revoked Admin approval can block a previously prepared or published batch. Public Git history cannot be erased by withdrawing portal consent.

After merge, refresh the batch status in the portal. Apply a reviewed update with `EDITORIAL_PORTAL_ORIGIN` set to the owned portal origin:

```sh
pnpm editorial:apply editorial/approved/BATCH-ID.json --apply
```

The command requires a live matching manifest digest, current Admin approval, no unresolved objections and a confirmed merged PR. It validates the exact source revision and response structure, writes per-item overrides and updates the offline content hash. `pnpm editorial:check` checks files without applying them. Reapplying the same batch is safe; applying a newer batch for an item replaces its prior override only in the next app build. Retain manifests referenced by active overrides.

No app release or expert clinical validation is implied. Existing clinical build gates remain mandatory. Source-language changes use the separately reviewed source-catalog process rather than translation overrides. New patient languages remain unavailable until their complete UI/introduction/content and applicable release requirements are satisfied.
