import type { ReactNode } from 'react';
import { Effect, Layer } from 'effect';
import {
  browser,
  browserAccountsTable,
} from '@kestack/auth-toolkit/client/browser';
import { connect, KabukiDevtools } from '@kestack/devtools-kabuki/app';
import type { KabukiDevtoolsProps } from '@kestack/devtools-kabuki/app';
import { Start } from '@kestack/kabuki/start';
import { IDB } from '@kestack/std-toolkit/db/idb';
import { document } from '@kestack/web-platform/app/document';
import { DeviceView, router } from './app/actor.tsx';
import { Theme } from './app/view/index.ts';
import { cloudLayer } from './services/cloud/real/index.ts';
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

const real = Layer.mergeAll(cloudLayer, reachLayer).pipe(
  Layer.provideMerge(
    Layer.unwrap(
      Effect.sync(() =>
        browser({ url: import.meta.env.VITE_AUTH_URL, cache: remembered }),
      ),
    ),
  ),
);

const layer =
  import.meta.env.DEV && import.meta.env.VITE_MODE === 'fake'
    ? Layer.unwrap(
        Effect.map(
          Effect.promise(() => import('./fake.ts')),
          (fake) => fake.layer,
        ),
      )
    : real;

const world =
  import.meta.env.DEV && import.meta.env.VITE_MODE === 'fake'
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
