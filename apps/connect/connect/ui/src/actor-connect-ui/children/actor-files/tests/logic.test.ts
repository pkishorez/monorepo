import { Effect, Layer, Option, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld, Story } from '@kestack/kabuki/fake';
import { Downloads } from '@kestack/plugin-downloads';
import { downloads } from '@kestack/plugin-downloads/fake';
import { ReplicaStorage } from '@kestack/replica-toolkit';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { FilesWanted, WantedFiles } from '../../../../replica/index.ts';
import type { Computer, WantedFile } from '../../../../replica/index.ts';
import { Cloud } from '../../../../services/cloud/contract/index.ts';
import { fetchFile, removeFile, tidy } from '../effects.ts';
import { Files } from '../index.ts';
import {
  everythingOn,
  fetches,
  forgets,
  whatIsThere,
} from '../shared/index.ts';

type Seen = Parameters<typeof fetches>[0];

type WantedFilesId = Layer.Success<typeof WantedFiles.layer>;

const read = <A>(value: A) => ({
  status: 'ready' as const,
  value: {
    _tag: 'Success' as const,
    value,
    fetching: false,
    stale: false,
    paused: false,
    hasOlder: false,
    loadingOlder: false,
    at: 0,
  },
});

const wanted = {
  id: 'one',
  app: 'todos',
  computerId: 'ada-macbook',
  path: 'a.mp4',
  title: 'A video',
  askedAt: 1,
  forgotten: undefined,
};

const ada = (...apps: ReadonlyArray<string>): Computer => ({
  computerId: 'ada-macbook',
  name: 'Ada-MacBook',
  status: {
    _tag: 'Online',
    address: 'https://ada-macbook.test',
    key: 'connect',
  },
  serverSha256: 'connect-1',
  problem: null,
  lastHeardAt: '2026-01-01T00:00:00.000Z',
  apps: apps.map((id) => ({ id, state: 'Running', local: null })),
});

const seenWith = ({
  key = 'one',
  link = 'Online' as 'Online' | 'Unreached',
  files = [wanted] as ReadonlyArray<WantedFile>,
  listed = [] as NonNullable<Seen['model']['listed']> | null,
} = {}): Seen => ({
  model: { listed, refused: {} },
  props: {
    account: { id: 'ada', email: 'ada@kestack.test', name: 'Ada', image: null },
    connections: {
      connectServer: 'connect-1',
      computers: {
        'ada-macbook': {
          link,
          seen: {
            apps: [
              {
                id: 'todos',
                serverSha256: 'todos-1',
                status: { _tag: 'Running', key },
                local: null,
              },
            ],
            leftBehind: [],
          },
        },
      },
    },
  },
  data: {
    computers: read({
      computers: [ada('todos')],
    }),
    apps: read({
      now: [
        {
          id: 'todos',
          name: 'Todos',
          icon: 'list-checks',
          description: 'A list',
          serverSha256: 'todos-1',
          ui: { url: 'https://cloud.test/todos-ui-1', sha256: 'todos-ui-1' },
        },
      ],
      afterUpdate: [],
    }),
    files: read(files.map((file) => ({ ...file, forgotten: file.forgotten }))),
  },
});

const { props } = seenWith();

const done = {
  id: 'account/ada/file/one',
  url: 'https://ada-macbook.test/apps/todos/files/a.mp4',
  title: 'A video',
  status: { _tag: 'Done' as const, size: 3 },
};

const deviceWith = (
  calls: Partial<Pick<Downloads['Service'], 'start' | 'remove'>>,
) =>
  Layer.mock(Downloads)({
    support: { _tag: 'WhileOpen', reason: 'Browser' },
    ...calls,
  });

const urls = (seen: Seen) => fetches(seen).map(({ url }) => url);
const keys = (seen: Seen) => fetches(seen).map(({ key }) => key);

describe('Files', () => {
  it('fetches a file only while its Computer is here', () => {
    expect(urls(seenWith())).toEqual([
      'https://ada-macbook.test/apps/todos/files/a.mp4?key=one',
    ]);
    expect(urls(seenWith({ link: 'Unreached' }))).toEqual([]);
  });

  it('asks again when the key of its server changed', () => {
    expect(keys(seenWith({ key: 'two' }))).not.toEqual(keys(seenWith()));
  });

  it('asks again when the User asks again', () => {
    expect(keys(seenWith({ files: [{ ...wanted, askedAt: 2 }] }))).not.toEqual(
      keys(seenWith()),
    );
  });

  it('waits to know what this device has, and fetches nothing it has', () => {
    expect(urls(seenWith({ listed: null }))).toEqual([]);
    expect(urls(seenWith({ listed: [done] }))).toEqual([]);
  });

  it('fetches nothing for a file forgotten since it last looked', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const seen = seenWith();
        const started: Array<string> = [];
        const key = fetches(seen)[0]?.key ?? '';
        const self = {
          get: Effect.succeed(seen),
          send: () => Effect.void,
        } as unknown as Parameters<typeof fetchFile>[0];
        const fetched = fetchFile(self, key).pipe(
          Effect.provide(
            deviceWith({
              start: ({ id }) => Effect.sync(() => void started.push(id)),
            }),
          ),
        );

        yield* fetched;
        expect(started).toEqual([]);

        yield* WantedFiles.effect.upsert({ account: 'ada' }, [wanted]);
        yield* fetched;
        expect(started).toEqual([done.id]);
      }).pipe(
        Effect.scoped,
        Effect.provide(
          WantedFiles.layer.pipe(Layer.provideMerge(ReplicaMemory.layer())),
        ),
      ),
    ));

  const forgotten = { ...wanted, forgotten: true };

  const removing = (between: Effect.Effect<void, unknown, WantedFilesId>) =>
    Effect.runPromise(
      Effect.gen(function* () {
        const seen = seenWith({ files: [forgotten], listed: [done] });
        const removed: Array<string> = [];
        const kept = yield* Effect.context<WantedFilesId>();
        const device = deviceWith({
          remove: (id) =>
            Effect.sync(() => void removed.push(id)).pipe(
              Effect.andThen(between),
              Effect.provideContext(kept),
              Effect.orDie,
            ),
        });
        yield* WantedFiles.effect.upsert({ account: 'ada' }, [forgotten]);
        const self = {
          get: Effect.succeed(seen),
        } as unknown as Parameters<typeof removeFile>[0];
        yield* removeFile(self, forgets(seen)[0]?.key ?? '').pipe(
          Effect.provide(device),
        );
        const left = yield* FilesWanted.effect.snapshot({ account: 'ada' });
        return {
          removed,
          left: left._tag === 'Pending' ? null : left.value,
        };
      }).pipe(
        Effect.scoped,
        Effect.provide(
          WantedFiles.layer.pipe(Layer.provideMerge(ReplicaMemory.layer())),
        ),
      ),
    );

  it('fetches nothing it was asked to forget, and removes it', async () => {
    expect(urls(seenWith({ files: [forgotten] }))).toEqual([]);
    expect(forgets(seenWith())).toEqual([]);
    expect(await removing(Effect.void)).toEqual({
      removed: [done.id],
      left: [],
    });
  });

  it('still wants a file asked for again while it was being removed', async () => {
    const { left } = await removing(
      WantedFiles.effect.upsert({ account: 'ada' }, [
        { ...wanted, askedAt: 2 },
      ]),
    );
    expect(left).toMatchObject([{ id: 'one', askedAt: 2 }]);
  });

  it('tidies once it knows the Computers, and again when one or an App comes or goes', () => {
    const seen = seenWith();
    expect(whatIsThere(seen)).toHaveLength(1);
    const { computers: _, ...unread } = seen.data ?? {};
    expect(whatIsThere({ ...seen, data: unread })).toEqual([]);
    expect(everythingOn([ada('todos', 'notes')])).toBe(
      everythingOn([ada('notes', 'todos')]),
    );
    expect(everythingOn([ada('todos')])).not.toBe(everythingOn([ada()]));
  });

  const tidied = (inCloud: ReadonlyArray<Computer>) => {
    const world = FakeWorld.make([downloads]);
    const seen = seenWith({
      files: [wanted, { ...wanted, id: 'two', computerId: 'old-mac' }],
    });
    return Effect.runPromise(
      Effect.gen(function* () {
        const storage = yield* ReplicaStorage;
        const device = yield* Downloads;
        for (const path of [
          'account/ada/computers',
          'account/ada/app/todos/computerId/ada-macbook/rows',
          'account/ada/app/todos/computerId/old-mac/rows',
          'account/ada/app/notes/computerId/ada-macbook/rows',
          'account/grace/app/notes/computerId/ada-macbook/rows',
        ])
          yield* Effect.scoped(storage.open({ path, shape: '1', indexes: [] }));
        for (const id of [
          'account/ada/app/todos/code/one',
          'account/ada/app/notes/code/one',
          'account/grace/app/notes/code/one',
        ])
          yield* device.start({ id, url: 'https://cloud.test/one' });
        const self = { get: Effect.succeed(seen) } as unknown as Parameters<
          typeof tidy
        >[0];
        yield* tidy(self, whatIsThere(seen)[0] ?? '').pipe(
          Effect.provide(
            Layer.mock(Cloud)({
              computers: {
                get: Effect.succeed(inCloud),
                start: () => Effect.die('not asked here'),
                stop: () => Effect.die('not asked here'),
                remove: () => Effect.die('not asked here'),
                makePrimary: () => Effect.die('not asked here'),
              },
              apps: {
                get: Effect.die('not asked here'),
                add: () => Effect.die('not asked here'),
                update: () => Effect.die('not asked here'),
                remove: () => Effect.die('not asked here'),
              },
              localApps: { add: () => Effect.die('not asked here') },
              favourites: {
                get: Effect.die('not asked here'),
                move: () => Effect.die('not asked here'),
                save: () => Effect.die('not asked here'),
                remove: () => Effect.die('not asked here'),
              },
              release: {
                get: Effect.die('not asked here'),
                update: Effect.die('not asked here'),
              },
            }),
          ),
          Effect.timeoutOption('50 millis'),
        );
        const forgotten = yield* FilesWanted.effect.snapshot({
          account: 'ada',
        });
        return {
          rows: [...(yield* storage.list('account'))]
            .filter((path) => path.includes('/app/'))
            .sort(),
          code: Option.getOrThrow(yield* Stream.runHead(device.list))
            .map(({ id }) => id)
            .sort(),
          forgotten:
            forgotten._tag === 'Pending'
              ? null
              : forgotten.value?.map(({ id }) => id),
        };
      }).pipe(
        Effect.scoped,
        Effect.provide(
          Layer.mergeAll(WantedFiles.layer, world.layer).pipe(
            Layer.provideMerge(ReplicaMemory.layer()),
          ),
        ),
      ),
    );
  };

  it('keeps nothing of an App or a Computer that is gone, and nothing else goes', async () => {
    expect(await tidied([ada('todos')])).toEqual({
      rows: [
        'account/ada/app/todos/computerId/ada-macbook/rows',
        'account/grace/app/notes/computerId/ada-macbook/rows',
      ],
      code: [
        'account/ada/app/todos/code/one',
        'account/grace/app/notes/code/one',
      ],
      forgotten: ['two'],
    });
  });

  it('deletes nothing until Cloud says the same as this page', async () => {
    const { rows, code, forgotten } = await tidied([ada()]);
    expect(rows).toHaveLength(4);
    expect(code).toHaveLength(3);
    expect(forgotten ?? []).toEqual([]);
  });

  it('tells of a file this device refused, until it takes it', () => {
    const s = Story.start(Files, { props });
    const url = `${done.url}?key=one`;
    s.send({ _tag: 'Asked', file: 'one', url, why: 'Full' }).emitted({
      _tag: 'Told',
      downloads: [
        {
          id: done.id,
          url,
          title: '',
          status: { _tag: 'Failed', why: 'Full' },
        },
      ],
    });
    s.send({ _tag: 'Asked', file: 'one', url, why: null }).emitted({
      _tag: 'Told',
      downloads: [],
    });
    s.send({ _tag: 'Listed', downloads: [done] }).emitted({
      _tag: 'Told',
      downloads: [done],
    });
  });

  const isWatching = ({
    running,
  }: {
    readonly running: ReadonlyArray<{ readonly name: string }>;
  }) => running.some(({ name }) => name === 'watch');

  it('never stops watching the downloads, in random Stories', () =>
    Effect.runPromise(
      Story.check(Files, { props }, { invariant: isWatching, runs: 100 }),
    ));
});
