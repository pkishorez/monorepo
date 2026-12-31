import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect, Layer, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { CliPlatform } from '@kestack/cli-platform/node';
import { FakeWorld } from '@kestack/kabuki/fake';
import { nodeFoldersLayer } from '../../folders/real/index.ts';
import { LocalApps } from '../contract/index.ts';
import type { BuildSaid } from '../contract/index.ts';
import { localApps } from '../fake/index.ts';
import { nodeLocalAppsLayer } from '../real/index.ts';

const using = <A, E>(
  layer: Layer.Layer<LocalApps>,
  use: (localApps: LocalApps['Service']) => Effect.Effect<A, E>,
) =>
  Effect.runPromise(Effect.flatMap(LocalApps, use).pipe(Effect.provide(layer)));

const builtFrom = (
  layer: Layer.Layer<LocalApps>,
  wanted: { readonly folder: string; readonly into: string },
) =>
  using(layer, ({ build }) => Stream.runCollect(build(wanted))).then(
    (said): ReadonlyArray<BuildSaid> => [...said],
  );

const whyNot = (
  layer: Layer.Layer<LocalApps>,
  wanted: { readonly folder: string; readonly into: string },
) =>
  using(layer, ({ build }) => Effect.flip(Stream.runDrain(build(wanted)))).then(
    ({ message }) => message,
  );

interface Subject {
  readonly layer: Layer.Layer<LocalApps>;
  readonly habits: string;
  readonly into: string;
}

const keepsTheContract = ({ layer, habits, into }: Subject) => {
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

const folder = realpathSync(mkdtempSync(join(tmpdir(), 'local-apps-')));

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
  const layer = nodeLocalAppsLayer('sources').pipe(
    Layer.provide(nodeFoldersLayer),
    Layer.provide(
      CliPlatform.layer({ app: 'connect', environment: 'local', folder }),
    ),
  );
  const into = join(folder, 'kept/habits');
  const habits = appAt('apps/habits', packageOf('habits'));

  keepsTheContract({ layer, habits, into });

  it('makes a new build each time, kept apart from the folder, and prints plain text', async () => {
    const builds = [];
    for (let at = 0; at < 2; at++) {
      const said = await builtFrom(layer, { folder: habits, into });
      expect(said).toContainEqual({ _tag: 'Line', line: 'building' });
      const last = said.at(-1);
      if (last?._tag !== 'Built') throw new Error('It was not built');
      builds.push(last.serverSha256);
    }
    expect(new Set(builds).size).toBe(2);
    for (const build of builds) {
      const server = join(into, build, 'server.mjs');
      expect(readFileSync(server, 'utf8')).toContain(
        'export const server = 1;',
      );
      expect(await using(layer, ({ ui }) => ui(server))).toBe(
        'export const ui = 1;',
      );
    }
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
  const world = FakeWorld.make([localApps]);
  const HABITS = '/Users/ada/local-apps/habits';

  keepsTheContract({
    layer: world.layer,
    habits: HABITS,
    into: '/kept',
  });
});
