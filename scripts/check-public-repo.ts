import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import {
  inspectPublicText,
  inspectPublicPath,
  type PublicFinding,
} from '../packages/editorial/public-audit';
const git = (args: string[]) => execFileSync('git', args, { maxBuffer: 100_000_000 });
const findings: PublicFinding[] = [];
function inspect(path: string, bytes: Buffer, version: string) {
  for (const finding of inspectPublicPath(path))
    findings.push({ ...finding, path: `${path} [${version}]` });
  if (!bytes.includes(0))
    for (const finding of inspectPublicText(path, bytes.toString('utf8')))
      findings.push({ ...finding, path: `${path} [${version}]` });
}
const tracked = git(['ls-files', '-z']).toString('utf8').split('\0').filter(Boolean);
const extra = git(['ls-files', '--others', '--exclude-standard', '-z'])
  .toString('utf8')
  .split('\0')
  .filter(Boolean);
for (const path of tracked) {
  inspect(path, git(['show', ':' + path]), 'index');
  inspect(path, readFileSync(path), 'working');
}
for (const path of extra) inspect(path, readFileSync(path), 'untracked');
if (process.argv.includes('--history')) {
  const range = process.argv.find((arg) => arg.startsWith('--range='))?.slice(8);
  const revisions = range ? [range] : ['--all'];
  const objects = git(['rev-list', '--objects', ...revisions])
    .toString('utf8')
    .split('\n')
    .filter(Boolean);
  for (const object of objects) {
    const first = object.indexOf(' ');
    if (first < 0) continue;
    const hash = object.slice(0, first),
      path = object.slice(first + 1);
    if (git(['cat-file', '-t', hash]).toString().trim() === 'blob')
      inspect(path, git(['cat-file', 'blob', hash]), hash.slice(0, 12));
  }
  const commits = git(['log', '--format=%H%x00%ae%x00%ce', ...revisions])
    .toString('utf8')
    .trim()
    .split('\n')
    .filter(Boolean);
  for (const commit of commits) {
    const [id, ...emails] = commit.split('\0');
    if (
      emails.some(
        (email) =>
          !email.endsWith('@users.noreply.github.com') &&
          !email.endsWith('@noreply.github.com'),
      )
    )
      findings.push({ kind: 'private_commit_identity', path: `commit ${id}`, line: 1 });
  }
}
const unique = [...new Map(findings.map((f) => [`${f.kind}:${f.path}:${f.line}`, f])).values()];
if (unique.length) {
  for (const finding of unique)
    console.error(`${finding.kind}: ${finding.path}:${finding.line}`);
  process.exitCode = 1;
} else
  console.log(
    `PASS: index and working files checked${process.argv.includes('--history') ? '; reachable Git objects and commit identities checked' : ''}; no matching public-repository findings`,
  );
