import { createHash } from 'node:crypto';
import { Effect } from 'effect';
import { beforeEach, describe, expect, it } from 'vitest';
import { connectKey, memoryBucket, readReleases } from '../../bucket/index.ts';
import type { Bucket, WritableBucket } from '../../bucket/index.ts';
import { builtApp } from '../built.ts';
import type { Built, BuiltApp, BuiltConnect } from '../built.ts';
import { publish, publishForStage, publishPreview } from '../publish.ts';

const PROVIDES = {
  'connect-server/for-app-server': '1.0',
  'cloud-ui/for-app-ui': '1.0',
} as const;

const sha256 = (text: string) =>
  createHash('sha256').update(text).digest('hex');

const connect = (
  version: string,
  file = `Connect ${version}`,
  provides: Readonly<Record<string, string>> = PROVIDES,
): BuiltConnect => ({
  file,
  release: {
    version,
    needsLauncher: '1.0',
    provides,
    sha256: sha256(file),
  },
});

const app = (
  id: string,
  version: string,
  options: {
    readonly server?: string;
    readonly ui?: string;
    readonly needs?: Readonly<Record<string, string>>;
  } = {},
): BuiltApp =>
  builtApp(
    {
      id,
      name: id[0]!.toUpperCase() + id.slice(1),
      icon: 'list',
      description: `The ${id} app`,
      version,
      needs: options.needs ?? PROVIDES,
    },
    {
      server: options.server ?? `${id} ${version}, on the server`,
      ui: options.ui ?? `${id} ${version}, in the UI`,
      manifest: JSON.stringify({ id, version }),
    },
  );

let bucket: Bucket & WritableBucket;
beforeEach(() => {
  bucket = memoryBucket();
});

const runPublish = (built: Built) => Effect.runPromise(publish(bucket, built));
const runPreview = (built: Built) =>
  Effect.runPromise(publishPreview(bucket, built));

const released = async () => {
  const { connect: connects, apps } = await Effect.runPromise(
    readReleases(bucket),
  );
  return {
    connect: connects.map(({ version }) => version),
    apps: Object.fromEntries(
      apps.map(({ id, versions }) => [
        id,
        versions.map(({ version }) => version),
      ]),
    ),
  };
};

const fileAt = async (key: string) => (await bucket.get(key))?.text();

const refusal = (built: Built) =>
  runPublish(built).then(
    () => null,
    (error: { readonly message: string }) => error.message,
  );

describe('publishing', () => {
  it('puts every file in the bucket, and lists every version, newest first', async () => {
    await runPublish({
      connect: connect('1.0.0'),
      apps: [app('todos', '1.9.0')],
    });
    await runPublish({
      connect: connect('1.1.0'),
      apps: [app('todos', '1.10.0'), app('notes', '1.0.0')],
    });
    expect(await released()).toEqual({
      connect: ['1.1.0', '1.0.0'],
      apps: { notes: ['1.0.0'], todos: ['1.10.0', '1.9.0'] },
    });
    expect(await fileAt(connectKey(connect('1.0.0').release))).toBe(
      'Connect 1.0.0',
    );
    expect(await fileAt('apps/todos/1.9.0/ui.mjs')).toBe(
      'todos 1.9.0, in the UI',
    );
  });

  it('never rewrites an App version in production', async () => {
    const first = app('todos', '1.0.0');
    await runPublish({ connect: connect('1.0.0'), apps: [first] });
    const plan = await runPublish({
      connect: connect('1.0.0'),
      apps: [app('todos', '1.0.0', { server: 'other' })],
    });
    expect(plan.apps).toMatchObject([{ _tag: 'Changed' }]);
    expect(await fileAt('apps/todos/1.0.0/server.mjs')).toBe(
      first.files['server.mjs'],
    );
  });

  it('never rewrites a Connect version in production', async () => {
    const first = connect('1.0.0');
    await runPublish({ connect: first, apps: [] });
    const plan = await runPublish({
      connect: connect('1.0.0', 'again'),
      apps: [],
    });
    expect(plan.connect).toMatchObject({ _tag: 'Changed' });
    expect((await released()).connect).toEqual(['1.0.0']);
    expect(await fileAt(connectKey(first.release))).toBe('Connect 1.0.0');
    expect(
      await fileAt(connectKey(connect('1.0.0', 'again').release)),
    ).toBeUndefined();
  });

  it('publishes nothing when anything is refused', async () => {
    await runPublish({
      connect: connect('1.1.0'),
      apps: [app('todos', '1.1.0')],
    });
    const before = await released();
    expect(await refusal({ connect: connect('1.0.0'), apps: [] })).toContain(
      'Connect 1.0.0 cannot be published',
    );
    expect(
      await refusal({
        connect: connect('1.2.0'),
        apps: [app('todos', '1.0.0')],
      }),
    ).toContain('it is not higher than 1.1.0');
    expect(
      await refusal({
        connect: connect('1.2.0'),
        apps: [
          app('notes', '1.0.0', {
            needs: { ...PROVIDES, 'connect-server/for-app-server': '1.5' },
          }),
        ],
      }),
    ).toContain('Connect 1.2.0 must be updated');
    expect(
      await refusal({
        connect: connect('1.2.0'),
        apps: [app('../up', '1.0.0')],
      }),
    ).toContain('an id is lowercase letters');
    expect(
      await refusal({
        connect: connect('1.2.0'),
        apps: [app('notes', '1.0.0'), app('notes', '1.0.1')],
      }),
    ).toContain('more than one App package is notes');
    expect(await released()).toEqual(before);
  });

  it('refuses a Connect that an App already published does not fit', async () => {
    const todos = app('todos', '1.0.0');
    await runPublish({ connect: connect('1.0.0'), apps: [todos] });
    const breaking = connect('2.0.0', 'Connect 2.0.0', {
      ...PROVIDES,
      'connect-server/for-app-server': '2.0',
    });
    for (const apps of [[todos], []])
      expect(await refusal({ connect: breaking, apps })).toContain(
        'todos 1.0.0 must be updated',
      );
    expect((await released()).connect).toEqual(['1.0.0']);
  });

  it('numbers both Connect and Apps on preview stages, so nothing is ever overwritten', async () => {
    const build = (
      server: string,
      connectFile = 'Connect one',
      version = '1.0.0',
    ) =>
      runPreview({
        connect: connect(version, connectFile),
        apps: [app('todos', version, { server })],
      });
    await build('one', 'Connect one');
    await build('one', 'Connect one');
    expect(await released()).toEqual({
      connect: ['1.0.0'],
      apps: { todos: ['1.0.0'] },
    });
    await build('two', 'Connect two');
    await build('two', 'Connect two');
    await build('one', 'Connect two');
    expect(await released()).toEqual({
      connect: ['1.0.0.1', '1.0.0'],
      apps: { todos: ['1.0.0.2', '1.0.0.1', '1.0.0'] },
    });
    expect(await fileAt('apps/todos/1.0.0.1/server.mjs')).toBe('two');
    expect(
      JSON.parse((await fileAt('apps/todos/1.0.0.2/app.json')) ?? ''),
    ).toEqual({ id: 'todos', version: '1.0.0.2' });
    await build('three', 'Connect three', '1.0.1');
    expect((await released()).connect[0]).toBe('1.0.1');
    expect((await released()).apps['todos']?.[0]).toBe('1.0.1');
  });

  it('uses strict publishing for prod and preview numbering for other stages', async () => {
    const first = {
      connect: connect('1.0.0', 'v1'),
      apps: [app('todos', '1.0.0', { server: 'v1' })],
    };
    const edited = {
      connect: connect('1.0.0', 'v2'),
      apps: [app('todos', '1.0.0', { server: 'v2' })],
    };
    await Effect.runPromise(publishForStage('prod', bucket, first));
    const prodPlan = await Effect.runPromise(
      publishForStage('prod', bucket, edited),
    );
    expect(prodPlan.connect._tag).toBe('Changed');
    expect(prodPlan.apps[0]?._tag).toBe('Changed');

    bucket = memoryBucket();
    await Effect.runPromise(publishForStage('staging', bucket, first));
    const stagingPlan = await Effect.runPromise(
      publishForStage('staging', bucket, edited),
    );
    expect(stagingPlan.connect).toMatchObject({
      _tag: 'Upload',
      version: '1.0.0.1',
    });
    expect(stagingPlan.apps[0]).toMatchObject({
      _tag: 'Upload',
      version: '1.0.0.1',
    });
  });
});
