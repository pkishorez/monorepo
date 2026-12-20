import {
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { Duration, Effect, Layer, ManagedRuntime } from 'effect';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { CliPlatform } from '../cli-platform.ts';
import {
  Background,
  Database,
  Downloads,
  Folder,
  SingleInstance,
} from '../index.ts';
import { bundle } from './fixtures/bundle.ts';

interface Seen {
  readonly version: string;
  readonly pid: number;
  readonly node: string;
  readonly execPath: string;
  readonly args: ReadonlyArray<string>;
}

const APP = 'cli-platform-e2e';
const ENVIRONMENT = 'test';
const HOME = join(homedir(), '.cache', 'kestack e2e & 100%');
const ROOT = join(HOME, 'kestack', APP, ENVIRONMENT);
const ARGS = [APP, ENVIRONMENT, 'two words', '$HOME 100% "ok" <&>'];
const MINUTES = Duration.toMillis('5 minutes');

rmSync(HOME, { recursive: true, force: true });
mkdirSync(HOME, { recursive: true });
process.env['XDG_DATA_HOME'] = HOME;

const runtime = ManagedRuntime.make(
  Layer.orDie(CliPlatform.layer({ app: APP, environment: ENVIRONMENT })),
);

const background = <A, E>(
  use: (background: Background['Service']) => Effect.Effect<A, E>,
) => runtime.runPromise(Effect.flatMap(Background, use));

const claim = () =>
  runtime.runPromise(
    Effect.scoped(
      Effect.flatMap(SingleInstance, (one) => one.claim).pipe(
        Effect.as('claimed'),
        Effect.catch(({ _tag }) => Effect.succeed(_tag)),
      ),
    ),
  );

const seen = (): ReadonlyArray<Seen> => {
  try {
    return readFileSync(join(ROOT, 'seen.jsonl'), 'utf8')
      .trimEnd()
      .split('\n')
      .map((line) => JSON.parse(line) as Seen);
  } catch {
    return [];
  }
};

const started = (count: number) =>
  expect
    .poll(() => seen().length, { timeout: 60_000, interval: 100 })
    .toBe(count);

const alive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

const programs = { one: '', two: '' };

beforeAll(async () => {
  programs.one = await bundle(join(HOME, 'one'), '1');
  programs.two = await bundle(join(HOME, 'two'), '2');
}, MINUTES);

afterAll(async () => {
  await background(({ turnOff }) => turnOff);
  await runtime.dispose();
  rmSync(HOME, { recursive: true, force: true });
}, MINUTES);

it(
  'runs a program in the background, on its own Node',
  async () => {
    expect(await background(({ status }) => status)).toBe('off');
    expect(
      await background(({ turnOn }) =>
        turnOn({ file: programs.one, args: ARGS }),
      ),
    ).toBe('started');
    await started(1);
    expect(await background(({ status }) => status)).toBe('running');
    expect(seen()[0]).toMatchObject({
      version: '1',
      node: 'v24.18.0',
      args: ARGS,
    });
    expect(seen()[0]!.execPath.startsWith(join(ROOT, 'background'))).toBe(true);
  },
  MINUTES,
);

it('says it is already running, and starts nothing', async () => {
  expect(
    await background(({ turnOn }) =>
      turnOn({ file: programs.one, args: ARGS }),
    ),
  ).toBe('already-running');
  expect(await claim()).toBe('AlreadyRunning');
  expect(seen()).toHaveLength(1);
  expect(alive(seen()[0]!.pid)).toBe(true);
});

it(
  'starts again after a crash, even with its download deleted',
  async () => {
    const deleted = await runtime.runPromise(
      Effect.flatMap(Downloads, ({ cleanUp }) =>
        Effect.andThen(
          Effect.sleep('10 millis'),
          cleanUp({ unusedFor: '1 millis' }),
        ),
      ),
    );
    expect(deleted.map(({ name }) => name)).toEqual(['node-v24.18.0']);
    process.kill(seen()[0]!.pid, 'SIGKILL');
    await started(2);
    expect(seen()[1]!.pid).not.toBe(seen()[0]!.pid);
    expect(await claim()).toBe('AlreadyRunning');
  },
  MINUTES,
);

it(
  'puts a new version in the place of the old one',
  async () => {
    writeFileSync(join(ROOT, 'background', 'node-of-before'), '');
    writeFileSync(join(ROOT, 'background', 'program', 'before.mjs'), '');
    expect(
      await background(({ turnOn }) =>
        turnOn({ file: programs.two, args: ARGS }),
      ),
    ).toBe('updated');
    await started(3);
    expect(seen()[2]!.version).toBe('2');
    expect(alive(seen()[1]!.pid)).toBe(false);
    expect(readdirSync(join(ROOT, 'background'))).toHaveLength(3);
    expect(readdirSync(join(ROOT, 'background', 'program'))).toEqual([
      'program.mjs',
    ]);
  },
  MINUTES,
);

it(
  'stops for good when turned off',
  async () => {
    await background(({ turnOff }) => turnOff);
    await background(({ turnOff }) => turnOff);
    expect(await background(({ status }) => status)).toBe('off');
    expect(alive(seen()[2]!.pid)).toBe(false);
    expect(await claim()).toBe('claimed');
    expect(seen()).toHaveLength(3);
  },
  MINUTES,
);

it('keeps its files and its database in its own folder', async () => {
  const path = await runtime.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const driver = yield* (yield* Database).open('connect.db');
        yield* driver.run('CREATE TABLE todos (id TEXT)');
        return yield* (yield* Folder).path('connect.db');
      }),
    ),
  );
  expect(path).toBe(join(ROOT, 'connect.db'));
});
