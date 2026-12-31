import { execFileSync, spawnSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { CONNECT } from '../../connect/index.ts';

const SDK = join(import.meta.dirname, '../../..');

const APP = {
  id: 'hello',
  name: 'Hello',
  icon: 'check',
  description: 'An App made outside the monorepo',
};

const FILES = {
  'contract.ts': `
import { Schema } from 'effect';
import { collection, defineAppContract, single } from '@kestack/connect-sdk/contract';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

const Greeting = EntityESchema.make('Greeting', 'greetingId', {
  said: Schema.String,
}).build();

export const Hello = defineAppContract({
  Greeting: single({ output: Schema.Struct({ said: Schema.String }) }),
  Greetings: collection({
    entity: Greeting,
    mcp: 'What was said.',
    card: ({ said }) => ({ title: said }),
  }),
});
`,
  'app-server.ts': `
import { Effect, Stream } from 'effect';
import { appHandlersLayer, defineAppServer } from '@kestack/connect-sdk/server';
import { StdTable } from '@kestack/std-toolkit/table';
import { Hello } from './contract.ts';

export default defineAppServer({
  contract: Hello,
  table: StdTable.make(StdTable.define('hello').primary('pk', 'sk').build(), {}),
  handlers: appHandlersLayer(Hello, {
    Greeting: () => Effect.succeed({ said: 'Hello from outside' }),
    Greetings: { page: () => Effect.succeed([]), notices: Stream.empty },
  }),
});
`,
  'app-ui.tsx': `
import { defineAppUi } from '@kestack/connect-sdk/ui';
import { Hello } from './contract.ts';
import './styles.css';

export default defineAppUi({
  contract: Hello,
  app: () => () => <h1 className="hello">Drawn outside</h1>,
});
`,
  'app-cards.tsx': `
import { defineAppCards } from '@kestack/connect-sdk/cards';
import { Hello } from './contract.ts';

export default defineAppCards({
  contract: Hello,
  cards: {
    Greetings: ({ rows }) => rows.map(({ greetingId, said }) => (
      <p key={greetingId}>{said} in a card</p>
    )),
  },
});
`,
  'styles.css': '.hello { color: rebeccapurple; }',
};

let folder: string;

const inDist = (file: string) =>
  readFileSync(join(folder, 'app/dist', file), 'utf8');

const writeSource = (file: string, text: string) =>
  writeFileSync(join(folder, 'app/src', file), text);

const versionOf = (name: string): string =>
  createRequire(import.meta.url)(`${name}/package.json`).version;

const pack = (): Record<string, string> => {
  const packed: ReadonlyArray<{ name: string; filename: string }> = JSON.parse(
    execFileSync(
      'pnpm',
      [
        '--filter-prod',
        '@kestack/connect-sdk...',
        'pack',
        '--json',
        '--pack-destination',
        folder,
      ],
      { cwd: SDK, encoding: 'utf8' },
    ),
  );
  return Object.fromEntries(
    packed.map(({ name, filename }) => [name, `file:${filename}`]),
  );
};

const build = () =>
  spawnSync(
    process.execPath,
    [
      join(folder, 'app/node_modules/@kestack/connect-sdk/bin/connect-app.mjs'),
      'build',
    ],
    { cwd: join(folder, 'app'), env: {}, encoding: 'utf8' },
  );

beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), 'outside-app-'));
  const packed = pack();
  mkdirSync(join(folder, 'app/src'), { recursive: true });
  for (const [file, text] of Object.entries(FILES)) writeSource(file, text);
  writeFileSync(
    join(folder, 'app/package.json'),
    JSON.stringify({
      name: 'hello',
      private: true,
      type: 'module',
      connect: APP,
      dependencies: {
        '@kestack/connect-sdk': packed['@kestack/connect-sdk'],
        '@kestack/std-toolkit': packed['@kestack/std-toolkit'],
        effect: versionOf('effect'),
        react: versionOf('react'),
        'react-dom': versionOf('react-dom'),
      },
    }),
  );
  writeFileSync(
    join(folder, 'app/pnpm-workspace.yaml'),
    JSON.stringify({
      overrides: { ...packed, effect: versionOf('effect') },
      strictDepBuilds: false,
      minimumReleaseAge: 0,
    }),
  );
  execFileSync('pnpm', ['install', '--prefer-offline'], {
    cwd: join(folder, 'app'),
    stdio: 'pipe',
  });
}, 180_000);

afterAll(() => rmSync(folder, { recursive: true, force: true }));

it('builds an App outside the monorepo, with nothing but Node', () => {
  const { status, stderr } = build();
  expect({ status, stderr }).toEqual({ status: 0, stderr: '' });
  expect(readdirSync(join(folder, 'app/dist')).sort()).toEqual([
    'app.json',
    'server.mjs',
    'ui.mjs',
  ]);
  expect(JSON.parse(inDist('app.json'))).toEqual({ ...APP, connect: CONNECT });
  expect(inDist('server.mjs')).toContain('Hello from outside');
  expect(inDist('server.mjs')).toMatch(/ui:\/\/hello\/[0-9a-f]{16}\.html/);
  expect(inDist('server.mjs')).toContain('in a card');
  expect(inDist('ui.mjs')).toContain('Drawn outside');
  expect(inDist('ui.mjs')).toContain('.hello');
}, 60_000);

it('keeps the last build when a new one fails', () => {
  const before = { server: inDist('server.mjs'), ui: inDist('ui.mjs') };
  writeSource(
    'contract.ts',
    FILES['contract.ts'].replace('Greeting', 'Welcome'),
  );
  writeSource('app-ui.tsx', 'export default <h1>');
  expect(build().status).toBe(1);
  expect({ server: inDist('server.mjs'), ui: inDist('ui.mjs') }).toEqual(
    before,
  );
}, 60_000);
