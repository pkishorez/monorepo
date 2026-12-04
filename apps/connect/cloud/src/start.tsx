import type { ReactNode } from 'react';
import { Effect, Layer } from 'effect';
import { connect, KabukiDevtools } from '@kestack/devtools-kabuki/app';
import type { KabukiDevtoolsProps } from '@kestack/devtools-kabuki/app';
import { Start } from '@kestack/kabuki/start';
import { document } from '@kestack/web-platform/app/document';
import { createTheme } from '@kestack/web-platform/ui/foundations';
import { DeviceView, router } from './actor-device/index.ts';
import { layer as real } from './real.ts';

import './styles.css';

const cookieDomain =
  typeof location === 'undefined'
    ? undefined
    : location.hostname.endsWith('.kishore.app')
      ? 'kishore.app'
      : location.hostname.endsWith('.kishore.computer')
        ? 'kishore.computer'
        : undefined;

const Theme = createTheme({ cookieDomain, defaultTheme: 'dark' });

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
    ...(import.meta.env.DEV
      ? { around: (app: ReactNode) => <Devtools>{app}</Devtools> }
      : {}),
  }),
  layer,
  attach: import.meta.env.DEV
    ? [connect(fakeWorld ? { world: fakeWorld } : {})]
    : [],
});
