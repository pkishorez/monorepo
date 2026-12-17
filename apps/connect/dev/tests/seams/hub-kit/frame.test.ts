import {
  Effect,
  Fiber,
  Layer,
  Schema,
  type Scope,
  Stream,
  SubscriptionRef,
} from 'effect';
import { Rpc, RpcClient, RpcClientError, RpcGroup } from 'effect/rpc';
import { describe, expect, it, vi } from 'vitest';
import { testOrigin } from '@kestack/std-toolkit/db/sqlite/opfs/testing';
import {
  CallFailed,
  type Encoded,
  FileNotFound,
  HostRefused,
} from '@kestack/connect-host-contract';
import { Plugin as ServerPlugin } from '@kestack/connect-plugin/server';
import type { Cloud, Computer, Listing } from '@kestack/connect-hub/testing';
import { Refused } from '@kestack/connect-hub/testing';
import { TodoNotFound } from '../../../../plugins/todos/src/actions.ts';
import { TodosPlugin } from '../../../../plugins/todos/src/plugin.ts';
import server from '../../../../plugins/todos/src/server/index.ts';
import { AddTodo, openFrame, titlesIn, todos } from '../../frame.ts';

const FILE = new TextEncoder().encode('chapter one');

const computerAt = (id: string, online = true): Computer => ({
  id,
  name: `Mac ${id}`,
  reported: id,
  kind: 'mac',
  online,
  lastSeen: 0,
  outdated: false,
  plugins: [
    {
      plugin: 'todos',
      title: 'Todos',
      on: true,
      runner: 'process',
      running: true,
      status: { _tag: 'Ready' },
      update: null,
      takesLinks: false,
      version: '1.0.0',
    },
  ],
});

const listed = (computers: ReadonlyArray<Computer>): Listing => ({
  _tag: 'Listed',
  computers,
  plugins: [],
});

const opaque = (action: string, stream: boolean) =>
  RpcGroup.make(
    Rpc.make(action, {
      payload: Schema.UndefinedOr(Schema.Unknown),
      success: Schema.Unknown,
      error: Schema.Unknown,
      ...(stream ? { stream: true } : {}),
    }),
  );

type Protocol = Layer.Layer<RpcClient.Protocol>;

const sender = (protocol: Protocol, action: string, stream: boolean) =>
  Effect.gen(function* () {
    const rpc = yield* RpcClient.make(opaque(action, stream)).pipe(
      Effect.provideContext(yield* Layer.build(protocol)),
    );
    return (rpc as unknown as Record<string, (input: unknown) => unknown>)[
      action
    ]!;
  });

const failed = (error: unknown) => new CallFailed({ error: error as Encoded });

const standIn = (
  protocol: Protocol,
  listing: SubscriptionRef.SubscriptionRef<Listing>,
) => {
  const seen = { ended: 0, refusing: new Set<string>() };
  const cloud = {
    listing: () => SubscriptionRef.changes(listing),
    call: (_at: unknown, { computer, action, input }: CallAskedLike) =>
      seen.refusing.has(computer)
        ? Effect.fail(new Refused({ reason: `${computer} did not answer.` }))
        : Effect.scoped(
            Effect.flatMap(sender(protocol, action, false), (send) =>
              (send(input) as Effect.Effect<Encoded, unknown>).pipe(
                Effect.mapError(failed),
              ),
            ),
          ),
    stream: (_at: unknown, { action, input }: CallAskedLike) =>
      Stream.unwrap(
        Effect.map(sender(protocol, action, true), (send) =>
          (send(input) as Stream.Stream<Encoded, unknown>).pipe(
            Stream.mapError(failed),
          ),
        ),
      ).pipe(Stream.ensuring(Effect.sync(() => void (seen.ended += 1)))),
    readFile: (_at: unknown, { path }: { readonly path: string }) =>
      path === 'notes/one.txt'
        ? Stream.make(
            {
              _tag: 'Head' as const,
              size: FILE.byteLength,
              type: 'text/plain',
            },
            { _tag: 'Bytes' as const, bytes: FILE },
          )
        : Stream.fail(new FileNotFound({ path })),
    fileLink: () =>
      Effect.succeed({ url: 'https://connect.test/p/todos/file/t', until: 1 }),
  } as unknown as Cloud['Service'];
  return { cloud, seen };
};

interface CallAskedLike {
  readonly computer: string;
  readonly action: string;
  readonly input?: Encoded;
}

const framed = (
  options: {
    readonly local?: boolean;
    readonly account?: string;
    readonly pool?: ReturnType<ReturnType<typeof testOrigin>['open']>['pool'];
    readonly signedIn?: Stream.Stream<ReadonlyArray<string>>;
  } = {},
) =>
  Effect.gen(function* () {
    const tested = yield* ServerPlugin.test(TodosPlugin, server, {
      computer: 'mac',
    }).pipe(Effect.orDie);
    const listing = yield* SubscriptionRef.make(listed([computerAt('mac')]));
    const { cloud, seen } = standIn(tested.protocol, listing);
    const frame = yield* openFrame({
      plugin: 'todos',
      account: options.account ?? 'ada',
      cloud,
      ...(options.local === undefined ? {} : { local: options.local }),
      ...(options.pool === undefined ? {} : { pool: options.pool }),
      ...(options.signedIn === undefined ? {} : { signedIn: options.signedIn }),
      space: Stream.make({
        insets: { top: 44, right: 0, bottom: 34, left: 0 },
        screen: { top: 44, right: 0, bottom: 34, left: 0 },
        keyboard: 0,
      }),
    });
    return { frame, listing, seen };
  });

const eventually = (assertion: () => void | Promise<void>) =>
  Effect.promise(() => vi.waitFor(assertion, { timeout: 5000, interval: 10 }));

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

describe('a todos page in a Hub frame', () => {
  it('calls and streams its Computer through the Hub, and a stream the page leaves stops on the Hub', () =>
    live(
      Effect.gen(function* () {
        const { frame, seen } = yield* framed();
        const mac = todos.on('mac');
        const milk = yield* mac
          .add_todo({ title: 'Buy milk' })
          .pipe(Effect.provideContext(frame.kit));
        expect(milk).toMatchObject({ title: 'Buy milk', done: false });
        expect(
          yield* mac.list_todos().pipe(Effect.provideContext(frame.kit)),
        ).toEqual({ todos: [milk] });
        const [first] = yield* mac
          .watch()
          .pipe(
            Stream.take(1),
            Stream.runCollect,
            Effect.provideContext(frame.kit),
          );
        expect(first).toEqual([milk]);
        yield* eventually(() => expect(seen.ended).toBe(1));
      }),
    ));

  it('keeps a todo added through a kit mutation, at once and then as its Computer saved it', () =>
    live(
      Effect.gen(function* () {
        const { frame } = yield* framed();
        const shelf = yield* frame.follow('mac');
        yield* eventually(() =>
          expect(titlesIn(shelf.root.data.todos.value)).toEqual([]),
        );
        const added = yield* AddTodo.effect
          .run({ computer: 'mac', title: 'Buy bread' })
          .pipe(Effect.provideContext(frame.kit));
        yield* eventually(() =>
          expect(titlesIn(shelf.root.data.todos.value)).toEqual(['Buy bread']),
        );
        const listedNow = yield* todos
          .on('mac')
          .list_todos()
          .pipe(Effect.provideContext(frame.kit));
        expect(listedNow.todos.map(({ id }) => id)).toEqual([added.id]);
      }),
    ));

  it('fails with the action’s own error through CallFailed, and with the Hub’s why through HostRefused', () =>
    live(
      Effect.gen(function* () {
        const { frame, seen } = yield* framed();
        const missing = yield* Effect.flip(
          todos
            .on('mac')
            .set_done({ id: 'nope', done: true })
            .pipe(Effect.provideContext(frame.kit)),
        );
        expect(missing).toEqual(new TodoNotFound({ id: 'nope' }));

        const notYours = yield* Effect.flip(
          frame.host.call({ computer: 'pc', action: 'list_todos' }),
        );
        expect(notYours).toEqual(
          new HostRefused({
            why: 'That Computer doesn’t run this app for you.',
          }),
        );
        const throughClient = yield* Effect.flip(
          todos.on('pc').list_todos().pipe(Effect.provideContext(frame.kit)),
        );
        expect(throughClient).toBeInstanceOf(RpcClientError.RpcClientError);

        seen.refusing.add('mac');
        expect(
          yield* Effect.flip(
            frame.host.call({ computer: 'mac', action: 'list_todos' }),
          ),
        ).toEqual(new HostRefused({ why: 'mac did not answer.' }));
      }),
    ));

  it('reads a file in parts and gives a link to it, only for its own Computers', () =>
    live(
      Effect.gen(function* () {
        const { frame } = yield* framed();
        const parts = yield* frame.host
          .readFile({ computer: 'mac', path: 'notes/one.txt' })
          .pipe(Stream.runCollect);
        expect([...parts]).toEqual([
          { _tag: 'Head', size: FILE.byteLength, type: 'text/plain' },
          { _tag: 'Bytes', bytes: FILE },
        ]);
        expect(
          (yield* Effect.flip(
            Stream.runCollect(
              frame.host.readFile({ computer: 'mac', path: 'gone.txt' }),
            ),
          ))._tag,
        ).toBe('FileNotFound');
        expect(
          yield* frame.host.fileLink({
            computer: 'mac',
            path: 'notes/one.txt',
          }),
        ).toEqual({ url: 'https://connect.test/p/todos/file/t', until: 1 });
        expect(
          (yield* Effect.flip(
            frame.host.fileLink({ computer: 'pc', path: 'notes/one.txt' }),
          ))._tag,
        ).toBe('HostRefused');
      }),
    ));
});

describe('where a page keeps its Collections', () => {
  it('keeps nothing on the web, where the Hub says ephemeral', () =>
    live(
      Effect.gen(function* () {
        const { frame } = yield* framed({ local: false });
        expect(frame.storage).toBe('ephemeral');
        const shelf = yield* frame.follow('mac');
        yield* AddTodo.effect
          .run({ computer: 'mac', title: 'Web' })
          .pipe(Effect.provideContext(frame.kit));
        yield* eventually(() =>
          expect(titlesIn(shelf.root.data.todos.value)).toEqual(['Web']),
        );
        expect(yield* frame.kept()).toEqual([]);
      }),
    ));

  it('keeps them on the device in the phone app, where the Hub says persistent', () =>
    live(
      Effect.gen(function* () {
        const { frame } = yield* framed({ local: true });
        expect(frame.storage).toBe('persistent');
        const shelf = yield* frame.follow('mac');
        yield* AddTodo.effect
          .run({ computer: 'mac', title: 'Phone' })
          .pipe(Effect.provideContext(frame.kit));
        yield* eventually(() =>
          expect(titlesIn(shelf.root.data.todos.value)).toEqual(['Phone']),
        );
        yield* eventually(async () =>
          expect(
            (await Effect.runPromise(frame.kept())).some(
              (name) => name === 'replica/ada',
            ),
          ).toBe(true),
        );
      }),
    ));
});

describe('a page’s life in its frame', () => {
  it('tells the Hub it drew, follows the room to keep clear, and its Computers going offline', () =>
    live(
      Effect.gen(function* () {
        const { frame, listing } = yield* framed();
        const events = yield* Effect.forkScoped(
          frame.board.events(frame.at).pipe(Stream.take(1), Stream.runCollect),
        );
        yield* Effect.sleep('10 millis');
        yield* frame.host.ready;
        expect([...(yield* Fiber.join(events))]).toEqual([{ _tag: 'Ready' }]);
        const [page] = yield* frame.host.page.pipe(
          Stream.take(1),
          Stream.runCollect,
        );
        expect(page?.insets).toEqual({
          top: 44,
          right: 0,
          bottom: 34,
          left: 0,
        });
        expect(page?.theme).toBe('light');

        const states = yield* Effect.forkScoped(
          frame.host.computers.pipe(Stream.take(2), Stream.runCollect),
        );
        yield* Effect.sleep('20 millis');
        yield* SubscriptionRef.set(listing, listed([computerAt('mac', false)]));
        const [before, after] = yield* Fiber.join(states);
        expect(before?.computers.map(({ online }) => online)).toEqual([true]);
        expect(after).toMatchObject({
          account: 'ada',
          storage: 'ephemeral',
          computers: [{ id: 'mac', online: false }],
        });
      }),
    ));

  it('is asked to tidy to the Computers that still run it', () =>
    live(
      Effect.gen(function* () {
        const { frame, listing } = yield* framed();
        const asked = yield* Effect.forkScoped(
          frame.host.tidy.pipe(Stream.take(2), Stream.runCollect),
        );
        yield* Effect.sleep('20 millis');
        yield* SubscriptionRef.set(listing, listed([]));
        expect([...(yield* Fiber.join(asked))].map(({ plan }) => plan)).toEqual(
          [
            { _tag: 'Computers', account: 'ada', keep: ['mac'] },
            { _tag: 'Computers', account: 'ada', keep: [] },
          ],
        );
      }),
    ));

  it('in the phone app, drops an Account’s kept data once it signs out', () =>
    live(
      Effect.gen(function* () {
        const pool = testOrigin().open().pool;
        const graceKept = () =>
          Effect.map(pool.files, (files) =>
            [...files].filter((name) => name === 'replica/grace'),
          );
        yield* Effect.scoped(
          Effect.gen(function* () {
            const grace = yield* framed({
              local: true,
              account: 'grace',
              pool,
            });
            const shelf = yield* grace.frame.follow('mac');
            yield* AddTodo.effect
              .run({ computer: 'mac', title: 'Hers' })
              .pipe(Effect.provideContext(grace.frame.kit));
            yield* eventually(() =>
              expect(titlesIn(shelf.root.data.todos.value)).toEqual(['Hers']),
            );
            yield* eventually(async () =>
              expect(await Effect.runPromise(graceKept())).not.toEqual([]),
            );
          }),
        );

        const signedIn = yield* SubscriptionRef.make<ReadonlyArray<string>>([
          'ada',
          'grace',
        ]);
        const ada = yield* framed({
          local: true,
          account: 'ada',
          pool,
          signedIn: SubscriptionRef.changes(signedIn),
        });
        const plans = yield* Effect.forkScoped(
          ada.frame.host.tidy.pipe(
            Stream.filter(({ plan }) => plan._tag === 'Accounts'),
            Stream.take(2),
            Stream.runCollect,
          ),
        );
        yield* Effect.sleep('20 millis');
        yield* SubscriptionRef.set(signedIn, ['ada']);
        const [both, signedOut] = yield* Fiber.join(plans);
        expect(both?.plan).toEqual({
          _tag: 'Accounts',
          keep: ['ada', 'grace'],
        });
        expect(signedOut?.plan).toEqual({ _tag: 'Accounts', keep: ['ada'] });
        if (signedOut?.plan._tag === 'Accounts')
          yield* ada.frame.device.keepAccounts(signedOut.plan.keep);
        yield* ada.frame.host.tidied({ id: signedOut!.id, failed: null });
        yield* eventually(async () =>
          expect(await Effect.runPromise(graceKept())).toEqual([]),
        );
      }),
    ));
});
