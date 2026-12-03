import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it, vi } from 'vitest';
import { Accounts, AccountsState } from '@kestack/auth-toolkit/client';
import { Actor, Runtime } from '@kestack/kabuki';
import { Replicas, Store } from '@kestack/std-toolkit/replica';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';
import type { Connection } from '../../server/rpc/app/contract/index.ts';
import { Cloud } from '../../services/cloud/contract/index.ts';
import { Network } from '../../services/network/contract/index.ts';
import { Reach } from '../../services/reach/contract/index.ts';
import {
  ChangeInstance,
  SavedComputers,
  SavedReplica,
  signedInAs,
} from '../logic/shared/index.ts';

const ACCOUNT = 'acct-1';

const connection = (
  id: string,
  instances: Connection['instances'] = [],
): Connection => ({
  id,
  name: id,
  displayName: null,
  version: '0.1.0',
  url: null,
  key: 'key',
  lastSeen: Date.now(),
  outdated: false,
  trusted: [],
  instances,
});

const todos = (name: string): Connection['instances'][number] => ({
  plugin: 'todos',
  name,
  runner: 'process',
  running: true,
  hash: '',
  status: { _tag: 'Ready' },
});

class Unreachable extends Schema.TaggedError<Unreachable>()(
  'Unreachable',
  {},
) {}

const makeCloud = (listed: Array<Connection>) => {
  const cloud = {
    listed,
    down: false,
    lists: 0,
  };
  const reached = <A>(answer: () => A) =>
    Effect.suspend(() =>
      cloud.down ? Effect.fail(new Unreachable()) : Effect.sync(answer),
    );
  const service = {
    List: () =>
      reached(() => {
        cloud.lists += 1;
        return cloud.listed;
      }),
    Catalog: () => reached(() => []),
    AddInstance: (at: {
      readonly id: string;
      readonly plugin: string;
      readonly name: string;
    }) =>
      reached(() => {
        cloud.listed = cloud.listed.map((each) =>
          each.id === at.id
            ? { ...each, instances: [...each.instances, todos(at.name)] }
            : each,
        );
      }),
  };
  return { cloud, layer: Layer.succeed(Cloud, service as never) };
};

const Probe = Actor.define('Probe', {
  requires: [SavedReplica],
  data: { computers: SavedComputers.result },
});

const ProbeLive = Probe.build({
  data: {
    computers: SavedComputers.follow(() => ({ account: ACCOUNT, opened: 0 })),
  },
});

const signedIn = Layer.succeed(Accounts, {
  state: Stream.concat(
    Stream.make({ _tag: 'SignedIn', active: { id: ACCOUNT } }),
    Stream.never,
  ),
} as never);

const start = (
  store: Layer.Layer<Store>,
  cloudLayer: Layer.Layer<Cloud>,
  online: SubscriptionRef.SubscriptionRef<boolean>,
): Effect.Effect<
  {
    readonly ids: () => ReadonlyArray<string> | null;
    readonly entry: () => {
      readonly _tag: string;
      readonly stale?: boolean;
    };
    readonly instances: (id: string) => ReadonlyArray<string>;
  },
  never,
  Scope.Scope
> =>
  Effect.gen(function* () {
    const network = Layer.succeed(Network, {
      online: SubscriptionRef.changes(online),
      retry: Effect.void,
    });
    const runtime = yield* Runtime.scoped(ProbeLive, {
      layer: Replicas.layer([SavedReplica], store).pipe(
        Layer.provide(
          Layer.mergeAll(
            cloudLayer,
            network,
            signedIn,
            Layer.succeed(Reach, {} as never),
          ),
        ),
      ),
    });
    const value = () =>
      (
        runtime.root.data as unknown as {
          readonly computers: {
            readonly value: {
              readonly _tag: string;
              readonly stale?: boolean;
              readonly value?: ReadonlyArray<{
                readonly id: string;
                readonly instances: ReadonlyArray<{ readonly name: string }>;
              }>;
            };
          };
        }
      ).computers.value;
    return {
      ids: () => value().value?.map(({ id }) => id) ?? null,
      entry: () => value(),
      instances: (id: string) =>
        value()
          .value?.find((each) => each.id === id)
          ?.instances.map(({ name }) => name) ?? [],
    };
  }) as never;

const eventually = (assertion: () => void, timeout = 6000) =>
  Effect.promise(() => vi.waitFor(assertion, { timeout, interval: 10 }));

const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const firstVisit = (store: Layer.Layer<Store>) =>
  Effect.scoped(
    Effect.gen(function* () {
      const { layer } = makeCloud([
        connection('ada', [todos('default')]),
        connection('mini'),
      ]);
      const page = yield* start(
        store,
        layer,
        yield* SubscriptionRef.make(true),
      );
      yield* eventually(() => expect(page.ids()).toEqual(['ada', 'mini']));
    }),
  );

describe('the App’s saved copy', () => {
  it('shows what this phone saved while the device is offline', () =>
    run(
      Effect.gen(function* () {
        const store = MemoryStore.make();
        yield* firstVisit(store);
        const { cloud, layer } = makeCloud([]);
        const page = yield* start(
          store,
          layer,
          yield* SubscriptionRef.make(false),
        );
        yield* eventually(() => expect(page.ids()).toEqual(['ada', 'mini']));
        yield* Effect.sleep('200 millis');
        expect(page.ids()).toEqual(['ada', 'mini']);
        expect(page.entry().stale).toBe(true);
        expect(cloud.lists).toBe(0);
      }),
    ));

  it('keeps every saved Computer when a refresh fails', () =>
    run(
      Effect.gen(function* () {
        const store = MemoryStore.make();
        yield* firstVisit(store);
        const { cloud, layer } = makeCloud([]);
        cloud.down = true;
        const page = yield* start(
          store,
          layer,
          yield* SubscriptionRef.make(true),
        );
        yield* eventually(() => expect(page.entry()._tag).toBe('Failure'));
        expect(page.ids()).toEqual(['ada', 'mini']);
      }),
    ));

  it('drops a Computer only once Connect Cloud answers without it', () =>
    run(
      Effect.gen(function* () {
        const store = MemoryStore.make();
        yield* firstVisit(store);
        const online = yield* SubscriptionRef.make(false);
        const { layer } = makeCloud([connection('ada', [todos('default')])]);
        const page = yield* start(store, layer, online);
        yield* eventually(() => expect(page.ids()).toEqual(['ada', 'mini']));
        yield* SubscriptionRef.set(online, true);
        yield* eventually(() => expect(page.ids()).toEqual(['ada']));
        expect(page.entry().stale).toBe(false);
      }),
    ));

  it(
    'drops an Instance only once Connect Cloud answers without it',
    () =>
      run(
        Effect.gen(function* () {
          const store = MemoryStore.make();
          yield* firstVisit(store);
          const { cloud, layer } = makeCloud([
            connection('ada'),
            connection('mini'),
          ]);
          cloud.down = true;
          const page = yield* start(
            store,
            layer,
            yield* SubscriptionRef.make(true),
          );
          yield* eventually(() => expect(page.entry()._tag).toBe('Failure'));
          expect(page.instances('ada')).toEqual(['default']);
          cloud.down = false;
          yield* eventually(
            () => expect(page.instances('ada')).toEqual([]),
            8000,
          );
        }),
      ),
    10000,
  );

  it(
    'shows an added Instance at once, and keeps it as Connect Cloud lists it',
    () =>
      run(
        Effect.gen(function* () {
          const store = MemoryStore.make();
          const { cloud, layer } = makeCloud([
            connection('ada', [todos('default')]),
          ]);
          const page = yield* start(
            store,
            layer,
            yield* SubscriptionRef.make(true),
          );
          yield* eventually(() => expect(page.ids()).toEqual(['ada']));
          yield* ChangeInstance({
            account: ACCOUNT,
            computer: 'ada',
            change: {
              _tag: 'Add',
              plugin: 'todos',
              name: 'work',
              runner: 'process',
            },
          }).pipe(
            Effect.provideService(SavedReplica, SavedReplica.binding.current!),
            Effect.provide(layer),
            Effect.provide(Layer.succeed(Reach, {} as never)),
          );
          expect(page.instances('ada')).toEqual(['default', 'work']);
          cloud.listed = cloud.listed.map((each) => ({
            ...each,
            instances: [...each.instances, todos('later')],
          }));
          yield* eventually(
            () =>
              expect(page.instances('ada')).toEqual([
                'default',
                'work',
                'later',
              ]),
            8000,
          );
        }),
      ),
    10000,
  );
});

describe('who the saved copy belongs to', () => {
  const ada = {
    id: ACCOUNT,
    email: 'ada@kestack.test',
    name: 'Ada',
    image: null,
  };

  it('is the Account last signed in while its sign-in cannot be checked', () => {
    expect(signedInAs(AccountsState.Checking({ last: ada }))).toEqual(ada);
  });

  it('is nobody while checking a device that remembers no Account', () => {
    expect(signedInAs(AccountsState.Checking({}))).toBeNull();
  });

  it('is nobody once signed out', () => {
    expect(signedInAs(AccountsState.SignedOut({ accounts: [] }))).toBeNull();
  });
});
