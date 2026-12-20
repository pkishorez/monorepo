import { Suspense, lazy } from 'react';
import type { ComponentType, ReactNode } from 'react';
import { Cause, Effect, Layer } from 'effect';
import type { FakeWorld } from '@kestack/kabuki/fake';
import { View } from '@kestack/kabuki/react';
import type { AppRuntime, Attachment } from '@kestack/kabuki/app/types';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { Shown } from './actor-devtools/index.ts';
import { embeddedIn, tab } from './server/index.ts';
import type { TabOptions } from './server/index.ts';
import type { KabukiSession } from './services/kabuki-session/contract/index.ts';
import {
  inPage,
  linkOf,
  recordMounted,
} from './services/kabuki-session/real/index.ts';
import { keptUnder, pageWith } from './services/page/real/index.ts';

const OWN = '@kestack/devtools-kabuki:';

recordMounted((name) => name.startsWith(OWN));

type WorldGiven = FakeWorld | (() => Promise<FakeWorld>);

const worldOf = (
  world: WorldGiven | undefined,
): Effect.Effect<FakeWorld | undefined> =>
  typeof world === 'function'
    ? Effect.tryPromise(() => world()).pipe(
        Effect.tapError((error) =>
          Effect.sync(() =>
            console.error(
              '[@kestack/devtools-kabuki] could not load the FakeWorld; going on without one',
              error.cause,
            ),
          ),
        ),
        Effect.orElseSucceed(() => undefined),
      )
    : Effect.succeed(world);

export interface ConnectOptions extends Omit<TabOptions, 'onLink'> {
  readonly world?: WorldGiven;
}

const stopped = () => {};

export const connect =
  (options: ConnectOptions = {}): Attachment =>
  (app) => {
    if (typeof globalThis.WebSocket !== 'function') return stopped;
    const { tell } = linkOf(app);
    const onLink: TabOptions['onLink'] = ({ connected, name, devtools }) =>
      tell({
        status: connected ? 'connected' : 'looking',
        name,
        devtools: devtools ?? null,
      });
    try {
      const fiber = Effect.runFork(
        Layer.launch(
          tab(app, { ...options, onLink }).pipe(
            Layer.provide(
              Layer.unwrap(
                Effect.map(worldOf(options.world), (world) =>
                  inPage(app, world),
                ),
              ),
            ),
          ),
        ).pipe(
          Effect.catchCause((cause) =>
            Effect.sync(() => {
              if (!Cause.hasInterruptsOnly(cause))
                console.error(
                  `[@kestack/devtools-kabuki] ${app.name} stopped answering DevTools:\n${Cause.pretty(cause)}`,
                );
            }),
          ),
        ),
      );
      return () => {
        fiber.interruptUnsafe();
        tell({ status: 'off', name: null, devtools: null });
      };
    } catch (error) {
      console.error(
        '[@kestack/devtools-kabuki] could not connect to DevTools',
        error,
      );
      return stopped;
    }
  };

interface PanelOptions {
  readonly name: string;
  readonly session: () => Promise<Layer.Layer<KabukiSession>>;
  readonly shown: Shown;
  readonly storageKey?: string;
}

const panelOf = ({ name, session, shown, storageKey }: PanelOptions) =>
  lazy(async () => {
    const [{ DevtoolsView }, shared] = await Promise.all([
      import('./actor-devtools/index.ts'),
      session(),
    ]);
    const layer = Layer.merge(shared, pageWith(storageKey));
    return {
      default: View.app(DevtoolsView, {
        layer,
        name: `${OWN}${name}`,
        input: () => shown,
      }),
    };
  });

const inPageOf =
  (runtime: AppRuntime, world: WorldGiven | undefined) =>
  (): Promise<Layer.Layer<KabukiSession>> =>
    Effect.runPromise(
      Effect.map(worldOf(world), (given) => inPage(runtime, given)),
    );

const keptFor = () => {
  const panels = new WeakMap<AppRuntime, ComponentType>();
  return (runtime: AppRuntime, make: () => ComponentType) => {
    const panel = panels.get(runtime) ?? make();
    panels.set(runtime, panel);
    return panel;
  };
};

const drawerFor = keptFor();

const inlineFor = keptFor();

const INLINE: Shown = {
  size: 'half',
  tab: 'scenes',
  inline: true,
};

function Inline({
  Panel,
  className,
}: {
  readonly Panel: ComponentType;
  readonly className: string | undefined;
}) {
  return (
    <div
      className={cn(
        'flex h-full min-h-0 flex-col overflow-hidden bg-popover text-popover-foreground',
        className,
      )}
    >
      <Suspense fallback={null}>
        <Panel />
      </Suspense>
    </div>
  );
}

export interface KabukiPanelProps {
  readonly runtime: AppRuntime;
  readonly world?: WorldGiven;
  readonly className?: string;
}

/** DevTools for an app on this page, drawn where it is put. */
export function KabukiPanel({ runtime, world, className }: KabukiPanelProps) {
  const Panel = inlineFor(runtime, () =>
    panelOf({
      name: runtime.name,
      session: inPageOf(runtime, world),
      shown: INLINE,
    }),
  );
  return <Inline Panel={Panel} className={className} />;
}

export interface KabukiDevtoolsProps {
  /** The app to show, `null` until it runs. */
  readonly runtime: AppRuntime | null;
  readonly world?: WorldGiven;
  /** Where the browser keeps the drawer's size and tab between visits. */
  readonly storageKey: string;
  readonly children?: ReactNode;
}

const isEmbedded = () => embeddedIn(globalThis.location?.href ?? '');

/** The app, with DevTools in a Panel over it, unless DevTools shows the app in its own page. */
export function KabukiDevtools({
  runtime,
  world,
  storageKey,
  children,
}: KabukiDevtoolsProps) {
  return (
    <>
      {children}
      {runtime !== null && !isEmbedded() && (
        <Drawer runtime={runtime} world={world} storageKey={storageKey} />
      )}
    </>
  );
}

function Drawer({
  runtime,
  world,
  storageKey,
}: {
  readonly runtime: AppRuntime;
  readonly world: WorldGiven | undefined;
  readonly storageKey: string;
}) {
  const Panel = drawerFor(runtime, () =>
    panelOf({
      name: runtime.name,
      session: inPageOf(runtime, world),
      shown: {
        ...(keptUnder(storageKey) ?? { size: 'min', tab: 'scenes' }),
        inline: false,
      },
      storageKey,
    }),
  );
  return (
    <Suspense fallback={null}>
      <Panel />
    </Suspense>
  );
}
