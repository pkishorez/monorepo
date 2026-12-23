import { Suspense, lazy } from 'react';
import type { ComponentType, ReactNode } from 'react';
import { Effect, Layer, Schema } from 'effect';
import type { FakeWorld } from '@kestack/kabuki/fake';
import { View } from '@kestack/kabuki/react';
import type { AppRuntime, Attachment } from '@kestack/kabuki/app/types';
import { cn } from '@kestack/web-platform/ui/foundations';
import { isSwitched, linkCalls, makeLink } from './actor-tab/index.ts';
import type { KabukiLink } from './actor-tab/index.ts';
import { answered } from './server/rpc/session/real/index.ts';
import type { KabukiSession } from './services/kabuki-session/contract/index.ts';
import { inPage, startRecorder } from './services/kabuki-session/real/index.ts';
import { keptUnder, pageWith } from './services/page/real/index.ts';

const OWN = '@kestack/devtools-kabuki:';

type WorldGiven = FakeWorld | (() => Promise<FakeWorld>);

const loadWorld = (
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

export { makeLink };
export type { KabukiLink };

export interface ConnectOptions {
  readonly url?: string;
  readonly name?: string;
  readonly environment?: string;
  readonly token?: string;
  readonly world?: WorldGiven;
  readonly link?: KabukiLink;
}

const stopped = () => {};

export const connect =
  (options: ConnectOptions = {}): Attachment =>
  (app) => {
    if (typeof globalThis.WebSocket !== 'function') return stopped;
    const { world, link = makeLink(), ...given } = options;
    const asked = Object.fromEntries(
      Object.entries(given).filter(([, value]) => value !== undefined),
    );
    const loaded = Effect.runSync(Effect.cached(loadWorld(world)));
    const answers = Layer.unwrap(
      Effect.map(loaded, (given) => {
        startRecorder(app);
        return answered.pipe(
          Layer.provide(inPage(app, given, linkCalls(link))),
        );
      }),
    );
    link.root.send({
      _tag: 'Attached',
      served: { app, kind: 'Page', answers },
      asked,
      page: globalThis.location?.href ?? '',
      isBuild: import.meta.env?.PROD === true,
    });
    return () => void link.root.send({ _tag: 'Detached' });
  };

const inPageLayer = (
  runtime: AppRuntime,
  world: WorldGiven | undefined,
  link?: KabukiLink,
): Promise<Layer.Layer<KabukiSession>> =>
  Effect.runPromise(
    Effect.map(loadWorld(world), (given) =>
      inPage(runtime, given, link && linkCalls(link)),
    ),
  );

const keptFor = () => {
  const made = new WeakMap<AppRuntime, ComponentType>();
  return (runtime: AppRuntime, make: () => ComponentType) => {
    const component = made.get(runtime) ?? make();
    made.set(runtime, component);
    return component;
  };
};

const inspectorFor = keptFor();

const overlayFor = keptFor();

export interface KabukiPanelProps {
  readonly runtime: AppRuntime;
  readonly world?: WorldGiven;
  readonly className?: string;
}

export function KabukiPanel({ runtime, world, className }: KabukiPanelProps) {
  const Inspector = inspectorFor(runtime, () =>
    lazy(async () => {
      const [{ InspectorView }, session] = await Promise.all([
        import('./actor-overlay/children/actor-inspector/index.ts'),
        inPageLayer(runtime, world),
      ]);
      return {
        default: View.app(InspectorView, {
          layer: session,
          name: `${OWN}${runtime.name}`,
          input: () => ({ tab: 'actors', wide: 'page' }),
        }),
      };
    }),
  );
  return (
    <div
      className={cn(
        'flex h-full min-h-0 flex-col overflow-hidden bg-popover text-popover-foreground',
        className,
      )}
    >
      <Suspense fallback={null}>
        <Inspector />
      </Suspense>
    </div>
  );
}

export interface KabukiDevtoolsProps {
  readonly runtime: AppRuntime | null;
  readonly world?: WorldGiven;
  readonly storageKey: string;
  readonly shortcut?: string;
  readonly button?: boolean;
  readonly link?: KabukiLink;
  readonly children?: ReactNode;
}

export function KabukiDevtools({
  runtime,
  world,
  storageKey,
  shortcut = 'ctrl+/',
  button = false,
  link,
  children,
}: KabukiDevtoolsProps) {
  return (
    <>
      {children}
      {runtime !== null && (import.meta.env?.PROD !== true || isSwitched()) && (
        <Over
          runtime={runtime}
          world={world}
          storageKey={storageKey}
          shortcut={shortcut}
          button={button}
          link={link}
        />
      )}
    </>
  );
}

function Over({
  runtime,
  world,
  storageKey,
  shortcut,
  button,
  link,
}: {
  readonly runtime: AppRuntime;
  readonly world: WorldGiven | undefined;
  readonly storageKey: string;
  readonly shortcut: string;
  readonly button: boolean;
  readonly link: KabukiLink | undefined;
}) {
  const Overlay = overlayFor(runtime, () =>
    lazy(async () => {
      const [{ OverlayView, WIDTH }, { Tab }, session] = await Promise.all([
        import('./actor-overlay/index.ts'),
        import('./actor-overlay/children/actor-inspector/index.ts'),
        inPageLayer(runtime, world, link),
      ]);
      const kept = keptUnder(storageKey);
      const layer = Layer.merge(session, pageWith(storageKey));
      return {
        default: View.app(OverlayView, {
          layer,
          name: `${OWN}${runtime.name}`,
          input: () => ({
            open: kept?.open ?? false,
            width: kept?.width ?? WIDTH,
            tab: Schema.is(Tab)(kept?.tab) ? kept.tab : 'actors',
            shortcut,
            button,
          }),
        }),
      };
    }),
  );
  return (
    <Suspense fallback={null}>
      <Overlay />
    </Suspense>
  );
}
