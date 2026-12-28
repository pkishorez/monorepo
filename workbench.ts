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

const launcherWithPretendAgents = app({
  folder: 'apps/connect/scenarios',
  build: 'pnpm -F @kestack/connect build',
  command: 'pnpm start:launcher',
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

const uiToUpdate = app({
  folder: 'apps/connect/scenarios',
  build: 'pnpm build:ui-to-update',
  staticSite: { files: 'dist', routes: { '/cloud': cloudServer.url } },
  env: {
    VITE_AUTH_URL: auth.url,
    VITE_CLOUD_URL: '/cloud',
    VITE_CLOUD_URL_FOR_APPS: cloudServer.url,
  },
});

const samplesAuth = app({
  folder: 'devtools/samples',
  build: 'pnpm -F "@kestack/auth-toolkit..." build',
  command: 'pnpm start:auth',
  serves: true,
  data: { folder: 'auth/.alchemy' },
});

const samplesTodos = app({
  folder: 'devtools/samples',
  command: 'pnpm start:todos',
  serves: true,
  env: { AUTH_URL: samplesAuth.url },
  data: { folder: 'todos/.alchemy' },
});

const samplesNotes = app({
  folder: 'devtools/samples',
  command: 'pnpm start:notes',
  serves: true,
  env: { AUTH_URL: samplesAuth.url },
  data: { folder: 'notes/.alchemy' },
});

const samplesWebsite = app({
  folder: 'devtools/samples',
  build: 'pnpm build:website',
  staticSite: { files: 'website/dist' },
  env: { VITE_AUTH_URL: samplesAuth.url, VITE_TODOS_URL: samplesTodos.url },
});

const samplesCli = app({
  folder: 'devtools/samples',
  build: 'pnpm build:cli',
  command: 'pnpm start:cli',
  env: { AUTH_URL: samplesAuth.url, TODOS_URL: samplesTodos.url },
  data: { env: 'KESTACK_HOME' },
  instances: 'many-per-worktree',
});

const samplesPartner = app({
  folder: 'devtools/samples',
  command: 'pnpm start:partner',
  serves: 'web-app',
  env: { TODOS_URL: samplesTodos.url, NOTES_URL: samplesNotes.url },
  data: { env: 'PARTNER_HOME' },
});

export default workbench(
  {
    auth,
    connect: {
      'cloud-server': cloudServer,
      'cloud-ui': cloudUi,
      launcher,
      'launcher-with-pretend-agents': launcherWithPretendAgents,
      world,
      'ui-to-update': uiToUpdate,
    },
    samples: {
      auth: samplesAuth,
      todos: samplesTodos,
      notes: samplesNotes,
      website: samplesWebsite,
      cli: samplesCli,
    },
    'samples-partner': samplesPartner,
  },
  {
    scenarios: {
      connect: 'apps/connect/scenarios/src/index.ts',
      samples: 'devtools/samples/scenarios/index.ts',
    },
  },
);
