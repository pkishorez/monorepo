import { Effect, Fiber, Layer, Queue, Stream, SubscriptionRef } from 'effect';
import type { Scope } from 'effect';
import { RpcClient } from 'effect/rpc';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConnectUiForAppUi } from '@kestack/connect-contracts/connect-ui/for-app-ui';
import { FakeWorld } from '@kestack/kabuki/fake';
import { Downloads } from '@kestack/plugin-downloads';
import { Haptics } from '@kestack/plugin-haptics';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { client } from '@kestack/rpc-toolkit/rpc/message-port';
import { FilesWanted, WantedFiles } from '../../../../../../replica/index.ts';
import { AppCode } from '../../../../../../services/app-code/contract/index.ts';
import { AppFrames } from '../../../../../../services/app-frames/contract/index.ts';
import { AppStorage } from '../../../../../../services/app-storage/contract/index.ts';
import { address, screenEdges } from '../../../../../../fakes/index.ts';
import { showFrame } from '../effects.ts';
import { frameElement } from '../shared/index.ts';

vi.hoisted(async () => {
  const { Blob } = await import('node:buffer');
  Object.assign(globalThis, { Blob });
});

type Self = Parameters<typeof showFrame>[0];

type Seen = Effect.Success<Self['get']>;

const file = { computerId: 'ada-macbook', path: 'videos/a.mp4' };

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

const seen = {
  model: { notBuilt: null },
  state: { _tag: 'Opening' },
  props: {
    account: { id: 'ada', email: 'ada@kestack.test', name: 'Ada', image: null },
    connections: { connectServer: 'connect-1', computers: {} },
    downloads: [],
    app: {
      id: 'todos',
      name: 'Todos',
      icon: 'list-checks',
      description: 'A list',
      released: {
        serverSha256: 'server-1',
        ui: { url: 'https://cloud.test/ui-1', sha256: 'ui-1' },
      },
    },
    isShown: true,
    thing: null,
    release: { update: null },
  },
  data: {
    computers: read({
      computers: [
        {
          computerId: file.computerId,
          name: 'Ada-MacBook',
          status: {
            _tag: 'Online',
            address: 'https://ada-macbook.test',
            key: 'one',
          },
          serverSha256: 'connect-1',
          problem: null,
          lastHeardAt: '2026-01-01T00:00:00.000Z',
          apps: [{ id: 'todos', state: 'Running', local: null }],
        },
      ],
    }),
    apps: read({ now: [], afterUpdate: [] }),
    files: read([]),
  },
} as unknown as Seen;

beforeEach(() => {
  document.body.innerHTML = `<div id="${frameElement('todos')}"></div>`;
});

const inApp = <A, E>(
  checks: (app: {
    readonly connect: RpcClient.FromGroup<typeof ConnectUiForAppUi, unknown>;
    readonly said: ReadonlyArray<string>;
    readonly leaves: Effect.Effect<void>;
    readonly pressesBack: Effect.Effect<unknown, string>;
    readonly opened: ReadonlyArray<string>;
  }) => Effect.Effect<
    A,
    E,
    Scope.Scope | Layer.Success<typeof WantedFiles.layer>
  >,
) => {
  const world = FakeWorld.make([address, screenEdges]);
  const opened: Array<string> = [];
  return Effect.runPromise(
    Effect.gen(function* () {
      const now = yield* SubscriptionRef.make(seen);
      const said: Array<string> = [];
      const self = {
        get: SubscriptionRef.get(now),
        changes: Stream.toQueue(SubscriptionRef.changes(now), {
          capacity: 'unbounded',
        }),
        send: (message: { readonly _tag: string }) =>
          Effect.sync(() => void said.push(JSON.stringify(message))),
      } as unknown as Self;
      const ports = yield* Queue.unbounded<MessagePort>();
      yield* Effect.forkScoped(
        showFrame(self, 'ui-1').pipe(
          Effect.provideService(AppFrames, {
            show: (_, __, port) =>
              Effect.as(Queue.offer(ports, port), {
                untilCrash: Effect.never,
              }),
          }),
        ),
      );
      const context = yield* Layer.build(
        client(ConnectUiForAppUi, yield* Queue.take(ports)),
      );
      const connect = yield* RpcClient.make(ConnectUiForAppUi).pipe(
        Effect.provideContext(context),
      );
      return yield* checks({
        connect,
        said,
        opened,
        leaves: SubscriptionRef.update(now, (was) => ({
          ...was,
          props: { ...was.props, isShown: false },
        })),
        pressesBack: world.control('address', 'PressBack', {}),
      });
    }).pipe(
      Effect.scoped,
      Effect.provide(
        Layer.mergeAll(
          WantedFiles.layer,
          world.layer,
          Haptics.layer,
          Layer.succeed(AppCode)({ get: () => Effect.succeed(new Blob([])) }),
          Layer.succeed(AppStorage)({ storage: () => ReplicaMemory.layer() }),
          Layer.mock(Downloads)({
            support: { _tag: 'WhileOpen', reason: 'Browser' },
            file: (id) =>
              Effect.sync(() => {
                opened.push(id);
                return new Blob(['a video']);
              }),
          }),
        ).pipe(Layer.provideMerge(ReplicaMemory.layer())),
      ),
    ),
  );
};

const kept = Effect.map(
  FilesWanted.effect.snapshot({ account: 'ada' }),
  (now) => (now._tag === 'Pending' ? [] : (now.value ?? [])),
);

describe('what Connect answers an App', () => {
  it('keeps only a file of a Computer the App runs on, by a plain path', () =>
    inApp(({ connect }) =>
      Effect.gen(function* () {
        for (const wrong of [
          { ...file, path: '../secret' },
          { ...file, path: '/etc/hosts' },
          { ...file, computerId: 'grace-mini' },
        ])
          expect(
            yield* Effect.flip(connect['Files.Keep']({ ...wrong, title: '' })),
            JSON.stringify(wrong),
          ).toMatchObject({ _tag: 'Refused' });
        expect(yield* kept).toEqual([]);
        yield* connect['Files.Keep']({ ...file, title: 'A video' });
        expect(yield* kept).toMatchObject([{ app: 'todos', ...file }]);
      }),
    ));

  it('opens and forgets the file it was asked for, and no other', () =>
    inApp(({ connect, opened }) =>
      Effect.gen(function* () {
        const other = { ...file, path: 'videos/b.mp4' };
        yield* connect['Files.Keep']({ ...file, title: 'A' });
        yield* connect['Files.Keep']({ ...other, title: 'B' });
        const { file: blob } = yield* connect['Files.Open'](file);
        expect(yield* Effect.promise(() => blob.text())).toBe('a video');
        const mine = (yield* kept).find(({ path }) => path === file.path);
        expect(opened).toHaveLength(1);
        expect(opened[0]).toContain(mine?.id);
        yield* connect['Files.Forget'](file);
        expect(
          Object.fromEntries(
            (yield* kept).map(({ path, forgotten }) => [
              path,
              forgotten === true,
            ]),
          ),
        ).toEqual({ [file.path]: true, [other.path]: false });
      }),
    ));

  it('gives the whole screen until Back is pressed, or the tab is left', () =>
    inApp(({ connect, said, leaves, pressesBack }) =>
      Effect.gen(function* () {
        const screens = () =>
          said.filter((one) => one.includes('FullScreenSaid')).at(-1);
        const isOn = (is: boolean) =>
          Effect.promise(() =>
            expect
              .poll(screens)
              .toBe(JSON.stringify({ _tag: 'FullScreenSaid', isOn: is })),
          );
        for (const ends of [pressesBack, leaves]) {
          const held = yield* Effect.forkScoped(
            Stream.runDrain(connect['Screen.HoldUntilBack']()),
          );
          yield* isOn(true);
          expect(held.pollUnsafe()).toBeUndefined();
          yield* ends;
          yield* Fiber.join(held);
          yield* isOn(false);
        }
      }),
    ));
});
