# GitHub Actions screenshot capture

Goal: obtain six genuine iOS screenshots for each English/Danish listing on iPhone and 13-inch iPad, using GitHub Actions as explicitly requested by the maintainer.

Architecture: reuse the existing generated XCTest UI navigation and unsigned Release simulator app. A branch-scoped workflow uses one standard hosted Mac, sequential simulators/locales, read-only repository permission and no signing/deployment credentials. Its repository-specific concurrency group never cancels a running job. Anatoloop workflows, settings, caches and runs remain untouched. No main-branch change is required: the first run is triggered by pushing the dedicated screenshot branch.

- [x] Inspect the latest failure: Xcode generated an empty test product name, causing duplicate output at `-Runner.app/PlugIns/.xctest` before any UI test ran.
- [x] Set the screenshot target's product name explicitly and add a pre-build check of resolved Xcode settings.
- [x] Add an isolated workflow with pinned actions and retained PNG/log/hierarchy artifacts.
- [x] Validate configuration locally; push only scoped changes using an alternate Git index to preserve the shared working directory.
- [ ] Follow the Actions job, inspect artifacts and correct any evidenced failure; download and visually verify the screenshots.
- [ ] Update actual verification results in IMPLEMENTATION.md. Resume the already authorized Apple review submission once screenshots are suitable and authentication is available.

Resource constraint: at most one OpenMedTalk Mac job. Never cancel, rerun, edit or share a runner with Anatoloop. Existing OpenMedTalk Checks remains unchanged.

Ruling: use xcode-27 with Xcode 27.2, matching the successful Codemagic app build. Xcode 26.3 fails compiling ExpoModulesJSI with a Swift actor-isolation error. Runner inventory includes iPhone 17 and 13-inch iPad Pro; capture selection now accepts iPhone 17. First run exposed an invalid combination of destination and explicit architecture; removed the redundant architecture argument. Native test product-name validation passed in both runs. Local shell syntax, generator, ESLint, TypeScript and two store-identity tests passed; the first full Checks workflow passed.
