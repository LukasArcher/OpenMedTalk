<p align="center"><img src="assets/brand/lockup.svg" alt="OpenMedTalk â€” Clinical communication without barriers" width="420"></p>

# OpenMedTalk

**Clinical communication without barriers.**

An open-source, offline-first, fixed-phrase communication aid for acute healthcare across languages and countries. The official application is intended to remain free, without advertising or subscriptions.

**Status: Android software candidate for maintainer testing; store packaging and iOS deferred.** The app offers 44 languages: English/Danish source plus 42 complete AI-generated target sets with recorded AI review and display decisions. Greenlandic is archived pending reliable manual translation. AI origin and incomplete independent linguistic/clinical validation remain explicit on About; ordinary workflows contain no internal review badges. No human clinical approval or store publication is claimed.

Language selection includes an offline country map with pan/zoom, localized country search and explicit language choices.

For local setup, versioned content updates and internal testing, see [Mobile development](docs/MOBILE-DEVELOPMENT.md). Actual test results and remaining checks are recorded in [Implementation progress](docs/IMPLEMENTATION.md).

## Start here

For contributors and coding agents, read [AGENTS.md](AGENTS.md) first, then:

| Document | Scope |
| --- | --- |
| [Product specification](docs/PRODUCT.md) | Agreed workflow, screens, log and scope |
| [Design system](docs/DESIGN.md) | UI rules, accessibility and palette |
| [Architecture](docs/ARCHITECTURE.md) | Mobile, data, QR and editorial portal |
| [Clinical content](docs/CLINICAL.md) | 46 planned locales, human validation and release gates |
| [Implementation plan](docs/IMPLEMENTATION.md) | Ordered milestones and acceptance tests |
| [Clinical source draft](docs/clinical/source-library-v0.2.draft.json) | 579 bilingual items; not approved (v0.1 retained as archive) |
| [Brand assets](assets/brand/README.md) | Logo and design tokens |
| [Design references](docs/design/references/README.md) | All eight approved PNG reference boards |

Start with milestone 0. Do not treat the mockups as a clinical specification or the seed data as validated. The latest written requirements override the original draft and artwork.

## Contributor website

The Danish/English public website lives in `apps/portal`. Run `pnpm portal` locally or `pnpm portal:build` to build it. [Portal architecture and implementation milestones](docs/PORTAL.md) define the agreed editorial workflow. Contributor login, language profiles, version-bound review/proposals, reviewer queues, manual control samples and consent-based contributor credit are implemented locally. Admin app inclusion, immutable public-only draft batch PRs and checked offline update integration are implemented; the dedicated GitHub App installation and production acceptance remain pending. Production is unpublished. Mobile remains independent and offline.

## Principles

One question at a time. No patient identification, patient history, remote patient data, clinical decision support or generated summaries. Patient language and clinician UI language are separate. The clinical log contains literal questions and answers. Qualified interpreters remain necessary when clinically appropriate.

## License

The repository is currently under [Mozilla Public License 2.0](LICENSE). Separate licenses for data, documentation and portal code are proposed in [governance](GOVERNANCE.md), pending explicit maintainer approval. The official project name and logo are not intended to be licensed as trademarks; legal clearance remains pending.

Do not submit patient information in issues, pull requests or translation submissions.

Before publishing portal code or data, follow the [public-repository security review](docs/SECURITY-REVIEW.md) and [operator setup](docs/PORTAL-SETUP.md). Never push the original private development ancestry; use the sanitized public-ready snapshot.
