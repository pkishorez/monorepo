import type { AuthWorkerConfig } from '@kestack/auth-toolkit/worker';

export const appsAndBrand = {
  nativeSchemes: ['app.kishore.hybrid', 'app.kishore.connect'],
  deviceOrigins: [
    'capacitor://kestack-page.invalid',
    'https://kestack-page.invalid',
    'app://app.kishore.hybrid',
  ],
  brand: {
    name: 'kishore-app',
    logo: 'https://kishore.app/web-app-manifest-192x192.png',
  },
} satisfies Partial<AuthWorkerConfig>;
