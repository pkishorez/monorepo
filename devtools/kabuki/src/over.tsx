import { Suspense, lazy } from 'react';
import type { ComponentType } from 'react';
import { Effect, Layer } from 'effect';
import type { FakeWorld } from '@kestack/kabuki/fake';
import { View } from '@kestack/kabuki/react';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import { linkCalls } from './actor-tab/index.ts';
import type { KabukiLink } from './actor-tab/index.ts';
import type { KabukiSession } from './services/kabuki-session/contract/index.ts';
import { inPage } from './services/kabuki-session/real/index.ts';
import { keptUnder, pageWith } from './services/page/real/index.ts';

export const OWN = '@kestack/devtools-kabuki:';

export type WorldGiven = FakeWorld | (() => Promise<FakeWorld>);

export const loadWorld = (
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

export const inPageLayer = (
  runtime: AppRuntime,
  world: WorldGiven | undefined,
  link?: KabukiLink,
): Promise<Layer.Layer<KabukiSession>> =>
  Effect.runPromise(
    Effect.map(loadWorld(world), (given) =>
      inPage(runtime, given, link && linkCalls(link)),
    ),
  );

export const keptFor = () => {
  const made = new WeakMap<AppRuntime, ComponentType>();
  return (runtime: AppRuntime, make: () => ComponentType) => {
    const component = made.get(runtime) ?? make();
    made.set(runtime, component);
    return component;
  };
};

const overlayFor = keptFor();

export function Over({
  runtime,
  world,
  storageKey,
  shortcut,
  link,
}: {
  readonly runtime: AppRuntime;
  readonly world: WorldGiven | undefined;
  readonly storageKey: string;
  readonly shortcut: string;
  readonly link: KabukiLink | undefined;
}) {
  const Overlay = overlayFor(runtime, () =>
    lazy(async () => {
      const [{ OverlayView, PLACE, WIDTH }, session] = await Promise.all([
        import('./actor-overlay/index.ts'),
        inPageLayer(runtime, world, link),
      ]);
      const kept = keptUnder(storageKey);
      const layer = Layer.merge(session, pageWith(storageKey));
      return {
        default: View.app(OverlayView, {
          layer,
          name: `${OWN}${runtime.name}`,
          input: () => ({
            shown: kept?.shown ?? 'Closed',
            width: kept?.width ?? WIDTH,
            button: kept?.button ?? PLACE,
            speed: kept?.speed ?? 1,
            shortcut,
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
