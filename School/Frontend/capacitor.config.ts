import type { CapacitorConfig } from '@capacitor/cli';

// CAP_DEV=1 lets a test build talk to a server on this computer over plain http. Never for students.
const dev = process.env.CAP_DEV === '1';

const config: CapacitorConfig = {
  appId: 'com.kanthast.school',
  appName: 'Kanthast School',
  webDir: 'dist/app',
  backgroundColor: '#07153b',
  // The app's own address stays https://localhost either way, which is what the server allows.
  server: { androidScheme: 'https', cleartext: dev },
  android: { allowMixedContent: false },
  plugins: {
    // The app hides the splash itself as soon as the first screen is painted.
    SplashScreen: { launchAutoHide: false, backgroundColor: '#07153b', showSpinner: false },
  },
};

export default config;
