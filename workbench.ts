import { app, secret, workbench } from '@kestack/workbench';

const fakeWay = (folder: string) => ({
  folder,
  build: 'pnpm build:fake',
  staticSite: { files: 'fake/dist' },
});

const auth = app({
  about: 'Signs people in, for Connect. The fake one has test people.',
  ways: {
    fake: {
      folder: 'apps/auth',
      build: 'pnpm -F @kestack/auth-toolkit build:pages',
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
  about: 'Keeps the accounts and lists their Computers.',
  folder: 'apps/connect',
  build: 'pnpm build',
  command: 'pnpm start',
  serves: true,
  env: { AUTH_URL: auth.url },
  data: { folder: '.alchemy' },
});

const launcher = app({
  about: 'Makes this Mac a Computer in Connect. Add as many as you like.',
  folder: 'apps/connect/launcher',
  build: 'pnpm build',
  command: 'pnpm start',
  env: {
    AUTH_URL: auth.url,
    CLOUD_URL: cloudServer.url,
    PORTLESS_NAME: 'computers.connect.kishore',
  },
  data: { env: 'KESTACK_HOME' },
  instances: 'many-per-worktree',
});

const cloudUi = app({
  about: 'The website you open Connect in: sign in, then it opens Connect.',
  ways: {
    real: {
      folder: 'apps/connect/cloud/ui',
      build: 'pnpm build',
      staticSite: { files: 'dist', routes: { '/cloud': cloudServer.url } },
      env: {
        VITE_AUTH_URL: auth.url,
        VITE_CLOUD_URL: '/cloud',
        VITE_CLOUD_URL_FOR_APPS: cloudServer.url,
      },
    },
    fake: fakeWay('apps/connect/cloud/ui'),
  },
});

const connectUi = app({
  about: 'Connect itself, alone and on fakes.',
  ways: { fake: fakeWay('apps/connect/connect/ui') },
});
const todos = app({
  about: 'The Todos App, alone and on fakes.',
  ways: { fake: fakeWay('apps/connect/apps/todos') },
});
const library = app({
  about: 'The Library App, alone and on fakes.',
  ways: { fake: fakeWay('apps/connect/apps/library') },
});

const websiteForTest = (name: string, about: string) =>
  app({
    about,
    onlyForTests: true,
    folder: 'apps/connect/scenarios',
    build: `pnpm build:website ${name}`,
    staticSite: {
      files: `dist/${name}/online`,
      routes: { '/cloud': cloudServer.url },
    },
    env: {
      VITE_AUTH_URL: auth.url,
      VITE_CLOUD_URL: '/cloud',
      VITE_CLOUD_URL_FOR_APPS: cloudServer.url,
    },
  });

const samplesAuth = app({
  about: 'Signs people in, for the samples.',
  folder: 'devtools/samples',
  build: 'pnpm -F @kestack/auth-toolkit build:pages',
  command: 'pnpm start:auth',
  serves: true,
  data: { folder: 'auth/.alchemy' },
});

const samplesTodos = app({
  about: 'An API that keeps todos.',
  folder: 'devtools/samples',
  command: 'pnpm start:todos',
  serves: true,
  env: { AUTH_URL: samplesAuth.url },
  data: { folder: 'todos/.alchemy' },
});

const samplesNotes = app({
  about: 'A second API, that keeps notes.',
  folder: 'devtools/samples',
  command: 'pnpm start:notes',
  serves: true,
  env: { AUTH_URL: samplesAuth.url },
  data: { folder: 'notes/.alchemy' },
});

const samplesWebsite = app({
  about: 'Our own website for Todos.',
  folder: 'devtools/samples',
  build: 'pnpm build:website',
  staticSite: { files: 'website/dist' },
  env: { VITE_AUTH_URL: samplesAuth.url, VITE_TODOS_URL: samplesTodos.url },
});

const samplesCli = app({
  about: 'Our own command for Todos.',
  folder: 'devtools/samples',
  build: 'pnpm build:cli',
  command: 'pnpm start:cli',
  env: { AUTH_URL: samplesAuth.url, TODOS_URL: samplesTodos.url },
  data: { env: 'KESTACK_HOME' },
  instances: 'many-per-worktree',
});

const samplesPartner = app({
  about:
    'A pretend app by another company. It asks you before it may use Todos or Notes.',
  folder: 'devtools/samples',
  command: 'pnpm start:partner',
  serves: 'web-app',
  env: { TODOS_URL: samplesTodos.url, NOTES_URL: samplesNotes.url },
  data: { env: 'PARTNER_HOME' },
});

export default workbench(
  {
    auth,
    hybrid: app({
      folder: 'apps/hybrid',
      build: 'pnpm build',
      staticSite: { files: 'dist' },
      env: { VITE_AUTH_URL: auth.url },
    }),
    connect: {
      'cloud-server': cloudServer,
      'cloud-ui': cloudUi,
      launcher,
      'connect-ui': connectUi,
      todos,
      library,
      'ui-to-update': websiteForTest(
        'ui-to-update',
        'A copy of cloud-ui, for the test “A new version is published”.',
      ),
      'ui-to-rescue': websiteForTest(
        'ui-to-rescue',
        'A copy of cloud-ui, for the test “A broken version is published”.',
      ),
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
