import { it, expect } from 'vitest';
import { randomBytes } from 'node:crypto';
import { encryptBackup, decryptBackup } from '../packages/editorial/backup';
it('authenticates encrypted backups and rejects corruption or a different key', () => {
  const key = randomBytes(32),
    value = { synthetic: 'private fixture', rows: [{ id: 1 }] };
  const encrypted = encryptBackup(value, key);
  expect(encrypted.toString('utf8')).not.toContain('private fixture');
  expect(decryptBackup(encrypted, key)).toEqual(value);
  expect(() => decryptBackup(encrypted, randomBytes(32))).toThrow();
  const corrupt = Buffer.from(encrypted);
  corrupt[corrupt.length - 1] = corrupt[corrupt.length - 1]! ^ 1;
  expect(() => decryptBackup(corrupt, key)).toThrow();
});
