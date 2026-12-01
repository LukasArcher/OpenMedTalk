import {
  readFileSync,
  writeFileSync,
  renameSync,
  existsSync,
  unlinkSync,
  copyFileSync,
} from 'node:fs';
export function recoverEditorialFiles(paths: string[]) {
  const marker = paths[0] + '.editorial-apply-committed';
  if (
    !existsSync(marker) &&
    !paths.some((path) => existsSync(path + '.editorial-apply-backup'))
  )
    return;
  if (!existsSync(marker))
    for (const path of paths)
      if (existsSync(path + '.editorial-apply-backup'))
        copyFileSync(path + '.editorial-apply-backup', path);
  for (const path of paths)
    for (const suffix of ['.editorial-apply-backup', '.editorial-apply-tmp'])
      if (existsSync(path + suffix)) unlinkSync(path + suffix);
  if (existsSync(marker)) unlinkSync(marker);
}
export function commitEditorialFiles(
  files: { path: string; contents: string }[],
  rename: typeof renameSync = renameSync,
) {
  recoverEditorialFiles(files.map((file) => file.path));
  try {
    for (const file of files) {
      writeFileSync(file.path + '.editorial-apply-backup', readFileSync(file.path), {
        flag: 'wx',
      });
      writeFileSync(file.path + '.editorial-apply-tmp', file.contents, { flag: 'wx' });
    }
    for (const file of files) rename(file.path + '.editorial-apply-tmp', file.path);
    writeFileSync(files[0]!.path + '.editorial-apply-committed', 'committed', { flag: 'wx' });
  } catch (error) {
    recoverEditorialFiles(files.map((file) => file.path));
    throw error;
  }
  for (const file of files) unlinkSync(file.path + '.editorial-apply-backup');
  unlinkSync(files[0]!.path + '.editorial-apply-committed');
}
