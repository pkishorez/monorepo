import type { AuthWorkerConfig } from '@kestack/auth-toolkit/worker';
import { MOBILE_ORIGINS } from '@kestack/mobile-platform/config';

export const appsAndBrand = {
  nativeSchemes: ['app.kishore.hybrid', 'app.kishore.connect'],
  deviceOrigins: [...MOBILE_ORIGINS, 'app://app.kishore.hybrid'],
  brand: {
    name: 'kishore-app',
    logo: 'https://kishore.app/web-app-manifest-192x192.png',
  },
} satisfies Partial<AuthWorkerConfig>;
