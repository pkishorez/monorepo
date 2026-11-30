import type { ReactNode } from 'react';
import { Context, Effect, Layer, Stream } from 'effect';
import { Accounts } from '@kestack/auth-toolkit/client';
import {
  browser,
  browserAccountsTable,
} from '@kestack/auth-toolkit/client/browser';
import { connect, KabukiDevtools } from '@kestack/devtools-kabuki/app';
import type { KabukiDevtoolsProps } from '@kestack/devtools-kabuki/app';
import { Start } from '@kestack/kabuki/start';
import { IDB } from '@kestack/std-toolkit/db/idb';
import { Replicas, Store } from '@kestack/std-toolkit/replica';
import { IdbStore } from '@kestack/std-toolkit/replica/idb';
import { document } from '@kestack/web-platform/app/document';
import { DeviceView, router, Theme } from './app/actor.tsx';
import { SavedReplica } from './app/logic/shared/index.ts';
import { cloudLayer } from './services/cloud/real/index.ts';
import { networkLayer } from './services/network/real/index.ts';
import { reachLayer } from './services/reach/real/index.ts';
import './styles.css';

const remembered = Layer.unwrap(
  Effect.sync(
    () =>
      IDB.make(browserAccountsTable, {
        database: IDB.database({ databaseName: 'connect' }),
        mode: 'disposable',
      }).layer,
  ),
);

const fakeMode = import.meta.env.DEV && import.meta.env.VITE_MODE === 'fake';

const real = Layer.mergeAll(cloudLayer, reachLayer).pipe(
  Layer.provideMerge(
    Layer.unwrap(
      Effect.sync(() =>
        browser({ url: import.meta.env.VITE_AUTH_URL, cache: remembered }),
      ),
    ),
  ),
);

const base = fakeMode
  ? Layer.unwrap(
      Effect.map(
        Effect.promise(() => import('./fake.ts')),
        (fake) => fake.layer,
      ),
    )
  : real;

const SIGNED_OUT = 'signed-out';

const storePerAccount = (prefix: string) =>
  Layer.effect(
    Store,
    Effect.gen(function* () {
      const accounts = yield* Accounts;
      const stores = new Map<string, Store['Service']>();
      const storeOf = (account: string) => {
        const kept = stores.get(account);
        if (kept) return kept;
        const made = Effect.runSync(
          Effect.scoped(
            Effect.map(
              Layer.build(IdbStore.make({ name: `${prefix}/${account}` })),
              (context) => Context.get(context, Store),
            ),
          ),
        );
        stores.set(account, made);
        return made;
      };
      const first = yield* accounts.current;
      let active = first._tag === 'SignedIn' ? first.active.id : SIGNED_OUT;
      yield* Effect.forkScoped(
        Stream.runForEach(accounts.state, (now) =>
          Effect.sync(() => {
            active = now._tag === 'SignedIn' ? now.active.id : SIGNED_OUT;
          }),
        ),
      );
      const owner = (instance: string) =>
        /^connect·(.+)$/.exec(instance)?.[1] ?? active;
      return Store.of({
        get name() {
          return `${prefix}/${active}`;
        },
        open: (instance, table) =>
          storeOf(owner(instance)).open(instance, table),
        list: Effect.suspend(() => storeOf(active).list),
        remove: (replica, ...key) =>
          Effect.suspend(() =>
            storeOf(owner(replica.instanceName(key[0] as never))).remove(
              replica,
              ...key,
            ),
          ),
        prune: (keep) => Effect.suspend(() => storeOf(active).prune(keep)),
      });
    }),
  );

const layer = Replicas.layer([SavedReplica]).pipe(
  Layer.provideMerge(storePerAccount(fakeMode ? 'connect-fake' : 'connect')),
  Layer.provideMerge(networkLayer),
  Layer.provideMerge(base),
);

const world = fakeMode
  ? () => import('./fake.ts').then((fake) => fake.world)
  : undefined;

function Devtools({
  world: given,
  children,
}: {
  readonly world: KabukiDevtoolsProps['world'];
  readonly children: ReactNode;
}) {
  return (
    <KabukiDevtools
      runtime={Start.useRuntime()}
      {...(given ? { world: given } : {})}
      storageKey="connect:devtools"
    >
      {children}
    </KabukiDevtools>
  );
}

export default Start.app({
  router,
  view: DeviceView,
  name: 'connect',
  document: document({
    theme: Theme,
    ...(import.meta.env.DEV
      ? {
          around: (app: ReactNode) => <Devtools world={world}>{app}</Devtools>,
        }
      : {}),
  }),
  layer,
  attach: import.meta.env.DEV ? [connect(world ? { world } : {})] : [],
});
