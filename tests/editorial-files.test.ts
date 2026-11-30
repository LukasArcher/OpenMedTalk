import { it, expect } from 'vitest';
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
  existsSync,
  unlinkSync,
  rmdirSync,
} from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { commitEditorialFiles, recoverEditorialFiles } from '../scripts/lib/editorial-files';
it('restores both original files when the second replacement fails and recovers interrupted writes', () => {
  const directory = resolve('artifacts', 'apply-fixture-' + randomUUID());
  mkdirSync(directory, { recursive: true });
  const paths = [directory + '/overlay.json', directory + '/patient.json'];
  try {
    for (const path of paths) writeFileSync(path, 'original');
    let calls = 0;
    expect(() =>
      commitEditorialFiles(
        paths.map((path) => ({ path, contents: 'new' })),
        (a, b) => {
          if (++calls === 2) throw Error('Synthetic replacement failure');
          renameSync(a, b);
        },
      ),
    ).toThrow();
    for (const path of paths) expect(readFileSync(path, 'utf8')).toBe('original');
    for (const path of paths) writeFileSync(path + '.editorial-apply-backup', 'original');
    writeFileSync(paths[0]!, 'half-written');
    recoverEditorialFiles(paths);
    for (const path of paths) expect(readFileSync(path, 'utf8')).toBe('original');
    commitEditorialFiles(paths.map((path) => ({ path, contents: 'committed' })));
    for (const path of paths) expect(readFileSync(path, 'utf8')).toBe('committed');
  } finally {
    for (const path of paths)
      for (const suffix of [
        '',
        '.editorial-apply-backup',
        '.editorial-apply-tmp',
        '.editorial-apply-committed',
      ])
        if (existsSync(path + suffix)) unlinkSync(path + suffix);
    rmdirSync(directory);
  }
});
