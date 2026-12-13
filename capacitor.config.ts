import type { CapacitorConfig } from '@capacitor/cli'

// The Android app wraps the same web build (Docs/android.md).
const config: CapacitorConfig = {
  appId: 'io.github.andylee78.herotown',
  appName: '영웅의 마을',
  webDir: 'dist',
}

export default config
