import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect, Fiber, Option, Stream } from 'effect';
import type { Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { AppFolders } from '../contract/index.ts';
import type { BuildSaid } from '../contract/index.ts';
import { appFolders } from '../fake/index.ts';
import { nodeAppFoldersLayer } from '../real/index.ts';

const using = <A, E>(
  layer: Layer.Layer<AppFolders>,
  use: (folders: AppFolders['Service']) => Effect.Effect<A, E>,
) =>
  Effect.runPromise(
    Effect.flatMap(AppFolders, use).pipe(Effect.provide(layer)),
  );

const builtFrom = (
  layer: Layer.Layer<AppFolders>,
  wanted: { readonly folder: string; readonly into: string },
) =>
  using(layer, ({ build }) => Stream.runCollect(build(wanted))).then(
    (said): ReadonlyArray<BuildSaid> => [...said],
  );

const whyNot = (
  layer: Layer.Layer<AppFolders>,
  wanted: { readonly folder: string; readonly into: string },
) =>
  using(layer, ({ build }) => Effect.flip(Stream.runDrain(build(wanted)))).then(
    ({ message }) => message,
  );

interface Subject {
  readonly layer: Layer.Layer<AppFolders>;
  readonly apps: string;
  readonly habits: string;
  readonly into: string;
}

const keepsTheContract = ({ layer, apps, habits, into }: Subject) => {
  it('lists the folders in a folder, with the Apps, and what an unready one misses', async () => {
    const { path, folders } = await using(layer, ({ list }) =>
      list(apps, { hidden: false }),
    );
    expect(path).toBe(apps);
    expect(folders).toMatchObject([
      { name: 'drafts', kind: { _tag: 'Plain' } },
      {
        name: 'habits',
        path: habits,
        kind: { _tag: 'App', app: { id: 'habits', output: 'dist' } },
      },
      {
        name: 'recipes',
        kind: { _tag: 'Unready', missing: 'Run pnpm install in it first' },
      },
    ]);
  });

  it('starts at home', async () => {
    const { path, home } = await using(layer, ({ list }) =>
      list(null, { hidden: false }),
    );
    expect(path).toBe(home);
  });

  it('says why a folder cannot be listed', () =>
    expect(
      using(layer, ({ list }) => Effect.flip(list('/gone', { hidden: false }))),
    ).resolves.toMatchObject({ message: '/gone is not there any more.' }));

  it('says how it builds, what the build prints, then what was built', async () => {
    const said = await builtFrom(layer, { folder: habits, into });
    expect(said[0]).toMatchObject({ _tag: 'Chosen' });
    expect(said.some(({ _tag }) => _tag === 'Line')).toBe(true);
    expect(said.at(-1)).toMatchObject({
      _tag: 'Built',
      serverSha256: expect.stringMatching(/^[0-9a-f]{64}$/),
      uiSha256: expect.stringMatching(/^[0-9a-f]{64}$/),
    });
  });
};

const folder = realpathSync(mkdtempSync(join(tmpdir(), 'app-folders-')));

const write = (file: string, text: string) => {
  const path = join(folder, file);
  mkdirSync(join(path, '..'), { recursive: true });
  writeFileSync(path, text);
  return path;
};

const BUILDER = `
import { mkdirSync, writeFileSync } from 'node:fs';
console.log('\\u001b[32mbuilding\\u001b[0m');
mkdirSync('dist', { recursive: true });
writeFileSync('dist/app.json', JSON.stringify({ id: 'habits', name: 'Habits', icon: 'sprout', description: 'Days', connect: 1 }));
writeFileSync('dist/server.mjs', 'export const server = 1;');
writeFileSync('dist/ui.mjs', 'export const ui = 1;');
`;

const packageOf = (id: string, more: object = {}, local?: object) =>
  JSON.stringify({
    connect: {
      id,
      name: id,
      icon: 'sprout',
      description: 'Days',
      ...(local === undefined ? {} : { local }),
    },
    dependencies: { '@kestack/connect-sdk': '0.0.1' },
    ...more,
  });

const appAt = (at: string, text: string) => {
  write(`${at}/package.json`, text);
  write(`${at}/node_modules/@kestack/connect-sdk/package.json`, '{}');
  write(`${at}/node_modules/@kestack/connect-sdk/bin/connect-app.mjs`, BUILDER);
  return join(folder, at);
};

const SHELL_AND_BUILD = 30_000;

const isRunning = (app: string) => {
  try {
    return process.kill(Number(readFileSync(join(app, 'pid'), 'utf8')), 0);
  } catch {
    return false;
  }
};

describe('real', { timeout: SHELL_AND_BUILD }, () => {
  const layer = nodeAppFoldersLayer;
  const into = join(folder, 'kept/habits');
  mkdirSync(join(folder, 'apps/drafts'), { recursive: true });
  mkdirSync(join(folder, 'apps/node_modules'), { recursive: true });
  const habits = appAt('apps/habits', packageOf('habits'));
  write('apps/recipes/package.json', packageOf('recipes'));
  write('apps/recipes/pnpm-lock.yaml', '');

  keepsTheContract({ layer, apps: join(folder, 'apps'), habits, into });

  it('keeps the server and the screens apart from the folder, and reads the screens back', async () => {
    const last = (await builtFrom(layer, { folder: habits, into })).at(-1);
    if (last?._tag !== 'Built') throw new Error('It was not built');
    const server = join(into, last.serverSha256, 'server.mjs');
    expect(readFileSync(server, 'utf8')).toContain('export const server = 1;');
    expect(await using(layer, ({ ui }) => ui(server))).toBe(
      'export const ui = 1;',
    );
  });

  it('is a new build each time, so the App always starts again', async () => {
    const hashes = [];
    for (let at = 0; at < 2; at++) {
      const last = (await builtFrom(layer, { folder: habits, into })).at(-1);
      hashes.push(last?._tag === 'Built' ? last.serverSha256 : at);
    }
    expect(new Set(hashes).size).toBe(2);
  });

  it('prints plain text, with no colors', async () => {
    const said = await builtFrom(layer, { folder: habits, into });
    expect(said).toContainEqual({ _tag: 'Line', line: 'building' });
  });

  it('builds with the App’s own command and output first', async () => {
    const own = appAt(
      'own',
      packageOf(
        'own',
        { scripts: { build: 'exit 9' } },
        {
          build:
            'node node_modules/@kestack/connect-sdk/bin/connect-app.mjs && mv dist out',
          output: 'out',
        },
      ),
    );
    const said = await builtFrom(layer, { folder: own, into });
    expect(said.at(-1)?._tag).toBe('Built');
  });

  it('runs the build script with npm when nothing names another', async () => {
    const scripted = appAt(
      'scripted',
      packageOf('scripted', {
        scripts: {
          build: 'node node_modules/@kestack/connect-sdk/bin/connect-app.mjs',
        },
      }),
    );
    const said = await builtFrom(layer, { folder: scripted, into });
    expect(said[0]).toEqual({ _tag: 'Chosen', buildsWith: 'npm run build' });
    expect(said.at(-1)?._tag).toBe('Built');
  });

  it('never tries another way when a build fails', async () => {
    const broken = appAt(
      'broken',
      packageOf('broken', {
        scripts: { build: 'echo "Expected }" && exit 3' },
      }),
    );
    expect(await whyNot(layer, { folder: broken, into })).toBe(
      'npm run build failed (3)',
    );
  });

  it('says which files a build did not make', async () => {
    const empty = appAt(
      'empty',
      packageOf('empty', { scripts: { build: 'true' } }),
    );
    expect(await whyNot(layer, { folder: empty, into })).toContain(
      'made no app.json, server.mjs, ui.mjs in dist',
    );
  });

  it('refuses an App built for a newer Connect', async () => {
    const newer = appAt('newer', packageOf('newer'));
    write(
      'newer/node_modules/@kestack/connect-sdk/bin/connect-app.mjs',
      BUILDER.replace('connect: 1', 'connect: 99'),
    );
    expect(await whyNot(layer, { folder: newer, into })).toContain(
      'Update Connect first',
    );
  });

  it('says what a folder misses', async () => {
    write(
      'no-block/package.json',
      '{"dependencies":{"@kestack/connect-sdk":"1"}}',
    );
    write('no-sdk/package.json', '{"connect":{}}');
    write(
      'half/package.json',
      '{"connect":{"id":"half"},"dependencies":{"@kestack/connect-sdk":"1"}}',
    );
    const at = (name: string) =>
      whyNot(layer, { folder: join(folder, name), into });
    expect(await at('no-block')).toContain('no “connect” block');
    expect(await at('no-sdk')).toContain('doesn’t name @kestack/connect-sdk');
    expect(await at('half')).toContain('needs an id, a name');
    expect(await at('gone')).toContain('There is no App in');
  });

  it('ends with the build what it left running', async () => {
    const leaves = appAt(
      'leaves',
      packageOf('leaves', {}, { build: '(sleep 60 & echo $! > pid); exit 3' }),
    );
    expect(await whyNot(layer, { folder: leaves, into })).toContain(
      'failed (3)',
    );
    await expect.poll(() => isRunning(leaves)).toBe(false);
  });

  it('lists a folder that is a link to one', async () => {
    mkdirSync(join(folder, 'linked'));
    symlinkSync(habits, join(folder, 'linked/habits'));
    symlinkSync('/gone', join(folder, 'linked/lost'));
    const { folders } = await using(layer, ({ list }) =>
      list(join(folder, 'linked'), { hidden: false }),
    );
    expect(folders).toMatchObject([
      { name: 'habits', path: habits, kind: { _tag: 'App' } },
    ]);
  });

  it('finds the SDK above the folder a link leads to', async () => {
    write('mono/node_modules/@kestack/connect-sdk/package.json', '{}');
    write('mono/packages/shared/package.json', packageOf('shared'));
    mkdirSync(join(folder, 'links'));
    for (const name of ['one', 'other'])
      symlinkSync(
        join(folder, 'mono/packages/shared'),
        join(folder, 'links', name),
      );
    const { folders } = await using(layer, ({ list }) =>
      list(join(folder, 'links'), { hidden: false }),
    );
    expect(folders).toMatchObject([{ kind: { _tag: 'App' } }]);
  });

  it('ends everything a build started when it is stopped', async () => {
    const slow = appAt(
      'slow',
      packageOf('slow', {
        scripts: { build: './slow.sh' },
      }),
    );
    chmodSync(
      write(
        'slow/slow.sh',
        '#!/bin/sh\necho $$ > pid\necho started\nsleep 60\n',
      ),
      0o755,
    );
    await using(layer, ({ build }) =>
      Stream.runDrain(
        build({ folder: slow, into }).pipe(
          Stream.takeUntil(
            (said) => said._tag === 'Line' && said.line === 'started',
          ),
        ),
      ),
    );
    await expect.poll(() => isRunning(slow)).toBe(false);
  });
});

describe('fake', () => {
  const world = FakeWorld.make([appFolders]);
  const HABITS = '/Users/ada/local-apps/habits';
  const wanted = { folder: HABITS, into: '/kept' };

  keepsTheContract({
    layer: world.layer,
    apps: '/Users/ada/local-apps',
    habits: HABITS,
    into: '/kept',
  });

  const HELD = '100 millis';

  const press = (control: string) => world.control('appFolders', control, {});

  const last = Effect.flatMap(AppFolders, ({ build }) =>
    Effect.map(Stream.runCollect(build(wanted)), (said) => [...said].at(-1)),
  );

  const uiBuilt = Effect.map(last, (said) =>
    said?._tag === 'Built' ? said.uiSha256 : null,
  );

  const played = <A, E>(steps: Effect.Effect<A, E, AppFolders>) =>
    Effect.runPromise(Effect.provide(steps, world.layer));

  it('fails while there is a mistake in the code', () =>
    played(
      Effect.gen(function* () {
        yield* press('BreakBuilds');
        expect(yield* Effect.flip(last)).toMatchObject({
          message: 'pnpm run build failed (1)',
        });
        yield* press('FixBuilds');
        expect((yield* last)?._tag).toBe('Built');
      }),
    ));

  it('has other screens once the code changed', () =>
    played(
      Effect.gen(function* () {
        const before = yield* uiBuilt;
        expect(yield* uiBuilt).toBe(before);
        yield* press('ChangeCode');
        expect(yield* uiBuilt).not.toBe(before);
      }),
    ));

  it('holds a build until it lets it end', () =>
    played(
      Effect.gen(function* () {
        yield* press('HoldBuilds');
        const building = yield* Effect.forkChild(last);
        expect(yield* Effect.timeoutOption(Fiber.join(building), HELD)).toEqual(
          Option.none(),
        );
        yield* press('LetBuildsEnd');
        expect((yield* last)?._tag).toBe('Built');
      }),
    ));
});
