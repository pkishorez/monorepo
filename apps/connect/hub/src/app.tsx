import { useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { Effect, Layer } from 'effect';
import { connect, KabukiDevtools } from '@kestack/devtools-kabuki/app';
import type { KabukiDevtoolsProps } from '@kestack/devtools-kabuki/app';
import { Start } from '@kestack/kabuki/next/start';
import type { AppRuntime, Attachment } from '@kestack/kabuki/react/types';
import { ReplicaIdb } from '@kestack/replica-toolkit/idb';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { document } from '@kestack/web-platform/app/document/next';
import { Theme } from './actor-device/index.ts';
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

const running = {
  runtime: null as AppRuntime | null,
  heard: new Set<() => void>(),
  set(runtime: AppRuntime | null) {
    running.runtime = runtime;
    for (const hear of running.heard) hear();
  },
};

const keepRuntime: Attachment = (runtime) => {
  running.set(runtime as AppRuntime);
  return () => running.set(null);
};

const listen = (hear: () => void) => {
  running.heard.add(hear);
  return () => running.heard.delete(hear);
};

function Devtools({ children }: { readonly children: ReactNode }) {
  const world: KabukiDevtoolsProps['world'] = fakeWorld;
  const runtime = useSyncExternalStore(
    listen,
    () => running.runtime,
    () => null,
  );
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
  attach: import.meta.env.DEV
    ? [connect(fakeWorld ? { world: fakeWorld } : {}), keepRuntime]
    : [],
});
