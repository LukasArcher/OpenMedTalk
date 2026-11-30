export interface PublicFinding {
  kind: string;
  path: string;
  line: number;
}
export function inspectPublicPath(path: string): PublicFinding[] {
  const forbidden =
    /(?:^|\/)(?:artifacts|private-backups|private-operator-notes)\//.test(path) ||
    /\.(?:pem|key|p12|pfx|keystore|jks|apk|aab|dpapi|enc)$/.test(path) ||
    /\.editorial-apply-(?:backup|tmp|committed)$/.test(path);
  if (forbidden) return [{ kind: 'tracked_sensitive_artifact', path, line: 1 }];
  if (/(?:^|\/)\.env(?:\.|$)/.test(path) && !path.endsWith('.env.example'))
    return [{ kind: 'tracked_environment', path, line: 1 }];
  return [];
}
export function inspectPublicText(path: string, text: string): PublicFinding[] {
  const findings: PublicFinding[] = [];
  const patterns: [string, RegExp][] = [
    ['private_key', /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],
    ['github_token', /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})/],
    [
      'provider_token',
      /\b(?:GOCSPX-[A-Za-z0-9_-]{20,}|re_[A-Za-z0-9]{25,}|sk-(?:proj-)?[A-Za-z0-9_-]{24,})/,
    ],
    ['credential_url', /(?:postgres(?:ql)?|https?):\/\/[^\s/:]+:[^\s/@]+@/],
    [
      'assigned_secret',
      /\b(?:DATABASE_URL|DATABASE_ADMIN_URL|NEON_AUTH_COOKIE_SECRET|GITHUB_APP_PRIVATE_KEY|RESEND_API_KEY)\s*=\s*['"]?[A-Za-z0-9_+\-/=]{20,}/,
    ],
  ];
  for (const [index, line] of text.split(/\r?\n/).entries()) {
    for (const [kind, pattern] of patterns)
      if (pattern.test(line)) findings.push({ kind, path, line: index + 1 });
    if (
      path.endsWith('.md') &&
      /[A-Za-z0-9.+_-]+@(?!(?:example\.(?:com|org|invalid)|users\.noreply\.github\.com)\b)[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(
        line,
      ) &&
      !line.includes('noreply@auth.openmedtalk.com')
    )
      findings.push({ kind: 'private_contact', path, line: index + 1 });
  }
  return findings;
}
