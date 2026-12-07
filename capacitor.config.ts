import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.brid.seedsling',
  appName: '种子突击队',
  webDir: 'build/seed-sling',
  ios: {
    backgroundColor: '#172722',
    contentInset: 'never',
    scrollEnabled: false,
  },
};

export default config;
