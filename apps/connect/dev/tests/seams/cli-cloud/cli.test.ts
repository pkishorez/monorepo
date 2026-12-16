import { copyFileSync, existsSync, mkdirSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { Effect, Option, Schema, Stream } from 'effect';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { isOnline } from '@kestack/connect-cloud-contract/heartbeat';
import { HUB_LIVE_PATH, LiveLine } from '@kestack/connect-cloud-contract/live';
import {
  releaseAssetOf,
  releaseVersion,
} from '@kestack/connect-cloud-contract/releases';
import { CLI_CONTRACTS } from '@kestack/connect-cloud-contract/update';
import { Cloud } from '@kestack/connect-hub/testing';
import { hubCloudLayer } from '../../frame.ts';
import {
  CONNECT,
  copyOfTodos,
  DEV,
  makeWorld,
  ready,
  releaseListIn,
  rewrite,
  type World,
} from '../../world.ts';

let world: World;
let computer: string;
let seam: Awaited<ReturnType<World['computer']>>;

const AT = { plugin: 'todos', account: DEV.id };

const onHub = <A, E>(
  program: (cloud: Cloud['Service']) => Effect.Effect<A, E>,
) =>
  Effect.runPromise(
    Effect.flatMap(Cloud, program).pipe(
      Effect.provide(hubCloudLayer(CONNECT)),
      Effect.scoped,
    ),
  );

const released = async (plugins: string, out: string) => {
  const made = await world.keConnect([
    'releases',
    plugins,
    '--out',
    out,
    '--base-url',
    '/releases',
  ]);
  if (made.code !== 0) throw new Error(made.output);
  const list = releaseListIn(out);
  const from = list[0]!.from;
  if (list.length !== 1 || from._tag !== 'Archive')
    throw new Error(`not one archive: ${JSON.stringify(list)}`);
  return { out, list, hash: from.hash, version: releaseVersion(from.hash) };
};

const readLine = (text: string) =>
  Option.getOrNull(
    Schema.decodeUnknownOption(Schema.fromJsonString(LiveLine))(text),
  );

const ABOUT = 'A short list of to-dos kept on each Computer';

let first: Awaited<ReturnType<typeof released>>;
let second: Awaited<ReturnType<typeof released>>;

beforeAll(async () => {
  world = await makeWorld('cli-cloud', { releases: [] });
  const plugins = mkdtempSync(join(world.home, 'plugins-'));
  const todos = copyOfTodos(plugins);
  first = await released(plugins, join(world.home, 'first'));
  rewrite(todos, ABOUT, 'The to-dos each Computer keeps');
  second = await released(plugins, join(world.home, 'second'));
  world.deploy({ releases: first.list, assets: first.out });
  world.signIn(DEV);
}, 180_000);

afterAll(() => world.close());

describe('a CLI and Cloud', () => {
  it('reports by Heartbeat, and Cloud lists the Computer online', async () => {
    seam = await world.computer('seam', { heartbeatEvery: 1000 });
    const listed = await world.connection((seen) => isOnline(seen, Date.now()));
    computer = listed.id;
    expect(listed).toMatchObject({ name: 'Testing seam', kind: 'mac' });
  }, 90_000);

  it('runs the app Cloud asks for, at the Version Cloud lists', async () => {
    await world.hub((hub) =>
      hub.Install({ id: computer, plugin: 'todos', runner: 'process' }),
    );
    const running = await world.connection(ready('todos', first.version));
    expect(
      running.plugins.find(({ plugin }) => plugin === 'todos'),
    ).toMatchObject({ version: first.version, update: null });
  }, 90_000);

  it('answers a call Cloud forwards, signed, and its own error as its own', async () => {
    const added = await onHub((cloud) =>
      cloud.call(AT, {
        computer,
        action: 'add_todo',
        input: { title: 'Buy milk' },
      }),
    );
    expect(added).toMatchObject({ title: 'Buy milk', done: false });
    const failed = await onHub((cloud) =>
      Effect.flip(
        cloud.call(AT, {
          computer,
          action: 'set_done',
          input: { id: 'nope', done: true },
        }),
      ),
    );
    expect(failed).toMatchObject({
      _tag: 'CallFailed',
      error: { _tag: 'TodoNotFound', id: 'nope' },
    });
  });

  it('streams what Cloud forwards, and stops when the stream is left', async () => {
    const seen = await onHub((cloud) =>
      cloud
        .stream(AT, { computer, action: 'watch' })
        .pipe(Stream.take(1), Stream.runCollect),
    );
    expect(
      ([...seen][0] as ReadonlyArray<{ title: string }>).map(
        ({ title }) => title,
      ),
    ).toEqual(['Buy milk']);
    expect(
      await onHub((cloud) =>
        cloud.call(AT, { computer, action: 'list_todos' }),
      ),
    ).toMatchObject({ todos: [{ title: 'Buy milk' }] });
  });

  it('says on the Live line how each app is, as it changes', async () => {
    const live = await world.answer(
      new Request(`${CONNECT}${HUB_LIVE_PATH}${computer}`, {
        method: 'POST',
        headers: { cookie: DEV.cookie, origin: CONNECT },
      }),
    );
    expect(live.status).toBe(200);
    const lines = live.body!.getReader();
    const decoder = new TextDecoder();
    const heard = async (done: (tag: string | undefined) => boolean) => {
      for (;;) {
        const { value, done: ended } = await lines.read();
        if (ended) throw new Error('the Live line ended');
        for (const text of decoder.decode(value).split('\n')) {
          const line = text === '' ? null : readLine(text);
          if (line !== null && done(line.plugins['todos']?.status._tag))
            return line;
        }
      }
    };
    expect(await heard((tag) => tag === 'Ready')).toMatchObject({
      plugins: { todos: { version: first.version } },
    });
    await world.hub((hub) => hub.Stop({ id: computer, plugin: 'todos' }));
    await heard((tag) => tag === 'Stopped');
    await world.hub((hub) => hub.Start({ id: computer, plugin: 'todos' }));
    await heard((tag) => tag === 'Ready');
    await lines.cancel();
  }, 60_000);

  it('keeps its Release after a deploy, and moves to the update Cloud lists once the User taps Update, keeping its data', async () => {
    world.deploy({ releases: second.list, assets: second.out });
    await world.connection(ready('todos', first.version));
    const { behind } = await world.hub((hub) => hub.Listing());
    expect(behind?.[computer]).toEqual({
      cli: null,
      plugins: ['todos'],
      required: false,
      requiredPlugins: [],
    });
    expect(
      await world.hub((hub) => hub.Update({ id: computer })),
    ).toMatchObject({ switched: ['todos'], restarts: false });
    const moved = await world.connection(ready('todos', second.version));
    expect(
      moved.plugins.find(({ plugin }) => plugin === 'todos'),
    ).toMatchObject({ version: second.version, update: null });
    expect(
      await onHub((cloud) =>
        cloud.call(AT, { computer, action: 'list_todos' }),
      ),
    ).toMatchObject({ todos: [{ title: 'Buy milk' }] });
  }, 90_000);

  it('is refused but for Update once Cloud changes a contract it uses, and is let in when it runs the newest Connect', async () => {
    const newer = { ...CLI_CONTRACTS, agents: CLI_CONTRACTS['agents']! + 1 };
    world.deploy({
      releases: second.list,
      assets: second.out,
      contracts: newer,
      newestCli: '99.0.0',
    });
    const refused = await onHub((cloud) =>
      Effect.flip(cloud.call(AT, { computer, action: 'list_todos' })),
    );
    expect(JSON.stringify(refused)).toContain('needs an update first');
    expect(
      await world.hub((hub) => hub.Update({ id: computer })),
    ).toMatchObject({ switched: [], restarts: true });
    await vi.waitFor(() => expect(seam.stoppedFor()).toBe('Updating'), {
      timeout: 10_000,
    });
    await seam.stop();
    seam = await world.computer('seam', {
      heartbeatEvery: 1000,
      contracts: newer,
    });
    await vi.waitFor(
      async () =>
        expect(
          await onHub((cloud) =>
            cloud.call(AT, { computer, action: 'list_todos' }),
          ),
        ).toMatchObject({ todos: [{ title: 'Buy milk' }] }),
      { timeout: 60_000, interval: 500 },
    );
  }, 120_000);
});

describe('a CLI given an archive Cloud does not list', () => {
  it('refuses it, and runs nothing of it', async () => {
    const other = await makeWorld('tampered', { releases: [] });
    try {
      const assets = join(other.home, 'assets');
      mkdirSync(assets);
      copyFileSync(
        join(second.out, releaseAssetOf('todos', second.hash)),
        join(assets, releaseAssetOf('todos', first.hash)),
      );
      other.deploy({ releases: first.list, assets });
      const tampered = await other.computer('tampered');
      const { id } = await other.connection();
      await other.hub((hub) =>
        hub.Install({ id, plugin: 'todos', runner: 'process' }),
      );
      const refused = await other.connection((connection) =>
        connection.plugins.some(
          (each) => each.plugin === 'todos' && each.status?._tag === 'Failed',
        ),
      );
      const todos = refused.plugins.find(({ plugin }) => plugin === 'todos')!;
      expect(todos.version).toBeNull();
      expect(todos.status).toMatchObject({
        _tag: 'Failed',
        why: expect.stringContaining(
          `holds ${second.hash}, not the ${first.hash} this Cloud lists for todos`,
        ),
      });
      expect(existsSync(join(other.home, 'packages', 'todos'))).toBe(false);
      expect(existsSync(join(tampered.plugins, 'todos'))).toBe(false);
    } finally {
      await other.close();
    }
  }, 90_000);
});
