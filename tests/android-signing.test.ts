import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { expect, it } from 'vitest';

it('signs only release when Expo generates debug signing for both build types', () => {
  const root = mkdtempSync(join(tmpdir(), 'openmedtalk-signing-'));
  const target = join(root, 'apps/mobile/android/app/build.gradle');
  mkdirSync(join(root, 'apps/mobile/android/app'), { recursive: true });
  writeFileSync(target, `android {
    signingConfigs {
        debug { storePassword 'android' }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            // Expo default signing
            signingConfig signingConfigs.debug
        }
    }
}`);
  try {
    const result = spawnSync(process.execPath, [resolve('scripts/configure-android-signing.mjs')], {
      cwd: root, encoding: 'utf8', env: { ...process.env,
        CM_KEYSTORE_PATH: '/test/upload.keystore', CM_KEYSTORE_PASSWORD: 'test-secret',
        CM_KEY_ALIAS: 'upload', CM_KEY_PASSWORD: 'test-secret' },
    });
    expect(result.status, result.stderr).toBe(0);
    const output = readFileSync(target, 'utf8');
    expect(output).toContain('debug {\n            signingConfig signingConfigs.debug');
    expect(output).toContain('signingConfig signingConfigs.release');
    expect(output).toContain("System.getenv('CM_KEYSTORE_PASSWORD')");
    expect(output).not.toContain('test-secret');
  } finally { rmSync(root, { recursive: true, force: true }); }
});
