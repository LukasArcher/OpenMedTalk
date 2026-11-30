import { readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import console from 'node:console';

for (const key of ['CM_KEYSTORE_PATH', 'CM_KEYSTORE_PASSWORD', 'CM_KEY_ALIAS', 'CM_KEY_PASSWORD']) {
  if (!process.env[key]) throw new Error(`Missing managed signing variable: ${key}`);
}
const file = 'apps/mobile/android/app/build.gradle';
let gradle = readFileSync(file, 'utf8');
const marker = '    signingConfigs {';
const releaseMarker = '            signingConfig signingConfigs.debug';
if (gradle.split(marker).length !== 2 || gradle.split(releaseMarker).length !== 2) {
  throw new Error('Unexpected generated Gradle signing structure');
}
gradle = gradle.replace(marker, `${marker}
        release {
            storeFile file(System.getenv('CM_KEYSTORE_PATH'))
            storePassword System.getenv('CM_KEYSTORE_PASSWORD')
            keyAlias System.getenv('CM_KEY_ALIAS')
            keyPassword System.getenv('CM_KEY_PASSWORD')
        }`);
gradle = gradle.replace(releaseMarker, '            signingConfig signingConfigs.release');
writeFileSync(file, gradle);
console.log('Release signing configured using managed environment references.');
