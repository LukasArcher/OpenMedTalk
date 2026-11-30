import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { deflateSync, inflateSync } from 'node:zlib';
const magic = Buffer.from('OMTBACKUP1\n');
export function encryptBackup(value: unknown, key: Buffer) {
  if (key.byteLength !== 32) throw Error('invalid_backup_key');
  const iv = randomBytes(12),
    cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([
    cipher.update(deflateSync(Buffer.from(JSON.stringify(value)))),
    cipher.final(),
  ]);
  return Buffer.concat([magic, iv, cipher.getAuthTag(), encrypted]);
}
export function decryptBackup(bytes: Buffer, key: Buffer): unknown {
  if (
    key.byteLength !== 32 ||
    bytes.length < magic.length + 28 ||
    !bytes.subarray(0, magic.length).equals(magic)
  )
    throw Error('invalid_backup');
  const iv = bytes.subarray(magic.length, magic.length + 12),
    tag = bytes.subarray(magic.length + 12, magic.length + 28);
  const cipher = createDecipheriv('aes-256-gcm', key, iv);
  cipher.setAuthTag(tag);
  return JSON.parse(
    inflateSync(
      Buffer.concat([cipher.update(bytes.subarray(magic.length + 28)), cipher.final()]),
      { maxOutputLength: 100_000_000 },
    ).toString('utf8'),
  );
}
