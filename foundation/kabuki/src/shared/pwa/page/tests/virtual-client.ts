import type { ClientBuildInfo } from '../../build/index.ts';

const info: ClientBuildInfo = {
  enabled: true,
  swUrl: '/sw.js',
  scope: '/',
  update: { checkIntervalMinutes: 60 },
  buildId: null,
  builtAt: null,
  commit: null,
  name: 'App',
  title: 'App',
  splash: false,
  manifestUrl: '/manifest.webmanifest',
  appleTouchIconUrl: null,
};

export default info;

export const included = true;
