import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'ai.vestra.app',
  appName: 'Vestra.ai',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
}

export default config
