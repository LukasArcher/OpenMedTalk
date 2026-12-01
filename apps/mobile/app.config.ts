import type { ExpoConfig } from 'expo/config';
const storeBuild = process.env.OPENMEDTALK_BUILD_MODE === 'store';
if (process.env.OPENMEDTALK_BUILD_MODE === 'clinical')
  throw Error('Clinical builds are blocked pending source and translation review');
const config: ExpoConfig = {
  name: 'OpenMedTalk',
  slug: 'openmedtalk-internal',
  version: '0.3.0',
  scheme: 'openmedtalk',
  userInterfaceStyle: 'automatic',
  icon: '../../assets/brand/exports/app-icon-1024.png',
  ios: {
    supportsTablet: true,
    bundleIdentifier: storeBuild ? 'org.openmedtalk.app' : 'org.openmedtalk.internal',
    buildNumber: '8',
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
  },
  android: {
    versionCode: 8,
    package: storeBuild ? 'org.openmedtalk.app' : 'org.openmedtalk.internal',
    allowBackup: false,
    blockedPermissions: [
      'android.permission.RECORD_AUDIO',
      'android.permission.READ_MEDIA_IMAGES',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.VIBRATE',
    ],
    adaptiveIcon: {
      foregroundImage: '../../assets/brand/exports/android-adaptive-foreground-1024.png',
      backgroundColor: '#FFFFFF',
    },
  },
  web: {
    bundler: 'metro',
    output: 'single',
    favicon: '../../assets/brand/exports/app-icon-32.png',
  },
  plugins: [
    'expo-router',
    'expo-localization',
    [
      'expo-camera',
      {
        cameraPermission: 'Scan an offline OpenMedTalk transfer QR code.',
        recordAudioAndroid: false,
        barcodeScannerEnabled: true,
      },
    ],
  ],
  extra: { contentMode: 'offline', catalogVersion: '0.2.0-draft' },
};
export default config;
