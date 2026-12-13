import type { ReactNode } from 'react';
import { Effect, Layer } from 'effect';
import { connect, KabukiDevtools } from '@kestack/devtools-kabuki/app';
import type { KabukiDevtoolsProps } from '@kestack/devtools-kabuki/app';
import { QueryStore } from '@kestack/kabuki/query';
import { Start } from '@kestack/kabuki/start';
import { document } from '@kestack/web-platform/app/document';
import { DeviceView, router, Theme } from './hub/actor-device/index.ts';
import { PwaReport, layer as real } from './real.ts';

import './styles.css';

const fakeWorld =
  import.meta.env.DEV && import.meta.env.VITE_MODE === 'fake'
    ? () => import('./fake.ts').then((fake) => fake.world)
    : undefined;

const layer = fakeWorld
  ? Layer.unwrap(Effect.map(Effect.promise(fakeWorld), (world) => world.layer))
  : real;

function Devtools({ children }: { readonly children: ReactNode }) {
  const world: KabukiDevtoolsProps['world'] = fakeWorld;
  return (
    <KabukiDevtools
      runtime={Start.useRuntime()}
      {...(world ? { world } : {})}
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
    prompts: { update: 'reload' },
    around: (app: ReactNode) => (
      <>
        <PwaReport />
        {import.meta.env.DEV ? <Devtools>{app}</Devtools> : app}
      </>
    ),
  }),
  layer,
  queryCache: {
    store: fakeWorld ? QueryStore.memory() : QueryStore.indexedDb('connect'),
  },
  attach: import.meta.env.DEV
    ? [connect(fakeWorld ? { world: fakeWorld } : {})]
    : [],
});
