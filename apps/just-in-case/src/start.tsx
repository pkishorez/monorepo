import type { ReactNode } from 'react';
import { Effect, Layer } from 'effect';
import { connect, KabukiDevtools } from '@kestack/devtools-kabuki/app';
import type { KabukiDevtoolsProps } from '@kestack/devtools-kabuki/app';
import { Start } from '@kestack/kabuki/start';
import { document } from '@kestack/web-platform/app/document';
import { JustInCaseView, router } from './actor-just-in-case/index.ts';
import { Theme } from './actor-just-in-case/view/shared/index.ts';
import { layer as real } from './real.ts';

import './styles.css';

// The fake world only under `pnpm dev`; `pnpm dev:real` and every deploy run for real.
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
      storageKey="just-in-case:devtools"
    >
      {children}
    </KabukiDevtools>
  );
}

export default Start.app({
  router,
  view: JustInCaseView,
  name: 'just-in-case',
  document: document({
    theme: Theme,
    ...(import.meta.env.DEV
      ? { around: (app: ReactNode) => <Devtools>{app}</Devtools> }
      : {}),
  }),
  layer,
  attach: import.meta.env.DEV
    ? [connect(fakeWorld ? { world: fakeWorld } : {})]
    : [],
});
