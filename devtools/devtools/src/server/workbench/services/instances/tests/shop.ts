import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect, Layer } from 'effect';
import type { Scope } from 'effect';
import { Definition } from '@kestack/workbench';
import { Addresses } from '../../addresses/contract/index.js';
import { browsersLayer } from '../../browsers/real/index.js';
import type { Browsers } from '../../browsers/contract/index.js';
import { buildsLayer } from '../../builds/real/index.js';
import { pretendPlaywright } from '../../playwright/tests/pretend.js';
import type { Player } from '../../player/contract/index.js';
import { playerLayer } from '../../player/real/index.js';
import { processesLayer } from '../../processes/real/index.js';
import { Projects } from '../../projects/contract/index.js';
import { projectsLayer } from '../../projects/real/index.js';
import { Reader } from '../../reader/contract/index.js';
import type { Scenarios } from '../../scenarios/contract/index.js';
import { scenariosLayer } from '../../scenarios/real/index.js';
import type { Secrets } from '../../secrets/contract/index.js';
import { stageLayer } from '../../stage/real/index.js';
import { secretsLayer } from '../../secrets/real/index.js';
import { worktreesLayer } from '../../worktrees/real/index.js';
import type { Instances } from '../contract/index.js';
import { instancesLayer } from '../real/index.js';

const program = (command: string, more = {}) => ({
  name: 'default',
  folder: '.',
  run: { _tag: 'Command' as const, command, serves: true },
  env: {},
  ...more,
});

const url = (app: string) => ({ _tag: 'Reference' as const, app, of: 'url' });

const app = (name: string, group: string | null, ways: Array<object>) => ({
  name,
  group,
  ways,
  instances: 'one-per-worktree',
});

const WAIT = 'while :; do sleep 0.05; done';
const SAY = `echo "AUTH=$AUTH_URL AT=$PORTLESS_URL DEVTOOLS=$KABUKI_DEVTOOLS_URL IN=$KABUKI_DEVTOOLS_INSTANCE TOKEN=$KABUKI_DEVTOOLS_TOKEN."; ${WAIT}`;

const definition = Definition.make({
  scenarios: { shop: 'scenarios/index.ts', tools: 'more-scenarios/index.ts' },
  apps: {
    auth: app('auth', null, [
      program(WAIT, {
        name: 'fake',
        data: { _tag: 'Folder', folder: 'auth-data' },
      }),
      program(WAIT, {
        name: 'google',
        run: {
          _tag: 'Command',
          command: `echo "KEY=$KEY"; ${WAIT}`,
          serves: true,
          address: 'auth.example.com',
        },
        env: { KEY: { _tag: 'Secret', name: 'GOOGLE_KEY' } },
      }),
    ]),
    'shop/api': app('api', 'shop', [
      program(SAY, {
        build: 'echo built$KABUKI_DEVTOOLS_URL',
        env: { AUTH_URL: url('auth') },
      }),
    ]),
    'shop/web': app('web', 'shop', [
      program(WAIT, {
        run: { _tag: 'Command', command: WAIT, serves: 'web-app' },
      }),
    ]),
    'shop/broken': app('broken', 'shop', [
      program(WAIT, { build: 'echo no; exit 2' }),
    ]),
    'shop/pretend-bank': {
      ...app('pretend-bank', 'shop', [program(WAIT)]),
      onlyForTests: true,
    },
    'tools/log': app('log', 'tools', [program(WAIT)]),
    'shop/agent': {
      ...app('agent', 'shop', [
        program(WAIT, {
          run: {
            _tag: 'Command',
            command: `echo $AGENT_HOME; echo PID=$$; ${WAIT}`,
            serves: false,
          },
          build: 'echo built',
          data: { _tag: 'Env', env: 'AGENT_HOME' },
          env: { AUTH_URL: url('auth') },
        }),
      ]),
      instances: 'many-per-worktree',
    },
  },
} as never);

export const git = (...args: ReadonlyArray<string>) =>
  execFileSync('git', [
    '-c',
    'user.name=a',
    '-c',
    'user.email=a@example.com',
    ...args,
  ]);

export const makeShop = () => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'instances-')));
  const main = join(root, 'shop');
  const other = join(root, 'shop-login');
  mkdirSync(main);
  git('init', '-q', '-b', 'main', main);
  writeFileSync(join(main, 'workbench.ts'), '');
  git('-C', main, 'add', '.');
  git('-C', main, 'commit', '-qm', 'one');
  git('-C', main, 'worktree', 'add', '-q', '-b', 'fix/login', other);
  return {
    main,
    other,
    dataFolder: join(root, 'data'),
    playwright: pretendPlaywright(),
  };
};

type Needs =
  | Browsers
  | Instances
  | Projects
  | Scenarios
  | Secrets
  | Scope.Scope;

export const inShop = <A, E>(
  play: (shop: ReturnType<typeof makeShop>) => Effect.Effect<A, E, Needs>,
  {
    shop = makeShop(),
    token = null,
    player = playerLayer({ conditions: ['@kestack/source'] }),
  }: {
    readonly shop?: ReturnType<typeof makeShop>;
    readonly token?: string | null;
    readonly player?: Layer.Layer<Player>;
  } = {},
) => {
  const { dataFolder, playwright } = shop;
  return Effect.runPromise(
    Effect.gen(function* () {
      yield* Effect.flatMap(Projects, (projects) => projects.add(shop.main));
      return yield* play(shop);
    }).pipe(
      Effect.scoped,
      Effect.provide(
        scenariosLayer.pipe(
          Layer.provide(stageLayer),
          Layer.provideMerge(
            instancesLayer({ devtools: 'http://127.0.0.1:1', token }),
          ),
          Layer.provideMerge(browsersLayer({ token: null })),
          Layer.provideMerge(
            Layer.mergeAll(
              Layer.succeed(Addresses)({
                open: () => Effect.void,
                waitUntilOpen: () => Effect.void,
                certificate: Effect.succeed(null),
              }),
              buildsLayer.pipe(Layer.provide(worktreesLayer)),
              player,
              playwright.layer,
              processesLayer,
              projectsLayer({ dataFolder }),
              Layer.succeed(Reader)({
                read: () => Effect.succeed(definition),
              }),
              secretsLayer({ dataFolder }),
            ),
          ),
          Layer.provide(worktreesLayer),
        ),
      ),
    ),
  );
};
