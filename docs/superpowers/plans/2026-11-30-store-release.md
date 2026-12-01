# Store release implementation plan

Goal: publish an accurate mobile privacy policy, link it from Settings, prepare signed Android/iOS delivery through Codemagic and create store listings with six real app images.

Architecture: retain the existing Expo app and Next.js Vercel project. Serve Danish/English mobile privacy pages without contributor authentication. An in-app policy page provides the same policy offline and an explicit external link. Clinical content/provenance remain unchanged.

Maintainer decisions: release authorized on 2026-11-30 despite incomplete human language/clinical validation. This supersedes the earlier distribution prerequisite, but does not certify the content or relax security/input validation. Public contact supplied explicitly: Patrick Evald Jepsen, Avalab.dk. Store identity: org.openmedtalk.app; internal test builds retain their previous identity.

- [ ] Privacy: describe actual local persistence, memory-only sessions, optional camera/QR/clipboard, external website requests, contact, deletion and policy changes. Test public access, language switching and mobile Settings navigation.
- [ ] Release: distinguish store distribution from expert clinical verification; retain honest review metadata. Increment app version, prepare Codemagic signed workflows and verify configuration/checks.
- [ ] Listing: Danish/English descriptions, category/privacy declarations, icon, feature graphic and six screenshots from synthetic app interactions. Native iOS screenshots require an iOS runtime; browser captures must stay identified as previews.
- [ ] Verify: lint, strict typechecks, unit tests, portal production build and relevant mobile/portal browser smoke. Native artifacts verified independently of JS export. Preserve APK and checksum; copy to Dropbox and compare SHA-256.
- [ ] External execution: deploy only reviewed public website content, verify public policy without login, connect Codemagic to the correct source commit, run and follow builds, create store records and upload assets. Stop only the affected step for credentials, binding legal declarations or unapproved costs; continue independent work.

Current external state: correct Avalab.dk Google organization and Apple account authenticated. Google creation form requires policy/export declarations; Apple requires a new registered bundle ID. Codemagic signed in but project not connected. Vercel project exists without deployment/domain and has deployment protection enabled. Production editorial service/database configuration is outside this release.
