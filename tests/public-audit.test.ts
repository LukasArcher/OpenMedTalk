import { it, expect } from 'vitest';
import { inspectPublicText, inspectPublicPath } from '../packages/editorial/public-audit';
it('reports only redacted locations for credentials and private documentation contacts', () => {
  const secret = 'ghp_' + 'a'.repeat(36);
  const findings = inspectPublicText(
    'docs/setup.md',
    `value=${secret}\ncontact=person@private.test`,
  );
  expect(findings.map((f) => f.kind)).toEqual(['github_token', 'private_contact']);
  expect(JSON.stringify(findings)).not.toContain(secret);
  expect(inspectPublicText('.env.example', 'DATABASE_URL=\nNEON_AUTH_COOKIE_SECRET=')).toEqual(
    [],
  );
  expect(inspectPublicText('docs/setup.md', 'synthetic@example.com')).toEqual([]);
});
it('blocks force-added private backups and DPAPI keys before binary inspection', () => {
  expect(inspectPublicPath('artifacts/private-backups/data.enc')[0]?.kind).toBe(
    'tracked_sensitive_artifact',
  );
  expect(inspectPublicPath('key.dpapi')[0]?.kind).toBe('tracked_sensitive_artifact');
  expect(inspectPublicPath('apps/portal/.env.example')).toEqual([]);
});
