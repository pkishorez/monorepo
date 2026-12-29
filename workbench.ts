import { app, secret, workbench } from '@kestack/workbench';

const auth = app({
  ways: {
    fake: {
      folder: 'apps/auth',
      build: 'pnpm -F "auth-worker^..." build',
      command: 'pnpm start:fake',
      serves: true,
      data: { folder: '.alchemy' },
    },
    google: {
      folder: 'apps/auth',
      command: 'pnpm start',
      serves: true,
      address: 'auth.kishore.computer',
      env: {
        GOOGLE_CLIENT_ID: secret('GOOGLE_CLIENT_ID'),
        GOOGLE_CLIENT_SECRET: secret('GOOGLE_CLIENT_SECRET'),
      },
      data: { folder: '.alchemy' },
    },
  },
});

const cloud = app({
  folder: 'apps/connect/cloud',
  build: 'pnpm build',
  command: 'pnpm start',
  serves: true,
  env: { AUTH_URL: auth.url },
  data: { folder: '.alchemy' },
});

const launcher = app({
  folder: 'apps/connect/launcher',
  build: 'pnpm build',
  command: 'pnpm start',
  env: { AUTH_URL: auth.url, CLOUD_URL: cloud.url },
  data: { env: 'KESTACK_HOME' },
  instances: 'many-per-worktree',
});

const ui = app({
  folder: 'apps/connect/connect/ui',
  build: 'pnpm build',
  staticSite: { files: 'dist', routes: { '/cloud': cloud.url } },
  env: { VITE_AUTH_URL: auth.url, VITE_CLOUD_URL: '/cloud' },
});

const films = app({
  folder: 'apps/films',
  build: 'pnpm build',
  staticSite: { files: 'dist' },
});

export default workbench({
  auth,
  connect: { cloud, launcher, ui },
  films,
});
