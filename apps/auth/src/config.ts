import { App } from '@kestack/auth-toolkit/worker';
import type { AuthWorkerConfig } from '@kestack/auth-toolkit/worker';
import { MOBILE_ORIGINS } from '@kestack/mobile-platform/config';

export const appsAndBrand = {
  apps: {
    connect: App.Cli({ name: 'Connect' }),
    'ke-connect': App.Cli({ name: 'Connect' }),
    'connect-phone': App.Native({
      name: 'Connect',
      scheme: 'app.kishore.connect',
      origins: MOBILE_ORIGINS,
    }),
    'hybrid-app': App.Native({
      name: 'Hybrid',
      scheme: 'app.kishore.hybrid',
      origins: [...MOBILE_ORIGINS, 'app://app.kishore.hybrid'],
    }),
  },
  brand: {
    name: 'kishore-app',
    logo: 'https://kishore.app/web-app-manifest-192x192.png',
  },
} satisfies Partial<AuthWorkerConfig>;
