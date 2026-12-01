# Store release — 2026-11-30

The maintainer explicitly authorized release of the current work in progress without prior human validation of every language. This supersedes earlier distribution prerequisites. It does not assert clinical approval, certification or validated translations. Review provenance, offline behavior, security validation and truthful About disclosures remain required. Do not change review states to make distribution possible.

Store builds use `OPENMEDTALK_BUILD_MODE=store` and `org.openmedtalk.app` on Android/iOS. Default local builds keep `org.openmedtalk.internal` and the upgrade-compatible internal signing identity. Version 0.3.0/build 8. The older `clinical` mode and `validate:release` command concern expert-verified content; they are not the distribution gate for this maintainer-authorized release.

## Privacy

The shared policy in `packages/legal/privacy.ts` is available offline from Settings and at `/da/privacy` and `/en/privacy` in the Vercel website. The app opens the public URL only after an explicit action; no session content is attached. Danish and English policy language buttons are explicit. The Settings label is localized in all 44 available UI languages; its AI provenance is recorded separately.

The mobile privacy policy excludes the editorial contributor service. Publish the static mobile policy without opening the development editorial database/Auth service. Verify the final public URL without authentication before building store artifacts.

## Signing and Codemagic

Connect the sanitized, reviewed repository snapshot rather than publishing private development history. Use protected Codemagic credentials; never place keys, keystores, passwords or provisioning profiles in Git or build artifacts. Android needs a dedicated upload key, distinct from the internal debug certificate. iOS needs an App Store distribution profile for the exact bundle ID and the correct Apple team.

The Codemagic workflow builds APK/AAB and IPA but does not automatically submit or publish a store release. Follow builds to completion and inspect artifacts. A JS export or simulator bundle is not a signed IPA. Preserve and hash every successful APK and deliver its versioned copy and sidecar to the standing Dropbox destination, comparing hashes before reporting delivery.

## Listings and images

Use the actual UI with synthetic interactions. Browser-generated captures are layout previews; do not describe them as native iPhone captures. Final Apple screenshots require iOS simulator/device rendering. Six subjects: patient language selection, offline country map, question categories, a single localized question, pain intensity and literal log. Screenshots must never contain real patient data. Use quiet white/gray surfaces, the supplied logo and restrained petrol accent, with short factual headings outside the app capture only.

Default store language: English (US), plus Danish. Free app; medical category; no ads, login, in-app purchases, tracking or runtime AI. Do not claim diagnosis, triage, interpreter replacement, certification or translation accuracy. Describe ongoing validation accurately. Complete health, age, encryption and privacy declarations against the shipped binary; the maintainer must personally confirm any binding legal declaration.
