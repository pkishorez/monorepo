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

const cloudServer = app({
  folder: 'apps/connect',
  build: 'pnpm -F "@kestack/connect-sdk..." build && pnpm build',
  command: 'pnpm start',
  serves: true,
  env: { AUTH_URL: auth.url },
  data: { folder: '.alchemy' },
});

const launcher = app({
  folder: 'apps/connect/launcher',
  build: 'pnpm build',
  command: 'pnpm start',
  env: { AUTH_URL: auth.url, CLOUD_URL: cloudServer.url },
  data: { env: 'KESTACK_HOME' },
  instances: 'many-per-worktree',
});

const cloudUi = app({
  folder: 'apps/connect/cloud/ui',
  build: 'pnpm build',
  staticSite: { files: 'dist', routes: { '/cloud': cloudServer.url } },
  env: {
    VITE_AUTH_URL: auth.url,
    VITE_CLOUD_URL: '/cloud',
    VITE_CLOUD_URL_FOR_APPS: cloudServer.url,
  },
});

const world = app({
  folder: 'apps/connect/world',
  build: 'pnpm build:fake',
  staticSite: { files: 'dist' },
});

export default workbench(
  {
    auth,
    connect: {
      'cloud-server': cloudServer,
      'cloud-ui': cloudUi,
      launcher,
      world,
    },
  },
  {
    scenarios: {
      folder: 'apps/connect/scenarios/src',
      prepare: 'pnpm install --frozen-lockfile --prefer-offline',
    },
  },
);
