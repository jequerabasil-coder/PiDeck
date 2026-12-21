// Konfigurasi Capacitor siap-pakai untuk membungkus build web PiDeck menjadi Android APK.
// Tidak membutuhkan dependency runtime selama mode web/PWA; ikuti panduan di tab VPS
// atau file ANDROID_APK_GUIDE.md untuk membuat file .apk melalui Android Studio / CLI.

export interface PiDeckCapacitorConfig {
  appId: string;
  appName: string;
  webDir: string;
  bundledWebRuntime?: boolean;
  server: {
    androidScheme: 'https' | 'http';
    cleartext?: boolean;
  };
  android: {
    backgroundColor: string;
    allowMixedContent: boolean;
  };
  plugins: {
    SplashScreen: {
      launchShowDuration: number;
      backgroundColor: string;
      showSpinner: boolean;
    };
    StatusBar: {
      style: 'DARK' | 'LIGHT';
      backgroundColor: string;
    };
  };
}

const config: PiDeckCapacitorConfig = {
  appId: 'id.pideck.app',
  appName: 'PiDeck',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    cleartext: false,
  },
  android: {
    backgroundColor: '#111214',
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      backgroundColor: '#111214',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#111214',
    },
  },
};

export default config;
