import type { ReactNode } from 'react';
import { Effect, Layer } from 'effect';
import { connect, KabukiDevtools } from '@kestack/devtools-kabuki/app';
import type { KabukiDevtoolsProps } from '@kestack/devtools-kabuki/app';
import { Start } from '@kestack/kabuki/start';
import { ReplicaIdb } from '@kestack/replica-toolkit/idb';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { document } from '@kestack/web-platform/app/document';
import { Frame, Theme } from './actor-device/index.ts';
import { App } from './mount.tsx';
import { PwaReport, layer as real } from './real.ts';

import './styles.css';

const fakeWorld =
  import.meta.env.DEV && import.meta.env.VITE_MODE === 'fake'
    ? () => import('./fake.ts').then((fake) => fake.world)
    : undefined;

const layer = Layer.merge(
  fakeWorld
    ? Layer.unwrap(
        Effect.map(Effect.promise(fakeWorld), (world) => world.layer),
      )
    : real,
  fakeWorld ? ReplicaMemory.layer() : ReplicaIdb.layer({ prefix: 'connect' }),
);

function Devtools({ children }: { readonly children: ReactNode }) {
  const world: KabukiDevtoolsProps['world'] = fakeWorld;
  const runtime = Start.useRuntime();
  return (
    <KabukiDevtools
      runtime={runtime}
      {...(world ? { world } : {})}
      storageKey="connect:devtools"
    >
      {children}
    </KabukiDevtools>
  );
}

export default Start.app({
  routed: App,
  name: 'connect',
  ...document({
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
  loading: <Frame logo="busy" />,
  attach: import.meta.env.DEV
    ? [connect(fakeWorld ? { world: fakeWorld } : {})]
    : [],
});
