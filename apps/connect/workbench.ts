import { app, workbench } from '@kestack/workbench';

const AUTH_URL = 'https://auth.kishore.computer';

const cloud = app({
  run: {
    folder: 'cloud',
    build: 'pnpm build',
    command: 'pnpm start',
    serves: true,
  },
  env: { AUTH_URL },
});

const launcher = app({
  run: { folder: 'launcher', build: 'pnpm build', command: 'pnpm start' },
  env: { AUTH_URL, CLOUD_URL: cloud.url },
  instances: { many: { state: 'KESTACK_HOME' } },
});

const ui = app({
  staticSite: {
    folder: 'connect/ui',
    build: 'pnpm build',
    files: 'dist',
    routes: { '/cloud': cloud.url },
  },
  env: { VITE_AUTH_URL: AUTH_URL, VITE_CLOUD_URL: '/cloud' },
});

export default workbench({ cloud, launcher, ui });
