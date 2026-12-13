import type { CapacitorConfig } from '@capacitor/cli'

// The Android app wraps the same web build (Docs/android.md).
const config: CapacitorConfig = {
  appId: 'com.herotown.novelsoft',
  appName: '영웅의 마을',
  webDir: 'dist',
}

export default config
