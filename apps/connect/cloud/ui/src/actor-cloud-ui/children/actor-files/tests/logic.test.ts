import { Effect, Layer, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { WantedFiles } from '../../../../replica/index.ts';
import { Downloads } from '../../../../services/downloads/contract/index.ts';
import { fetchFile } from '../effects.ts';
import { Files } from '../index.ts';
import { appsLeft, fetches } from '../shared/index.ts';

type Seen = Parameters<typeof fetches>[0];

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
};

const seenWith = ({
  key = 'one',
  link = 'Online' as 'Online' | 'Unreached',
  files = [wanted],
  listed = [] as NonNullable<Seen['model']['listed']> | null,
} = {}): Seen => ({
  model: { listed, refused: {} },
  props: {
    account: { id: 'ada', email: 'ada@kestack.test', name: 'Ada' },
    connections: {
      'ada-macbook': {
        link,
        seen: {
          apps: [
            { id: 'todos', version: '0.0.1', status: { _tag: 'Running', key } },
          ],
          leftBehind: [],
        },
      },
    },
  },
  data: {
    computers: read({
      computers: [
        {
          computerId: 'ada-macbook',
          name: 'Ada-MacBook',
          status: {
            _tag: 'Online' as const,
            address: 'https://ada-macbook.test',
            key: 'connect',
          },
          connectVersion: '0.0.1',
          launcherVersion: '0.0.1',
          problem: null,
          lastHeardAt: '2026-01-01T00:00:00.000Z',
          apps: [{ id: 'todos', state: 'Running' as const }],
        },
      ],
    }),
    releases: read({
      apps: [],
      latest: { connect: '0.0.1', apps: {} },
      yours: { connect: '0.0.1', apps: { todos: '0.0.1' } },
    }),
    files: read(files),
  },
});

const { props } = seenWith();

const done = {
  id: 'file:ada:one',
  url: 'https://ada-macbook.test/apps/todos/files/a.mp4',
  title: 'A video',
  status: { _tag: 'Done' as const, size: 3 },
};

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
        const downloads = Downloads.of({
          start: ({ id }) => Effect.sync(() => void started.push(id)),
          remove: () => Effect.void,
          list: Stream.never,
          open: () => Effect.die('Nothing opens a file here'),
        });
        const key = fetches(seen)[0]?.key ?? '';
        const self = {
          get: Effect.succeed(seen),
          send: () => Effect.void,
        } as unknown as Parameters<typeof fetchFile>[0];
        const fetched = fetchFile(self, key).pipe(
          Effect.provideService(Downloads, downloads),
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

  it('removes the files of an App that left your Apps, once it knows them', () => {
    expect(appsLeft(seenWith())).toEqual([]);
    const seen = seenWith({ files: [wanted, { ...wanted, app: 'notes' }] });
    expect(appsLeft(seen)).toEqual(['notes']);
    const { releases: _, ...unread } = seen.data ?? {};
    expect(appsLeft({ ...seen, data: unread })).toEqual([]);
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
