import { log } from 'node:console';
import { readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const store = 'node_modules/.pnpm';
const timeout = /(?<=scanner\.scanModules\(roots,\s*\{\s*timeout:\s*)5000\b/g;
let patched = 0;

// Expo 58.1.0 uses a fixed five-second limit, including during XCTest builds.
for (const entry of readdirSync(store)) {
  if (!entry.startsWith('expo-modules-autolinking@58')) continue;
  const packageDir = join(store, entry, 'node_modules', 'expo-modules-autolinking');
  const { version } = JSON.parse(readFileSync(join(packageDir, 'package.json'), 'utf8'));
  if (version !== '58.1.0') continue;

  const scanner = join(packageDir, 'build', 'platforms', 'apple', 'moduleScanner.js');
  const source = readFileSync(scanner, 'utf8');
  const matches = [...source.matchAll(timeout)];
  if (matches.length !== 1) throw new Error(`Unexpected Expo scanner source in ${entry}`);
  const updated = `${scanner}.screenshot-runner`;
  writeFileSync(updated, source.replace(timeout, '60000'), { flag: 'wx' });
  renameSync(updated, scanner);
  patched += 1;
}

if (!patched) throw new Error('Expo autolinking 58.1.0 was not found');
log(`Extended the Expo module scan timeout in ${patched} screenshot runner package copies`);
